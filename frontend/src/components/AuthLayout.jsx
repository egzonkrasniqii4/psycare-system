import { ShieldPlus } from "lucide-react";

export default function AuthLayout({ heading, description, children, footer }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <section className="hidden flex-col justify-between bg-brand-dark p-12 text-white lg:flex">
        <div className="flex items-center gap-2.5">
          <div className="grid h-9 w-9 place-items-center rounded-md bg-white/10">
            <ShieldPlus size={18} strokeWidth={1.75} />
          </div>
          <span className="text-lg font-semibold tracking-tight">PsyCare</span>
        </div>
        <div>
          <h1 className="max-w-md text-4xl font-light leading-tight tracking-tight">{heading}</h1>
          <p className="mt-4 max-w-md text-sm font-light text-slate-200">{description}</p>
        </div>
        <span />
      </section>

      <section className="flex items-center justify-center bg-canvas px-4 py-10">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="grid h-9 w-9 place-items-center rounded-md bg-brand text-white">
              <ShieldPlus size={18} strokeWidth={1.75} />
            </div>
            <span className="text-lg font-semibold tracking-tight">PsyCare</span>
          </div>
          {children}
          {footer}
        </div>
      </section>
    </div>
  );
}
