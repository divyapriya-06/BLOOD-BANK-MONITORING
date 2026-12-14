export function PaginationBar({ pagination, page, setPage, showTotal = false }) {
  if (!pagination || pagination.pages <= 1) return null;
  return (
    <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200/80 bg-white px-4 py-3 shadow-card">
      <span className="text-sm text-slate-600">
        Page {page} of {pagination.pages}{showTotal ? ` · ${pagination.total} records` : ""}
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          className="ui-btn-outline px-3 py-1.5 text-xs"
          disabled={page <= 1}
          onClick={() => setPage((value) => value - 1)}
        >
          Previous
        </button>
        <button
          type="button"
          className="ui-btn-outline px-3 py-1.5 text-xs"
          disabled={page >= pagination.pages}
          onClick={() => setPage((value) => value + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}

