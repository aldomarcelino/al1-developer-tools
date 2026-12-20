import "@fontsource/inter/400.css";
import "@fontsource/inter/700.css";
import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { CarouselWorkspace } from "@/features/linkedin-carousel/components/workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("linkedin-carousel-maker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["home", "linkedinCarousel"]}>
      <ToolStructuredData slug="linkedin-carousel-maker" />
      <CarouselWorkspace />
      <ToolContext slug="linkedin-carousel-maker" />
    </I18nNamespaces>
  );
}
