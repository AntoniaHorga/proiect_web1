// Loading state of DS-001 and DS-004 (skeleton while the SQL aggregations run).
export default function Loading() {
  const block = 'animate-pulse rounded-lg bg-bg-surface-subtle';
  return (
    <main className="mx-auto flex max-w-7xl flex-col gap-6 px-4 py-8 sm:px-6" aria-busy="true">
      <p className="sr-only">Se încarcă indicatorii bugetari…</p>
      <div className={`${block} h-40`} />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className={`${block} h-32`} />
        ))}
      </div>
      <div className={`${block} h-72`} />
    </main>
  );
}
