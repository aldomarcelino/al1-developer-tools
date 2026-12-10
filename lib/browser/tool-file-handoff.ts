export type FileRouteAction =
  | {
      tool:
        | "pdf-editor"
        | "pdf-compressor"
        | "pdf-merge-split"
        | "pdf-to-image"
        | "heic-to-jpg"
        | "image-resizer"
        | "image-compressor"
        | "image-color-picker"
        | "screenshot-studio"
        | "exif-viewer-remover"
        | "json-formatter"
        | "json-to-typescript"
        | "screen-recorder"
        | "video-studio"
        | "video-trimmer"
        | "video-splitter"
        | "video-merger"
        | "video-compressor"
        | "video-converter"
        | "video-resizer"
        | "video-cropper"
        | "video-to-gif"
        | "extract-audio"
        | "extract-video-frames"
        | "remove-audio"
        | "video-speed-controller"
        | "video-watermark"
        | "subtitle-editor"
        | "zip-tool"
        | "hash-generator";
      label: string;
      mode?: never;
    }
  | {
      tool: "csv-json-converter";
      label: string;
      mode: "csv-to-json" | "json-to-csv" | "tsv-to-json";
    }
  | {
      tool: "json-yaml-converter";
      label: string;
      mode: "json-to-yaml" | "yaml-to-json" | "env-to-json";
    };

export type FileRouteTarget = FileRouteAction["tool"];
export type FileRouteMode = FileRouteAction["mode"];

type Handoff = {
  id: string;
  action: FileRouteAction;
  file: File;
  expires: ReturnType<typeof setTimeout>;
};

let pending: Handoff | undefined;

/** Keep the original File in this tab's memory until its selected route consumes it. */
export function prepareToolFile(action: FileRouteAction, file: File): string {
  if (pending) clearTimeout(pending.expires);
  const id = crypto.randomUUID();
  pending = {
    id,
    action,
    file,
    expires: setTimeout(() => {
      if (pending?.id === id) pending = undefined;
    }, 120_000),
  };
  return `/tools/${action.tool}#file-route=${id}`;
}

export function takeToolFile(target: FileRouteTarget) {
  const id = new URLSearchParams(location.hash.slice(1)).get("file-route");
  if (!pending || pending.id !== id || pending.action.tool !== target) return;
  const { file, action, expires } = pending;
  pending = undefined;
  clearTimeout(expires);
  history.replaceState(history.state, "", location.pathname + location.search);
  return { file, mode: action.mode };
}
