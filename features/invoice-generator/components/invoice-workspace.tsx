"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Download, Plus, Receipt, Sparkles, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { NumberInput } from "@/components/ui/number-input";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
import shared from "@/styles/shared/toolkit.module.css";
import {
  calculateInvoice,
  currencies,
  emptyDraft,
  emptyItem,
  formatMoney,
  itemLimit,
  type Currency,
  type DocumentKind,
  type InvoiceDraft,
  type LineItem,
} from "../lib/invoice";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    toolTitle: "Invoice & Receipt Generator",
    docTypeAria: "Document type",
    documentKinds: [
      { value: "invoice", label: "Invoice" },
      { value: "receipt", label: "Receipt" },
    ] as const,
    tryExample: "Try example",
    exampleLoaded: "Example loaded.",
    exampleItems: ["Product photography", "Image editing"] as const,
    examplePaymentReceipt: "Bank transfer - REF-001",
    examplePaymentInvoice: "Bank transfer. Include the invoice number as the reference.",
    pdfDownloaded: "PDF downloaded.",
    pdfFailed: "Could not generate the PDF.",
    partiesHeading: "Parties",
    receivedBy: "Received by",
    from: "From",
    receivedFrom: "Received from",
    billTo: "Bill to",
    senderContact: "Sender contact details",
    customerContact: "Customer contact details",
    itemsHeading: "Items",
    addItem: "Add item",
    descriptionLabel: (n: number) => `Description ${n}`,
    quantity: "Quantity",
    quantityAria: (n: number) => `Quantity ${n}`,
    unitPrice: "Unit price",
    unitPriceAria: (n: number) => `Unit price ${n}`,
    removeItem: (n: number) => `Remove item ${n}`,
    discountPercent: "Discount (%)",
    taxPercent: "Tax (%)",
    paymentNotesHeading: "Payment & notes",
    paymentMethodRef: "Payment method and reference",
    paymentDetails: "Payment details",
    notes: "Notes",
    documentHeading: "Document",
    receiptNumber: "Receipt number",
    invoiceNumber: "Invoice number",
    currency: "Currency",
    paymentDate: "Payment date",
    issueDate: "Issue date",
    dueDate: "Due date",
    subtotal: "Subtotal",
    discount: "Discount",
    tax: "Tax",
    amountReceived: "Amount received",
    totalDue: "Total due",
    downloadPdf: "Download PDF",
  },
  id: {
    toolTitle: "Generator Invoice & Kwitansi",
    docTypeAria: "Jenis dokumen",
    documentKinds: [
      { value: "invoice", label: "Invoice" },
      { value: "receipt", label: "Kwitansi" },
    ] as const,
    tryExample: "Coba contoh",
    exampleLoaded: "Contoh berhasil dimuat.",
    exampleItems: ["Fotografi produk", "Penyuntingan gambar"] as const,
    examplePaymentReceipt: "Transfer bank - REF-001",
    examplePaymentInvoice: "Transfer bank. Cantumkan nomor invoice sebagai referensi.",
    pdfDownloaded: "PDF berhasil diunduh.",
    pdfFailed: "Gagal membuat PDF.",
    partiesHeading: "Pihak Terkait",
    receivedBy: "Diterima oleh",
    from: "Dari",
    receivedFrom: "Diterima dari",
    billTo: "Ditagihkan kepada",
    senderContact: "Detail kontak pengirim",
    customerContact: "Detail kontak pelanggan",
    itemsHeading: "Daftar Item",
    addItem: "Tambah item",
    descriptionLabel: (n: number) => `Deskripsi ${n}`,
    quantity: "Jumlah",
    quantityAria: (n: number) => `Jumlah ${n}`,
    unitPrice: "Harga satuan",
    unitPriceAria: (n: number) => `Harga satuan ${n}`,
    removeItem: (n: number) => `Hapus item ${n}`,
    discountPercent: "Diskon (%)",
    taxPercent: "Pajak (%)",
    paymentNotesHeading: "Pembayaran & catatan",
    paymentMethodRef: "Metode dan referensi pembayaran",
    paymentDetails: "Detail pembayaran",
    notes: "Catatan",
    documentHeading: "Dokumen",
    receiptNumber: "Nomor kwitansi",
    invoiceNumber: "Nomor invoice",
    currency: "Mata uang",
    paymentDate: "Tanggal pembayaran",
    issueDate: "Tanggal terbit",
    dueDate: "Jatuh tempo",
    subtotal: "Subtotal",
    discount: "Diskon",
    tax: "Pajak",
    amountReceived: "Jumlah diterima",
    totalDue: "Total tagihan",
    downloadPdf: "Unduh PDF",
  },
} as const;

