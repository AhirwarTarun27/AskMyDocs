import express from 'express';
import { type ApiError, type AskEvent, endpoints, maxQuestionLength } from '@askmydocs/shared';
import { errorName } from '../../platform/log';
import { route } from '../../platform/route';
import { type AskDeps, askQuestion } from './ask';

export interface AskRoutesDeps extends Omit<AskDeps, 'embedder'> {
  /** Loads the embedding model on the first Question, not at startup. */
  loadEmbedder: () => Promise<AskDeps['embedder']>;
}

/** POST /ask: streams the Answer as newline-delimited JSON events. Mount behind requireSession. */
export function askRoutes({ loadEmbedder, ...deps }: AskRoutesDeps) {
  const router = express.Router();

  route(router, endpoints.ask, express.json({ limit: '16kb' }), async (req, res) => {
    const parsed = endpoints.ask.request.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: `Write a Question of up to ${maxQuestionLength} characters.`,
      } satisfies ApiError);
      return;
    }

    // The browser may leave mid-Answer; stop reading from the model then.
    let gone = false;
    res.on('close', () => (gone = true));
    const send = (event: AskEvent) => res.write(`${JSON.stringify(event)}\n`);

    res.status(200).type('application/x-ndjson');
    try {
      const embedder = await loadEmbedder();
      const events = askQuestion({ ...deps, embedder }, res.locals.user.id, parsed.data.question);
      for await (const event of events) {
        if (gone) break;
        send(event);
      }
    } catch (err) {
      // Ids and error names only: the error may hold the Question or Document text (invariant 6).
      console.error(`POST /ask threw ${errorName(err)}`);
      send({ type: 'error', error: 'Answers are unavailable right now. Try again in a minute.' });
    }
    res.end();
  });

  return router;
}
