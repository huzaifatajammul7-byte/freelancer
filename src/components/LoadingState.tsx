export function Spinner({ label = 'Loading...' }: { label?: string }) {
  return (
    <div className="inline-flex items-center gap-2.5 text-sm text-neutral-600" role="status" aria-live="polite">
      <span
        className="w-4 h-4 rounded-full border-2 border-purple-200 border-t-purple-700 animate-spin shrink-0"
        aria-hidden="true"
      />
      <span>{label}</span>
    </div>
  );
}

export function SkeletonCardGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 md:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="p-6 bg-white border border-neutral-200 rounded-xl space-y-4">
          <div className="h-3 w-28 rounded fh-skeleton" />
          <div className="h-5 w-3/4 rounded fh-skeleton" />
          <div className="space-y-2">
            <div className="h-3 w-full rounded fh-skeleton" />
            <div className="h-3 w-5/6 rounded fh-skeleton" />
          </div>
          <div className="pt-4 border-t border-neutral-100 flex justify-between">
            <div className="h-3 w-24 rounded fh-skeleton" />
            <div className="h-3 w-16 rounded fh-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function SkeletonRows({ count = 3 }: { count?: number }) {
  return (
    <div className="space-y-4" aria-busy="true" aria-label="Loading items">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="p-6 bg-white border border-neutral-200 rounded-xl flex flex-col md:flex-row justify-between gap-4">
          <div className="space-y-2.5 flex-1">
            <div className="h-3 w-40 rounded fh-skeleton" />
            <div className="h-5 w-2/3 rounded fh-skeleton" />
            <div className="h-3 w-full max-w-xl rounded fh-skeleton" />
          </div>
          <div className="flex flex-col items-end gap-2 shrink-0">
            <div className="h-5 w-28 rounded fh-skeleton" />
            <div className="h-9 w-32 rounded-lg fh-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
