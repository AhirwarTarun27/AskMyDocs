import type { ClaimedCitation } from './answer-format';

/** Collapses every run of whitespace, line breaks included, to one space, and trims. */
function normalizeWhitespace(text: string) {
  return text.replace(/\s+/g, ' ').trim();
}

const wordChar = /[\p{L}\p{N}]/u;

/**
 * Whether `quote` appears word-for-word in `chunkText`, after whitespace normalization
 * (ADR 0004). The match must start and end on word boundaries; case and punctuation count.
 */
export function quoteAppearsIn(quote: string, chunkText: string): boolean {
  const needle = normalizeWhitespace(quote);
  if (!needle) return false;
  const haystack = normalizeWhitespace(chunkText);
  for (let at = haystack.indexOf(needle); at !== -1; at = haystack.indexOf(needle, at + 1)) {
    const before = haystack[at - 1] ?? ' ';
    const after = haystack[at + needle.length] ?? ' ';
    const startsInsideWord = wordChar.test(before) && wordChar.test(needle[0]!);
    const endsInsideWord = wordChar.test(after) && wordChar.test(needle.at(-1)!);
    if (!startsInsideWord && !endsInsideWord) return true;
  }
  return false;
}

/** A retrieved Chunk as the prompt numbers it: RetrievedChunk n is `chunks[n - 1]`. */
export interface RetrievedChunk {
  documentId: number;
  documentName: string;
  page: number;
  text: string;
}

export interface VerifiedCitation {
  marker: number;
  documentId: number;
  documentName: string;
  page: number;
  quote: string;
}

/**
 * Keeps each claimed Citation whose quote appears word-for-word in its RetrievedChunk, and removes
 * the markers of the rest from the Answer. No Citation left means the Not-Found Answer.
 */
export function verifyCitations(
  answer: string,
  claimed: ClaimedCitation[],
  chunks: RetrievedChunk[],
): { answer: string; citations: VerifiedCitation[] } {
  const citations: VerifiedCitation[] = [];
  const seen = new Set<string>();
  for (const { marker, quote } of claimed) {
    const chunk = chunks[marker - 1];
    const text = normalizeWhitespace(quote);
    const key = `${marker}:${text}`;
    if (!chunk || seen.has(key) || !quoteAppearsIn(text, chunk.text)) continue;
    seen.add(key);
    const { documentId, documentName, page } = chunk;
    citations.push({ marker, documentId, documentName, page, quote: text });
  }
  const verified = new Set(citations.map((c) => c.marker));
  const cleaned = answer.replace(/\s*\[C(\d+)\]/g, (found, n: string) =>
    verified.has(Number(n)) ? found : '',
  );
  return { answer: cleaned, citations };
}
