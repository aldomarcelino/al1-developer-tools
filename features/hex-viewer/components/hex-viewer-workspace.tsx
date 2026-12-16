"use client";

import { useMemo, useRef, useState } from "react";
import { Binary, ChevronLeft, ChevronRight, Search, Upload } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { StatTile } from "@/components/ui/stat-tile";
import { TextField } from "@/components/ui/text-field";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { buildHexRows, inspectByteAt, searchHexBytes } from "../lib/hex";
import s from "../styles.module.css";

const PAGE_BYTES = 16 * 32; // 512 bytes per page
const COLUMN_HEADERS = Array.from({ length: 16 }, (_, idx) =>
  idx.toString(16).padStart(2, "0").toUpperCase()
);

export function HexViewerWorkspace() {
  const { t } = useI18n();
  const copy = t.hexViewer;
  const [bytes, setBytes] = useState<Uint8Array>(() =>
    new TextEncoder().encode(
      "Ramupod Hex Viewer\nInspect any binary or text file locally in your browser!"
    )
  );
  const [filename, setFilename] = useState("sample.txt");
  const [pageStart, setPageStart] = useState(0);
  const [selectedOffset, setSelectedOffset] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const rows = useMemo(() => buildHexRows(bytes, pageStart, 32), [bytes, pageStart]);
  const inspected = useMemo(
    () => inspectByteAt(bytes, selectedOffset),
    [bytes, selectedOffset]
  );

  const handleFile = async (file: File) => {
    if (file.size > 20 * 1024 * 1024) {
      showSnackbar(copy.maxFileSizeError, "error");
      return;
    }
    const buf = await file.arrayBuffer();
    setBytes(new Uint8Array(buf));
    setFilename(file.name);
    setPageStart(0);
    setSelectedOffset(0);
    trackToolUsed("hex-viewer");
  };

  const handleSearch = () => {
    const found = searchHexBytes(bytes, searchQuery);
    if (found === null) {
      showSnackbar(copy.notFound, "info");
      return;
    }
    setSelectedOffset(found);
    setPageStart(Math.floor(found / PAGE_BYTES) * PAGE_BYTES);
    showSnackbar(
      copy.foundAt.replace("{hex}", found.toString(16).toUpperCase()),
      "success"
    );
  };

  const pageEnd = Math.min(bytes.length, pageStart + PAGE_BYTES);

  return (
    <div className={`workspace-page page-width ${s.workspace}`}>
      <ToolHeader title={copy.title} toolSlug="hex-viewer" icon={<Binary size={22} />} />

      <section
        className={`${s.card}${isDragging ? ` ${s.cardDragging}` : ""}`}
        onDragOver={(e) => {
          e.preventDefault();
          if (!isDragging) setIsDragging(true);
        }}
        onDragLeave={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node)) setIsDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          const dropped = e.dataTransfer.files?.[0];
          if (dropped) void handleFile(dropped);
        }}
      >
        <div className={s.toolbar}>
          <div className={s.fileGroup}>
            <ActionButton variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload size={15} aria-hidden="true" /> {copy.openFile}
            </ActionButton>
            <div className={s.filePill} title={filename}>
              <span className={s.fileDot} aria-hidden="true" />
              <span className={s.fileName}>{filename}</span>
              <span className={s.fileSize}>
                ({bytes.length.toLocaleString()} {copy.bytesUnit})
              </span>
            </div>
          </div>

          <div className={s.searchGroup}>
            <TextField
              mono
              hideLabel
              label={copy.searchPlaceholder}
              fieldClassName={s.searchField}
              placeholder={copy.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <ActionButton variant="secondary" onClick={handleSearch}>
              <Search size={15} aria-hidden="true" /> {copy.find}
            </ActionButton>
          </div>
        </div>

        <input
          ref={fileRef}
          type="file"
          hidden
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = "";
          }}
        />

        <div
          className={s.hexTableWrap}
          tabIndex={0}
          role="region"
          aria-label={copy.title}
        >
          <div className={s.hexHeader} aria-hidden="true">
            <span>OFFSET</span>
            <span className={s.hexHeaderBytes}>
              {COLUMN_HEADERS.map((col) => (
                <span key={col} className={s.hexHeaderByte}>
                  {col}
                </span>
              ))}
            </span>
            <span>ASCII</span>
          </div>

          <div className={s.hexBody}>
            {rows.map((row) => (
              <div key={row.offset} className={s.hexRow}>
                <span className={s.offsetCell}>{row.offsetHex}</span>
                <span className={s.bytesCell}>
                  {row.bytes.map((b, idx) => {
                    const abs = row.offset + idx;
                    return (
                      <span
                        key={abs}
                        className={`${s.byteCell}${selectedOffset === abs ? ` ${s.byteCellActive}` : ""}`}
                        onClick={() => setSelectedOffset(abs)}
                      >
                        {b.toString(16).padStart(2, "0").toUpperCase()}
                      </span>
                    );
                  })}
                </span>
                <span className={s.asciiCell}>
                  {Array.from(row.ascii).map((ch, idx) => {
                    const abs = row.offset + idx;
                    return (
                      <span
                        key={abs}
                        className={`${s.asciiChar}${selectedOffset === abs ? ` ${s.asciiCharActive}` : ""}`}
                        onClick={() => setSelectedOffset(abs)}
                      >
                        {ch}
                      </span>
                    );
                  })}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className={s.pagination}>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={pageStart === 0}
            onClick={() => setPageStart((p) => Math.max(0, p - PAGE_BYTES))}
          >
            <ChevronLeft size={15} aria-hidden="true" /> {copy.prev512}
          </ActionButton>
          <span className={s.offsetBadge}>
            Offset {pageStart} – {pageEnd}
          </span>
          <ActionButton
            variant="secondary"
            size="sm"
            disabled={pageStart + PAGE_BYTES >= bytes.length}
            onClick={() => setPageStart((p) => p + PAGE_BYTES)}
          >
            {copy.next512} <ChevronRight size={15} aria-hidden="true" />
          </ActionButton>
        </div>

        {inspected && (
          <div className={s.inspectorGrid}>
            <StatTile
              tone="lime"
              label="Offset"
              value={`0x${inspected.offset.toString(16).toUpperCase()} (${inspected.offset})`}
            />
            <StatTile
              label="UInt8 / Int8"
              value={`${inspected.uint8} / ${inspected.int8}`}
            />
            <StatTile tone="lilac" label="Binary" value={inspected.binary} />
            <StatTile
              label="UInt16 LE / BE"
              value={`${inspected.uint16LE ?? "-"} / ${inspected.uint16BE ?? "-"}`}
            />
            <StatTile
              label="UInt32 LE / BE"
              value={`${inspected.uint32LE ?? "-"} / ${inspected.uint32BE ?? "-"}`}
            />
          </div>
        )}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
