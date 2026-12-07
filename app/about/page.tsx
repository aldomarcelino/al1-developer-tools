import { AboutPage } from "@/features/about/components/about-page";
import { AboutStructuredData } from "@/components/cummon/structured-data";
import { localizedPageMetadata } from "@/lib/seo/metadata";

export const generateMetadata = localizedPageMetadata("about", "/about");
export default function Page() {
  return (
    <>
      <AboutStructuredData />
      <AboutPage />
    </>
  );
}
