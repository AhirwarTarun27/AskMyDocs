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
    const result = run(['Two years [S1].', `\n${citationsHeading}\n`, '[S1] "for two years."']);
    expect(result.forwarded).toBe('Two years [S1].\n');
    expect(result.answer).toBe('Two years [S1].');
    expect(result.citationsBlock).toBe('\n[S1] "for two years."');
  });

  it('never forwards a heading split across deltas', () => {
    const half = citationsHeading.length / 2;
    const result = run([
      'Yes [S2].\n',
      citationsHeading.slice(0, half),
      citationsHeading.slice(half),
      '\n[S2] "quote"',
    ]);
    expect(result.forwarded).toBe('Yes [S2].\n');
    expect(result.citationsBlock).toBe('\n[S2] "quote"');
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
  it('reads one source number and quote per line', () => {
    expect(parseCitations('\n[S1] "for two years."\n[S3]  "It does not cover it."\n')).toEqual([
      { source: 1, quote: 'for two years.' },
      { source: 3, quote: 'It does not cover it.' },
    ]);
  });

  it('keeps double quotes inside a quote', () => {
    expect(parseCitations('[S2] "the so-called "basic" plan"')).toEqual([
      { source: 2, quote: 'the so-called "basic" plan' },
    ]);
  });

  it('skips lines that do not follow the format', () => {
    expect(parseCitations('none\n[S] "x"\nS1 "y"\n[S1] no quotes')).toEqual([]);
  });
});
