import "@fontsource/inter/400.css";
import "@fontsource/inter/700.css";
import { ToolContext } from "@/components/cummon/tool-context";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { CarouselWorkspace } from "@/features/linkedin-carousel/components/workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedToolMetadata("linkedin-carousel-maker");

export default function Page() {
  return (
    <>
      <ToolStructuredData slug="linkedin-carousel-maker" />
      <CarouselWorkspace />
      <ToolContext slug="linkedin-carousel-maker" />
    </>
  );
}
