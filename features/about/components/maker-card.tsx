"use client";

import { useState } from "react";
import { Check, Code2, Copy, Download, Mail, ArrowLeft, Ticket } from "lucide-react";
import { creator } from "@/config/creator";
import { useI18n } from "@/lib/i18n/context";

type Notice = "emailCopied" | "copyUnavailable" | "vcardDownloaded";

export function MakerCard() {
  const { t } = useI18n();
  const copy = t.about.makerCard;
  const [flipped, setFlipped] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);
  async function copyEmail() {
    try {
      await navigator.clipboard.writeText(creator.email);
      setNotice("emailCopied");
    } catch {
      setNotice("copyUnavailable");
    }
  }
  function saveContact() {
    const vcard = [
      "BEGIN:VCARD",
      "VERSION:3.0",
      `FN:${creator.fullName}`,
      `N:;${creator.fullName};;;`,
      `TITLE:${creator.role}`,
      `EMAIL;TYPE=INTERNET:${creator.email}`,
      `URL:${creator.portfolio}`,
      `URL:${creator.linkedin}`,
      "END:VCARD",
      "",
    ].join("\r\n");
    const url = URL.createObjectURL(
      new Blob([vcard], { type: "text/vcard;charset=utf-8" })
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "Aldo-Marcelino.vcf";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNotice("vcardDownloaded");
  }
  return (
    <aside
      className="maker-ticket"
      aria-label={copy.cardLabel.replace("{name}", creator.name)}
    >
      <div className="ticket-topline">
        <span>
          <Ticket size={15} aria-hidden="true" /> {copy.makerPass}
        </span>
        <button
          type="button"
          className={`ticket-flip button-sweep button-sweep-green ${flipped ? "is-back" : "is-searching"}`}
          onClick={() => {
            setFlipped((current) => !current);
            setNotice(null);
          }}
          aria-label={flipped ? copy.backToProfile : copy.connect}
          title={flipped ? copy.backToProfile : copy.makeConnection}
          aria-expanded={flipped}
          aria-controls="maker-card-contact"
        >
          {flipped ? (
            <ArrowLeft size={17} aria-hidden="true" />
          ) : (
            <>
              <span className="ticket-signal" aria-hidden="true">
                <i />
                <i />
                <i />
                <i />
              </span>
              <span>{copy.connect}</span>
              <span className="ticket-signal-ping" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
      <div className={`ticket-body ${flipped ? "is-flipped" : ""}`}>
        <div className="ticket-face ticket-front" aria-hidden={flipped} inert={flipped}>
          <Code2 size={38} strokeWidth={1.25} />
          <span className="ticket-label">{copy.designedAndBuiltBy}</span>
          <strong>{creator.name}</strong>
          <p>{copy.role}</p>
          <div className="ticket-tags">
            <span>{copy.frontend}</span>
            <span>{copy.backend}</span>
            <span>{copy.product}</span>
          </div>
          <p className="ticket-intro">
            {copy.introFirstLine}
            <br />
            {copy.introSecondLine}
          </p>
        </div>
        <div
          className="ticket-face ticket-back"
          id="maker-card-contact"
          aria-hidden={!flipped}
          inert={!flipped}
        >
          <span className="ticket-label">{copy.keepInTouch}</span>
          <strong>
            <a
              href={creator.linkedin}
              target="_blank"
              rel="noopener noreferrer"
              className="ticket-contact-link"
              title={t.about.connectLinkedIn}
            >
              {copy.contactHeading}
            </a>
          </strong>
          <p>{copy.contactDescription}</p>
          <a href={`mailto:${creator.email}`} className="ticket-email">
            <Mail size={14} />
            <span>{creator.email}</span>
          </a>
          <div className="ticket-actions">
            <button
              type="button"
              className="button-sweep button-sweep-green"
              onClick={copyEmail}
            >
              {notice === "emailCopied" ? (
                <Check size={14} aria-hidden="true" />
              ) : (
                <Copy size={14} aria-hidden="true" />
              )}
              {copy.copyEmail}
            </button>
            <button
              type="button"
              className="button-sweep button-sweep-green"
              onClick={saveContact}
            >
              <Download size={14} aria-hidden="true" /> {copy.saveContact}
            </button>
          </div>
          <a
            href={creator.github}
            target="_blank"
            rel="noopener noreferrer"
            className="ticket-github"
          >
            {t.about.exploreGithub}
          </a>
          <span role="status" className="ticket-notice">
            {notice ? copy[notice] : ""}
          </span>
        </div>
      </div>
      <div className="ticket-stub">
        <div>
          <span>{copy.stubBrand}</span>
          <span>{copy.stubDescription}</span>
        </div>
        <span className="ticket-barcode" aria-hidden="true" />
      </div>
      <a
        href="https://github.com/aldomarcelino/al1-developer-tools/issues/new"
        target="_blank"
        rel="noopener noreferrer"
        className="ticket-issue"
      >
        {copy.reportIssue}
      </a>
    </aside>
  );
}
