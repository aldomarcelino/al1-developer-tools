PDF to Word OCR runs in a same-origin browser worker.

- `worker.min.js` is from [Tesseract.js 7.0.0](https://www.npmjs.com/package/tesseract.js/v/7.0.0).
- The three LSTM core variants are from [tesseract.js-core 7.0.0](https://www.npmjs.com/package/tesseract.js-core/v/7.0.0). The worker chooses a variant based on browser support.
- The English and Indonesian models use the `4.0.0_best_int` datasets from [eng 1.0.0](https://www.npmjs.com/package/@tesseract.js-data/eng/v/1.0.0) and [ind 1.0.0](https://www.npmjs.com/package/@tesseract.js-data/ind/v/1.0.0).

The upstream engine and models use Apache 2.0. See LICENSE and the bundled worker dependency notices.
