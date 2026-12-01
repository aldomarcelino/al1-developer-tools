import styles from "../styles.module.css";
import { HeroSection } from "./hero-section";
import { ProductPillars } from "./product-pillars";
import { ToolDiscovery } from "./tool-discovery";
import { PrinciplesSection } from "./principles-section";

export function HomePage() {
  return (
    <div className={`home ${styles.scope}`}>
      <HeroSection />
      <ProductPillars />
      <ToolDiscovery />
      <PrinciplesSection />
    </div>
  );
}
