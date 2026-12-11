import { VoiceStudioCore } from "@/features/voice-studio/components/voice-studio-core";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("speech-to-text");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["voiceStudio"]}>
      <ToolStructuredData slug="speech-to-text" />
      <VoiceStudioCore defaultMode="stt" />
      <ToolContext slug="speech-to-text" />
    </I18nNamespaces>
  );
}
