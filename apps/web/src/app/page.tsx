import { ApiHealth } from './api-health';

export default function Home() {
  return (
    <main className="mx-auto flex max-w-3xl flex-1 flex-col gap-4 px-6 py-24">
      <h1 className="text-3xl font-semibold">AskMyDocs</h1>
      <ApiHealth />
    </main>
  );
}
