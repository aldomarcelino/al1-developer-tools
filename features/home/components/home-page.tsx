import styles from "../styles.module.css";
import { HeroSection } from "./hero-section";
import { ProductPillars } from "./product-pillars";
import { QuickAccessSection } from "./quick-access-section";
import { AudienceToolkits } from "./audience-toolkits";
import { ToolDiscovery } from "./tool-discovery";
import { PrinciplesSection } from "./principles-section";
import { MascotMount } from "../mascots/mascot-mount";

export function HomePage() {
  return (
    <div className={`home ${styles.scope}`}>
      <HeroSection />
      <ProductPillars />
      <QuickAccessSection />
      <AudienceToolkits />
      <ToolDiscovery />
      <PrinciplesSection />
      <MascotMount />
    </div>
  );
}
