const STATUS_STYLES = {
  AVAILABLE: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  APPROVED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  FULFILLED: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  ISSUED: "bg-teal-50 text-teal-800 ring-teal-200",
  ACTIVE: "bg-emerald-50 text-emerald-800 ring-emerald-200",
  PENDING: "bg-amber-50 text-amber-800 ring-amber-200",
  UNDER_REVIEW: "bg-sky-50 text-sky-800 ring-sky-200",
  IN_PROGRESS: "bg-sky-50 text-sky-800 ring-sky-200",
  RESERVED: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  RESERVING: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  ISSUING: "bg-indigo-50 text-indigo-800 ring-indigo-200",
  PARTIALLY_FULFILLED: "bg-blue-50 text-blue-800 ring-blue-200",
  PARTIALLY_ISSUED: "bg-blue-50 text-blue-800 ring-blue-200",
  REJECTED: "bg-rose-50 text-rose-800 ring-rose-200",
  EXPIRED: "bg-rose-50 text-rose-800 ring-rose-200",
  FAILED: "bg-rose-50 text-rose-800 ring-rose-200",
  DISCARDED: "bg-slate-100 text-slate-700 ring-slate-200",
  CANCELLED: "bg-slate-100 text-slate-700 ring-slate-200",
  CANCELLING: "bg-slate-100 text-slate-700 ring-slate-200",
  INACTIVE: "bg-slate-100 text-slate-600 ring-slate-200"
};

const URGENCY_STYLES = {
  EMERGENCY: "bg-rose-100 text-rose-900 ring-rose-300 font-semibold",
  URGENT: "bg-amber-100 text-amber-900 ring-amber-300 font-semibold",
  ROUTINE: "bg-slate-100 text-slate-700 ring-slate-200"
};

export function formatLabel(value = "") {
  return String(value).replaceAll("_", " ");
}

export function StatusBadge({ status, label }) {
  const key = String(status || "").toUpperCase();
  const styles = STATUS_STYLES[key] || "bg-slate-100 text-slate-700 ring-slate-200";
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${styles}`}>
      {label ?? formatLabel(status)}
    </span>
  );
}

export function UrgencyBadge({ urgency }) {
  const key = String(urgency || "").toUpperCase();
  const styles = URGENCY_STYLES[key] || URGENCY_STYLES.ROUTINE;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs ring-1 ring-inset ${styles}`}>
      {key === "EMERGENCY" && (
        <span className="relative flex h-2 w-2" aria-hidden="true">
          <span className="absolute inline-flex h-full w-full animate-pulse-beacon rounded-full bg-rose-500 opacity-75" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-rose-600" />
        </span>
      )}
      {formatLabel(urgency)}
    </span>
  );
}

export function BloodGroupBadge({ bloodGroup }) {
  if (!bloodGroup) return <span className="text-slate-400">—</span>;
  return (
    <span className="inline-flex min-w-[2.4rem] items-center justify-center rounded-lg bg-gradient-to-b from-rose-50 to-rose-100/70 px-2 py-0.5 font-mono text-xs font-bold text-rose-800 ring-1 ring-inset ring-rose-200/80">
      {bloodGroup}
    </span>
  );
}
