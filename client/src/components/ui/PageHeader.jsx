import { Link } from "react-router-dom";
import { ArrowLeftIcon } from "./Icons";

export function PageHeader({ title, subtitle, backTo, backLabel, actions }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        {backTo && (
          <Link
            to={backTo}
            className="mb-2 inline-flex items-center gap-1.5 text-sm font-medium text-rose-700 transition hover:text-rose-900"
          >
            <ArrowLeftIcon className="h-3.5 w-3.5" />
            <span>{backLabel}</span>
          </Link>
        )}
        <h2 className="text-2xl font-bold tracking-tight text-slate-900">{title}</h2>
        {subtitle && <p className="mt-1 text-sm text-slate-600">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </div>
  );
}

