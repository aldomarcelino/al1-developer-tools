import type { Metadata } from "next";
import { LatexRuntime } from "@/features/latex-editor/components/latex-runtime";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  return <LatexRuntime />;
}
