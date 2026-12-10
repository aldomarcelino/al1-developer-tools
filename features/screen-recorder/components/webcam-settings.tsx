"use client";

import { Checkbox } from "@/components/ui/checkbox";
import React, { useEffect, useRef } from "react";
import { Camera, LayoutGrid, Circle, Square, VideoOff, Eye } from "lucide-react";
import { useI18n } from "@/lib/i18n/context";
import type {
  WebcamOverlayOptions,
  OverlayPosition,
  OverlaySize,
  OverlayShape,
} from "../lib/canvas-compositor";
import styles from "../styles.module.css";

const copyByLocale = {
  en: {
    heading: "Webcam Overlay (Picture-in-Picture)",
    subtitle: "Composite your camera directly into the recorded video stream",
    enabledText: "Webcam overlay enabled",
    disabledText: "Enable camera overlay",
    liveBadge: "Live in video export",
    screenPosition: "Screen Position",
    posBottomRight: "Bottom Right",
    posBottomLeft: "Bottom Left",
    posTopRight: "Top Right",
    posTopLeft: "Top Left",
    overlaySize: "Overlay Size",
    sizeSmall: "Small (15%)",
    sizeMedium: "Medium (20%)",
    sizeLarge: "Large (25%)",
    overlayShape: "Overlay Shape",
    circle: "Circle",
    rounded: "Rounded",
    previewEmpty: "Camera preview will show here",
    previewNote: "Camera preview adjusts to selected shape",
  },
  id: {
    heading: "Overlay Webcam (Picture-in-Picture)",
    subtitle: "Gabungkan tampilan kamera langsung ke dalam video rekaman",
    enabledText: "Overlay webcam aktif",
    disabledText: "Aktifkan overlay kamera",
    liveBadge: "Tampil langsung di video",
    screenPosition: "Posisi di Layar",
    posBottomRight: "Kanan Bawah",
    posBottomLeft: "Kiri Bawah",
    posTopRight: "Kanan Atas",
    posTopLeft: "Kiri Atas",
    overlaySize: "Ukuran Overlay",
    sizeSmall: "Kecil (15%)",
    sizeMedium: "Sedang (20%)",
    sizeLarge: "Besar (25%)",
    overlayShape: "Bentuk Overlay",
    circle: "Lingkaran",
    rounded: "Sudut Membulat",
    previewEmpty: "Pratinjau kamera akan muncul di sini",
    previewNote: "Pratinjau kamera menyesuaikan bentuk yang dipilih",
  },
} as const;

interface WebcamSettingsProps {
  options: WebcamOverlayOptions;
  onChange: (options: WebcamOverlayOptions) => void;
  disabled?: boolean;
  webcamPreviewStream: MediaStream | null;
  onTogglePreview: (enabled: boolean) => void;
}

