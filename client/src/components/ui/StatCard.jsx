import { AnimatedCounter } from "./Motion";

const TONES = {
  rose: { accent: "from-rose-600 to-rose-700", iconBg: "bg-rose-50 text-rose-700 ring-rose-200/70" },
  emerald: { accent: "from-emerald-500 to-emerald-600", iconBg: "bg-emerald-50 text-emerald-700 ring-emerald-200/70" },
  blue: { accent: "from-blue-600 to-blue-700", iconBg: "bg-blue-50 text-blue-700 ring-blue-200/70" },
  amber: { accent: "from-amber-400 to-amber-500", iconBg: "bg-amber-50 text-amber-700 ring-amber-200/70" },
  indigo: { accent: "from-indigo-500 to-indigo-600", iconBg: "bg-indigo-50 text-indigo-700 ring-indigo-200/70" },
  slate: { accent: "from-slate-400 to-slate-500", iconBg: "bg-slate-100 text-slate-700 ring-slate-200/80" }
};

export function StatCard({ label, value, tone = "rose", icon: Icon, hint }) {
  const palette = TONES[tone] || TONES.rose;
  return (
    <article className="ui-card-interactive group relative overflow-hidden p-5">
      <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${palette.accent}`} aria-hidden="true" />
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">{label}</h3>
          <p className="mt-2 font-sans text-3xl font-bold tabular-nums tracking-tight text-slate-900 transition-transform duration-300 group-hover:translate-x-0.5">
            <AnimatedCounter value={value} />
          </p>
          {hint && <p className="mt-1.5 text-xs text-slate-500">{hint}</p>}
        </div>
        {Icon && (
          <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ring-1 transition-transform duration-300 group-hover:scale-105 ${palette.iconBg}`}>
            <Icon className="h-5 w-5" />
          </div>
        )}
      </div>
    </article>
  );
}
