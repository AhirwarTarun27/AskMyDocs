import type { AskEvent } from '@askmydocs/shared';
import type { Db } from '../../platform/db/client';
import type { Embedder } from '../processing';
import { createAnswerSplitter, parseCitations } from './answer-format';
import type { AnswerModel } from './answer-model';
import { verifyCitations } from './cite';
import { retrieveChunks } from './data';
import { buildPrompt } from './prompt';

/** bge's instruction for retrieval queries; Chunks are embedded without it (research note). */
const questionPrefix = 'Represent this sentence for searching relevant passages: ';

/** Retrieval defaults (docs/plan.md): best 20 candidates, top 5 sent to the model. */
const candidates = 20;
const chunksInPrompt = 5;

export interface AskDeps {
  db: Db;
  embedder: Embedder;
  answerModel: AnswerModel;
  /** Below this cosine similarity a Chunk is not relevant enough to answer from. */
  relevanceThreshold: number;
}

/**
 * Answers the User's Question from their own Ready Latest Versions, as the events the
 * route streams: Answer text as it arrives, then the verified Answer or the Not-Found Answer.
 */
export async function* askQuestion(
  { db, embedder, answerModel, relevanceThreshold }: AskDeps,
  userId: string,
  question: string,
): AsyncGenerator<AskEvent> {
  const [embedding] = await embedder.embed([questionPrefix + question]);
  const retrieved = await retrieveChunks(db, userId, embedding!, candidates);
  const chunks = retrieved
    .filter((c) => c.similarity >= relevanceThreshold)
    .slice(0, chunksInPrompt);
  if (chunks.length === 0) {
    // Nothing relevant: the model is not called (ADR 0004).
    yield { type: 'not-found' };
    return;
  }

  const splitter = createAnswerSplitter();
  for await (const delta of answerModel.stream(buildPrompt(question, chunks))) {
    const text = splitter.push(delta);
    if (text) yield { type: 'delta', text };
  }
  const { rest, answer, citationsBlock } = splitter.finish();
  if (rest) yield { type: 'delta', text: rest };

  const verified = verifyCitations(answer, parseCitations(citationsBlock), chunks);
  yield verified.citations.length === 0
    ? { type: 'not-found' }
    : { type: 'answer', answer: verified.answer, citations: verified.citations };
}
