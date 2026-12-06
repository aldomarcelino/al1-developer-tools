import assert from "node:assert/strict";
import test from "node:test";
import { PDFDocument } from "pdf-lib";
import {
  calculateInvoice,
  emptyDraft,
  formatMoney,
  prepareInvoice,
  type InvoiceDraft,
} from "./invoice.ts";
import { createInvoicePdf } from "./invoice-pdf.ts";

const draft: InvoiceDraft = {
  ...emptyDraft,
  number: "INV-88",
  date: "2026-12-06",
  due: "2026-12-13",
  seller: "Café Reka",
  customer: "Toko Sinar",
  currency: "USD",
  discount: "10",
  tax: "11",
  items: [{ description: "Photography", quantity: "1,5", price: "10.01" }],
};

test("rounds money to the currency unit and computes tax after discount", () => {
  const value = calculateInvoice(draft);
  assert.equal(value.subtotal, 1502n);
  assert.equal(value.discount, 150n);
  assert.equal(value.tax, 149n);
  assert.equal(formatMoney(value.total, "USD"), "USD 15.01");
  assert.equal(formatMoney(850000n, "IDR"), "Rp850.000");
});

test("validates due dates, line items, rates and currency precision", () => {
  assert.throws(() => prepareInvoice({ ...draft, due: "2026-12-05" }), /due date/);
  assert.throws(() => prepareInvoice({ ...draft, tax: "101" }), /Tax/);
  assert.throws(() => prepareInvoice({ ...draft, currency: "IDR" }), /whole number/);
  assert.throws(
    () =>
      prepareInvoice({
        ...draft,
        items: [{ description: "", quantity: "1", price: "1" }],
      }),
    /description/
  );
  assert.doesNotThrow(() =>
    prepareInvoice({ ...draft, kind: "receipt", due: "2026-12-05" })
  );
});

test("generates an A4 receipt and paginates long invoices", async () => {
  const receipt = await PDFDocument.load(
    await createInvoicePdf({ ...draft, kind: "receipt" })
  );
  assert.equal(receipt.getPageCount(), 1);
  assert.equal(receipt.getTitle(), "Kwitansi INV-88");
  const invoice = await PDFDocument.load(
    await createInvoicePdf({
      ...draft,
      items: Array.from({ length: 50 }, () => draft.items[0]),
    })
  );
  assert.ok(invoice.getPageCount() > 1);
  assert.ok(invoice.getPages().every((page) => page.getWidth() === 595.28));
});
