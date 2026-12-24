import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import type invoiceCopy from "../../../lib/i18n/dictionaries/en/namespaces/invoiceGenerator.json";
import { formatMoney, prepareInvoice, type InvoiceDraft } from "./invoice.ts";

const width = 595.28;
const height = 841.89;
const left = 44;
const right = width - left;
const ink = rgb(0.1, 0.1, 0.08);
const muted = rgb(0.32, 0.34, 0.3);
const rule = rgb(0.86, 0.87, 0.83);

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

export async function createInvoicePdf(
  draft: InvoiceDraft,
  c: typeof invoiceCopy,
  locale: "id" | "en"
) {
  const totals = prepareInvoice(draft);
  const pdf = await PDFDocument.create();
  const classic = draft.template === "classic";
  const minimal = draft.template === "minimal";
  const accent = classic
    ? rgb(0.48, 0.32, 0.13)
    : minimal
      ? rgb(0.12, 0.27, 0.65)
      : rgb(0.05, 0.29, 0.23);
  const tint = classic
    ? rgb(0.97, 0.94, 0.88)
    : minimal
      ? rgb(0.92, 0.95, 1)
      : rgb(0.92, 0.97, 0.78);
  const logo = draft.logo ? await pdf.embedPng(draft.logo) : undefined;
  const signature = draft.signature ? await pdf.embedPng(draft.signature) : undefined;
  const [regular, bold] = await Promise.all([
    pdf.embedFont(classic ? StandardFonts.TimesRoman : StandardFonts.Helvetica),
    pdf.embedFont(classic ? StandardFonts.TimesRomanBold : StandardFonts.HelveticaBold),
  ]);
  const allowedCharacters = new Set(regular.getCharacterSet());
  for (const value of [
    draft.number,
    draft.signer ?? "",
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
      throw new Error(c.unsupported);
  }
  const date = (value: string) =>
    new Intl.DateTimeFormat(locale, {
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    }).format(new Date(value + "T00:00:00Z"));
  const receipt = draft.kind === "receipt";
  const title = c.documentKinds[receipt ? 1 : 0].label;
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
    font = regular,
    color = ink
  ) {
    text(value, x - font.widthOfTextAtSize(value, size), baseline, size, font, color);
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
    const top = height - 36;
    const size = first ? 28 : 20;
    const titleWidth = bold.widthOfTextAtSize(title, size);
    if (!minimal) {
      page.drawRectangle({
        x: left,
        y: height - 24,
        width: right - left,
        height: classic ? 1 : 4,
        color: accent,
      });
      if (classic)
        page.drawRectangle({
          x: left,
          y: height - 27,
          width: right - left,
          height: 0.5,
          color: accent,
        });
    }
    const logoLeft = classic || minimal;
    if (logo) {
      const box = logo.scaleToFit(124, first ? 48 : 36);
      page.drawImage(logo, {
        x: logoLeft ? left : right - box.width,
        y: top - box.height,
        ...box,
      });
    }
    const alignRight = minimal && logo;
    const titleX = classic
      ? (width - titleWidth) / 2
      : alignRight
        ? right - titleWidth
        : left + (minimal ? 12 : 0);
    y = top - size + 4;
    if (minimal && !logo)
      page.drawRectangle({ x: left, y: y - 4, width: 4, height: size, color: accent });
    text(title, titleX, y, size, bold, accent);
    if (!logo) endText(draft.currency, right, y, 10, bold, muted);
    y -= 19;
    const reference = draft.number.trim() + (logo ? "  /  " + draft.currency : "");
    const maxWidth = logo
      ? classic
        ? right - left - 260
        : right - left - 142
      : right - left;
    for (const value of wrap(reference, regular, 10, maxWidth)) {
      const refWidth = regular.widthOfTextAtSize(value, 10);
      const refX = classic
        ? (width - refWidth) / 2
        : alignRight
          ? right - refWidth
          : titleX;
      text(value, refX, y, 10, regular, muted);
      y -= 14;
    }
    if (logo) y = Math.min(y, top - (first ? 62 : 50));
    if (first) {
      text(
        (receipt ? c.paymentDate : c.issueDate) + "  " + date(draft.date),
        left,
        y - 2
      );
      if (!receipt && draft.due)
        endText(c.dueDate + "  " + date(draft.due), right, y - 2);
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
    if (minimal) {
      page.drawRectangle({
        x: left,
        y: y - 7,
        width: right - left,
        height: 1,
        color: accent,
      });
    } else {
      page.drawRectangle({
        x: left,
        y: y - 7,
        width: right - left,
        height: 25,
        color: classic ? tint : accent,
      });
    }
    const labelColor = classic || minimal ? accent : rgb(1, 1, 1);
    text(c.description, left + 8, y + 2, 9, bold, labelColor);
    endText(c.quantity, 343, y + 2, 9, bold, labelColor);
    endText(c.unitPrice, 441, y + 2, 9, bold, labelColor);
    endText(c.amount, right - 8, y + 2, 9, bold, labelColor);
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
        text(label + " (" + c.continued + ")", left, y, 10, bold);
        y -= 16;
      }
      text(part, left, y);
      y -= 14;
    }
    y -= 15;
  }

  newPage(true);
  const sellerY = party(
    (receipt ? c.receivedBy : c.from).toUpperCase(),
    draft.seller,
    draft.sellerDetails,
    left
  );
  const customerY = party(
    (receipt ? c.receivedFrom : c.billTo).toUpperCase(),
    draft.customer,
    draft.customerDetails,
    315
  );
  y = Math.min(sellerY, customerY) - 24;
  ensure(62);
  tableHeader();

  for (const item of totals.items) {
    const description = wrap(item.description, regular, 10, 218);
    const rowHeight = Math.max(29, description.length * 13 + 13);
    if (ensure(rowHeight + 22)) tableHeader();
    description.forEach((part, index) => text(part, left + 8, y - index * 13));
    endText(item.quantity.trim(), 343, y, 9);
    endText(money(item.price), 441, y, 9);
    endText(money(item.amount), right - 8, y, 9);
    line(y - rowHeight + 11);
    y -= rowHeight;
  }

  const totalsRows: [string, bigint][] = [[c.subtotal, totals.subtotal]];
  if (totals.discountRate)
    totalsRows.push([c.discount + " (" + draft.discount.trim() + "%)", -totals.discount]);
  if (totals.taxRate)
    totalsRows.push([c.tax + " (" + draft.tax.trim() + "%)", totals.tax]);
  const signer =
    signature && draft.signer?.trim() ? wrap(draft.signer, bold, 10, 200) : [];
  const signatureHeight = signature ? 100 + signer.length * 13 : 0;
  const totalsHeight = totalsRows.length * 18 + 65;
  ensure(Math.max(totalsHeight, signatureHeight));
  const blockTop = y;
  if (signature) {
    const box = signature.scaleToFit(166, 48);
    text(c.signedBy, left, blockTop - 7, 9, bold, muted);
    page!.drawImage(signature, {
      x: left + (166 - box.width) / 2,
      y: blockTop - 62 + (48 - box.height) / 2,
      ...box,
    });
    page!.drawLine({
      start: { x: left, y: blockTop - 67 },
      end: { x: left + 166, y: blockTop - 67 },
      thickness: 0.75,
      color: rule,
    });
    signer.forEach((part, index) =>
      text(part, left, blockTop - 81 - index * 13, 10, bold)
    );
  }
  y -= 6;
  for (const [label, value] of totalsRows) {
    text(label, right - 265, y, 10, regular, muted);
    endText(value < 0n ? "-" + money(-value) : money(value), right - 8, y);
    y -= 18;
  }
  y -= 12;
  page!.drawRectangle({ x: right - 273, y: y - 11, width: 273, height: 30, color: tint });
  text(receipt ? c.amountReceived : c.totalDue, right - 265, y, 11, bold);
  endText(money(totals.total), right - 8, y, 12, bold);
  y = blockTop - Math.max(totalsHeight, signatureHeight);
  detail(receipt ? c.paymentMethodRef : c.paymentDetails, draft.payment);
  detail(c.notes, draft.notes);

  const pages = pdf.getPages();
  pages.forEach((current, index) => {
    page = current;
    line(40);
    endText(String(index + 1) + " / " + pages.length, right, 26, 8);
  });

  return pdf.save();
}