export function WebcamSettings({
  options,
  onChange,
  disabled = false,
  webcamPreviewStream,
  onTogglePreview,
}: WebcamSettingsProps) {
  const { locale } = useI18n();
  const copy = copyByLocale[locale];
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (videoRef.current && webcamPreviewStream) {
      videoRef.current.srcObject = webcamPreviewStream;
      videoRef.current.play().catch(() => {});
    }
  }, [webcamPreviewStream]);

  const handleToggle = (checked: boolean) => {
    onChange({ ...options, enabled: checked });
    onTogglePreview(checked);
  };

  const handlePosition = (position: OverlayPosition) => {
    onChange({ ...options, position });
  };

  const handleSize = (size: OverlaySize) => {
    onChange({ ...options, size });
  };

  const handleShape = (shape: OverlayShape) => {
    onChange({ ...options, shape });
  };

  return (
    <div className={styles.settingsSection}>
      <div className={styles.sectionHeader}>
        <div className={styles.sectionTitleWrap}>
          <Camera size={18} className={styles.sectionHeaderIcon} />
          <h3>{copy.heading}</h3>
        </div>
        <span className={styles.sectionSubtitle}>
          {copy.subtitle}
        </span>
      </div>

      <div className={styles.webcamToggleRow}>
        <label className={styles.toggleLabel}>
          <Checkbox
            checked={options.enabled}
            disabled={disabled}
            onChange={(e) => handleToggle(e.target.checked)}
            className={styles.toggleInput}
          />
          <span className={styles.toggleSlider} />
          <span className={styles.toggleText}>
            {options.enabled ? copy.enabledText : copy.disabledText}
          </span>
        </label>
        {options.enabled && (
          <span className={styles.webcamLiveBadge}>
            <Eye size={13} /> {copy.liveBadge}
          </span>
        )}
      </div>

      {options.enabled && (
        <div className={styles.webcamConfigGrid}>
          {/* Controls column */}
          <div className={styles.webcamControlsCol}>
            {/* Position */}
            <div className={styles.controlGroup}>
              <label className={styles.controlLabel}>
                <LayoutGrid size={14} /> {copy.screenPosition}
              </label>
              <div className={styles.buttonSegment}>
                {[
                  { id: "bottom-right", label: copy.posBottomRight },
                  { id: "bottom-left", label: copy.posBottomLeft },
                  { id: "top-right", label: copy.posTopRight },
                  { id: "top-left", label: copy.posTopLeft },
                ].map((pos) => (
                  <button
                    key={pos.id}
                    type="button"
                    disabled={disabled}
                    className={`${styles.segmentBtn} ${
                      options.position === pos.id ? styles.segmentBtnActive : ""
                    }`}
                    onClick={() => handlePosition(pos.id as OverlayPosition)}
                  >
                    {pos.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Size */}
            <div className={styles.controlGroup}>
              <label className={styles.controlLabel}>{copy.overlaySize}</label>
              <div className={styles.buttonSegment}>
                {[
                  { id: "small", label: copy.sizeSmall },
                  { id: "medium", label: copy.sizeMedium },
                  { id: "large", label: copy.sizeLarge },
                ].map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    disabled={disabled}
                    className={`${styles.segmentBtn} ${
                      options.size === s.id ? styles.segmentBtnActive : ""
                    }`}
                    onClick={() => handleSize(s.id as OverlaySize)}
                  >
                    {s.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Shape */}
            <div className={styles.controlGroup}>
              <label className={styles.controlLabel}>{copy.overlayShape}</label>
              <div className={styles.buttonSegment}>
                <button
                  type="button"
                  disabled={disabled}
                  className={`${styles.segmentBtn} ${
                    options.shape === "circle" ? styles.segmentBtnActive : ""
                  }`}
                  onClick={() => handleShape("circle")}
                >
                  <Circle size={14} /> {copy.circle}
                </button>
                <button
                  type="button"
                  disabled={disabled}
                  className={`${styles.segmentBtn} ${
                    options.shape === "rounded" ? styles.segmentBtnActive : ""
                  }`}
                  onClick={() => handleShape("rounded")}
                >
                  <Square size={14} /> {copy.rounded}
                </button>
              </div>
            </div>
          </div>

          {/* Live camera preview preview column */}
          <div className={styles.webcamPreviewCol}>
            <div className={styles.previewBox}>
              {webcamPreviewStream ? (
                <div
                  className={`${styles.cameraPreviewWrapper} ${
                    options.shape === "circle" ? styles.shapeCircle : styles.shapeRounded
                  }`}
                >
                  <video
                    ref={videoRef}
                    autoPlay
                    muted
                    playsInline
                    className={styles.cameraVideoElement}
                  />
                </div>
              ) : (
                <div className={styles.cameraPreviewEmpty}>
                  <VideoOff size={28} />
                  <span>{copy.previewEmpty}</span>
                </div>
              )}
            </div>
            <span className={styles.webcamPreviewNote}>
              {copy.previewNote}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}
