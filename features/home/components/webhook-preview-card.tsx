"use client";

import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";
import { useI18n } from "@/lib/i18n/context";

export function WebhookPreviewCard() {
  const { t } = useI18n();
  return (
    <Link href="/tools/webhook-inspector" className="webhook-feature">
      <div className="feature-icon">
        <ToolIcon name="webhook" size={29} />
      </div>
      <div>
        <div className="feature-heading">
          <h3>{t.categories.webhookTitle}</h3>
          <span>{t.categories.webhookBadge}</span>
        </div>
        <p>{t.categories.webhookDesc}</p>
        <span className="feature-link">
          {t.categories.webhookLink} <ArrowUpRight size={14} />
        </span>
      </div>
      <div className="request-preview" aria-hidden="true">
        <span>
          <i />
          POST <b>/your-endpoint</b>
          <em>200 OK</em>
        </span>
        <span>
          <i />
          POST <b>/your-endpoint</b>
          <em>200 OK</em>
        </span>
        <span>
          <i />
          GET <b>/your-endpoint</b>
          <em>200 OK</em>
        </span>
      </div>
    </Link>
  );
}
