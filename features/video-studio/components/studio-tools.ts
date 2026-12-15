import {
  Captions,
  Combine,
  Crop,
  Film,
  Gauge,
  Images,
  Maximize2,
  Minimize2,
  Music,
  RefreshCw,
  Scissors,
  Split,
  Type,
  VolumeX,
  type LucideIcon,
} from "lucide-react";
import type { StudioMode } from "../lib/media-engine/types";

export const MEDIA_ACCEPT =
  "video/*,audio/*,image/png,image/jpeg,image/webp,.mp4,.webm,.mov,.mkv,.avi,.m4v,.mp3,.wav,.aac,.m4a,.ogg,.flac";

export const STUDIO_TOOL_GROUPS: {
  label: "editTools" | "outputTools" | "audioTools";
  tools: { mode: Exclude<StudioMode, "studio">; Icon: LucideIcon }[];
}[] = [
  {
    label: "editTools",
    tools: [
      { mode: "trim", Icon: Scissors },
      { mode: "split", Icon: Split },
      { mode: "merge", Icon: Combine },
      { mode: "crop", Icon: Crop },
      { mode: "speed", Icon: Gauge },
      { mode: "watermark", Icon: Type },
      { mode: "subtitles", Icon: Captions },
    ],
  },
  {
    label: "outputTools",
    tools: [
      { mode: "compress", Icon: Minimize2 },
      { mode: "convert", Icon: RefreshCw },
      { mode: "resize", Icon: Maximize2 },
      { mode: "gif", Icon: Film },
      { mode: "extract-frames", Icon: Images },
    ],
  },
  {
    label: "audioTools",
    tools: [
      { mode: "extract-audio", Icon: Music },
      { mode: "remove-audio", Icon: VolumeX },
    ],
  },
];
