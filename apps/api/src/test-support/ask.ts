import type { AnswerModel } from '../modules/ask';
import { loadEmbedder } from '../modules/processing';

/** createApp's Ask dependencies for tests that never ask: the model refuses to be called. */
export const noAsk = {
  answerModel: {
    stream() {
      throw new Error('This test does not ask Questions.');
    },
  } satisfies AnswerModel,
  loadEmbedder,
};
