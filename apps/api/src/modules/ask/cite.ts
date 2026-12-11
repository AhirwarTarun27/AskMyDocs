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

/** A retrieved Chunk as the prompt numbers it: Source n is `sources[n - 1]`. */
export interface Source {
  documentId: number;
  documentName: string;
  page: number;
  text: string;
}

export interface VerifiedCitation {
  source: number;
  documentId: number;
  documentName: string;
  page: number;
  quote: string;
}

/**
 * Keeps each claimed Citation whose quote appears word-for-word in its Source, and removes
 * the markers of the rest from the Answer. No Citation left means the Not-Found Answer.
 */
export function verifyCitations(
  answer: string,
  claimed: ClaimedCitation[],
  sources: Source[],
): { answer: string; citations: VerifiedCitation[] } {
  const citations: VerifiedCitation[] = [];
  const seen = new Set<string>();
  for (const { source, quote } of claimed) {
    const chunk = sources[source - 1];
    const text = normalizeWhitespace(quote);
    const key = `${source}:${text}`;
    if (!chunk || seen.has(key) || !quoteAppearsIn(text, chunk.text)) continue;
    seen.add(key);
    const { documentId, documentName, page } = chunk;
    citations.push({ source, documentId, documentName, page, quote: text });
  }
  const verified = new Set(citations.map((c) => c.source));
  const cleaned = answer.replace(/\s*\[S(\d+)\]/g, (marker, n: string) =>
    verified.has(Number(n)) ? marker : '',
  );
  return { answer: cleaned, citations };
}
