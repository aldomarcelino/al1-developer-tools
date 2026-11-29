import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ToolIcon } from "@/components/cummon/tool-icon";

export function WebhookPreviewCard() {
  return (
    <Link href="/tools/webhook-inspector" className="webhook-feature">
      <div className="feature-icon">
        <ToolIcon name="webhook" size={29} />
      </div>
      <div>
        <div className="feature-heading">
          <h3>Meet your next debugging companion.</h3>
          <span>IN THE WORKS</span>
        </div>
        <p>
          Webhook Inspector. A preview of request capture, inspection, and replay. Not
          available yet.
        </p>
        <span className="feature-link">
          Take a look at what’s next <ArrowUpRight size={14} />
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
