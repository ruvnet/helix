# Offline OCR assets

These are unmodified distribution files from npm. No package lifecycle script is needed. The console loads the engine on demand. No language or worker download from another origin is allowed.

* tesseract.js 7.0.0 supplies dist/tesseract.min.js, dist/worker.min.js and their notices. See Tesseract-LICENSE.md.
* tesseract.js-core 7.0.0 supplies tesseract-core-lstm.wasm.js with its embedded WASM. See core-LICENSE.
* @tesseract.js-data/eng 1.0.0 supplies 4.0.0_best_int/eng.traineddata.gz. The English data comes from [Tesseract tessdata_fast](https://github.com/tesseract-ocr/tessdata_fast) under Apache 2.0.

To refresh, install those exact packages with npm in a temporary directory using --ignore-scripts. Copy only the files above and verify from the repository root with `sha256sum -c ui/ocr/SHA256SUMS`. Review license changes and audit the new dependency tree before changing the manifest.
