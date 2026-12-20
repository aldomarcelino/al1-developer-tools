"use client";

import React from "react";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import { toolCopy, tools } from "@/config/tools";
import type { ToolSlug } from "@/lib/seo/tool-metadata";
import { useI18n } from "@/lib/i18n/context";

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export interface ToolHeaderProps {
  title: string;
  toolSlug?: ToolSlug;
  icon?: React.ReactNode;
  breadcrumbs?: BreadcrumbItem[];
  showBreadcrumbs?: boolean;
  privacyBadge?: boolean;
}

export function ToolHeader({
  title,
  toolSlug,
  icon,
  breadcrumbs,
  showBreadcrumbs = false,
}: ToolHeaderProps) {
  const { locale, t } = useI18n();
  const tool =
    locale === "id" && toolSlug ? tools.find(({ slug }) => slug === toolSlug) : undefined;
  const heading = tool ? toolCopy(tool, locale).name : title;
  // Ensure the current tool title is the last breadcrumb if not already provided
  const items = breadcrumbs ? [...breadcrumbs] : [{ label: t.nav.allTools, href: "/" }];
  if (items.length === 1 && items[0].href === "/") {
    items.push({ label: heading });
  }

  return (
    <>
      {/* Breadcrumb Navigation */}
      {showBreadcrumbs && (
        <nav className="breadcrumbs" aria-label={t.nav.breadcrumb}>
          {items.map((item, idx) => {
            const isLast = idx === items.length - 1;
            return (
              <React.Fragment key={idx}>
                {idx > 0 && <ChevronRight size={13} />}
                {isLast || !item.href ? (
                  <span>{item.label}</span>
                ) : (
                  <Link href={item.href}>{item.label}</Link>
                )}
              </React.Fragment>
            );
          })}
        </nav>
      )}

      {/* Heading */}
      <div className="workspace-heading">
        <div>
          <h1 className="tool-page-title">
            {heading} {icon && <span className="tool-icon">{icon}</span>}
          </h1>
        </div>
      </div>
    </>
  );
}
