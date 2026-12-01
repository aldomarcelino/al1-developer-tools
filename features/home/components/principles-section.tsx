import Link from "next/link";
import { ArrowUpRight, ShieldCheck, Sparkles, Zap } from "lucide-react";

import styles from "../discovery.module.css";

const localTools = [
  { href: "/tools/pdf-editor", label: "PDF Editor" },
  { href: "/tools/image-compressor", label: "Image Compressor & Converter" },
  { href: "/tools/json-formatter", label: "JSON Formatter" },
] as const;

export function PrinciplesSection() {
  return (
    <section
      className="principles page-width"
      id="principles"
      aria-labelledby="principles-title"
    >
      <div className="principles-intro">
        <h2 id="principles-title">
          Less in your way.
          <br />
          More in your flow.
        </h2>
        <p>
          A useful tool should feel simple. So we’re building a toolkit that gets out of
          your way and lets you get on with it.
        </p>
        <Link href="/tools/json-formatter" className="button lime-button">
          Find your flow <ArrowUpRight size={16} aria-hidden="true" />
        </Link>
      </div>
      <div className="principles-list">
        <div>
          <span className="principle-icon" aria-hidden="true">
            <ShieldCheck size={21} />
          </span>
          <h3>Your input. Your business.</h3>
          <p>
            Local utilities process your input on your device. IP inspection explains its
            network requests before you use its lookup and WebRTC checks.
          </p>
          <div className={styles.privacyDetails}>
            <h4>What stays on your device</h4>
            <p>These tools process your files or text directly in your browser.</p>
            <ul
              className={styles.privacyTools}
              aria-label="Tools that process inputs locally"
            >
              {localTools.map(({ href, label }) => (
                <li key={href}>
                  <Link href={href} prefetch={false}>
                    {label} <ArrowUpRight size={13} aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
            <p>
              See the <Link href="/privacy">Privacy Policy</Link> for when tools use
              network services or browser storage.
            </p>
          </div>
        </div>
        <div>
          <span className="principle-icon" aria-hidden="true">
            <Zap size={21} />
          </span>
          <h3>Straight to the useful part.</h3>
          <p>
            No accounts, subscriptions, or hoops. Just the tool you need, when you need
            it.
          </p>
        </div>
        <div>
          <span className="principle-icon" aria-hidden="true">
            <Sparkles size={21} />
          </span>
          <h3>A calmer kind of toolkit.</h3>
          <p>Considered details, familiar shortcuts, and a little more room to think.</p>
        </div>
      </div>
    </section>
  );
}
