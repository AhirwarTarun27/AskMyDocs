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
