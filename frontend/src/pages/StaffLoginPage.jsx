import { Lock } from "lucide-react";
import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/client";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";

const DEMO_STAFF = [
  ["Administrator", "admin@psycare.com", "Admin12345!"],
  ["Psikolog", "arta.dema@psycare.local", "Therapist12345!"],
];

export default function StaffLoginPage() {
  const { user, ready, login, logout } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) return null;
  // Already staff in this tab → home. Patient session stays on this form so you can switch.
  if (user && user.role !== "patient") return <Navigate to="/" replace />;

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(email, password);
      navigate("/");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      heading="Paneli i stafit të klinikës"
      description="Termine, dosje pacientësh, shënime klinike, raporte dhe faturim."
      footer={
        import.meta.env.DEV ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
            <p className="mb-2 font-semibold uppercase tracking-wide text-slate-500">Llogari demo</p>
            <ul className="space-y-1">
              {DEMO_STAFF.map(([role, demoEmail, demoPassword]) => (
                <li key={demoEmail}>
                  <button
                    type="button"
                    className="text-left hover:text-brand"
                    onClick={() => {
                      setEmail(demoEmail);
                      setPassword(demoPassword);
                    }}
                  >
                    <span className="font-semibold">{role}:</span> {demoEmail} · {demoPassword}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null
      }
    >
      <div className="card p-6">
        <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          <Lock size={13} />
          Vetëm për stafin
        </div>
        <h2 className="mt-2 text-xl font-semibold tracking-tight">Hyrje në panel</h2>
        <p className="mt-1 text-sm text-slate-500">Administrator ose psikolog. Llogaritë i krijon administratori.</p>
        {user?.role === "patient" ? (
          <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Në këtë tab jeni i kyçur si pacient ({user.full_name}). Hyrja si staf e zëvendëson atë sesion këtu. Për të dyja njëkohësisht, hapni{" "}
            <a href="/login" target="_blank" rel="noreferrer" className="font-medium underline">
              pacientin në një tab të ri
            </a>
            .{" "}
            <button type="button" className="font-medium underline" onClick={logout}>
              Dil nga pacienti
            </button>
          </p>
        ) : null}
        <form className="mt-5 space-y-4" onSubmit={submit}>
          <label className="block">
            <span className="label">Email</span>
            <input className="field" type="email" autoComplete="username" value={email} onChange={(event) => setEmail(event.target.value)} required autoFocus />
          </label>
          <label className="block">
            <span className="label">Fjalëkalimi</span>
            <input className="field" type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} required />
          </label>
          {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
          <button className="btn-primary w-full" type="submit" disabled={busy}>
            {busy ? "Duke hyrë…" : "Hyr"}
          </button>
        </form>
      </div>
    </AuthLayout>
  );
}
