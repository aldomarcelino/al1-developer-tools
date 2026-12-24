import test from "node:test";
import assert from "node:assert/strict";
import { PDFDocument, PDFName } from "pdf-lib";
import {
  calculateInvoice,
  emptyDraft,
  prepareInvoice,
} from "../features/invoice-generator/lib/invoice.ts";
import { createInvoicePdf } from "../features/invoice-generator/lib/invoice-pdf.ts";
import en from "../lib/i18n/dictionaries/en/namespaces/invoiceGenerator.json" with { type: "json" };
import id from "../lib/i18n/dictionaries/id/namespaces/invoiceGenerator.json" with { type: "json" };

const invoice = {
  ...emptyDraft,
  number: "INV-001",
  date: "2026-12-23",
  seller: "Studio",
  customer: "Client",
  items: [
    { description: "Photo", quantity: "2", price: "350000" },
    { description: "Editing", quantity: "1", price: "150000" },
  ],
  tax: "11",
  discount: "10",
};
test("tax is applied after discounts and empty rows cannot be exported", () => {
  const bill = prepareInvoice(invoice);
  assert.equal(bill.subtotal, 850000n);
  assert.equal(bill.tax, 84150n);
  assert.equal(bill.total, 849150n);
  assert.throws(() =>
    prepareInvoice({ ...invoice, items: [...invoice.items, ...emptyDraft.items] })
  );
  assert.throws(() => prepareInvoice({ ...invoice, due: "2026-12-22" }));
});
test("fractional units round to the nearest cent", () => {
  const bill = calculateInvoice({
    ...emptyDraft,
    currency: "USD",
    items: [{ description: "Design", quantity: "1,5", price: "10.01" }],
  });
  assert.equal(bill.total, 1502n);
});
test("both languages produce paginated A4 documents", async () => {
  for (const [locale, copy, kind, title] of [
    ["en", en, "receipt", "Receipt"],
    ["id", id, "receipt", "Kwitansi"],
    ["id", id, "invoice", "Invoice"],
  ]) {
    const bytes = await createInvoicePdf(
      {
        ...invoice,
        kind,
        items: Array(50).fill({
          ...invoice.items[0],
          description: "Product photography ".repeat(9),
        }),
      },
      copy,
      locale
    );
    const pdf = await PDFDocument.load(bytes);
    assert.equal(pdf.getTitle(), title + " INV-001");
    assert.ok(pdf.getPageCount() > 1);
    for (const page of pdf.getPages())
      assert.deepEqual(page.getSize(), { width: 595.28, height: 841.89 });
  }
});

test("templates repeat the logo but only sign the totals page", async () => {
  const png =
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=";
  for (const template of ["modern", "classic", "minimal"]) {
    for (const kind of ["invoice", "receipt"]) {
      const bytes = await createInvoicePdf(
        {
          ...invoice,
          template,
          kind,
          logo: png,
          signature: png,
          signer: "Studio Reka",
          items: Array(50).fill(invoice.items[0]),
        },
        id,
        "id"
      );
      const pages = (await PDFDocument.load(bytes)).getPages();
      assert.ok(pages.length > 1);
      for (const [index, page] of pages.entries()) {
        const images = page.node.Resources().lookup(PDFName.of("XObject"));
        assert.equal(images.keys().length, index === pages.length - 1 ? 2 : 1);
      }
    }
  }
});
