export function paginate<T>(
  blocks: readonly T[],
  heights: readonly number[],
  capacity: number,
  header: number,
  keepWithNext: (block: T) => boolean
): T[][] {
  const pages: T[][] = [[]];
  let used = header;
  blocks.forEach((block, index) => {
    const current = pages.at(-1)!;
    const height = heights[index] ?? 0;
    let group = height;
    for (
      let cursor = index;
      cursor < blocks.length - 1 && keepWithNext(blocks[cursor]);
      cursor++
    ) {
      group += heights[cursor + 1] ?? 0;
    }
    const needed = group <= capacity ? group : height;
    if (
      used + needed > capacity &&
      (current.length || (pages.length === 1 && header > 0))
    ) {
      pages.push([]);
      used = 0;
    }
    pages.at(-1)!.push(block);
    used += height;
  });
  return pages;
}

function textNodes(element: HTMLElement) {
  const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  for (let node = walker.nextNode(); node; node = walker.nextNode())
    nodes.push(node as Text);
  return nodes;
}

function boundary(nodes: Text[], offset: number): [Text, number] {
  for (const node of nodes) {
    if (offset <= node.length) return [node, offset];
    offset -= node.length;
  }
  const last = nodes.at(-1)!;
  return [last, last.length];
}

/** Split an oversized formatted block at a measured text boundary without changing the draft. */
export function splitPrintedBlock(
  block: HTMLElement,
  capacity: number,
  gap: number
): string[] {
  const body = block.querySelector<HTMLElement>(".cv-body");
  const parent = block.parentElement;
  if (!body || !parent) return [];
  const source = textNodes(body)
    .map((text) => text.data)
    .join("");
  if (!source.length) return [];
  const positions = [
    0,
    ...Array.from(
      new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(source),
      ({ index, segment }) => index + segment.length
    ),
  ];
  const probe = block.cloneNode(true) as HTMLElement;
  const target = probe.querySelector<HTMLElement>(".cv-body");
  if (!target) return [];
  const result: string[] = [];
  function fragment(start: number, end: number) {
    const copy = body!.cloneNode(true) as HTMLElement;
    const range = document.createRange();
    if (end < source.length) {
      const nodes = textNodes(copy);
      range.setStart(...boundary(nodes, end));
      range.setEnd(copy, copy.childNodes.length);
      range.deleteContents();
    }
    if (start > 0) {
      const nodes = textNodes(copy);
      range.setStart(copy, 0);
      range.setEnd(...boundary(nodes, start));
      range.deleteContents();
    }
    const originalList = body!.querySelector("ol");
    const continuation = copy.querySelector("ol");
    if (originalList && continuation && start > 0) {
      let preceding = 0,
        offset = 0;
      for (const item of originalList.children) {
        offset += item.textContent?.length ?? 0;
        if (offset > start) break;
        preceding++;
      }
      continuation.start = originalList.start + preceding;
    }
    return copy.innerHTML;
  }
  try {
    parent.appendChild(probe);
    let start = 0;
    while (start < positions.length - 1) {
      let low = start + 1,
        high = positions.length - 1,
        best = start + 1;
      while (low <= high) {
        const middle = Math.floor((low + high) / 2);
        target.innerHTML = fragment(positions[start], positions[middle]);
        if (probe.getBoundingClientRect().height + gap <= capacity - 2) {
          best = middle;
          low = middle + 1;
        } else high = middle - 1;
      }
      let end = best;
      if (best < positions.length - 1) {
        const preferred = source
          .slice(positions[start], positions[best])
          .search(/\s\S{0,35}$/u);
        const natural = positions.indexOf(positions[start] + preferred + 1);
        if (preferred > 0 && natural > start) end = natural;
      }
      result.push(fragment(positions[start], positions[end]));
      start = end;
    }
    return result.length > 1 ? result : [];
  } finally {
    probe.remove();
  }
}
