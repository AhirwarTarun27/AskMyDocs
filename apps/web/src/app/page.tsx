import { ApiHealth } from './api-health';

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-4 px-6 py-24">
      <h1 className="text-3xl font-semibold tracking-tight text-balance">
        Answers come only from the documents you upload, each with the passage it came from.
      </h1>
      <ApiHealth />
    </main>
  );
}
