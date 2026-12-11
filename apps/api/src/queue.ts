import { PgBoss } from 'pg-boss';

/** The pg-boss queue of Versions waiting for Processing (ADR 0008). */
export const processingQueue = 'process-version';

/** Ids only: jobs outlive Documents in pg-boss's own tables, so they must hold no content. */
export interface ProcessingJob {
  userId: string;
  versionId: number;
}

export interface JobQueue {
  sendProcessing(job: ProcessingJob): Promise<void>;
}

/** Starts pg-boss (creating its schema on first run) and makes sure our queue exists. */
export async function startBoss(connectionString: string) {
  const boss = new PgBoss({ connectionString });
  // Without a listener, a lost database connection would crash the process. The name
  // only: an error from a query can hold its values (invariant 6).
  boss.on('error', (err) => console.error('pg-boss error', err.name));
  await boss.start();
  await boss.createQueue(processingQueue, { retryLimit: 2, retryDelay: 30 });
  return boss;
}

export function pgBossQueue(boss: PgBoss): JobQueue {
  return {
    async sendProcessing(job) {
      await boss.send(processingQueue, job);
    },
  };
}
