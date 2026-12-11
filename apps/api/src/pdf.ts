import { getDocumentProxy } from 'unpdf';

// PDF.js errors meaning "we cannot open this file", as opposed to a bug of ours.
const unreadable = new Set(['InvalidPDFException', 'PasswordException']);

/** The PDF's page count, or null when it is not a PDF we can open. */
export async function countPages(bytes: Buffer): Promise<number | null> {
  try {
    // verbosity 0 keeps PDF.js warnings out of our logs.
    const pdf = await getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
    const pages = pdf.numPages;
    await pdf.loadingTask.destroy();
    return pages;
  } catch (err) {
    if (err instanceof Error && unreadable.has(err.name)) return null;
    throw err;
  }
}
