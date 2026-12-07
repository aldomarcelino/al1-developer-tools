"use client";

import { useEffect } from "react";
import type { LatexRequest, LatexResponse } from "../lib/protocol";

export function LatexRuntime() {
  useEffect(() => {
    if (window.parent === window) return;
    const origin = window.location.origin;
    const parent = window.parent;
    let compiler: Awaited<ReturnType<typeof loadCompiler>> | undefined;
    let busy = false;

    async function loadCompiler() {
      const { createLatexCompiler } = await import("../lib/compile");
      return createLatexCompiler();
    }

    function send(message: LatexResponse) {
      const buffers = message.type === "latex:success" ? [message.pdf] : [];
      parent.postMessage(message, origin, buffers);
    }

    async function receive(event: MessageEvent<LatexRequest>) {
      if (event.origin !== origin || event.source !== parent || busy) return;
      if (event.data?.type !== "latex:compile" || typeof event.data.source !== "string")
        return;
      busy = true;
      try {
        compiler ??= await loadCompiler();
        send(await compiler(event.data.source, () => send({ type: "latex:compiling" })));
      } catch {
        send({ type: "latex:error", reason: "runtime" });
      } finally {
        busy = false;
      }
    }

    window.addEventListener("message", receive);
    send({ type: "latex:ready" });
    return () => window.removeEventListener("message", receive);
  }, []);

  return null;
}
