"use client";

import { useMemo, type ReactNode } from "react";
import { I18nContext, useI18n } from "./context";
import type { Dictionary } from "./dictionaries";

export function I18nScopeProvider({
  messages,
  children,
}: {
  messages: Partial<Dictionary>;
  children: ReactNode;
}) {
  const parent = useI18n();
  const value = useMemo(
    () => ({
      ...parent,
      t: { ...parent.t, ...messages } as Dictionary,
    }),
    [parent, messages]
  );

  return <I18nContext value={value}>{children}</I18nContext>;
}
