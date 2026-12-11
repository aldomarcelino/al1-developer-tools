import { ImageColorPickerWorkspace } from "@/features/image-color-picker/components/image-color-picker-workspace";
import { localizedToolMetadata } from "@/lib/seo/metadata";
import { ToolStructuredData } from "@/components/cummon/structured-data";
import { ToolContext } from "@/components/cummon/tool-context";
import { I18nNamespaces } from "@/lib/i18n/scope";

export const generateMetadata = localizedToolMetadata("image-color-picker");

export default function Page() {
  return (
    <I18nNamespaces namespaces={["imageColorPicker"]}>
      <ToolStructuredData slug="image-color-picker" />
      <ImageColorPickerWorkspace />
      <ToolContext slug="image-color-picker" />
    </I18nNamespaces>
  );
}
