"use client";

import React, { useMemo, useRef, useState } from "react";
import { Binary, Upload, Search } from "lucide-react";
import { ToolHeader } from "@/components/cummon/tool-header";
import { ActionButton } from "@/components/ui/action-button";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { trackToolUsed } from "@/lib/browser/analytics";
import { useI18n } from "@/lib/i18n/context";
import { buildHexRows, inspectByteAt, searchHexBytes } from "../lib/hex";
import s from "../styles.module.css";

const copyByLocale = {
  en: {
    maxFileSizeError: "Please choose a file up to 20 MB for instant hex inspection.",
    notFound: "Pattern not found.",
    foundAt: (hex: string) => `Found at offset 0x${hex}.`,
    title: "Hex & Binary File Viewer",
    openFile: "Open File",
    bytesUnit: "bytes",
    searchPlaceholder: "Search hex (4D5A) or text",
    find: "Find",
    prev512: "Previous 512B",
    next512: "Next 512B",
  },
  id: {
    maxFileSizeError: "Pilih file maksimal 20 MB agar inspeksi hex tetap instan.",
    notFound: "Pola tidak ditemukan.",
    foundAt: (hex: string) => `Ditemukan pada offset 0x${hex}.`,
    title: "Penampil File Hex & Biner",
    openFile: "Buka File",
    bytesUnit: "byte",
    searchPlaceholder: "Cari hex (4D5A) atau teks",
    find: "Cari",
    prev512: "512B Sebelumnya",
    next512: "512B Berikutnya",
  },
} as const;

const PAGE_BYTES = 16 * 32; // 512 bytes per page

export function HexViewerWorkspace() {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const [bytes, setBytes] = useState<Uint8Array>(() =>
    new TextEncoder().encode("Ramupod Hex Viewer\nInspect any binary or text file locally in your browser!")
  );
  const [filename, setFilename] = useState("sample.txt");
  const [pageStart, setPageStart] = useState(0);
  const [selectedOffset, setSelectedOffset] = useState<number>(0);
  const [searchQuery, setSearchQuery] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const rows = useMemo(() => buildHexRows(bytes, pageStart, 32), [bytes, pageStart]);
  const inspected = useMemo(() => inspectByteAt(bytes, selectedOffset), [bytes, selectedOffset]);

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
    showSnackbar(copy.foundAt(found.toString(16).toUpperCase()), "success");
  };

  return (
    <div className={s.shell}>
      <ToolHeader
        title={copy.title}
        toolSlug="hex-viewer"
        icon={<Binary size={22} />}
      />

      <section className={s.card}>
        <div className={s.toolbar}>
          <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
            <ActionButton variant="primary" onClick={() => fileRef.current?.click()}>
              <Upload size={14} /> {copy.openFile}
            </ActionButton>
            <span style={{ fontFamily: "var(--font-code)", fontSize: "0.82rem" }}>
              {filename} ({bytes.length.toLocaleString()} {copy.bytesUnit})
            </span>
          </div>

          <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
            <input
              className={s.input}
              placeholder={copy.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSearch()}
            />
            <ActionButton variant="secondary" onClick={handleSearch}>
              <Search size={14} /> {copy.find}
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

        <div className={s.hexTableWrap}>
          {rows.map((row) => (
            <div key={row.offset} className={s.hexRow}>
              <span style={{ color: "var(--muted)" }}>{row.offsetHex}</span>
              <span>
                {row.bytes.map((b, idx) => {
                  const abs = row.offset + idx;
                  return (
                    <span
                      key={abs}
                      className={`${s.byteCell} ${selectedOffset === abs ? s.byteCellActive : ""}`}
                      onClick={() => setSelectedOffset(abs)}
                    >
                      {b.toString(16).padStart(2, "0").toUpperCase()}
                    </span>
                  );
                })}
              </span>
              <span>{row.ascii}</span>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <ActionButton
            variant="secondary"
            disabled={pageStart === 0}
            onClick={() => setPageStart((p) => Math.max(0, p - PAGE_BYTES))}
          >
            {copy.prev512}
          </ActionButton>
          <span style={{ fontFamily: "var(--font-code)", fontSize: "0.8rem" }}>
            Offset {pageStart} – {Math.min(bytes.length, pageStart + PAGE_BYTES)}
          </span>
          <ActionButton
            variant="secondary"
            disabled={pageStart + PAGE_BYTES >= bytes.length}
            onClick={() => setPageStart((p) => p + PAGE_BYTES)}
          >
            {copy.next512}
          </ActionButton>
        </div>

        {inspected && (
          <div className={s.inspectorGrid}>
            {[
              ["Offset", `0x${inspected.offset.toString(16).toUpperCase()} (${inspected.offset})`],
              ["UInt8 / Int8", `${inspected.uint8} / ${inspected.int8}`],
              ["Binary", inspected.binary],
              ["UInt16 LE / BE", `${inspected.uint16LE ?? "-"} / ${inspected.uint16BE ?? "-"}`],
              ["UInt32 LE / BE", `${inspected.uint32LE ?? "-"} / ${inspected.uint32BE ?? "-"}`],
            ].map(([label, val]) => (
              <div key={label} className={s.statBox}>
                <div style={{ fontSize: "0.72rem", color: "var(--muted)", fontWeight: 700 }}>{label}</div>
                <div style={{ fontFamily: "var(--font-code)", fontSize: "0.84rem", fontWeight: 700 }}>
                  {val}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
    </div>
  );
}
