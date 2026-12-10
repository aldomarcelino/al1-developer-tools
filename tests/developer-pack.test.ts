import assert from "node:assert/strict";
import test from "node:test";
import { applyUmask, chmodToOctal, chmodToSymbolic, octalToChmod } from "../features/chmod-calculator/lib/chmod.ts";
import { computeCssClamp } from "../features/css-clamp-calculator/lib/clamp.ts";
import { buildIcoFromPngs } from "../features/favicon-generator/lib/ico.ts";
import { buildHexRows, inspectByteAt, searchHexBytes } from "../features/hex-viewer/lib/hex.ts";
import { evaluateJsonPath, inferJsonSchema } from "../features/json-path/lib/jsonpath.ts";
import { generateAsymmetricPemPair, signJwtToken } from "../features/jwt-generator/lib/jwt-sign.ts";
import { generateCryptoKeyPair } from "../features/key-pair-generator/lib/keypair.ts";
import { analyzeIpv4Cidr, compressIpv6, expandIpv6, splitCidr } from "../features/subnet-calculator/lib/subnet.ts";
import { buildOtpAuthUri, generateTotpCode, parseOtpAuthUri } from "../features/totp-generator/lib/totp.ts";
import { formatXml, minifyXml, validateXml } from "../features/xml-formatter/lib/xml.ts";

test("Key Pair Generator produces valid Ed25519 and RSA OpenSSH/PEM/JWK", async () => {
  const ed = await generateCryptoKeyPair("ed25519", "test@ramupod");
  assert.match(ed.openSshPublic, /^ssh-ed25519 .+ test@ramupod$/);
  assert.match(ed.publicPem, /-----BEGIN PUBLIC KEY-----/);
  assert.match(ed.privatePem, /-----BEGIN PRIVATE KEY-----/);
  assert.match(ed.fingerprintSha256, /^SHA256:/);

  const rsa = await generateCryptoKeyPair("rsa-2048", "rsa-test");
  assert.match(rsa.openSshPublic, /^ssh-rsa /);
});

test("TOTP Generator matches RFC 6238 SHA-1 test vector and round-trips otpauth URI", async () => {
  // RFC 6238 secret "12345678901234567890" in Base32 is GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ
  const res = await generateTotpCode(
    {
      secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ",
      algorithm: "SHA-1",
      digits: 8,
      period: 30,
    },
    59_000
  );
  assert.equal(res.code, "94287082");

  const uri = buildOtpAuthUri({
    secret: "JBSWY3DPEHPK3PXP",
    issuer: "Ramupod",
    account: "alice@example.com",
    algorithm: "SHA-256",
    digits: 6,
    period: 30,
  });
  const parsed = parseOtpAuthUri(uri);
  assert.equal(parsed?.issuer, "Ramupod");
  assert.equal(parsed?.algorithm, "SHA-256");
  assert.equal(parsed?.digits, 6);
});

test("JWT Generator signs HS256 and RS256 tokens locally", async () => {
  const hs = await signJwtToken({
    algorithm: "HS256",
    headerJson: '{"alg":"HS256","typ":"JWT"}',
    payloadJson: '{"sub":"123"}',
    hmacSecret: "super-secret",
  });
  assert.equal(hs.split(".").length, 3);

  const pair = await generateAsymmetricPemPair("RS256");
  const rs = await signJwtToken({
    algorithm: "RS256",
    headerJson: '{"alg":"RS256","typ":"JWT"}',
    payloadJson: '{"sub":"456"}',
    privateKeyPem: pair.privatePem,
  });
  assert.equal(rs.split(".").length, 3);
});

test("Subnet & IPv6 Calculator computes CIDR, splits subnets, and compresses/expands IPv6", () => {
  const info = analyzeIpv4Cidr("192.168.1.45/24");
  assert.equal(info.networkAddress, "192.168.1.0");
  assert.equal(info.broadcastAddress, "192.168.1.255");
  assert.equal(info.usableHosts, 254);
  assert.equal(info.isPrivate, true);

  const split = splitCidr("192.168.1.0/24", 26);
  assert.equal(split.length, 4);
  assert.equal(split[1].networkAddress, "192.168.1.64");

  assert.equal(expandIpv6("2001:db8::1"), "2001:0db8:0000:0000:0000:0000:0000:0001");
  assert.equal(compressIpv6("2001:0db8:0000:0000:0000:0000:0000:0001"), "2001:db8::1");
});

test("chmod Calculator converts octal, symbolic, special bits, and umask", () => {
  const state = octalToChmod("755")!;
  assert.equal(chmodToOctal(state), "755");
  assert.equal(chmodToSymbolic(state), "rwxr-xr-x");

  const suid = octalToChmod("4755")!;
  assert.equal(chmodToSymbolic(suid), "rwsr-xr-x");
  assert.deepEqual(applyUmask("022"), { fileOctal: "644", dirOctal: "755" });
});

test("Hex Viewer builds rows, inspects multi-byte integers, and searches hex/text", () => {
  const data = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]);
  const rows = buildHexRows(data, 0, 4);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].ascii, ".PNG..");

  const info = inspectByteAt(data, 0)!;
  assert.equal(info.uint8, 0x89);
  assert.equal(info.uint16BE, 0x8950);
  assert.equal(searchHexBytes(data, "504E47"), 1);
  assert.equal(searchHexBytes(data, "PNG"), 1);
});

test("XML Formatter validates, formats, and minifies XML", () => {
  assert.equal(validateXml("<root><item>1</item></root>").valid, true);
  assert.equal(validateXml("<root><item></root>").valid, false);
  assert.match(formatXml("<root><a id='1'>hi</a></root>", 2), /\n  <a/);
  assert.equal(minifyXml("<root>\n  <a>1</a>\n</root>"), "<root><a>1</a></root>");
});

test("JSONPath & JSON Schema inference evaluate queries and infer schemas", () => {
  const data = { store: { book: [{ title: "A", price: 10 }, { title: "B", price: 20 }] } };
  assert.deepEqual(evaluateJsonPath(data, "$.store.book[*].title"), ["A", "B"]);
  assert.deepEqual(evaluateJsonPath(data, "$..price"), [10, 20]);

  const schema = inferJsonSchema({ name: "Aldo", age: 25, email: "a@b.com" });
  assert.equal(schema.type, "object");
  assert.deepEqual(schema.required, ["name", "age", "email"]);
});

test("Favicon ICO builder and CSS clamp() calculator produce valid outputs", () => {
  const ico = buildIcoFromPngs([
    { width: 16, height: 16, pngBytes: new Uint8Array([1, 2, 3, 4]) },
    { width: 32, height: 32, pngBytes: new Uint8Array([5, 6, 7, 8]) },
  ]);
  assert.equal(ico[0], 0);
  assert.equal(ico[2], 1);
  assert.equal(ico[4], 2);

  const clamp = computeCssClamp({
    minValPx: 16,
    maxValPx: 40,
    minViewportPx: 375,
    maxViewportPx: 1440,
    rootFontPx: 16,
    useRem: true,
  });
  assert.match(clamp.css, /^clamp\(1rem, .+vw .+rem, 2\.5rem\)$/);
});
