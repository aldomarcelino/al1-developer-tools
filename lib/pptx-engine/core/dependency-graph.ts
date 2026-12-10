import type { PptxEntryMap } from "./archive.ts";
import { readPartRels, resolveOoxmlTarget } from "./relationships.ts";

/**
 * Walks all internal OOXML relationships starting from `rootPartPaths`
 * and returns the transitive set of reachable package part paths (excluding `.rels` files,
 * which are handled alongside each part).
 */
export function collectTransitiveDependencies(
  entries: PptxEntryMap,
  rootPartPaths: string[]
): Set<string> {
  const visited = new Set<string>();
  const queue = [...rootPartPaths];

  while (queue.length > 0) {
    const current = queue.shift()!;
    if (visited.has(current) || !entries.has(current)) continue;
    visited.add(current);

    const rels = readPartRels(entries, current);
    for (const rel of rels) {
      const target = resolveOoxmlTarget(current, rel.target, rel.targetMode);
      if (target && entries.has(target) && !visited.has(target)) {
        queue.push(target);
      }
    }
  }

  return visited;
}
