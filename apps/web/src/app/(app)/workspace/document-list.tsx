import type { DocumentSummary } from '@askmydocs/shared';

/** The User's Documents, each with its Version Status as docs/design.md (States) draws it. */
export function DocumentList({ documents }: { documents: DocumentSummary[] }) {
  if (documents.length === 0) return <p className="text-graphite">No Documents yet.</p>;
  return (
    <ul className="flex flex-col divide-y divide-rule border-y border-rule">
      {documents.map((d) => (
        <li key={d.id} className="flex flex-col gap-1 py-3">
          <span className="break-words">{d.name}</span>
          <Status document={d} />
        </li>
      ))}
    </ul>
  );
}

function Status({ document }: { document: DocumentSummary }) {
  switch (document.status) {
    case 'queued':
      return <span className="text-sm text-graphite">Queued</span>;
    case 'processing':
      return (
        <span className="flex flex-col gap-1">
          <span className="text-sm text-graphite">Processing</span>
          <span aria-hidden className="block h-0.5 w-24 overflow-hidden bg-rule">
            <span className="block h-full w-1/3 bg-graphite motion-safe:animate-sweep" />
          </span>
        </span>
      );
    case 'ready':
      return (
        <span className="text-sm text-graphite">
          {document.pageCount} {document.pageCount === 1 ? 'page' : 'pages'}
        </span>
      );
    case 'failed':
      return (
        <span className="text-sm">
          <span className="text-redline">Failed</span>
          {document.failureReason && <span className="block">{document.failureReason}</span>}
        </span>
      );
  }
}
