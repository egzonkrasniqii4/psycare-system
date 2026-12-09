export default function PageHeader({ title, subtitle, action }) {
  return (
    <div className="mb-5 border-b border-slate-200 pb-4 sm:mb-6 sm:pb-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          {/* On mobile the shell already shows the section name; keep H1 for a11y but tighter. */}
          <h1 className="text-lg font-semibold tracking-tight text-ink sm:text-2xl">{title}</h1>
          {subtitle ? <p className="mt-0.5 text-sm text-slate-500 sm:mt-1">{subtitle}</p> : null}
        </div>
        {action ? <div className="flex w-full shrink-0 sm:w-auto [&>*]:w-full sm:[&>*]:w-auto">{action}</div> : null}
      </div>
    </div>
  );
}
