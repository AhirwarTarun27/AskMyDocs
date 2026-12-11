import { extractText, getDocumentProxy } from 'unpdf';

// PDF.js errors meaning "we cannot open this file", as opposed to a bug of ours.
const unreadable = new Set(['InvalidPDFException', 'PasswordException']);

function open(bytes: Buffer) {
  // verbosity 0 keeps PDF.js warnings out of our logs.
  return getDocumentProxy(new Uint8Array(bytes), { verbosity: 0 });
}

/** The PDF's page count, or null when it is not a PDF we can open. */
export async function countPages(bytes: Buffer): Promise<number | null> {
  try {
    const pdf = await open(bytes);
    const pages = pdf.numPages;
    await pdf.loadingTask.destroy();
    return pages;
  } catch (err) {
    if (err instanceof Error && unreadable.has(err.name)) return null;
    throw err;
  }
}

/** The text of each page in order; a page without a text layer gives an empty string. */
export async function extractPages(bytes: Buffer): Promise<string[]> {
  const pdf = await open(bytes);
  try {
    return (await extractText(pdf)).text;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
