"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Camera, RefreshCw, RotateCcw, X } from "lucide-react";
import { ActionButton } from "@/components/ui/action-button";
import { SegmentedTabs } from "@/components/ui/segmented-tabs";
import styles from "../studio.module.css";

interface CameraModalProps {
  open: boolean;
  onClose: () => void;
  onCaptureFile: (file: File) => void;
}

export function CameraModal({ open, onClose, onCaptureFile }: CameraModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const [facingMode, setFacingMode] = useState<"user" | "environment">("user");
  const [timerSec, setTimerSec] = useState<"0" | "3" | "5">("0");
  const [countdown, setCountdown] = useState<number | null>(null);
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);
  const capturedBlobRef = useRef<Blob | null>(null);
  const [errorMsg, setErrorMsg] = useState("");

  const stopStream = useCallback(() => {
    if (streamRef.current) {
      for (const track of streamRef.current.getTracks()) {
        track.stop();
      }
      streamRef.current = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    stopStream();
    setErrorMsg("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Browser tidak mendukung akses kamera langsung. Gunakan tombol Upload Foto.");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode,
          width: { ideal: 1280 },
          height: { ideal: 1600 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
    } catch {
      setErrorMsg(
        "Izin kamera ditolak atau kamera tidak tersedia. Izinkan akses kamera di browser atau unggah foto dari galeri."
      );
    }
  }, [facingMode, stopStream]);

  useEffect(() => {
    if (!open) {
      stopStream();
      if (capturedUrl) {
        URL.revokeObjectURL(capturedUrl);
        setCapturedUrl(null);
      }
      return;
    }
    if (!capturedUrl) {
      void startCamera();
    }
    return () => {
      stopStream();
    };
  }, [open, capturedUrl, startCamera, stopStream]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [open, onClose]);

  const snapNow = useCallback(() => {
    const video = videoRef.current;
    if (!video || !video.videoWidth || !video.videoHeight) return;
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d")!;
    if (facingMode === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0);
    canvas.toBlob(
      (blob) => {
        canvas.width = 0;
        canvas.height = 0;
        if (!blob) return;
        capturedBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setCapturedUrl(url);
        stopStream();
      },
      "image/jpeg",
      0.94
    );
  }, [facingMode, stopStream]);

  useEffect(() => {
    if (countdown === null) return;
    if (countdown <= 0) {
      setCountdown(null);
      snapNow();
      return;
    }
    const timer = window.setTimeout(() => setCountdown((c) => (c !== null ? c - 1 : null)), 1000);
    return () => window.clearTimeout(timer);
  }, [countdown, snapNow]);

  if (!open) return null;

  return (
    <div className={styles.modalBackdrop} role="dialog" aria-modal="true" aria-label="Ambil Foto Kamera">
      <div className={styles.cameraModal}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
          <h2 style={{ margin: 0, fontSize: 17, fontWeight: 800 }}>Ambil Foto Pas Foto</h2>
          <button type="button" className={styles.miniBtn} onClick={onClose} aria-label="Tutup">
            <X size={15} />
          </button>
        </div>

        {errorMsg ? (
          <div className={styles.noticeBox} role="alert">
            <span>{errorMsg}</span>
          </div>
        ) : (
          <div className={styles.cameraViewport}>
            {capturedUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={capturedUrl}
                alt="Pratinjau foto kamera"
                className={styles.cameraVideo}
              />
            ) : (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className={styles.cameraVideo}
                  style={facingMode === "user" ? { transform: "scaleX(-1)" } : undefined}
                />
                {/* Head & Shoulder Silhouette Guide */}
                <svg
                  viewBox="0 0 300 400"
                  style={{
                    position: "absolute",
                    inset: 0,
                    width: "100%",
                    height: "100%",
                    pointerEvents: "none",
                  }}
                  aria-hidden="true"
                >
                  <ellipse
                    cx="150"
                    cy="155"
                    rx="66"
                    ry="84"
                    fill="none"
                    stroke="#FAFF91"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                  />
                  <path
                    d="M45 390 C45 290, 255 290, 255 390"
                    fill="none"
                    stroke="#FAFF91"
                    strokeWidth="2.5"
                    strokeDasharray="6 6"
                  />
                  <line
                    x1="150"
                    y1="20"
                    x2="150"
                    y2="380"
                    stroke="#FFFFFF"
                    strokeWidth="1"
                    opacity="0.4"
                  />
                </svg>
                {countdown !== null && (
                  <div
                    style={{
                      position: "absolute",
                      fontSize: 64,
                      fontWeight: 800,
                      color: "#FAFF91",
                      textShadow: "0 2px 12px rgba(0,0,0,0.7)",
                    }}
                  >
                    {countdown}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        <ul
          style={{
            margin: 0,
            paddingLeft: 18,
            fontSize: 12,
            color: "var(--muted)",
            lineHeight: 1.5,
          }}
        >
          <li>Hadapkan wajah lurus ke kamera setinggi mata dengan pencahayaan merata.</li>
          <li>Hindari bayangan tajam di wajah atau latar belakang, gunakan ekspresi netral bila diperlukan.</li>
        </ul>

        <div style={{ display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: 8 }}>
          {!capturedUrl ? (
            <>
              <div className={styles.toolGroup}>
                <button
                  type="button"
                  className={styles.miniBtn}
                  onClick={() =>
                    setFacingMode((m) => (m === "user" ? "environment" : "user"))
                  }
                >
                  <RefreshCw size={13} />
                  {facingMode === "user" ? "Kamera Depan" : "Kamera Belakang"}
                </button>
                <SegmentedTabs
                  size="sm"
                  value={timerSec}
                  onChange={setTimerSec}
                  options={[
                    { value: "0", label: "Langsung" },
                    { value: "3", label: "3 dtk" },
                    { value: "5", label: "5 dtk" },
                  ]}
                />
              </div>

              <ActionButton
                variant="primary"
                disabled={Boolean(errorMsg) || countdown !== null}
                onClick={() => {
                  const sec = Number(timerSec);
                  if (sec > 0) setCountdown(sec);
                  else snapNow();
                }}
              >
                <Camera size={16} /> Ambil Foto
              </ActionButton>
            </>
          ) : (
            <>
              <ActionButton
                variant="secondary"
                onClick={() => {
                  if (capturedUrl) URL.revokeObjectURL(capturedUrl);
                  setCapturedUrl(null);
                  capturedBlobRef.current = null;
                }}
              >
                <RotateCcw size={15} /> Foto Ulang
              </ActionButton>
              <ActionButton
                variant="primary"
                onClick={() => {
                  const blob = capturedBlobRef.current;
                  if (!blob) return;
                  const file = new File([blob], "kamera-pas-foto.jpg", {
                    type: "image/jpeg",
                  });
                  onCaptureFile(file);
                  onClose();
                }}
              >
                Gunakan Foto Ini
              </ActionButton>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
