import { AlertTriangleIcon, CheckCircleIcon } from "./Icons";

export function ErrorBanner({ message, className = "mt-4" }) {
  if (!message) return null;
  return (
    <div role="alert" className={`${className} flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800`}>
      <AlertTriangleIcon className="mt-0.5 h-4 w-4 shrink-0 text-rose-600" />
      <span>{message}</span>
    </div>
  );
}

export function SuccessBanner({ message, className = "mt-4" }) {
  if (!message) return null;
  return (
    <div role="status" className={`${className} flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800`}>
      <CheckCircleIcon className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
      <span>{message}</span>
    </div>
  );
}

export function LoadingState({ message = "Loading…", className = "mt-5" }) {
  return (
    <div role="status" className={`${className} flex items-center gap-3 rounded-xl border border-slate-200/80 bg-white px-5 py-6 text-sm text-slate-600 shadow-card`}>
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-slate-200 border-t-rose-700" aria-hidden="true" />
      <span>{message}</span>
    </div>
  );
}

