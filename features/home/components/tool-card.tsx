import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { isFeaturedTool, toolCategoryLabel, type Tool } from "@/config/tools";
import { ToolIcon } from "@/components/cummon/tool-icon";

export function ToolCard({ tool }: { tool: Tool }) {
  return (
    <Link
      href={`/tools/${tool.slug}`}
      className={`tool-card ${tool.status === "available" ? "available" : ""}`}
    >
      <div className="card-top">
        <span className={`tool-icon icon-${tool.icon}`}>
          <ToolIcon name={tool.icon} size={23} />
        </span>
        {isFeaturedTool(tool.slug) ? (
          <span className="featured">
            <span />
            Featured
          </span>
        ) : (
          <ArrowUpRight className="card-arrow" size={17} />
        )}
      </div>
      <h3>{tool.name}</h3>
      <p>{tool.description}</p>
      {tool.highlights && tool.highlights.length > 0 && (
        <div className="card-highlights" aria-label="Key features">
          {tool.highlights.slice(0, 3).map((item) => (
            <span key={item} className="card-highlight-chip">
              {item}
            </span>
          ))}
        </div>
      )}
      <div className="card-bottom">
        <span>{toolCategoryLabel(tool.category)}</span>
        {tool.status === "available" ? (
          <span className="ready">
            Open tool <ArrowRight size={13} />
          </span>
        ) : (
          <span className="coming-soon">Coming soon</span>
        )}
      </div>
    </Link>
  );
}
