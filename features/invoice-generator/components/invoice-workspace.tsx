"use client";

import { useState, type FormEvent } from "react";
import { Download, Plus, Receipt, RotateCcw, FileText, Trash2 } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { useI18n } from "@/lib/i18n/context";
import { ActionButton } from "@/components/ui/action-button";
import { Alert } from "@/components/ui/alert";
import { CustomSelect } from "@/components/ui/custom-select";
import { DatePicker } from "@/components/ui/date-picker";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import { Snackbar } from "@/components/ui/snackbar";
import { TextAreaField, TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { downloadBlob } from "@/lib/browser/download";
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

const currencyOptions = currencies.map((currency) => ({
  value: currency,
  label: currency,
}));

function localDate() {
  const now = new Date();
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

export function InvoiceWorkspace() {
  const { t } = useI18n();
  const c = t.invoiceGenerator;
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

  function handleReset() {
    setDraft(emptyDraft);
    setKeys(["first"]);
    setError("");
    showSnackbar(c.resetNotice, "info");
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
      showSnackbar(c.pdfDownloaded, "success");
      trackToolUsed("invoice-generator");
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : c.pdfFailed;
      setError(msg);
      showSnackbar(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="invoice-generator"
        title={c.toolTitle}
        icon={<Receipt size={24} />}
      />

      <div className={styles.toolbar}>
        <SegmentedTabs<DocumentKind>
          size="sm"
          value={draft.kind}
          options={c.documentKinds.map((d) => ({
            value: d.value as DocumentKind,
            label: d.label,
          }))}
          ariaLabel={c.docTypeAria}
          onChange={(kind) => edit("kind", kind)}
        />
        <div className={styles.toolbarGroup}>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busy}
            onClick={loadExample}
          >
            <FileText size={14} aria-hidden="true" /> {c.tryExample}
          </ActionButton>
          <ActionButton variant="danger" size="sm" disabled={busy} onClick={handleReset}>
            <RotateCcw size={14} aria-hidden="true" /> {c.reset}
          </ActionButton>
        </div>
      </div>

      <form className={styles.layout} onSubmit={download}>
        <div className={styles.leftCol}>
          <section className={styles.card} aria-labelledby="invoice-parties">
            <div className={styles.cardHeader}>
              <span className={styles.cardTitleGroup}>
                <span
                  className={`${styles.partDot} ${styles.partDotParties}`}
                  aria-hidden="true"
                />
                <h2 id="invoice-parties">{c.partiesHeading}</h2>
              </span>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.fields}>
                <TextField
                  variant="basic"
                  label={receipt ? c.receivedBy : c.from}
                  required
                  maxLength={90}
                  value={draft.seller}
                  onChange={(event) => edit("seller", event.target.value)}
                />
                <TextField
                  variant="basic"
                  label={receipt ? c.receivedFrom : c.billTo}
                  required
                  maxLength={90}
                  value={draft.customer}
                  onChange={(event) => edit("customer", event.target.value)}
                />
                <TextAreaField
                  variant="basic"
                  label={c.senderContact}
                  maxLength={320}
                  value={draft.sellerDetails}
                  onChange={(event) => edit("sellerDetails", event.target.value)}
                />
                <TextAreaField
                  variant="basic"
                  label={c.customerContact}
                  maxLength={320}
                  value={draft.customerDetails}
                  onChange={(event) => edit("customerDetails", event.target.value)}
                />
              </div>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="invoice-items">
            <div className={styles.cardHeader}>
              <span className={styles.cardTitleGroup}>
                <span
                  className={`${styles.partDot} ${styles.partDotItems}`}
                  aria-hidden="true"
                />
                <h2 id="invoice-items">{c.itemsHeading}</h2>
              </span>
              <ActionButton
                variant="secondary"
                size="sm"
                disabled={draft.items.length >= itemLimit}
                onClick={() => {
                  edit("items", [...draft.items, emptyItem]);
                  setKeys((previous) => [...previous, crypto.randomUUID()]);
                }}
              >
                <Plus size={14} aria-hidden="true" /> {c.addItem}
              </ActionButton>
            </div>

            <div className={styles.cardBody}>
              <div className={styles.items}>
                {draft.items.map((item, index) => (
                  <div className={styles.item} key={keys[index]}>
                    <TextField
                      variant="basic"
                      label={c.descriptionLabel.replace("{n}", String(index + 1))}
                      value={item.description}
                      maxLength={180}
                      required
                      onChange={(event) =>
                        editItem(index, { description: event.target.value })
                      }
                    />
                    <TextField
                      variant="basic"
                      mono
                      type="text"
                      label={c.quantity}
                      aria-label={c.quantityAria.replace("{n}", String(index + 1))}
                      inputMode="decimal"
                      value={item.quantity}
                      maxLength={13}
                      required
                      onChange={(event) =>
                        editItem(index, { quantity: event.target.value })
                      }
                    />
                    <TextField
                      variant="basic"
                      mono
                      type="text"
                      label={c.unitPrice}
                      aria-label={c.unitPriceAria.replace("{n}", String(index + 1))}
                      inputMode="decimal"
                      value={item.price}
                      maxLength={12}
                      required
                      onChange={(event) => editItem(index, { price: event.target.value })}
                    />
                    <ActionButton
                      variant="danger"
                      size="sm"
                      iconOnly
                      title={c.removeItem.replace("{n}", String(index + 1))}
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
                      <Trash2 size={14} aria-hidden="true" />
                    </ActionButton>
                  </div>
                ))}
              </div>

              <div className={styles.fields}>
                <TextField
                  variant="basic"
                  mono
                  type="text"
                  label={c.discountPercent}
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0"
                  value={draft.discount}
                  onChange={(event) => edit("discount", event.target.value)}
                />
                <TextField
                  variant="basic"
                  mono
                  type="text"
                  label={c.taxPercent}
                  inputMode="decimal"
                  maxLength={6}
                  placeholder="0"
                  value={draft.tax}
                  onChange={(event) => edit("tax", event.target.value)}
                />
              </div>
            </div>
          </section>

          <section className={styles.card} aria-labelledby="invoice-payment">
            <div className={styles.cardHeader}>
              <span className={styles.cardTitleGroup}>
                <span
                  className={`${styles.partDot} ${styles.partDotPayment}`}
                  aria-hidden="true"
                />
                <h2 id="invoice-payment">{c.paymentNotesHeading}</h2>
              </span>
            </div>
            <div className={styles.cardBody}>
              <div className={styles.fields}>
                <TextAreaField
                  variant="basic"
                  label={receipt ? c.paymentMethodRef : c.paymentDetails}
                  maxLength={500}
                  value={draft.payment}
                  onChange={(event) => edit("payment", event.target.value)}
                />
                <TextAreaField
                  variant="basic"
                  label={c.notes}
                  maxLength={500}
                  value={draft.notes}
                  onChange={(event) => edit("notes", event.target.value)}
                />
              </div>
            </div>
          </section>
        </div>

        <section
          className={`${styles.card} ${styles.summaryCard}`}
          aria-labelledby="invoice-details"
        >
          <div className={styles.cardHeader}>
            <span className={styles.cardTitleGroup}>
              <span
                className={`${styles.partDot} ${styles.partDotDoc}`}
                aria-hidden="true"
              />
              <h2 id="invoice-details">{c.documentHeading}</h2>
            </span>
          </div>

          <div className={styles.cardBody}>
            <div className={styles.fields}>
              <TextField
                variant="basic"
                mono
                label={receipt ? c.receiptNumber : c.invoiceNumber}
                required
                maxLength={60}
                value={draft.number}
                onChange={(event) => edit("number", event.target.value)}
              />
              <CustomSelect
                variant="basic"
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
          </div>
        </section>
      </form>

      <div className={styles.statusAlert}>
        {error ? (
          <Alert variant="error">{error}</Alert>
        ) : (
          <Alert variant="info">{c.localNote}</Alert>
        )}
      </div>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
