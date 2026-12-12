import { describe, expect, it } from 'vitest';
import { citationsHeading, createAnswerSplitter, parseCitations } from './answer-format';

/** Pushes `deltas` one by one and returns what the splitter let through, then its result. */
function run(deltas: string[]) {
  const splitter = createAnswerSplitter();
  const pushed = deltas.map((d) => splitter.push(d)).join('');
  const { rest, ...result } = splitter.finish();
  return { forwarded: pushed + rest, ...result };
}

describe('createAnswerSplitter', () => {
  it('forwards the Answer text and holds back the citations block', () => {
    const result = run(['Two years [C1].', `\n${citationsHeading}\n`, '[C1] "for two years."']);
    expect(result.forwarded).toBe('Two years [C1].\n');
    expect(result.answer).toBe('Two years [C1].');
    expect(result.citationsBlock).toBe('\n[C1] "for two years."');
  });

  it('never forwards a heading split across deltas', () => {
    const half = citationsHeading.length / 2;
    const result = run([
      'Yes [C2].\n',
      citationsHeading.slice(0, half),
      citationsHeading.slice(half),
      '\n[C2] "quote"',
    ]);
    expect(result.forwarded).toBe('Yes [C2].\n');
    expect(result.citationsBlock).toBe('\n[C2] "quote"');
  });

  it('forwards held-back text once it turns out not to be the heading', () => {
    const result = run(['A', '==', 'B']);
    expect(result.forwarded).toBe('A==B');
    expect(result.answer).toBe('A==B');
    expect(result.citationsBlock).toBe('');
  });

  it('forwards text held back at the end of the stream from finish()', () => {
    const result = run(['Done ==']);
    expect(result.forwarded).toBe('Done ==');
    expect(result.answer).toBe('Done ==');
  });
});

describe('parseCitations', () => {
  it('reads one marker number and quote per line', () => {
    expect(parseCitations('\n[C1] "for two years."\n[C3]  "It does not cover it."\n')).toEqual([
      { marker: 1, quote: 'for two years.' },
      { marker: 3, quote: 'It does not cover it.' },
    ]);
  });

  it('keeps double quotes inside a quote', () => {
    expect(parseCitations('[C2] "the so-called "basic" plan"')).toEqual([
      { marker: 2, quote: 'the so-called "basic" plan' },
    ]);
  });

  it('skips lines that do not follow the format', () => {
    expect(parseCitations('none\n[C] "x"\nC1 "y"\n[C1] no quotes')).toEqual([]);
  });
});
