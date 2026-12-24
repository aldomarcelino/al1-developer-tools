export const currencies = ["IDR", "USD", "EUR"] as const;
export type Currency = (typeof currencies)[number];
export type DocumentKind = "invoice" | "receipt";
export const itemLimit = 50;

export type LineItem = { description: string; quantity: string; price: string };
export const templates = ["modern", "classic", "minimal"] as const;
export type Design = {
  template?: (typeof templates)[number];
  logo?: string;
  signature?: string;
  signer?: string;
};
export type InvoiceDraft = Design & {
  kind: DocumentKind;
  currency: Currency;
  number: string;
  date: string;
  due: string;
  seller: string;
  sellerDetails: string;
  customer: string;
  customerDetails: string;
  payment: string;
  notes: string;
  discount: string;
  tax: string;
  items: LineItem[];
};

export const emptyItem: LineItem = { description: "", quantity: "1", price: "" };
export const emptyDraft: InvoiceDraft = {
  kind: "invoice",
  currency: "IDR",
  number: "",
  date: "",
  due: "",
  seller: "",
  sellerDetails: "",
  customer: "",
  customerDetails: "",
  payment: "",
  notes: "",
  discount: "",
  tax: "",
  items: [emptyItem],
};

const currencyDigits = { IDR: 0, USD: 2, EUR: 2 };

function parseDecimal(value: string, places: number, label: string) {
  const match = /^(\d{1,9})(?:[.,](\d{1,3}))?$/.exec(value.trim());
  if (!match || (match[2]?.length ?? 0) > places)
    throw new Error(
      label +
        (places
          ? " needs a number with up to " + places + " decimal places."
          : " needs a whole number.")
    );
  return BigInt(match[1] + (match[2] ?? "").padEnd(places, "0"));
}

function percent(value: string, label: string) {
  const rate = parseDecimal(value.trim() || "0", 2, label);
  if (rate > 10000n) throw new Error(label + " must be between 0 and 100%.");
  return rate;
}

export function calculateItem(item: LineItem, currency: Currency, index: number) {
  const row = "Item " + (index + 1);
  const quantity = parseDecimal(item.quantity, 3, row + " quantity");
  if (quantity === 0n) throw new Error(row + " quantity must be greater than zero.");
  const price = parseDecimal(item.price, currencyDigits[currency], row + " price");
  return { ...item, price, amount: (quantity * price + 500n) / 1000n };
}

export function validPrice(price: string, currency: Currency) {
  try {
    parseDecimal(price, currencyDigits[currency], "Price");
    return true;
  } catch {
    return false;
  }
}
export function validQuantity(quantity: string) {
  try {
    return parseDecimal(quantity, 3, "Quantity") > 0n;
  } catch {
    return false;
  }
}
export function validRate(value: string) {
  try {
    percent(value, "Rate");
    return true;
  } catch {
    return false;
  }
}

export function calculateInvoice(draft: InvoiceDraft) {
  if (!draft.items.length || draft.items.length > itemLimit)
    throw new Error("Add between 1 and " + itemLimit + " items.");
  const items = draft.items.map((item, index) =>
    calculateItem(item, draft.currency, index)
  );
  const subtotal = items.reduce((sum, item) => sum + item.amount, 0n);
  const discountRate = percent(draft.discount, "Discount");
  const taxRate = percent(draft.tax, "Tax");
  const discount = (subtotal * discountRate + 5000n) / 10000n;
  const tax = ((subtotal - discount) * taxRate + 5000n) / 10000n;
  const total = subtotal - discount + tax;
  if (subtotal > 999_999_999_999_999n || total > 999_999_999_999_999n)
    throw new Error("Reduce the document amount.");
  return { items, subtotal, discount, tax, total, discountRate, taxRate };
}

export function formatMoney(value: bigint, currency: Currency) {
  const digits = currencyDigits[currency];
  const scale = 10n ** BigInt(digits);
  const formatter = new Intl.NumberFormat(currency === "IDR" ? "id-ID" : "en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const amount = formatter
    .formatToParts(value / scale)
    .map(({ type, value: part }) =>
      type === "fraction" ? (value % scale).toString().padStart(digits, "0") : part
    )
    .join("");
  return (currency === "IDR" ? "Rp" : currency + " ") + amount;
}

export function prepareInvoice(draft: InvoiceDraft) {
  if (!draft.number.trim() || !draft.seller.trim() || !draft.customer.trim())
    throw new Error("Enter a document number and both party names.");
  if (!draft.date || (draft.kind === "invoice" && draft.due && draft.due < draft.date))
    throw new Error("Enter a document date and use a due date on or after it.");
  if (draft.items.some(({ description }) => !description.trim()))
    throw new Error("Enter a description for every item.");
  if (
    [draft.sellerDetails, draft.customerDetails].some(
      (value) => value.trim().split(/\r?\n/).length > 6
    )
  )
    throw new Error("Use up to six lines of contact details per party.");
  return calculateInvoice(draft);
}
