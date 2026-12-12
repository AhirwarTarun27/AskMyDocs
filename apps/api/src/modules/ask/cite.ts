import type { Citation } from '@askmydocs/shared';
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

/** A retrieved Chunk as the prompt numbers it: marker Cn is `chunks[n - 1]`. */
export interface RetrievedChunk {
  documentId: number;
  documentName: string;
  page: number;
  text: string;
}

/**
 * Keeps each claimed Citation whose quote appears word-for-word in its Chunk, and removes
 * the markers of the rest from the Answer. No Citation left means the Not-Found Answer.
 */
export function verifyCitations(
  answer: string,
  claimed: ClaimedCitation[],
  chunks: RetrievedChunk[],
): { answer: string; citations: Citation[] } {
  const citations: Citation[] = [];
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
  // Grouped markers such as [C1, C3] become single markers, keeping only verified numbers.
  const cleaned = answer.replace(
    /(\s*)\[(C\d+(?:\s*,\s*C?\d+)*)\]/g,
    (_, space: string, group: string) => {
      const kept = group.match(/\d+/g)!.filter((n) => verified.has(Number(n)));
      return kept.length ? space + kept.map((n) => `[C${n}]`).join('') : '';
    },
  );
  return { answer: cleaned, citations };
}
