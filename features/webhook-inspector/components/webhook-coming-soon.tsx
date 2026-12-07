"use client";

import styles from "../styles.module.css";
import { useI18n } from "@/lib/i18n/context";
import { ToolHeader } from "@/components/cummon/tool-header";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpRight,
  ArrowRight,
  Check,
  ChevronRight,
  Code2,
  Radio,
  RotateCcw,
  ShieldCheck,
  Webhook,
} from "lucide-react";

const samples = [
  {
    method: "POST",
    event: "order.created",
    time: "12:04:32",
    body: {
      event: "order.created",
      data: { id: "order_example", total: 2490, currency: "USD" },
    },
  },
  {
    method: "POST",
    event: "payment.received",
    time: "12:04:28",
    body: {
      event: "payment.received",
      data: { id: "payment_example", status: "completed" },
    },
  },
  {
    method: "PUT",
    event: "customer.updated",
    time: "12:03:51",
    body: {
      event: "customer.updated",
      data: { id: "customer_example", preferences: { email: false } },
    },
  },
];
export function WebhookComingSoon() {
  const { t } = useI18n();
  const copy = t.webhookPreview;
  const capabilities = [
    { icon: Radio, title: copy.captureTitle, text: copy.captureText },
    { icon: Code2, title: copy.inspectTitle, text: copy.inspectText },
    { icon: RotateCcw, title: copy.replayTitle, text: copy.replayText },
  ];
  const [selected, setSelected] = useState(0);
  const sample = samples[selected];
  return (
    <div className={`webhook-page workspace-page page-width ${styles.scope}`}>
      <section className="webhook-intro" aria-label={copy.previewLabel}>
        <div className="webhook-intro-copy">
          <span className="webhook-status">
            <span /> {copy.inDevelopment}
          </span>
          <ToolHeader title={copy.title} icon={<Webhook size={24} />} />
          <p>{copy.intro}</p>
          <div className="webhook-intro-actions">
            <Link href="/tools/curl-to-code" className="button primary">
              {copy.tryCurl} <ArrowUpRight size={17} />
            </Link>
            <a href="#workspace-preview" className="text-button">
              {copy.explore} <ArrowRight size={16} />
            </a>
          </div>
          <div className="webhook-honesty">
            <ShieldCheck size={17} />
            <span>
              {copy.sampleOnly}
              <br />
              {copy.notCollecting}
            </span>
          </div>
        </div>
        <div className="webhook-orbit" aria-hidden="true">
          <div className="webhook-orbit-ring" />
          <div className="webhook-orbit-ring inner" />
          <span className="orbit-label incoming">{copy.requestIn}</span>
          <span className="orbit-label outgoing">{copy.clarityOut}</span>
          <div className="webhook-orbit-core">
            <Webhook size={64} strokeWidth={1.25} />
          </div>
          <span className="orbit-dot first" />
          <span className="orbit-dot second" />
        </div>
      </section>
      <section
        className="webhook-demo"
        id="workspace-preview"
        aria-labelledby="preview-title"
      >
        <div className="webhook-demo-heading">
          <div>
            <span className="webhook-eyebrow">{copy.inside}</span>
            <h2 id="preview-title">{copy.demoTitle}</h2>
          </div>
          <span className="webhook-sample-badge">{copy.sampleBadge}</span>
        </div>
        <div className="webhook-console">
          <div className="webhook-console-bar">
            <span>
              <Webhook size={17} /> {copy.title}
            </span>
            <span className="webhook-console-state">{copy.state}</span>
          </div>
          <div className="webhook-console-endpoint">
            <span>{copy.sampleEndpoint}</span>
            <code>https://hooks.example.com/capture/demo</code>
            <span>{copy.inactive}</span>
          </div>
          <div className="webhook-console-body">
            <div className="webhook-request-list">
              <div className="webhook-list-label">
                {copy.sampleRequests} <span>03</span>
              </div>
              {samples.map((request, index) => (
                <button
                  key={request.event}
                  type="button"
                  className={
                    selected === index ? "webhook-request selected" : "webhook-request"
                  }
                  onClick={() => setSelected(index)}
                  aria-pressed={selected === index}
                  aria-controls="sample-payload"
                >
                  <span className="webhook-method">{request.method}</span>
                  <span>
                    <strong>{request.event}</strong>
                    <small>
                      {request.time} · {copy.sampleEvent}
                    </small>
                  </span>
                  <ChevronRight size={15} />
                </button>
              ))}
              <p className="webhook-list-hint">{copy.selectEvent}</p>
            </div>
            <div
              className="webhook-payload"
              id="sample-payload"
              role="region"
              aria-label={copy.payloadLabel.replace("{event}", sample.event)}
              aria-live="polite"
            >
              <div className="webhook-payload-heading">
                <span>
                  Payload <small>application/json</small>
                </span>
                <span>
                  <Check size={13} /> {copy.sampleData}
                </span>
              </div>
              <pre>
                <code>{JSON.stringify(sample.body, null, 2)}</code>
              </pre>
              <div className="webhook-replay-note">
                <RotateCcw size={15} />
                <span>{copy.replayNotice}</span>
              </div>
            </div>
          </div>
        </div>
      </section>
      <section className="webhook-capabilities" aria-label={copy.capabilities}>
        {capabilities.map(({ icon: Icon, title, text }, index) => (
          <article key={title}>
            <div>
              <Icon size={22} strokeWidth={1.5} />
              <span>
                0{index + 1} / {copy.planned}
              </span>
            </div>
            <h3>{title}</h3>
            <p>{text}</p>
          </article>
        ))}
      </section>
      <div className="webhook-return">
        <p>{copy.returnText}</p>
        <Link href="/#tools" className="text-button">
          <ArrowLeft size={16} /> {copy.returnLink}
        </Link>
      </div>
    </div>
  );
}