const currencyOptions = currencies.map((currency) => ({
  value: currency,
  label: currency,
}));

function Field({ children, label }: { children: ReactNode; label: string }) {
  return (
    <label className={shared.field}>
      {label}
      {children}
    </label>
  );
}

function localDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function InvoiceWorkspace() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];
  const [draft, setDraft] = useState<InvoiceDraft>(emptyDraft);
  const [keys, setKeys] = useState<string[]>(["first"]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const receipt = draft.kind === "receipt";
  let totals: ReturnType<typeof calculateInvoice> | undefined;
  try {
    totals = calculateInvoice(draft);
  } catch {
    // Incomplete fields are normal until export is requested.
  }

  function edit<K extends keyof InvoiceDraft>(key: K, value: InvoiceDraft[K]) {
    setDraft((previous) => ({ ...previous, [key]: value }));
    setError("");
    dismissSnackbar();
  }

  function editItem(index: number, patch: Partial<LineItem>) {
    edit(
      "items",
      draft.items.map((item, position) =>
        position === index ? { ...item, ...patch } : item
      )
    );
  }

  function loadExample() {
    setDraft({
      ...emptyDraft,
      kind: draft.kind,
      currency: draft.currency,
      date: localDate(),
      number: receipt ? "KWT-001" : "INV-001",
      seller: "Studio Reka",
      sellerDetails: "Bandung, Indonesia\nhello@example.com",
      customer: "Toko Sinar",
      items: [
        {
          description: c.exampleItems[0],
          quantity: "2",
          price: draft.currency === "IDR" ? "350000" : "35",
        },
        {
          description: c.exampleItems[1],
          quantity: "1",
          price: draft.currency === "IDR" ? "150000" : "15",
        },
      ],
      payment: receipt ? c.examplePaymentReceipt : c.examplePaymentInvoice,
    });
    setKeys(["first", crypto.randomUUID()]);
    setError("");
    showSnackbar(c.exampleLoaded, "info");
  }

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    dismissSnackbar();
    try {
      const { createInvoicePdf } = await import("../lib/invoice-pdf");
      const bytes = await createInvoicePdf(draft);
      const number = draft.number
        .trim()
        .replace(/[^\p{L}\p{N}_-]+/gu, "-")
        .replace(/^-+|-+$/g, "");
      const name = receipt ? "kwitansi" : "invoice";
      downloadBlob(
        new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
        name + (number ? "-" + number : "") + ".pdf"
      );
      showSnackbar(c.pdfDownloaded);
      trackToolUsed("invoice-generator");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : c.pdfFailed);
    } finally {
      setBusy(false);
    }
  }

  function field(
    label: string,
    key: "number" | "seller" | "customer",
    maxLength: number
  ) {
    return (
      <Field label={label}>
        <input
          required
          maxLength={maxLength}
          value={draft[key]}
          onChange={(event) => edit(key, event.target.value)}
        />
      </Field>
    );
  }

  function textArea(
    label: string,
    key: "sellerDetails" | "customerDetails" | "payment" | "notes"
  ) {
    return (
      <Field label={label}>
        <textarea
          value={draft[key]}
          maxLength={key.endsWith("Details") ? 320 : 500}
          onChange={(event) => edit(key, event.target.value)}
        />
      </Field>
    );
  }

  return (
    <div className={"workspace-page page-width " + shared.toolkit}>
      <ToolHeader toolSlug="invoice-generator" title={c.toolTitle} icon={<Receipt size={24} />} />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <div className={styles.toolbar}>
        <SegmentedTabs<DocumentKind>
          value={draft.kind}
          options={c.documentKinds}
          ariaLabel={c.docTypeAria}
          onChange={(kind) => edit("kind", kind)}
        />
        <ActionButton disabled={busy} onClick={loadExample}>
          <Sparkles size={15} aria-hidden="true" /> {c.tryExample}
        </ActionButton>
      </div>
      <form className={styles.layout} onSubmit={download}>
        <div className={shared.stack}>
          <section className={shared.panel} aria-labelledby="invoice-parties">
            <h2 id="invoice-parties">{c.partiesHeading}</h2>
            <div className={styles.fields}>
              {field(receipt ? c.receivedBy : c.from, "seller", 90)}
              {field(receipt ? c.receivedFrom : c.billTo, "customer", 90)}
              {textArea(c.senderContact, "sellerDetails")}
              {textArea(c.customerContact, "customerDetails")}
            </div>
          </section>
          <section className={shared.panel} aria-labelledby="invoice-items">
            <div className={styles.sectionHeader}>
              <h2 id="invoice-items">{c.itemsHeading}</h2>
              <ActionButton
                disabled={draft.items.length >= itemLimit}
                onClick={() => {
                  edit("items", [...draft.items, emptyItem]);
                  setKeys((previous) => [...previous, crypto.randomUUID()]);
                }}
              >
                <Plus size={15} aria-hidden="true" /> {c.addItem}
              </ActionButton>
            </div>
            <div className={styles.items}>
              {draft.items.map((item, index) => (
                <div className={styles.item} key={keys[index]}>
                  <Field label={c.descriptionLabel(index + 1)}>
                    <input
                      value={item.description}
                      maxLength={180}
                      required
                      onChange={(event) =>
                        editItem(index, { description: event.target.value })
                      }
                    />
                  </Field>
                  <Field label={c.quantity}>
                    <NumberInput
                      type="text"
                      aria-label={c.quantityAria(index + 1)}
                      inputMode="decimal"
                      value={item.quantity}
                      maxLength={13}
                      required
                      onChange={(event) =>
                        editItem(index, { quantity: event.target.value })
                      }
                    />
                  </Field>
                  <Field label={c.unitPrice}>
                    <NumberInput
                      type="text"
                      aria-label={c.unitPriceAria(index + 1)}
                      inputMode="decimal"
                      value={item.price}
                      maxLength={12}
                      required
                      onChange={(event) => editItem(index, { price: event.target.value })}
                    />
                  </Field>
                  <ActionButton
                    variant="ghost"
                    iconOnly
                    title={c.removeItem(index + 1)}
                    disabled={draft.items.length === 1}
                    onClick={() => {
                      edit(
                        "items",
                        draft.items.filter((_, position) => position !== index)
                      );
                      setKeys((previous) =>
                        previous.filter((_, position) => position !== index)
                      );
                    }}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </ActionButton>
                </div>
              ))}
            </div>
            <div className={styles.fields}>
              <Field label={c.discountPercent}>
                <NumberInput
                  type="text"
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0"
                  value={draft.discount}
                  onChange={(event) => edit("discount", event.target.value)}
                />
              </Field>
              <Field label={c.taxPercent}>
                <NumberInput
                  type="text"
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0"
                  value={draft.tax}
                  onChange={(event) => edit("tax", event.target.value)}
                />
              </Field>
            </div>
          </section>
          <section className={shared.panel} aria-labelledby="invoice-payment">
            <h2 id="invoice-payment">{c.paymentNotesHeading}</h2>
            <div className={styles.fields}>
              {textArea(
                receipt ? c.paymentMethodRef : c.paymentDetails,
                "payment"
              )}
              {textArea(c.notes, "notes")}
            </div>
          </section>
        </div>
        <section className={shared.panel} aria-labelledby="invoice-details">
          <h2 id="invoice-details">{c.documentHeading}</h2>
          <div className={styles.fields}>
            {field(receipt ? c.receiptNumber : c.invoiceNumber, "number", 60)}
            <CustomSelect
              label={c.currency}
              layout="stacked"
              value={draft.currency}
              options={currencyOptions}
              onChange={(value) => edit("currency", value as Currency)}
            />
            <DatePicker
              label={receipt ? c.paymentDate : c.issueDate}
              value={draft.date}
              onChange={(value) => edit("date", value)}
              required
            />
            {!receipt && (
              <DatePicker
                label={c.dueDate}
                value={draft.due}
                min={draft.date || undefined}
                onChange={(value) => edit("due", value)}
              />
            )}
          </div>
          <dl className={styles.totals}>
            <div>
              <dt>{c.subtotal}</dt>
              <dd>{totals ? formatMoney(totals.subtotal, draft.currency) : "–"}</dd>
            </div>
            {totals && totals.discountRate > 0n && (
              <div>
                <dt>{c.discount}</dt>
                <dd>-{formatMoney(totals.discount, draft.currency)}</dd>
              </div>
            )}
            {totals && totals.taxRate > 0n && (
              <div>
                <dt>{c.tax}</dt>
                <dd>{formatMoney(totals.tax, draft.currency)}</dd>
              </div>
            )}
            <div className={styles.total}>
              <dt>{receipt ? c.amountReceived : c.totalDue}</dt>
              <dd>{totals ? formatMoney(totals.total, draft.currency) : "–"}</dd>
            </div>
          </dl>
          <ActionButton
            type="submit"
            variant="primary"
            loading={busy}
            className={styles.download}
          >
            <Download size={16} aria-hidden="true" /> {c.downloadPdf}
          </ActionButton>
          {error && (
            <p className={shared.error} role="alert">
              {error}
            </p>
          )}
        </section>
      </form>
    </div>
  );
}
