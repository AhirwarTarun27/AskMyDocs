# PDF text extraction with page numbers

- **Checked:** 2026-12-11, against unpdf 3.0.0 and pdfjs-dist 6.5.438 (npm `latest`).
- **Sources:** unpdf README and API docs (`extractText`, `getDocumentProxy`); npm registry.

## Choice

unpdf: a maintained wrapper over Mozilla's PDF.js that ships its own serverless PDF.js build, so it has no native dependencies and returns text per page directly. Plain `pdfjs-dist` works too but needs more setup for the same result.

## Findings

- **Per-page text.** `extractText(data)` returns `{ totalPages, text: string[] }`, one string per page (index 0 is page 1). `mergePages: true` returns one string instead; we never want that, since Chunks keep page numbers.
- **Input.** Pass a `Uint8Array`. A Node `Buffer` is copied for you (PDF.js rejects a Buffer). Binary data passed straight to `extractText` is consumed by that one call.
- **Several reads of one file.** `const pdf = await getDocumentProxy(new Uint8Array(bytes))`, then pass `pdf` to `extractText` (and `pdf.numPages` for the page-limit check). Call `await pdf.loadingTask.destroy()` when done.
- **Whitespace.** Line breaks from the PDF are kept as `\n`.
- **Optional peers.** `pdfjs-dist` and `@napi-rs/canvas` are optional. Without `pdfjs-dist` installed, PDF.js gets no local font or CMap data, which matters only for CJK fonts without embedded mappings (ADR 0003 is English-first).
- **Errors.** `getDocumentProxy` rejects when PDF.js cannot parse the data (not a PDF, or corrupt). Verified: a non-PDF rejects with `InvalidPDFException` ("Invalid PDF structure."). Password-protected PDFs should reject with `PasswordException` (not yet tried).

## Scanned PDFs

A scanned PDF has no text layer: every page string is empty or whitespace. Rule: if the whole document yields no words, the Version fails with "can't read this yet" (no OCR, see `docs/plan.md`). Verified 2026-12-11 on an image-only PDF: `extractText` returns `["", ""]`, `numPages` still 2.

## Gotchas

- PDF.js prints warnings such as "Warning: Indexing all PDF objects" to the console on damaged files. Pass `verbosity: 0` to `getDocumentProxy` to keep them out of our logs.
- With the serverless build, parsing runs on the event loop. That is fine in the worker, but the API must not parse whole PDFs on a request. For the upload page-limit check, open the document and read `numPages` only.
