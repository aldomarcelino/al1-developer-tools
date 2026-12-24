import {
  currencies,
  templates,
  emptyDraft,
  emptyItem,
  itemLimit,
  type InvoiceDraft,
} from "./invoice";

export const draftKey = "ramupod:invoice:v1";

type DocumentFields = Pick<InvoiceDraft, "number" | "date" | "payment" | "notes">;
export type EditorDraft = InvoiceDraft & { other?: DocumentFields };

export function switchDocument(draft: EditorDraft): EditorDraft {
  const { number, date, payment, notes } = draft;
  const next = draft.other;
  return {
    ...draft,
    kind: draft.kind === "invoice" ? "receipt" : "invoice",
    number: next?.number ?? "",
    date: next?.date ?? newDraft().date,
    payment: next?.payment ?? "",
    notes: next?.notes ?? "",
    other: { number, date, payment, notes },
  };
}

export function newDraft(): EditorDraft {
  const now = new Date();
  now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
  return { ...emptyDraft, date: now.toISOString().slice(0, 10) };
}

export function readDraft(): EditorDraft {
  const draft = JSON.parse(sessionStorage.getItem(draftKey) ?? "null");
  if (
    !draft ||
    !["invoice", "receipt"].includes(draft.kind) ||
    !currencies.includes(draft.currency) ||
    !Object.keys(emptyDraft).every(
      (key) => key === "items" || typeof draft[key] === "string"
    ) ||
    (draft.other !== undefined &&
      (!draft.other ||
        !["number", "date", "payment", "notes"].every(
          (key) => typeof draft.other[key] === "string"
        ))) ||
    !Array.isArray(draft.items) ||
    !draft.items.length ||
    draft.items.length > itemLimit ||
    !draft.items.every(
      (item: Record<string, unknown>) =>
        item && Object.keys(emptyItem).every((key) => typeof item[key] === "string")
    )
  )
    return newDraft();
  if (!templates.includes(draft.template)) delete draft.template;
  for (const key of ["logo", "signature"]) {
    const image = draft[key];
    if (
      typeof image !== "string" ||
      image.length > 1_200_000 ||
      !/^data:image\/png;base64,[a-zA-Z0-9+/]+=*$/.test(image)
    )
      delete draft[key];
  }
  if (typeof draft.signer !== "string" || draft.signer.length > 60 || !draft.signature)
    delete draft.signer;
  return draft;
}

export function addDays(value: string, days: number) {
  const date = new Date(value + "T00:00:00Z");
  date.setUTCDate(date.getUTCDate() + days);
  return Number.isFinite(date.getTime()) && date.getUTCFullYear() <= 9999
    ? date.toISOString().slice(0, 10)
    : "";
}
