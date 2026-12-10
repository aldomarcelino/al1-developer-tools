"use client";
import { Camera, Download, Info } from "lucide-react";
import { Accordion } from "@/components/ui/accordion";
import { ActionButton } from "@/components/ui/action-button";
import { useI18n } from "@/lib/i18n/context";
import { limits } from "../lib/model";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    heroTitle: "One install. Ready for your next test.",
    heroMeta: "Desktop Chrome · ZIP download · Install with Load unpacked",
    downloadBtn: "Download extension",
    step1Title: "Install the extension",
    step1Body: (
      <>
        Unzip the download, then open <code>chrome://extensions</code> in Chrome. Turn
        on <strong>Developer mode</strong>, choose <strong>Load unpacked</strong>, and
        select the unzipped folder.
      </>
    ),
    step2Title: "Reproduce the bug",
    step2Body: (
      <>
        Open the app you want to test. Click the extension icon and choose
        <strong> Start testing</strong> before reproducing the issue. Use the floating
        controls to inspect Network, flag relevant requests, pause/resume, or save an
        annotated screenshot. Drag the control card to move it.
      </>
    ),
    step3Title: "Finish and review",
    step3Body: (
      <>
        Click <strong>Finish</strong> to stop recording and open your evidence in
        Ramupod. Review requests and screenshots before sharing. Add a detailed report
        if needed, or download the capture for later.
      </>
    ),
    tipTitle: "Keep DevTools closed while testing.",
    tipBody:
      "Chrome displays a debugging notice during capture. Only requests made after Start testing are recorded; requests made while paused are skipped.",
    screenshotTipTitle: "Just need an image?",
    screenshotTipBody: (
      <>
        Choose <strong>Capture screenshot</strong> from the extension to select an area,
        annotate, and download a PNG without starting network capture.
      </>
    ),
    accordionTitle: "Capture limits, permissions & troubleshooting",
    limitsTitle: "What gets captured",
    limitsBody: `Up to ${limits.requests} requests, ${limits.durationMs / 60000} minutes, ${limits.bodyBytes / 1024} KiB per text body, and ${limits.sessionBytes / 1024 / 1024} MiB of session evidence. Save up to ${limits.screenshots} screenshots per session. WebSocket frames, full streams, service-worker detail, and console logs are not supported.`,
    permissionsTitle: "Local capture & permissions",
    permissionsBody:
      "This is an unpacked extension, not a Chrome Web Store install. Testing uses Chrome debugging permission; controls and screenshots use temporary access to the active tab. Review redacted text and screenshots before exporting.",
    wrongViewerTitle: "Results opened in the wrong viewer?",
    wrongViewerBody: (
      <>
        In the extension, open <strong>Settings &amp; saved capture</strong> and set
        <strong> Open testing results in</strong> to ramupod.com or localhost:43187.
        These are the two supported viewer origins.
      </>
    ),
    manualTitle: "Need to open the capture manually?",
    manualBody: (
      <>
        Choose <strong>Download saved capture</strong> in the extension settings, then
        use <strong>Import capture / HAR</strong> on this page. The alternative DevTools
        panel is also available; that capture mode requires DevTools open.
      </>
    ),
  },
  id: {
    heroTitle: "Sekali pasang. Siap untuk pengujian berikutnya.",
    heroMeta: "Chrome Desktop · Unduh ZIP · Pasang lewat Load unpacked",
    downloadBtn: "Unduh ekstensi",
    step1Title: "Pasang ekstensi",
    step1Body: (
      <>
        Ekstrak file unduhan, lalu buka <code>chrome://extensions</code> di Chrome.
        Aktifkan <strong>Developer mode</strong>, pilih <strong>Load unpacked</strong>,
        dan pilih folder hasil ekstrak.
      </>
    ),
    step2Title: "Reproduksi bug",
    step2Body: (
      <>
        Buka aplikasi yang ingin diuji. Klik ikon ekstensi lalu pilih
        <strong> Start testing</strong> sebelum mereproduksi masalah. Gunakan kontrol
        mengambang untuk memeriksa Network, menandai request relevan, menjeda/melanjutkan,
        atau menyimpan screenshot beranotasi. Seret kartu kontrol untuk memindahkannya.
      </>
    ),
    step3Title: "Selesai dan tinjau",
    step3Body: (
      <>
        Klik <strong>Finish</strong> untuk menghentikan perekaman dan membuka bukti di
        Ramupod. Tinjau request dan screenshot sebelum dibagikan. Tambahkan laporan
        terperinci bila perlu, atau unduh hasil tangkapan untuk nanti.
      </>
    ),
    tipTitle: "Tutup DevTools selama pengujian.",
    tipBody:
      "Chrome menampilkan pemberitahuan debugging selama perekaman. Hanya request setelah Start testing yang dicatat; request saat dijeda akan dilewati.",
    screenshotTipTitle: "Hanya butuh gambar?",
    screenshotTipBody: (
      <>
        Pilih <strong>Capture screenshot</strong> dari ekstensi untuk memilih area,
        memberi anotasi, dan mengunduh PNG tanpa memulai perekaman jaringan.
      </>
    ),
    accordionTitle: "Batas perekaman, izin & pemecahan masalah",
    limitsTitle: "Apa saja yang direkam",
    limitsBody: `Hingga ${limits.requests} request, ${limits.durationMs / 60000} menit, ${limits.bodyBytes / 1024} KiB per isi teks, dan ${limits.sessionBytes / 1024 / 1024} MiB bukti sesi. Simpan hingga ${limits.screenshots} screenshot per sesi. Frame WebSocket, stream penuh, detail service-worker, dan log konsol tidak didukung.`,
    permissionsTitle: "Perekaman lokal & izin",
    permissionsBody:
      "Ini adalah ekstensi unpacked, bukan instalasi dari Chrome Web Store. Pengujian memakai izin debugging Chrome; kontrol dan screenshot memakai akses sementara ke tab aktif. Tinjau teks yang disensor dan screenshot sebelum mengekspor.",
    wrongViewerTitle: "Hasil terbuka di viewer yang salah?",
    wrongViewerBody: (
      <>
        Di ekstensi, buka <strong>Settings &amp; saved capture</strong> dan atur
        <strong> Open testing results in</strong> ke ramupod.com atau localhost:43187.
        Keduanya adalah origin viewer yang didukung.
      </>
    ),
    manualTitle: "Perlu membuka tangkapan secara manual?",
    manualBody: (
      <>
        Pilih <strong>Download saved capture</strong> di pengaturan ekstensi, lalu
        gunakan <strong>Impor tangkapan / HAR</strong> di halaman ini. Panel DevTools
        alternatif juga tersedia; mode perekaman tersebut mengharuskan DevTools terbuka.
      </>
    ),
  },
};

