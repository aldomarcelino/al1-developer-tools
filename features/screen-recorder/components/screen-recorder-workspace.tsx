"use client";

import { useI18n } from "@/lib/i18n/context";
import { useToolFile } from "@/hooks/use-tool-file";

import { trackToolUsed } from "@/lib/browser/analytics";

import React, { useState, useEffect, useRef, useCallback, useEffectEvent } from "react";
import { useRouter } from "next/navigation";
import { Video, Loader2 } from "lucide-react";
import { prepareToolFile } from "@/lib/browser/tool-file-handoff";
import { ToolHeader } from "@/components/cummon/tool-header";
import { Alert } from "@/components/ui/alert";
import { Snackbar } from "@/components/ui/snackbar";
import { useSnackbar } from "@/hooks/use-snackbar";
import { ScreenRecorderGuide } from "./screen-recorder-guide";
import { RecordingPreview } from "./recording-preview";
import { generateFilename } from "../lib/media-support";
import { downloadBlob } from "@/lib/browser/download";
import s from "../studio.module.css";

const retryTransferError =
  "Video transfer failed. Open the extension and try Finish again; your video is retained.";

export function ScreenRecorderWorkspace() {
  const router = useRouter();
  const { locale, t } = useI18n();
  const copy = t.recorderWorkspace;
  const [status, setStatus] = useState<"idle" | "receiving" | "completed" | "error">(
    "idle"
  );
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [recordedBlob, setRecordedBlob] = useState<Blob | null>(null);
  const [duration, setDuration] = useState<number>(0);
  const [fileSize, setFileSize] = useState<number>(0);
  const [mimeType, setMimeType] = useState<string>("video/webm");
  const [extension, setExtension] = useState<"webm" | "mp4">("webm");
  const [transferError, setTransferError] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const activeUrlRef = useRef<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { snackbar, showSnackbar, dismissSnackbar } = useSnackbar();

  const announceReceived = useEffectEvent(() => showSnackbar(copy.received));

  // Exact-origin content bridge communication with Ramupod Companion Extension
  useEffect(() => {
    // Check if initial page load was redirected by extension with #companion-recording
    if (typeof window !== "undefined") {
      const hash = location.hash.slice(1);
      const params = new URLSearchParams(hash);
      if (params.get("companion-recording")) {
        setStatus("receiving");
      }
    }

    const onMessage = (event: MessageEvent) => {
      if (event.source !== window || event.origin !== location.origin) return;

      if (event.data?.type === "ramupod-recorder-offer") {
        const nonce = event.data.nonce;
        setStatus("receiving");
        window.postMessage({ type: "ramupod-recorder-ready", nonce }, location.origin);
      }

      if (event.data?.type === "ramupod-recorder-package") {
        const {
          blobData,
          duration: dur,
          extension: ext,
          mimeType: mime,
          nonce,
          error,
        } = event.data;

        if (error) {
          setTransferError(true);
          setErrorMessage(typeof error === "string" ? error : retryTransferError);
          setStatus("error");
          return;
        }

        if (blobData) {
          const raw = Array.isArray(blobData) ? new Uint8Array(blobData) : blobData;
          const mimeStr = mime || "video/webm";
          const blob = new Blob([raw], { type: mimeStr });
          const url = URL.createObjectURL(blob);

          if (activeUrlRef.current) {
            URL.revokeObjectURL(activeUrlRef.current);
          }
          activeUrlRef.current = url;
          setPreviewUrl(url);
          setRecordedBlob(blob);
          setDuration(dur || 0);
          setFileSize(blob.size);
          setMimeType(mimeStr);
          setExtension((ext === "mp4" ? "mp4" : "webm") as "webm" | "mp4");
          setStatus("completed");
          trackToolUsed("screen-recorder");
          setErrorMessage(null);
          // Release the extension's recovery copy only after this page owns a Blob.
          window.postMessage(
            { type: "ramupod-recorder-accepted", nonce },
            location.origin
          );
          history.replaceState(null, "", location.pathname);
          announceReceived();
        }
      }
    };

    window.addEventListener("message", onMessage);
    return () => {
      window.removeEventListener("message", onMessage);
      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
    };
  }, []);

  const handleReset = useCallback(() => {
    if (activeUrlRef.current) {
      URL.revokeObjectURL(activeUrlRef.current);
      activeUrlRef.current = null;
    }
    setPreviewUrl(null);
    setRecordedBlob(null);
    setDuration(0);
    setFileSize(0);
    setStatus("idle");
    setErrorMessage(null);
    showSnackbar(copy.cleared);
  }, [copy.cleared, showSnackbar]);

  const handleDownload = useCallback(() => {
    if (recordedBlob) {
      const filename = generateFilename(extension);
      try {
        downloadBlob(recordedBlob, filename);
        showSnackbar(copy.downloadStarted);
      } catch {
        showSnackbar(copy.downloadFailed, "error");
      }
    }
  }, [recordedBlob, extension, copy.downloadStarted, copy.downloadFailed, showSnackbar]);

  const handleEditVideo = useCallback(() => {
    if (!recordedBlob) return;
    const filename = generateFilename(extension);
    const file = new File([recordedBlob], filename, {
      type: mimeType || `video/${extension}`,
    });
    router.push(
      prepareToolFile({ tool: "video-studio", label: "Edit in Video Studio" }, file)
    );
  }, [recordedBlob, extension, mimeType, router]);

  const handleFileProcess = useCallback(
    (file: File) => {
      const name = file.name.toLowerCase();
      if (
        !file.type.startsWith("video/") &&
        !name.endsWith(".webm") &&
        !name.endsWith(".mp4")
      ) {
        setTransferError(false);
        setErrorMessage(copy.invalidVideo);
        return;
      }

      const ext: "webm" | "mp4" =
        name.endsWith(".mp4") || file.type === "video/mp4" ? "mp4" : "webm";
      const mime = file.type || (ext === "mp4" ? "video/mp4" : "video/webm");
      const url = URL.createObjectURL(file);

      if (activeUrlRef.current) {
        URL.revokeObjectURL(activeUrlRef.current);
      }
      activeUrlRef.current = url;
      setPreviewUrl(url);
      setRecordedBlob(file);
      setFileSize(file.size);
      setDuration(0); // Detected by RecordingPreview onLoadedMetadata
      setMimeType(mime);
      setExtension(ext);
      setStatus("completed");
      trackToolUsed("screen-recorder");
      setErrorMessage(null);
      showSnackbar(copy.videoLoaded);
    },
    [copy.invalidVideo, copy.videoLoaded, showSnackbar]
  );

  useToolFile("screen-recorder", handleFileProcess);

  const displayedError =
    transferError && errorMessage && locale === "id"
      ? errorMessage === retryTransferError
        ? copy.retryTransfer
        : copy.transferError
      : errorMessage;

  return (
    <div className={`workspace-page page-width ${s.scope}`}>
      <Snackbar snackbar={snackbar} onDismiss={dismissSnackbar} />
      <ToolHeader
        toolSlug="screen-recorder"
        title="Screen Recorder"
        icon={<Video size={24} />}
      />

      {displayedError ? (
        <Alert size="sm" variant="error">
          {displayedError}
        </Alert>
      ) : null}

      {status === "receiving" ? (
        <Alert
          size="sm"
          title={copy.connecting}
          icon={<Loader2 size={16} className="animate-spin" />}
        >
          {copy.receiving}
        </Alert>
      ) : null}

      {previewUrl ? (
        <>
          <input
            ref={fileInputRef}
            type="file"
            hidden
            aria-label={copy.loadAnother}
            accept=".webm,.mp4,video/webm,video/mp4,video/*"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              event.currentTarget.value = "";
              if (file) handleFileProcess(file);
            }}
          />
          <RecordingPreview
            key={previewUrl}
            previewUrl={previewUrl}
            duration={duration}
            fileSize={fileSize}
            mimeType={mimeType}
            extension={extension}
            onDownload={handleDownload}
            onLoadAnother={() => fileInputRef.current?.click()}
            onEdit={recordedBlob ? handleEditVideo : undefined}
            onReset={handleReset}
          />
        </>
      ) : (
        <ScreenRecorderGuide
          fileInputRef={fileInputRef}
          onFileProcess={handleFileProcess}
        />
      )}
    </div>
  );
}
