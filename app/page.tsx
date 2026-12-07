import { HomePage } from "@/features/home/components/home-page";
import { localizedPageMetadata } from "@/lib/seo/metadata";
export const generateMetadata = localizedPageMetadata("home", "/");
export default function Page() {
  return <HomePage />;
}