export function CaptureGuide() {
  const { locale } = useI18n();
  const c = copyByLocale[locale];

  return (
    <div className={styles.captureGuide}>
      <div className={styles.captureDownload}>
        <div>
          <h3>{c.heroTitle}</h3>
          <p>{c.heroMeta}</p>
        </div>
        <ActionButton
          variant="primary"
          onClick={() => {
            const link = document.createElement("a");
            link.href = "/ramupod-companion.zip";
            link.download = "ramupod-companion.zip";
            link.click();
          }}
        >
          <Download size={15} />
          {c.downloadBtn}
        </ActionButton>
      </div>

      <ol className={styles.captureSteps}>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            01
          </span>
          <h3>{c.step1Title}</h3>
          <p>{c.step1Body}</p>
        </li>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            02
          </span>
          <h3>{c.step2Title}</h3>
          <p>{c.step2Body}</p>
        </li>
        <li>
          <span className={styles.captureStepNumber} aria-hidden="true">
            03
          </span>
          <h3>{c.step3Title}</h3>
          <p>{c.step3Body}</p>
        </li>
      </ol>

      <div className={styles.captureTip}>
        <Info size={17} aria-hidden="true" />
        <p>
          <strong>{c.tipTitle}</strong> {c.tipBody}
        </p>
      </div>
      <div className={styles.captureScreenshotTip}>
        <Camera size={16} aria-hidden="true" />
        <p>
          <strong>{c.screenshotTipTitle}</strong> {c.screenshotTipBody}
        </p>
      </div>

      <Accordion variant="inline" title={c.accordionTitle}>
        <div className={styles.captureDetails}>
          <div>
            <h4>{c.limitsTitle}</h4>
            <p>{c.limitsBody}</p>
          </div>
          <div>
            <h4>{c.permissionsTitle}</h4>
            <p>{c.permissionsBody}</p>
          </div>
          <div>
            <h4>{c.wrongViewerTitle}</h4>
            <p>{c.wrongViewerBody}</p>
          </div>
          <div>
            <h4>{c.manualTitle}</h4>
            <p>{c.manualBody}</p>
          </div>
        </div>
      </Accordion>
    </div>
  );
}
