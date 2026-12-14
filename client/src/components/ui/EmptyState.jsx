export function EmptyState({ message, className = "mt-5" }) {
  return (
    <div className={`${className} ui-card px-6 py-10 text-center`}>
      <p className="text-sm font-medium text-slate-600">{message}</p>
    </div>
  );
}

