import { describe, expect, it } from 'vitest';
import { quoteAppearsIn } from './cite';

const chunk =
  'The warranty covers parts and labour for two years.\nIt does not cover  accidental damage.';

describe('quoteAppearsIn', () => {
  it('accepts a quote that appears word-for-word', () => {
    expect(quoteAppearsIn('covers parts and labour for two years.', chunk)).toBe(true);
  });

  it('ignores differences in whitespace and line breaks', () => {
    expect(quoteAppearsIn('two years. It does not cover accidental damage.', chunk)).toBe(true);
    expect(quoteAppearsIn('  The warranty\n\tcovers parts  ', chunk)).toBe(true);
  });

  it('refuses near misses', () => {
    expect(quoteAppearsIn('covers parts and labor for two years.', chunk)).toBe(false);
    expect(quoteAppearsIn('covers parts and labour for three years.', chunk)).toBe(false);
    expect(quoteAppearsIn('the warranty covers parts', chunk)).toBe(false);
    expect(quoteAppearsIn('It does cover accidental damage.', chunk)).toBe(false);
  });

  it('refuses words glued together or split apart', () => {
    expect(quoteAppearsIn('partsand labour', chunk)).toBe(false);
    expect(quoteAppearsIn('war ranty', chunk)).toBe(false);
  });

  it('refuses a quote that starts or ends inside a word', () => {
    expect(quoteAppearsIn('arranty covers parts', chunk)).toBe(false);
    expect(quoteAppearsIn('covers parts and lab', chunk)).toBe(false);
  });

  it('refuses an empty or blank quote', () => {
    expect(quoteAppearsIn('', chunk)).toBe(false);
    expect(quoteAppearsIn(' \n\t ', chunk)).toBe(false);
  });

  it('refuses a quote longer than the Chunk', () => {
    expect(quoteAppearsIn(`${chunk} And more.`, chunk)).toBe(false);
  });
});
