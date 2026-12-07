import type { Metadata } from "next";
import { NotFoundPage } from "@/features/not-found/components/not-found-page";

import { getRequestMessages } from "@/lib/i18n/request";

export async function generateMetadata(): Promise<Metadata> {
  const { messages } = await getRequestMessages();
  return { title: messages.notFound.label, robots: { index: false, follow: true } };
}

export default function NotFound() {
  return <NotFoundPage />;
}
