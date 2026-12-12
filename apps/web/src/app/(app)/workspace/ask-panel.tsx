'use client';

import { useState, type FormEvent, type KeyboardEvent } from 'react';
import { maxQuestionLength, notFoundAnswer, type AskEvent, type Citation } from '@askmydocs/shared';
import { apiUnreachable, askQuestion } from '@/lib/api';
import { goToLogIn } from '@/lib/auth-client';
import { useThrowToErrorPage } from '@/lib/use-throw-to-error-page';

type Outcome =
  | { kind: 'answer'; answer: string; citations: Citation[] }
  | { kind: 'not-found' }
  | { kind: 'error'; message: string };

/** One Question and its Answer: text streams in unconfirmed until the outcome arrives. */
interface Exchange {
  question: string;
  streamed: string;
  outcome: Outcome | null;
}

function applyEvent(exchange: Exchange, event: AskEvent): Exchange {
  switch (event.type) {
    case 'delta':
      return { ...exchange, streamed: exchange.streamed + event.text };
    case 'answer':
      return { ...exchange, outcome: { kind: 'answer', ...event } };
    case 'not-found':
      return { ...exchange, outcome: { kind: 'not-found' } };
    case 'error':
      return { ...exchange, outcome: { kind: 'error', message: event.error } };
  }
}

/** The conversation: Questions, their streamed Answers and Verified Citations, and the box to ask. */
export function AskPanel() {
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [question, setQuestion] = useState('');
  const [pending, setPending] = useState(false);
  const throwToErrorPage = useThrowToErrorPage();

  const updateLast = (change: (exchange: Exchange) => Exchange) =>
    setExchanges((list) => [...list.slice(0, -1), change(list.at(-1)!)]);

  async function ask(event?: FormEvent) {
    event?.preventDefault();
    const text = question.trim();
    if (!text || pending) return;
    setPending(true);
    setQuestion('');
    setExchanges((list) => [...list, { question: text, streamed: '', outcome: null }]);
    const result = await askQuestion(text, (e) => updateLast((x) => applyEvent(x, e))).catch(
      throwToErrorPage,
    );
    setPending(false);
    if (!result || result.kind === 'ok') return;
    if (result.kind === 'logged-out') return goToLogIn();
    const message = result.kind === 'error' ? result.message : apiUnreachable;
    updateLast((x) => ({ ...x, outcome: { kind: 'error', message } }));
    setQuestion(text); // Not taken: give the User their Question back.
  }

  function askOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      void ask();
    }
  }

  return (
    <section aria-label="Questions and Answers" className="flex min-w-0 flex-col gap-8">
      {exchanges.length === 0 && (
        <p className="text-graphite">
          Ask a Question. Answers come only from your Ready Documents, each claim with the passage
          it came from.
        </p>
      )}
      {exchanges.map((exchange, i) => (
        <ExchangeView key={i} id={i} exchange={exchange} />
      ))}
      <form onSubmit={ask} className="sticky bottom-0 flex items-end gap-2 bg-page py-4">
        <label className="sr-only" htmlFor="question">
          Ask about your Documents
        </label>
        <textarea
          id="question"
          rows={2}
          value={question}
          maxLength={maxQuestionLength}
          onChange={(e) => setQuestion(e.target.value)}
          onKeyDown={askOnEnter}
          placeholder="Ask about your Documents..."
          className="min-w-0 flex-1 resize-none rounded border border-graphite bg-surface px-3 py-2 placeholder:text-graphite focus-visible:outline-2 focus-visible:outline-ink"
        />
        <button
          type="submit"
          disabled={pending || !question.trim()}
          className="rounded bg-ink px-4 py-2 font-semibold text-page disabled:opacity-60"
        >
          {pending ? 'Asking...' : 'Ask'}
        </button>
      </form>
    </section>
  );
}

function ExchangeView({ id, exchange }: { id: number; exchange: Exchange }) {
  const { question, streamed, outcome } = exchange;
  return (
    <article className="flex max-w-prose flex-col gap-3">
      <p className="font-semibold whitespace-pre-wrap">{question}</p>
      <div aria-live="polite">
        {outcome === null && (
          <>
            {/* Not yet checked: graphite until the Citations are verified. */}
            {streamed && <p className="whitespace-pre-wrap text-graphite">{streamed}</p>}
            <p className="text-sm text-graphite">
              {streamed ? 'Checking citations...' : 'Searching your Documents...'}
            </p>
          </>
        )}
        {outcome?.kind === 'answer' && <AnswerView id={id} {...outcome} />}
        {outcome?.kind === 'not-found' && (
          <p className="border border-dashed border-graphite px-4 py-3">{notFoundAnswer}</p>
        )}
        {outcome?.kind === 'error' && <p className="text-redline">{outcome.message}</p>}
      </div>
    </article>
  );
}

/** The Answer as plain text (never HTML, invariant 5), its [Cn] markers linking to Citations. */
function AnswerView({
  id,
  answer,
  citations,
}: {
  id: number;
  answer: string;
  citations: Citation[];
}) {
  const anchor = (marker: number) => `answer-${id}-citation-${marker}`;
  return (
    <div className="flex flex-col gap-4">
      <p className="whitespace-pre-wrap">
        {answer.split(/(\[C\d+\])/).map((part, i) => {
          const marker = /^\[C(\d+)\]$/.exec(part)?.[1];
          if (!marker) return part;
          return (
            <sup key={i}>
              <a href={`#${anchor(Number(marker))}`} className="text-graphite hover:text-ink">
                [{marker}]
              </a>
            </sup>
          );
        })}
      </p>
      <ol className="flex flex-col gap-4">
        {citations.map((c, i) => (
          <li
            key={i}
            id={
              citations.findIndex((o) => o.marker === c.marker) === i ? anchor(c.marker) : undefined
            }
            className="flex flex-col gap-1"
          >
            <blockquote className="font-serif text-lg leading-relaxed">
              <span className="bg-marker px-0.5 text-marker-ink [box-decoration-break:clone]">
                {c.quote}
              </span>
            </blockquote>
            <p className="text-sm text-graphite">
              [{c.marker}] {c.documentName}, page {c.page}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
