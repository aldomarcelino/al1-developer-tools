import test from "node:test";
import assert from "node:assert/strict";
import {
  convertTabular,
  detectDelimiter,
  parseCsvTable,
  removeDuplicateRows,
  removeEmptyRows,
  serializeCsvTable,
  tableToJson,
  trimTableWhitespace,
} from "./csv-json.ts";

test("CSV supports BOM, quoted commas, escaped quotes, multiline values and string IDs", () => {
  const result = convertTabular(
    '\uFEFFid,note\r\n00123,"Hello, ""Ramu""\nworld"\r\n9007199254740993,false\r\n',
    "csv-to-json",
    ","
  );
  assert.deepEqual(JSON.parse(result.output), [
    { id: "00123", note: 'Hello, "Ramu"\nworld' },
    { id: "9007199254740993", note: "false" },
  ]);
  assert.equal(result.rows, 2);
  assert.equal(result.columns, 2);
});
test("CSV handles semicolons, tabs, blank lines, empty values, and headers-only input", () => {
  assert.deepEqual(JSON.parse(convertTabular("a;b\n\n1;\n", "csv-to-json", ";").output), [
    { a: "1", b: "" },
  ]);
  assert.deepEqual(
    JSON.parse(convertTabular('a\tb\n""\t"x\ty"', "csv-to-json", "\t").output),
    [{ a: "", b: "x\ty" }]
  );
  assert.deepEqual(JSON.parse(convertTabular("a,b\r\n", "csv-to-json", ",").output), []);
  assert.deepEqual(JSON.parse(convertTabular('a\n""\n', "csv-to-json", ",").output), [
    { a: "" },
  ]);
});
test("JSON gathers keys across rows and handles missing, null, booleans, nested objects and arrays", () => {
  const result = convertTabular(
    '[{"a":0,"b":false,"nested":{"x":1}},{"a":null,"other":[1,2]}]',
    "json-to-csv",
    ","
  );
  assert.equal(result.output, 'a,b,nested,other\r\n0,false,"{""x"":1}",\r\n,,,"[1,2]"');
  assert.equal(result.rows, 2);
  assert.equal(result.columns, 4);
  assert.equal(convertTabular("[]", "json-to-csv", ",").output, "");
});
test("CSV export round-trips quoted strings, line breaks and headers with delimiters", () => {
  const data = [{ "full,name": 'Ramu "One"', note: "first\r\nsecond" }];
  for (const delimiter of [",", ";", "\t"] as const) {
    const csv = convertTabular(JSON.stringify(data), "json-to-csv", delimiter);
    assert.deepEqual(
      JSON.parse(convertTabular(csv.output, "csv-to-json", delimiter).output),
      data
    );
  }
});
test("rejects duplicate/blank headers, wrong row widths and malformed quoting", () => {
  for (const csv of [
    "a,a\n1,2",
    "a, \n1,2",
    "a,b\n1",
    "a,b\n1,2,3",
    'a\n"unclosed',
    'a\n"quoted"oops',
    'a\nabc"def',
  ]) {
    assert.throws(() => convertTabular(csv, "csv-to-json", ","), csv);
  }
});
test("rejects invalid JSON shapes and bounds input dimensions", () => {
  for (const json of ["{}", "[1]", "[null]", "[[1]]", "[{}]", '[{"":1}]'])
    assert.throws(() => convertTabular(json, "json-to-csv", ","), json);
  assert.throws(() => convertTabular("a\n" + "x\n".repeat(10001), "csv-to-json", ","));
  assert.throws(() =>
    convertTabular("a".repeat(2 * 1024 * 1024 + 1), "csv-to-json", ",")
  );
  assert.throws(() =>
    convertTabular(
      Array.from({ length: 201 }, (_, i) => `key${i}`).join(","),
      "csv-to-json",
      ","
    )
  );
});
test("special property names remain data and formula protection is opt-in", () => {
  const result = JSON.parse(
    convertTabular("__proto__,constructor\nhello,world", "csv-to-json", ",").output
  )[0];
  assert.equal(result.__proto__, "hello");
  assert.equal(result.constructor, "world");
  const json = '[{"a":"=SUM(A1:A2)","b":-20,"c":" @text"}]';
  assert.equal(
    convertTabular(json, "json-to-csv", ",").output,
    "a,b,c\r\n=SUM(A1:A2),-20, @text"
  );
  assert.equal(
    convertTabular(json, "json-to-csv", ",", true).output,
    "a,b,c\r\n'=SUM(A1:A2),-20,' @text"
  );
});

test("detectDelimiter identifies comma, semicolon, and tab while ignoring quoted delimiters", () => {
  assert.equal(detectDelimiter('name;role;note\n"a,b,c";dev;ok'), ";");
  assert.equal(detectDelimiter("id\tname\tphone\n001\tAri\t08123"), "\t");
  assert.equal(detectDelimiter('id,name,note\n1,Ari,"a;b;c"'), ",");
});

test("parseCsvTable supports headerless mode and disambiguates empty/duplicate headers for JSON", () => {
  const headerless = parseCsvTable("00123,Ari\n00456,Budi", ",", false);
  assert.deepEqual(headerless.headers, ["Column 1", "Column 2"]);
  assert.equal(headerless.rows.length, 2);
  assert.deepEqual(JSON.parse(tableToJson(headerless.uniqueHeaders, headerless.rows)), [
    { "Column 1": "00123", "Column 2": "Ari" },
    { "Column 1": "00456", "Column 2": "Budi" },
  ]);

  const duped = parseCsvTable("id, ,id\n00123,alpha,00999", ",", true);
  assert.deepEqual(duped.uniqueHeaders, ["id", "Column 2", "id (2)"]);
  assert.equal(duped.headerAdjustments.length, 2);
  assert.deepEqual(JSON.parse(tableToJson(duped.uniqueHeaders, duped.rows)), [
    { id: "00123", "Column 2": "alpha", "id (2)": "00999" },
  ]);
});

test("cleaning helpers trim whitespace, remove empty rows, and remove exact duplicates while preserving leading zeros", () => {
  const rows = [
    [" 00123 ", " 08123456789 "],
    ["", ""],
    ["00123", "08123456789"],
    ["  ", "   "],
    ["00456", " 9007199254740993 "],
  ];

  const trimmed = trimTableWhitespace(rows);
  assert.equal(trimmed.affectedRows, 3);
  assert.deepEqual(trimmed.rows[0], ["00123", "08123456789"]);

  const noEmpty = removeEmptyRows(trimmed.rows);
  assert.equal(noEmpty.affectedRows, 2);
  assert.equal(noEmpty.rows.length, 3);

  const noDupes = removeDuplicateRows(noEmpty.rows);
  assert.equal(noDupes.affectedRows, 1);
  assert.deepEqual(noDupes.rows, [
    ["00123", "08123456789"],
    ["00456", "9007199254740993"],
  ]);

  const csvOut = serializeCsvTable(["id", "phone"], noDupes.rows, ",", true);
  assert.equal(csvOut, "id,phone\r\n00123,08123456789\r\n00456,9007199254740993");
});
