import type { Metadata } from "next";
import { VideoRuntime } from "@/features/video-studio/components/video-runtime";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function Page() {
  return <VideoRuntime />;
}
