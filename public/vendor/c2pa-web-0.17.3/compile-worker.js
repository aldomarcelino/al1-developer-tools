// Compile outside the page so the page can keep its existing script policy.
try {
  const source = await fetch(new URL("./c2pa_bg.wasm", self.location.href));
  if (!source.ok) throw new Error("Could not load C2PA.");
  const module = await WebAssembly.compileStreaming(source);
  self.postMessage(module);
} catch {
  self.postMessage(null);
}
