import type { JobQueue, ProcessingJob } from '../platform/queue';

/** A JobQueue that keeps the jobs the API sends, so a test can run them by hand. */
export function recordingQueue() {
  const jobs: ProcessingJob[] = [];
  const queue: JobQueue = {
    async sendProcessing(job) {
      jobs.push(job);
    },
  };
  return { queue, jobs };
}
