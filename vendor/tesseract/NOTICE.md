# Local English OCR assets

These are unmodified files selected from npm tarballs. Each archive was checked against its registry SHA-512 integrity value and the local files were compared byte-for-byte with the archive members. No package install scripts were run.

| Package | Bundled files | Licence |
| --- | --- | --- |
| [tesseract.js 6.0.1](https://registry.npmjs.org/tesseract.js/-/tesseract.js-6.0.1.tgz) | dist/worker.min.js and its [third-party notices](./worker.min.js.LICENSE.txt) | [Apache-2.0](./LICENSE) |
| [tesseract.js-core 6.1.2](https://registry.npmjs.org/tesseract.js-core/-/tesseract.js-core-6.1.2.tgz) | tesseract-core-lstm.wasm.js and tesseract-core-simd-lstm.wasm.js, each containing WebAssembly | [Apache-2.0](./LICENSE) |
| [@tesseract.js-data/eng 1.0.0](https://registry.npmjs.org/@tesseract.js-data/eng/-/eng-1.0.0.tgz) | 4.0.0_best_int/eng.traineddata.gz | npm package declares MIT, Balearica and contributors. See below and the [upstream Tesseract data licence](https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE). |

The worker requires core ^6.0.0. Only the LSTM engine is used. The worker chooses one core according to browser SIMD support. PrepTrack provides local paths for the worker, core and compressed model. Keep these files together. Recheck the pinned worker message format and rerun the OCR browser tests before upgrading.

## Archive SHA-512 values in table order (Base64)

```
/sPvMvrCtgxnNRCjbTYbr7BRu0yfWDsMZQ2a/T5aN/L1t8wUQN6tTWv6p6FwzpoEBA0jrN2UD2SX4QQFRdoDbA==
pv4GjmramjdObhDyR1q85Td8X60Puu/lGQn7Kw2id05LLgHhAcWgnz6xSdMCSxBMWjQDmMyDXPTC2aqADdpiow==
mbTumm6KQPUHyzTPQaF3ObXYnx0SqqfV2nabqFVQBwD6Kl7PhGSLSzOlfFTWy0P3BjghaSKA2W9GB19Jk+ZcTg==
```

## MIT licence for the English data package

Balearica and contributors (jeromewu).

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
