/**
 * The model writes its Answer as plain text (Groq cannot stream structured output), then this
 * heading, then one line per Citation: `[C2] "exact quote"`, C2 being the second RetrievedChunk.
 */
export const citationsHeading = '===CITATIONS===';

/** Length of the longest end of `text` that could be the start of the heading. */
function headingPrefixAtEnd(text: string) {
  for (let n = Math.min(text.length, citationsHeading.length - 1); n > 0; n--) {
    if (citationsHeading.startsWith(text.slice(-n))) return n;
  }
  return 0;
}

/**
 * Splits the model's stream into the Answer text, forwarded to the User as it arrives, and the
 * citations block, held back until every quote is checked. `push` returns the text safe to
 * forward now; `finish` returns the rest of it, the whole Answer and the citations block.
 */
export function createAnswerSplitter() {
  let answer = '';
  let held = '';
  let citationsBlock: string | null = null;

  return {
    push(delta: string): string {
      if (citationsBlock !== null) {
        citationsBlock += delta;
        return '';
      }
      const text = held + delta;
      const at = text.indexOf(citationsHeading);
      if (at !== -1) {
        citationsBlock = text.slice(at + citationsHeading.length);
        held = '';
        answer += text.slice(0, at);
        return text.slice(0, at);
      }
      const keep = headingPrefixAtEnd(text);
      held = text.slice(text.length - keep);
      const ready = text.slice(0, text.length - keep);
      answer += ready;
      return ready;
    },
    finish() {
      const rest = held;
      answer += rest;
      held = '';
      return { rest, answer: answer.trim(), citationsBlock: citationsBlock ?? '' };
    },
  };
}

export interface ClaimedCitation {
  /** 1-based number of the RetrievedChunk in the prompt. */
  marker: number;
  quote: string;
}

const citationLine = /^\[C(\d+)\]\s*"(.*)"\s*$/;

/** The Citations the model claims, one per well-formed line; other lines are ignored. */
export function parseCitations(block: string): ClaimedCitation[] {
  return block.split('\n').flatMap((line) => {
    const match = citationLine.exec(line.trim());
    return match ? [{ marker: Number(match[1]), quote: match[2]! }] : [];
  });
}
