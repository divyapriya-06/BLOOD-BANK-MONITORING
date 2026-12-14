import { useEffect, useState } from "react";
import { prefersReducedMotion, useRevealOnScroll, useScrollProgress } from "../../hooks/useMotion";
import { CheckCircleIcon } from "./Icons";

export function ScrollProgressBar() {
  const { progress } = useScrollProgress();
  return (
    <div className="pointer-events-none h-0.5 w-full bg-white/10" aria-hidden="true">
      <div
        className="h-full bg-gradient-to-r from-rose-300 via-amber-200 to-white transition-[width] duration-75"
        style={{ width: `${Math.round(progress * 100)}%` }}
      />
    </div>
  );
}

export function ScrollToTopButton() {
  const { scrollY } = useScrollProgress();
  if (scrollY < 280) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" })}
      aria-label="Scroll to top"
      className="fixed bottom-6 right-6 z-40 inline-flex h-11 w-11 items-center justify-center rounded-full border border-slate-200/90 bg-white/90 text-slate-700 shadow-lg backdrop-blur-md transition hover:-translate-y-0.5 hover:border-rose-300 hover:text-rose-700 active:scale-95 animate-fade-up"
    >
      <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m18 15-6-6-6 6" />
      </svg>
    </button>
  );
}

export function RevealSection({ children, delay = 0, className = "" }) {
  const { ref, visible, style } = useRevealOnScroll(delay);
  return (
    <div
      ref={ref}
      style={style}
      className={`reveal-base ${visible ? "is-visible" : ""} ${className}`}
    >
      {children}
    </div>
  );
}

export function AnimatedCounter({ value }) {
  const numeric = Number(value ?? 0);
  const isTestEnv = typeof import.meta !== "undefined" && import.meta.env?.MODE === "test";
  const skipAnimation = isTestEnv || !Number.isFinite(numeric) || prefersReducedMotion();
  const [displayValue, setDisplayValue] = useState(numeric);

  useEffect(() => {
    if (skipAnimation) {
      setDisplayValue(numeric);
      return undefined;
    }

    let frame = 0;
    const duration = 450;
    const start = performance.now();
    const from = 0;

    const tick = (now) => {
      const elapsed = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - elapsed, 3);
      setDisplayValue(Math.round(from + (numeric - from) * eased));
      if (elapsed < 1) {
        frame = window.requestAnimationFrame(tick);
      }
    };

    frame = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(frame);
  }, [numeric, skipAnimation]);

  return <>{Number.isFinite(numeric) ? displayValue : (value ?? 0)}</>;
}

export function LifecycleStepper({ steps }) {
  return (
    <div className="ui-card p-4 sm:p-5">
      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((step, index) => {
          const isDone = step.state === "done";
          const isActive = step.state === "active";
          const isRejected = step.state === "rejected";

          return (
            <li key={step.label} className="relative flex items-center gap-3">
              <div
                className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xs font-bold ring-2 transition-all duration-300 ${
                  isRejected
                    ? "bg-rose-100 text-rose-800 ring-rose-300"
                    : isDone
                      ? "bg-emerald-600 text-white ring-emerald-200"
                      : isActive
                        ? "bg-rose-700 text-white ring-rose-200 shadow-glow"
                        : "bg-slate-100 text-slate-400 ring-slate-200"
                }`}
              >
                {isDone ? <CheckCircleIcon className="h-4 w-4" /> : index + 1}
              </div>
              <div className="min-w-0">
                <p className={`truncate text-xs font-semibold uppercase tracking-wider ${
                  isRejected
                    ? "text-rose-700"
                    : isActive || isDone
                      ? "text-slate-900"
                      : "text-slate-400"
                }`}>
                  {step.label}
                </p>
                {step.caption && <p className="truncate text-xs text-slate-500">{step.caption}</p>}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

