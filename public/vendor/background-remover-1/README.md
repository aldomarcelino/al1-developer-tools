The browser worker uses ONNX Runtime Web 1.31.1 (MIT), from the npm package's
WASM-only distribution. Keep the JavaScript, Emscripten module, and WASM binary
on the same version. The U²-Net P model (Apache-2.0) is distributed by rembg at
https://github.com/danielgatis/rembg/releases/download/v0.0.0/u2netp.onnx.
The downloaded model's SHA-256 is
`309c8469258dda742793dce0ebea8e6dd393174f89934733ecc8b14c76f4ddd8`.

For opaque photos without a detected flat backdrop, the worker also loads
[MODNet](https://github.com/ZHKKKe/MODNet) for portrait matting. The unmodified
[FP32 ONNX export](https://huggingface.co/Xenova/modnet/resolve/fa2fa546052fba4c08921230a26cc69a333fca12/onnx/model.onnx)
is stored as `modnet.onnx` (Apache-2.0, see MODNET-LICENSE). SHA-256
`07c308cf0fc7e6e8b2065a12ed7fc07e1de8febb7dc7839d7b7f15dd66584df9`.

Both models are served from the app origin. The worker keeps the general
mask when the portrait model is unavailable or disagrees with the subject.
Run `node --test scripts/test-background-remover.mjs` from the repository root.
