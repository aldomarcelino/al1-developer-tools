"use client";

import { useState, useEffect, useSyncExternalStore, type FormEvent } from "react";
import {
  Download,
  Eye,
  Copy,
  Plus,
  Receipt,
  RotateCcw,
  FileText,
  Trash2,
} from "lucide-react";
import { ModalDialog } from "@/components/ui/modal-dialog";
import { InvoiceDesign } from "./invoice-design";
import { PdfPreview } from "./pdf-preview";
import {
  addDays,
  draftKey,
  newDraft,
  readDraft,
  switchDocument,
  type EditorDraft,
} from "../lib/draft";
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
  validQuantity,
  validPrice,
  validRate,
  calculateItem,
  emptyItem,
  emptyDraft,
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

const subscribe = () => () => {};
export function InvoiceWorkspace() {
  const { t } = useI18n();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );
  return (
    <div inert={!ready} className={`workspace-page page-width ${styles.scope}`}>
      <ToolHeader
        toolSlug="invoice-generator"
        title={t.invoiceGenerator.toolTitle}
        icon={<Receipt size={24} />}
      />
      <Editor key={String(ready)} ready={ready} />
    </div>
  );
}

function Editor({ ready }: { ready: boolean }) {
  const { t, locale } = useI18n();
  const c = t.invoiceGenerator;
  const [draft, setDraft] = useState<EditorDraft>(() => {
    if (!ready) return emptyDraft;
    try {
      return readDraft();
    } catch {
      return newDraft();
    }
  });
  const [keys, setKeys] = useState<string[]>(() =>
    draft.items.map((_, index) => String(index))
  );
  const [storageError, setStorageError] = useState(false);
  const [confirm, setConfirm] = useState<"example" | "reset">();
  const [preview, setPreview] = useState<Uint8Array>();
  const [reading, setReading] = useState(false);
  const filled = Boolean(
    draft.logo ||
    draft.signature ||
    draft.other?.number ||
    draft.other?.notes ||
    draft.other?.payment ||
    draft.number ||
    draft.seller ||
    draft.customer ||
    draft.due ||
    draft.payment ||
    draft.notes ||
    draft.customerDetails ||
    draft.sellerDetails ||
    draft.tax ||
    draft.discount ||
    draft.items.length > 1 ||
    draft.items.some((item) => item.price || item.description || item.quantity !== "1")
  );
  useEffect(() => {
    if (!ready) return;
    try {
      sessionStorage.setItem(draftKey, JSON.stringify(draft));
    } catch {
      setStorageError(true);
    }
  }, [draft, ready]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();
  const receipt = draft.kind === "receipt";

  const amounts = draft.items.map((item, index) => {
    if (!validQuantity(item.quantity) || !validPrice(item.price, draft.currency))
      return null;
    return calculateItem(item, draft.currency, index).amount;
  });
  const incomplete = amounts.includes(null);
  const priceInvalid = draft.items.some(
    (item) => item.price && !validPrice(item.price, draft.currency)
  );
  const qtyInvalid = draft.items.some(
    (item) => item.quantity && !validQuantity(item.quantity)
  );
  const rateInvalid = !validRate(draft.tax) || !validRate(draft.discount);
  const badDate = !receipt && draft.due && draft.due < draft.date;
  let totals: ReturnType<typeof calculateInvoice> | undefined;
  let amountError = qtyInvalid
    ? c.badQuantity
    : priceInvalid
      ? c.badPrice
      : rateInvalid
        ? c.badRate
        : "";
  if (!amountError) {
    try {
      totals = calculateInvoice({
        ...draft,
        items: draft.items.map((item, index) =>
          amounts[index] === null ? { ...item, quantity: "1", price: "0" } : item
        ),
      });
    } catch {
      amountError = c.badTotal;
    }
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
      ...newDraft(),
      kind: draft.kind,
      currency: draft.currency,
      template: draft.template,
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
    setDraft({ ...newDraft(), kind: draft.kind });
    setKeys(["first"]);
    setError("");
    showSnackbar(c.resetNotice, "info");
  }

  async function download(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || reading) return;
    const showPreview =
      (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "preview";
    setBusy(true);
    setError("");
    dismissSnackbar();
    try {
      if (amountError) throw new Error(amountError);
      if (badDate) throw new Error(c.badDate);
      if (
        !draft.number.trim() ||
        !draft.seller.trim() ||
        !draft.customer.trim() ||
        draft.items.some((item) => !item.description.trim())
      )
        throw new Error(c.badText);
      if (
        [draft.sellerDetails, draft.customerDetails].some(
          (value) => value.trim().split(/\r?\n/).length > 6
        )
      )
        throw new Error(c.badContact);
      const { createInvoicePdf } = await import("../lib/invoice-pdf");
      const bytes = await createInvoicePdf(draft, c, locale);
      if (showPreview) setPreview(bytes);
      else savePdf(bytes);
    } catch (cause) {
      const msg = cause instanceof Error ? cause.message : c.pdfFailed;
      setError(msg);
      showSnackbar(msg, "error");
    } finally {
      setBusy(false);
    }
  }

  function savePdf(bytes: Uint8Array) {
    const number = draft.number
      .trim()
      .replace(/[^\p{L}\p{N}_-]+/gu, "-")
      .replace(/^-+|-+$/g, "");
    const name = receipt ? (locale === "id" ? "kwitansi" : "receipt") : "invoice";
    downloadBlob(
      new Blob([new Uint8Array(bytes)], { type: "application/pdf" }),
      name + (number ? "-" + number : "") + ".pdf"
    );
    showSnackbar(c.pdfDownloaded, "success");
    trackToolUsed("invoice-generator");
    setPreview(undefined);
  }

  return (
    <>
      <div className={styles.toolbar}>
        <SegmentedTabs<DocumentKind>
          size="sm"
          value={draft.kind}
          options={c.documentKinds.map((d) => ({
            value: d.value as DocumentKind,
            label: d.label,
          }))}
          ariaLabel={c.docTypeAria}
          onChange={(kind) => {
            if (kind !== draft.kind && !busy) {
              setDraft(switchDocument);
              setError("");
            }
          }}
        />
        <div className={styles.toolbarGroup}>
          <span className={styles.hint} role="status">
            {storageError ? c.draftError : c.draftSaved}
          </span>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={busy || reading}
            onClick={() => (filled ? setConfirm("example") : loadExample())}
          >
            <FileText size={14} aria-hidden="true" /> {c.tryExample}
          </ActionButton>
          <ActionButton
            variant="danger"
            size="sm"
            disabled={busy || reading}
            onClick={() => (filled ? setConfirm("reset") : handleReset())}
          >
            <RotateCcw size={14} aria-hidden="true" /> {c.reset}
          </ActionButton>
        </div>
      </div>

      <form className={styles.layout} onSubmit={download}>
        <div className={styles.leftCol}>
          {" "}
          <section className={styles.card} aria-labelledby="invoice-details">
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
                  placeholder={receipt ? "KWT-001" : "INV-001"}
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
                  locale={locale}
                  variant="basic"
                  label={receipt ? c.paymentDate : c.issueDate}
                  value={draft.date}
                  onChange={(value) => edit("date", value)}
                  required
                />
                {!receipt && (
                  <DatePicker
                    locale={locale}
                    variant="basic"
                    label={c.dueDate}
                    value={draft.due}
                    min={draft.date || undefined}
                    error={badDate ? c.badDate : undefined}
                    onChange={(value) => edit("due", value)}
                  />
                )}
              </div>

              {!receipt && draft.date && (
                <div className={styles.terms}>
                  {[7, 14, 30].map((days) => (
                    <ActionButton
                      key={days}
                      size="sm"
                      aria-label={c.terms.replace("{days}", String(days))}
                      active={draft.due === addDays(draft.date, days)}
                      onClick={() => edit("due", addDays(draft.date, days))}
                    >
                      +{c.days.replace("{days}", String(days))}
                    </ActionButton>
                  ))}
                </div>
              )}
            </div>
          </section>
          <InvoiceDesign
            design={draft}
            change={(patch) => {
              setDraft((prev) => ({ ...prev, ...patch }));
              setError("");
            }}
            disabled={busy || reading}
            setReading={setReading}
          />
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
                      aria-invalid={!!item.quantity && !validQuantity(item.quantity)}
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
                      aria-invalid={
                        !!item.price && !validPrice(item.price, draft.currency)
                      }
                      placeholder="0"
                      value={item.price}
                      maxLength={12}
                      required
                      onChange={(event) => editItem(index, { price: event.target.value })}
                    />
                    <div className={styles.rowActions}>
                      <ActionButton
                        size="sm"
                        iconOnly
                        title={c.duplicate.replace("{n}", String(index + 1))}
                        disabled={draft.items.length >= itemLimit}
                        onClick={() => {
                          edit("items", draft.items.toSpliced(index + 1, 0, { ...item }));
                          setKeys(keys.toSpliced(index + 1, 0, crypto.randomUUID()));
                        }}
                      >
                        <Copy size={14} />
                      </ActionButton>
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
                    <output className={styles.rowTotal}>
                      {c.amount} ·{" "}
                      {amounts[index] === null
                        ? "—"
                        : formatMoney(amounts[index], draft.currency)}
                    </output>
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
                  aria-invalid={!validRate(draft.discount)}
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
                  aria-invalid={!validRate(draft.tax)}
                  value={draft.tax}
                  onChange={(event) => edit("tax", event.target.value)}
                />
              </div>
              <span className={styles.hint}>{c.taxHint}</span>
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
          aria-labelledby="invoice-summary"
        >
          <div className={styles.cardHeader}>
            <h2 id="invoice-summary">{c.summary}</h2>
            <span className={styles.hint}>
              {c[draft.template ?? "modern"]} · A4 · {draft.currency}
            </span>
          </div>
          <div className={styles.cardBody}>
            <div className={styles.paper} data-template={draft.template ?? "modern"}>
              <div className={styles.headline}>
                <strong>{c.documentKinds[receipt ? 1 : 0].label}</strong>
                <span>{draft.number || "—"}</span>
              </div>
              <div className={styles.parties}>
                <div>
                  {receipt ? c.receivedBy : c.from}
                  <strong>{draft.seller || "—"}</strong>
                </div>
                <div>
                  {receipt ? c.receivedFrom : c.billTo}
                  <strong>{draft.customer || "—"}</strong>
                </div>
              </div>
              <div className={styles.lines}>
                <div>
                  <strong>
                    {c.itemsHeading} ({draft.items.length})
                  </strong>
                  <strong>{c.amount}</strong>
                </div>
                {draft.items.map((item, index) => (
                  <div key={keys[index]}>
                    <span>
                      {item.quantity || "—"} ×{" "}
                      {item.description ||
                        c.descriptionLabel.replace("{n}", String(index + 1))}
                    </span>
                    <span>
                      {amounts[index] === null
                        ? "—"
                        : formatMoney(amounts[index], draft.currency)}
                    </span>
                  </div>
                ))}
              </div>
              <dl className={styles.totals}>
                <div>
                  <dt>{c.subtotal}</dt>
                  <dd>{totals ? formatMoney(totals.subtotal, draft.currency) : "–"}</dd>
                </div>
                {totals && totals.discountRate > 0n && (
                  <div>
                    <dt>
                      {c.discount} ({draft.discount}%)
                    </dt>
                    <dd>-{formatMoney(totals.discount, draft.currency)}</dd>
                  </div>
                )}
                {totals && totals.taxRate > 0n && (
                  <div>
                    <dt>
                      {c.tax} ({draft.tax}%)
                    </dt>
                    <dd>{formatMoney(totals.tax, draft.currency)}</dd>
                  </div>
                )}
                <div className={styles.total}>
                  <dt>{receipt ? c.amountReceived : c.totalDue}</dt>
                  <dd>{totals ? formatMoney(totals.total, draft.currency) : "–"}</dd>
                </div>
              </dl>
            </div>
            {amountError ? (
              <Alert variant="error">{amountError}</Alert>
            ) : incomplete && draft.items.length > 1 ? (
              <span className={styles.hint}>{c.partial}</span>
            ) : null}
            {error && !amountError && <Alert variant="error">{error}</Alert>}
            <div className={styles.actions}>
              <ActionButton type="submit" value="preview" disabled={busy || reading}>
                <Eye size={16} />
                {c.preview}
              </ActionButton>

              <ActionButton
                type="submit"
                variant="primary"
                value="download"
                disabled={reading}
                loading={busy}
                className={styles.download}
              >
                <Download size={16} aria-hidden="true" /> {c.downloadPdf}
              </ActionButton>
            </div>
            <p className={styles.hint}>{c.localNote}</p>
          </div>
        </section>
      </form>

      <ModalDialog
        open={!!preview}
        title={c.preview}
        onClose={() => setPreview(undefined)}
        footer={
          <ActionButton variant="primary" onClick={() => preview && savePdf(preview)}>
            <Download size={16} />
            {c.downloadPdf}
          </ActionButton>
        }
      >
        {preview && <PdfPreview bytes={preview} />}
      </ModalDialog>
      <ModalDialog
        open={!!confirm}
        title={confirm === "reset" ? c.confirmReset : c.confirmExample}
        maxWidth={420}
        onClose={() => setConfirm(undefined)}
      >
        <div className={styles.toolbarGroup}>
          <ActionButton onClick={() => setConfirm(undefined)}>{c.cancel}</ActionButton>
          <ActionButton
            variant="danger"
            onClick={() => {
              if (confirm === "reset") handleReset();
              else loadExample();
              setConfirm(undefined);
            }}
          >
            {confirm === "reset" ? c.reset : c.tryExample}
          </ActionButton>
        </div>
      </ModalDialog>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </>
  );
}
