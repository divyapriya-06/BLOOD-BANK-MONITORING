import { useState } from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../../app/AuthContext";
import { ErrorBanner } from "../../components/ui/FeedbackBanner";
import {
  DropletIcon,
  EyeIcon,
  EyeOffIcon,
  FlaskIcon,
  PackageCheckIcon,
  PulseIcon,
  ShieldCheckIcon
} from "../../components/ui/Icons";

export function LoginPage() {
  const { user, login } = useAuth();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  if (user) return <Navigate to="/dashboard" replace />;

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await login(identifier, password);
    } catch (requestError) {
      setError(requestError.response?.data?.error?.message || "Login failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="relative flex min-h-screen bg-slate-950 text-slate-900">
      <div
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_20%_20%,_rgba(190,18,60,0.34),_transparent_48%),radial-gradient(circle_at_85%_80%,_rgba(30,64,175,0.25),_transparent_52%)]"
        aria-hidden="true"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-8 px-4 py-10 lg:grid-cols-12 lg:px-8">
        {/* Left Editorial Clinical Showcase */}
        <section className="hidden flex-col justify-between space-y-8 pr-4 text-white lg:col-span-7 lg:flex animate-fade-up">
          <div>
            <div className="inline-flex items-center gap-2 rounded-full border border-rose-400/30 bg-rose-500/10 px-3.5 py-1.5 text-xs font-semibold uppercase tracking-wider text-rose-200">
              <PulseIcon className="h-3.5 w-3.5 text-rose-300" />
              <span>Clinical Transfusion &amp; Cold-Chain Platform</span>
            </div>

            <h2 className="mt-6 text-4xl font-bold leading-tight tracking-tight text-white xl:text-5xl">
              Precision oversight from{" "}
              <span className="bg-gradient-to-r from-rose-300 via-rose-200 to-amber-200 bg-clip-text text-transparent">
                donor screening
              </span>{" "}
              to bedside issue.
            </h2>

            <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-300">
              Role-scoped operational telemetry for hospital blood banks, clinical departments, and compliance administrators.
            </p>
          </div>

          {/* Animated Hemodynamic SVG Waveform Card */}
          <div className="clinical-grid-bg relative overflow-hidden rounded-3xl border border-white/10 bg-white/5 p-6 backdrop-blur-md">
            <div className="flex items-center justify-between text-xs text-slate-300">
              <span className="font-mono uppercase tracking-wider text-rose-200">Live Workflow Integrity</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-medium text-emerald-300 ring-1 ring-emerald-400/30">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true" />
                Audit Trail Active
              </span>
            </div>

            <svg className="mt-4 h-16 w-full" viewBox="0 0 520 72" fill="none" aria-hidden="true">
              <path
                d="M0 40 H90 L110 40 L124 14 L140 60 L156 26 L168 40 H255 L275 40 L289 10 L305 62 L321 24 L333 40 H425 L443 18 L458 56 L472 32 L482 40 H520"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="2"
              />
              <path
                d="M0 40 H90 L110 40 L124 14 L140 60 L156 26 L168 40 H255 L275 40 L289 10 L305 62 L321 24 L333 40 H425 L443 18 L458 56 L472 32 L482 40 H520"
                stroke="url(#ecgGrad)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeDasharray="520"
                className="animate-ecg-flow"
              />
              <defs>
                <linearGradient id="ecgGrad" x1="0" y1="0" x2="520" y2="0" gradientUnits="userSpaceOnUse">
                  <stop stopColor="#fb7185" stopOpacity="0.2" />
                  <stop offset="0.5" stopColor="#fda4af" />
                  <stop offset="1" stopColor="#fecdd3" />
                </linearGradient>
              </defs>
            </svg>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-3.5 animate-float">
                <ShieldCheckIcon className="h-4 w-4 text-rose-300" />
                <p className="mt-2 text-xs font-semibold text-white">Verified Screening</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Explicit staff review decisions</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-3.5">
                <FlaskIcon className="h-4 w-4 text-sky-300" />
                <p className="mt-2 text-xs font-semibold text-white">Component Ledger</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Expiry &amp; low-stock alerts</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-slate-900/50 p-3.5">
                <PackageCheckIcon className="h-4 w-4 text-emerald-300" />
                <p className="mt-2 text-xs font-semibold text-white">Traceable Issue</p>
                <p className="mt-0.5 text-[11px] text-slate-400">Clinical authorization logs</p>
              </div>
            </div>
          </div>
        </section>

        {/* Right Tactile Sign-In Card */}
        <section className="mx-auto w-full max-w-md lg:col-span-5 animate-fade-up">
          <div className="overflow-hidden rounded-3xl border border-white/15 bg-white shadow-2xl">
            <div className="border-b border-slate-100 bg-gradient-to-r from-rose-900 via-rose-800 to-rose-700 px-7 py-6 text-white">
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/15 ring-1 ring-white/25">
                  <DropletIcon className="h-6 w-6 text-rose-100" />
                </div>
                <div>
                  <h1 className="text-xl font-bold tracking-tight">Hospital Blood Bank</h1>
                  <p className="text-xs font-medium text-rose-100/90">Authorized Clinical Access Portal</p>
                </div>
              </div>
            </div>

            <form onSubmit={submit} className="p-7 sm:p-8">
              <p className="mb-5 text-sm leading-relaxed text-slate-600">
                Sign in with your hospital identifier to enter your role-assigned clinical workspace.
              </p>
              <ErrorBanner message={error} className="mb-5" />

              <label className="ui-label mb-4">
                User identifier
                <input
                  className="ui-input"
                  placeholder="e.g. staff-1 or admin-1"
                  value={identifier}
                  onChange={(event) => setIdentifier(event.target.value)}
                  autoComplete="username"
                />
              </label>

              <label className="ui-label mb-6">
                Password
                <div className="relative">
                  <input
                    type={showPassword ? "text" : "password"}
                    className="ui-input pr-10"
                    placeholder="Enter your password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((value) => !value)}
                    className="absolute inset-y-0 right-0 flex items-center px-3 text-slate-400 transition hover:text-slate-600"
                    aria-label={showPassword ? "Hide password" : "Show password"}
                  >
                    {showPassword ? <EyeOffIcon className="h-4 w-4" /> : <EyeIcon className="h-4 w-4" />}
                  </button>
                </div>
              </label>

              <button disabled={submitting} className="ui-btn-primary w-full py-3">
                {submitting ? "Signing in…" : "Sign in"}
              </button>

              <div className="mt-6 flex items-center justify-center gap-1.5 border-t border-slate-100 pt-5 text-xs text-slate-400">
                <ShieldCheckIcon className="h-3.5 w-3.5 text-slate-400" />
                <span>Session tokens &amp; clinical actions are audited</span>
              </div>
            </form>
          </div>
        </section>
      </div>
    </main>
  );
}
