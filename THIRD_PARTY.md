# PrepTrack third-party acknowledgements

PrepTrack's MIT license covers its own work. The following distributed components retain their own terms. Keep the vendor tree, license files, original headers and this index together. Local paths below are relative to the project root.

## PDF reading and rendering

[Mozilla PDF.js 6.5.438](./vendor/pdfjs/VERSION.txt) provides the browser module and worker. Copyright 2024 Mozilla Foundation. [Apache License 2.0](./vendor/pdfjs/LICENSE).

- [Adobe character maps](./vendor/pdfjs/cmaps/LICENSE) and [ICC colour profile](./vendor/pdfjs/iccs/LICENSE).
- PDF document fonts include [Foxit fonts from PDFium](./vendor/pdfjs/standard_fonts/LICENSE_FOXIT) and [Liberation Sans by Red Hat](./vendor/pdfjs/standard_fonts/LICENSE_LIBERATION). The latter file includes GPL v2 and the Liberation Font Software exceptions. It applies to these font files. PrepTrack uses system fonts for the interface.
- Image decoding and fallback code include [JBIG2](./vendor/pdfjs/wasm/LICENSE_JBIG2), [PDF.js JBIG2](./vendor/pdfjs/wasm/LICENSE_PDFJS_JBIG2), [OpenJPEG](./vendor/pdfjs/wasm/LICENSE_OPENJPEG) and [PDF.js OpenJPEG](./vendor/pdfjs/wasm/LICENSE_PDFJS_OPENJPEG).
- Colour management and scripting include [qcms](./vendor/pdfjs/wasm/LICENSE_QCMS), [PDF.js qcms](./vendor/pdfjs/wasm/LICENSE_PDFJS_QCMS), [QuickJS](./vendor/pdfjs/wasm/LICENSE_QUICKJS) and [PDF.js QuickJS](./vendor/pdfjs/wasm/LICENSE_PDFJS_QUICKJS).

## English text recognition

- Tesseract.js 6.0.1 worker and tesseract.js-core 6.1.2 LSTM builds use [Apache License 2.0](./vendor/tesseract/LICENSE). The [asset inventory](./vendor/tesseract/NOTICE.md) includes the package sources, integrity checks and MIT terms declared for the English data package 1.0.0. See also the [upstream language data license](https://github.com/tesseract-ocr/tessdata_best/blob/main/LICENSE).
- Preserve the [worker attribution header](./vendor/tesseract/worker.min.js.LICENSE.txt) for buffer, ieee754, regenerator-runtime and zlib.js. [Supplemental notices](./vendor/tesseract/ADDITIONAL-NOTICES.txt) include their license texts and notices for the [core build dependencies](https://github.com/naptha/tesseract.js-core/blob/3d12e9b2d4e0e9e64bd0793e2c55b2d8f6404884/build.sh) including Leptonica, giflib, libjpeg, libpng, libtiff, libwebp, OpenLibm and zlib.
- This software is based in part on the work of the Independent JPEG Group.

## Interface

The application uses inline SVG icons, the supplied PrepTrack monogram and locally installed system fonts. No separate icon library or web font files are shipped for the interface.

## Release review

The worker header's four named projects were checked against the [6.0.1 lockfile](https://github.com/naptha/tesseract.js/blob/9d9b666ad5d253451857f4085763e2a9586e984f/package-lock.json) and their npm license files. A minified bundle alone cannot establish an exhaustive dependency list. Keep these notices with the vendor files.

### Liberation Sans source

The four bundled Liberation Sans TTF files identify version 1.07.4. The [original 1.07.4 source archive](./vendor/pdfjs/standard_fonts/fonts-liberation_1.07.4.orig.tar.gz) is included alongside the binaries, with the editable SFD files, build scripts, Makefile and upstream license. It is not loaded by the application. Keep it available alongside the fonts in any hosted distribution.

The [Debian source archive](https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4.orig.tar.gz) matched the SHA-256 in the [source descriptor](https://deb.debian.org/debian/pool/main/f/fonts-liberation/fonts-liberation_1.07.4-11.dsc). Digest `ad98b7498dc2992f7f0868f79b65ce4a720a3acdb63ab3f1f1cb6881117a5406`. The source version and archive contents were checked. A byte-for-byte font rebuild was not performed.
