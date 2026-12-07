"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { Download, Plus, Receipt, Sparkles, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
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

const documentKinds = [
  { value: "invoice", label: "Invoice" },
  { value: "receipt", label: "Kwitansi" },
] as const;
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
          description: "Product photography",
          quantity: "2",
          price: draft.currency === "IDR" ? "350000" : "35",
        },
        {
          description: "Image editing",
          quantity: "1",
          price: draft.currency === "IDR" ? "150000" : "15",
        },
      ],
      payment: receipt
        ? "Bank transfer - REF-001"
        : "Bank transfer. Include the invoice number as the reference.",
    });
    setKeys(["first", crypto.randomUUID()]);
    setError("");
    showSnackbar("Example loaded.", "info");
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
      showSnackbar("PDF downloaded.");
      trackToolUsed("invoice-generator");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not generate the PDF.");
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
      <ToolHeader toolSlug="invoice-generator" title="Invoice & Kwitansi Generator" icon={<Receipt size={24} />} />
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <div className={styles.toolbar}>
        <SegmentedTabs<DocumentKind>
          value={draft.kind}
          options={documentKinds}
          ariaLabel="Document type"
          onChange={(kind) => edit("kind", kind)}
        />
        <ActionButton disabled={busy} onClick={loadExample}>
          <Sparkles size={15} aria-hidden="true" /> Try example
        </ActionButton>
      </div>
      <form className={styles.layout} onSubmit={download}>
        <div className={shared.stack}>
          <section className={shared.panel} aria-labelledby="invoice-parties">
            <h2 id="invoice-parties">Parties</h2>
            <div className={styles.fields}>
              {field(receipt ? "Received by" : "From", "seller", 90)}
              {field(receipt ? "Received from" : "Bill to", "customer", 90)}
              {textArea("Sender contact details", "sellerDetails")}
              {textArea("Customer contact details", "customerDetails")}
            </div>
          </section>
          <section className={shared.panel} aria-labelledby="invoice-items">
            <div className={styles.sectionHeader}>
              <h2 id="invoice-items">Items</h2>
              <ActionButton
                disabled={draft.items.length >= itemLimit}
                onClick={() => {
                  edit("items", [...draft.items, emptyItem]);
                  setKeys((previous) => [...previous, crypto.randomUUID()]);
                }}
              >
                <Plus size={15} aria-hidden="true" /> Add item
              </ActionButton>
            </div>
            <div className={styles.items}>
              {draft.items.map((item, index) => (
                <div className={styles.item} key={keys[index]}>
                  <Field label={"Description " + (index + 1)}>
                    <input
                      value={item.description}
                      maxLength={180}
                      required
                      onChange={(event) =>
                        editItem(index, { description: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Quantity">
                    <NumberInput
                      type="text"
                      aria-label={"Quantity " + (index + 1)}
                      inputMode="decimal"
                      value={item.quantity}
                      maxLength={13}
                      required
                      onChange={(event) =>
                        editItem(index, { quantity: event.target.value })
                      }
                    />
                  </Field>
                  <Field label="Unit price">
                    <NumberInput
                      type="text"
                      aria-label={"Unit price " + (index + 1)}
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
                    title={"Remove item " + (index + 1)}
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
              <Field label="Discount (%)">
                <NumberInput
                  type="text"
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0"
                  value={draft.discount}
                  onChange={(event) => edit("discount", event.target.value)}
                />
              </Field>
              <Field label="Tax (%)">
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
            <h2 id="invoice-payment">Payment & notes</h2>
            <div className={styles.fields}>
              {textArea(
                receipt ? "Payment method and reference" : "Payment details",
                "payment"
              )}
              {textArea("Notes", "notes")}
            </div>
          </section>
        </div>
        <section className={shared.panel} aria-labelledby="invoice-details">
          <h2 id="invoice-details">Document</h2>
          <div className={styles.fields}>
            {field(receipt ? "Receipt number" : "Invoice number", "number", 60)}
            <CustomSelect
              label="Currency"
              layout="stacked"
              value={draft.currency}
              options={currencyOptions}
              onChange={(value) => edit("currency", value as Currency)}
            />
            <DatePicker
              label={receipt ? "Payment date" : "Issue date"}
              value={draft.date}
              onChange={(value) => edit("date", value)}
              required
            />
            {!receipt && (
              <DatePicker
                label="Due date"
                value={draft.due}
                min={draft.date || undefined}
                onChange={(value) => edit("due", value)}
              />
            )}
          </div>
          <dl className={styles.totals}>
            <div>
              <dt>Subtotal</dt>
              <dd>{totals ? formatMoney(totals.subtotal, draft.currency) : "–"}</dd>
            </div>
            {totals && totals.discountRate > 0n && (
              <div>
                <dt>Discount</dt>
                <dd>-{formatMoney(totals.discount, draft.currency)}</dd>
              </div>
            )}
            {totals && totals.taxRate > 0n && (
              <div>
                <dt>Tax</dt>
                <dd>{formatMoney(totals.tax, draft.currency)}</dd>
              </div>
            )}
            <div className={styles.total}>
              <dt>{receipt ? "Amount received" : "Total due"}</dt>
              <dd>{totals ? formatMoney(totals.total, draft.currency) : "–"}</dd>
            </div>
          </dl>
          <ActionButton
            type="submit"
            variant="primary"
            loading={busy}
            className={styles.download}
          >
            <Download size={16} aria-hidden="true" /> Download PDF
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
