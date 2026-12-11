import { describe, expect, it } from 'vitest';
import { quoteAppearsIn, type Source, verifyCitations } from './cite';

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

describe('verifyCitations', () => {
  const sources: Source[] = [
    { documentId: 7, documentName: 'warranty.pdf', page: 2, text: chunk },
    { documentId: 9, documentName: 'faq.pdf', page: 5, text: 'Returns are free within 30 days.' },
  ];

  it('keeps Citations whose quote appears in their Source, with Document and page', () => {
    const result = verifyCitations(
      'Two years [S1]; free returns [S2].',
      [
        { source: 1, quote: 'for two years.' },
        { source: 2, quote: 'Returns are free within 30 days.' },
      ],
      sources,
    );
    expect(result.citations).toEqual([
      { source: 1, documentId: 7, documentName: 'warranty.pdf', page: 2, quote: 'for two years.' },
      {
        source: 2,
        documentId: 9,
        documentName: 'faq.pdf',
        page: 5,
        quote: 'Returns are free within 30 days.',
      },
    ]);
    expect(result.answer).toBe('Two years [S1]; free returns [S2].');
  });

  it('drops a quote that is not in its Source, and removes its marker from the Answer', () => {
    const result = verifyCitations(
      'Two years [S1]; free returns [S2].',
      [
        { source: 1, quote: 'for two years.' },
        { source: 2, quote: 'for two years.' },
      ],
      sources,
    );
    expect(result.citations.map((c) => c.source)).toEqual([1]);
    expect(result.answer).toBe('Two years [S1]; free returns.');
  });

  it('drops a Citation of a Source that does not exist', () => {
    const result = verifyCitations('Yes [S3].', [{ source: 3, quote: 'for two years.' }], sources);
    expect(result.citations).toEqual([]);
    expect(result.answer).toBe('Yes.');
  });

  it('keeps one Citation when the model repeats it', () => {
    const claim = { source: 1, quote: 'for two years.' };
    expect(verifyCitations('Yes [S1].', [claim, claim], sources).citations).toHaveLength(1);
  });
});
