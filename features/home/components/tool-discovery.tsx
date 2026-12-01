import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { toolCategories } from "@/config/tool-categories";
import { directoryGroups } from "@/config/tool-presentation";
import { ToolIcon } from "@/components/cummon/tool-icon";
import styles from "../discovery.module.css";

const categoryTasks: Record<string, readonly (readonly [slug: string, label: string])[]> =
  {
    documents: [
      ["pdf-merge-split", "Merge PDF"],
      ["pdf-compressor", "Compress PDF"],
      ["pdf-editor", "Edit PDF"],
    ],
    image: [
      ["image-compressor", "Compress Image"],
      ["image-resizer", "Resize Image"],
      ["heic-to-jpg", "Convert HEIC to JPG"],
    ],
    data: [
      ["json-formatter", "Format JSON"],
      ["sql-formatter", "Format SQL"],
      ["csv-json-converter", "Convert CSV ↔ JSON"],
    ],
    network: [
      ["screen-recorder", "Record Screen"],
      ["qa-bug-report", "Capture a Bug Report"],
      ["ip-inspector", "Check Public IP"],
    ],
    text: [
      ["diff-viewer", "Compare Text"],
      ["markdown-editor", "Edit Markdown"],
      ["regex-tester", "Test Regex"],
    ],
    design: [
      ["svg-optimizer", "Optimize SVG"],
      ["color-tools", "Work With Colors"],
      ["code-to-image", "Turn Code Into an Image"],
    ],
    utilities: [
      ["scientific-calculator", "Open Calculator"],
      ["timezone-planner", "Plan Across Time Zones"],
      ["qr-code-generator", "Generate a QR Code"],
    ],
    security: [
      ["jwt-decoder", "Decode JWT"],
      ["hash-generator", "Generate a Hash"],
      ["uuid-generator", "Generate a Random Key"],
    ],
    encoding: [["base64-url", "Encode or Decode Base64 & URL"]],
  };

export function ToolDiscovery() {
  return (
    <section
      id="tools"
      tabIndex={-1}
      className={styles.directory}
      aria-labelledby="categories-title"
    >
      <div className="page-width">
        <h2 id="categories-title">All Tools</h2>
        {directoryGroups.map((group) => (
          <div
            key={group.slugs[0]}
            className={styles.directoryGroup}
            id={"id" in group ? group.id : undefined}
            tabIndex={"id" in group ? -1 : undefined}
          >
            {"title" in group && <h3>{group.title}</h3>}
            <div
              className={`${styles.categoryGrid}${"cardVariant" in group ? ` ${styles.categoryGridSecondary}` : ""}`}
            >
              {toolCategories
                .filter(({ slug }) => group.slugs.some((item) => item === slug))
                .map((category) => {
                  const CategoryHeading = "title" in group ? "h4" : "h3";
                  return (
                    <section
                      key={category.slug}
                      className={styles.category}
                      aria-labelledby={`category-${category.slug}`}
                    >
                      <CategoryHeading id={`category-${category.slug}`}>
                        <Link href={`/categories/${category.slug}`} prefetch={false}>
                          <span aria-hidden="true">
                            <ToolIcon name={category.icon} size={23} />
                          </span>
                          {category.filterLabel}
                          <ArrowUpRight size={16} aria-hidden="true" />
                        </Link>
                      </CategoryHeading>
                      <ul className={styles.tasks}>
                        {categoryTasks[category.slug]?.map(
                          ([slug, label]) =>
                            category.tools.some((tool) => tool.slug === slug) && (
                              <li key={slug}>
                                <Link href={`/tools/${slug}`} prefetch={false}>
                                  {label}
                                </Link>
                              </li>
                            )
                        )}
                      </ul>
                    </section>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
