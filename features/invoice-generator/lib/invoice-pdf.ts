import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import { formatMoney, prepareInvoice, type InvoiceDraft } from "./invoice.ts";

const width = 595.28;
const height = 841.89;
const left = 44;
const right = width - left;
const ink = rgb(0.1, 0.1, 0.08);
const muted = rgb(0.32, 0.34, 0.3);
const rule = rgb(0.86, 0.87, 0.83);
const lime = rgb(0.94, 0.96, 0.69);

function wrap(text: string, font: PDFFont, size: number, maxWidth: number) {
  const lines: string[] = [];
  for (const paragraph of text.trim().split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.trim().split(/\s+/)) {
      const next = line ? line + " " + word : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        line = next;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const character of word) {
        if (line && font.widthOfTextAtSize(line + character, size) > maxWidth) {
          lines.push(line);
          line = "";
        }
        line += character;
      }
    }
    lines.push(line);
  }
  return lines;
}

export async function createInvoicePdf(draft: InvoiceDraft) {
  const totals = prepareInvoice(draft);
  const pdf = await PDFDocument.create();
  const [regular, bold] = await Promise.all([
    pdf.embedFont(StandardFonts.Helvetica),
    pdf.embedFont(StandardFonts.HelveticaBold),
  ]);
  const allowedCharacters = new Set(regular.getCharacterSet());
  for (const value of [
    draft.number,
    draft.seller,
    draft.customer,
    draft.sellerDetails,
    draft.customerDetails,
    draft.payment,
    draft.notes,
    ...draft.items.map(({ description }) => description),
  ]) {
    if (
      [...value].some(
        (character) =>
          !/^\s$/.test(character) && !allowedCharacters.has(character.codePointAt(0)!)
      )
    )
      throw new Error(
        "PDF export supports Indonesian and English text and common Latin accents. Remove unsupported symbols or characters."
      );
  }
  const receipt = draft.kind === "receipt";
  const title = receipt ? "Kwitansi" : "Invoice";
  pdf.setTitle(title + " " + draft.number.trim());
  const money = (amount: bigint) => formatMoney(amount, draft.currency);

  let page: PDFPage;
  let y = 0;
  function text(
    value: string,
    x: number,
    baseline: number,
    size = 10,
    font = regular,
    color = ink
  ) {
    if (value) page.drawText(value, { x, y: baseline, size, font, color });
  }
  function endText(
    value: string,
    x: number,
    baseline: number,
    size = 10,
    font = regular
  ) {
    text(value, x - font.widthOfTextAtSize(value, size), baseline, size, font);
  }
  function line(at: number) {
    page.drawLine({
      start: { x: left, y: at },
      end: { x: right, y: at },
      thickness: 0.65,
      color: rule,
    });
  }
  function newPage(first: boolean) {
    page = pdf.addPage([width, height]);
    y = height - 57;
    text(title, left, y, first ? 32 : 20, bold);
    y -= first ? 28 : 20;
    for (const value of wrap(draft.number, regular, 11, right - left)) {
      text(value, left, y, 11, regular, muted);
      y -= 14;
    }
    if (first) {
      text((receipt ? "Payment date: " : "Issue date: ") + draft.date, left, y - 2);
      if (!receipt && draft.due) endText("Due: " + draft.due, right, y - 2);
      y -= 18;
    }
    line(y);
    y -= 28;
  }
  function ensure(space: number) {
    if (y - space >= 54) return false;
    newPage(false);
    return true;
  }
  function party(label: string, name: string, details: string, x: number) {
    text(label, x, y, 9, bold, muted);
    let row = y - 16;
    for (const value of wrap(name, bold, 12, 230)) {
      text(value, x, row, 12, bold);
      row -= 15;
    }
    if (details.trim()) {
      for (const value of wrap(details, regular, 10, 230)) {
        text(value, x, row);
        row -= 14;
      }
    }
    return row;
  }
  function tableHeader() {
    page.drawRectangle({
      x: left,
      y: y - 7,
      width: right - left,
      height: 25,
      color: lime,
    });
    text("Description", left + 8, y + 2, 9, bold);
    endText("Qty", 343, y + 2, 9, bold);
    endText("Unit price", 441, y + 2, 9, bold);
    endText("Amount", right - 8, y + 2, 9, bold);
    y -= 23;
  }
  function detail(label: string, value: string) {
    if (!value.trim()) return;
    const lines = wrap(value, regular, 10, right - left);
    ensure(46);
    text(label, left, y, 10, bold);
    y -= 16;
    for (const part of lines) {
      if (ensure(28)) {
        text(label + " (continued)", left, y, 10, bold);
        y -= 16;
      }
      text(part, left, y);
      y -= 14;
    }
    y -= 15;
  }

  newPage(true);
  const sellerY = party(
    receipt ? "RECEIVED BY" : "FROM",
    draft.seller,
    draft.sellerDetails,
    left
  );
  const customerY = party(
    receipt ? "RECEIVED FROM" : "BILL TO",
    draft.customer,
    draft.customerDetails,
    315
  );
  y = Math.min(sellerY, customerY) - 24;
  ensure(62);
  tableHeader();

  for (const item of totals.items) {
    const description = wrap(item.description, regular, 10, 238);
    const rowHeight = Math.max(29, description.length * 13 + 13);
    if (ensure(rowHeight + 22)) tableHeader();
    description.forEach((part, index) => text(part, left + 8, y - index * 13));
    endText(item.quantity.trim(), 343, y, 9);
    endText(money(item.price), 441, y, 9);
    endText(money(item.amount), right - 8, y, 9);
    line(y - rowHeight + 11);
    y -= rowHeight;
  }

  const totalsRows: [string, bigint][] = [["Subtotal", totals.subtotal]];
  if (totals.discountRate) totalsRows.push(["Discount", totals.discount]);
  if (totals.taxRate) totalsRows.push(["Tax", totals.tax]);
  ensure(totalsRows.length * 18 + 66);
  y -= 6;
  for (const [label, value] of totalsRows) {
    text(label, right - 215, y, 10, regular, muted);
    endText((label === "Discount" ? "-" : "") + money(value), right - 8, y);
    y -= 18;
  }
  y -= 12;
  page!.drawRectangle({ x: right - 223, y: y - 11, width: 223, height: 30, color: lime });
  text(receipt ? "Amount received" : "Total due", right - 215, y, 11, bold);
  endText(money(totals.total), right - 8, y, 12, bold);
  y -= 47;
  detail(receipt ? "Payment method & reference" : "Payment details", draft.payment);
  detail("Notes", draft.notes);

  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    page = current;
    line(40);
    endText(String(index + 1) + " / " + pages.length, right, 26, 8);
  });

  return pdf.save();
}
