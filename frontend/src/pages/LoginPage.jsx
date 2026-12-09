import { useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { errorMessage } from "../api/client";
import AuthLayout from "../components/AuthLayout";
import PhoneCodeStep from "../components/PhoneCodeStep";
import PhoneInput from "../components/PhoneInput";
import { useAuth } from "../context/AuthContext";

const DEMO_PATIENT_PHONE = "+355690000001";

export default function LoginPage() {
  const { user, ready, requestCode, verifyCode, logout } = useAuth();
  const navigate = useNavigate();
  const [phone, setPhone] = useState("");
  const [sent, setSent] = useState(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (!ready) return null;
  // Already a patient in this tab → home. Staff session stays on this form so you can switch.
  if (user?.role === "patient") return <Navigate to="/" replace />;

  async function sendCode(event) {
    event.preventDefault();
    if (!phone) {
      setError("Shkruani numrin e telefonit.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      setSent(await requestCode({ purpose: "login", phone }));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      heading="Kujdesi juaj psikologjik, në një vend"
      description="Shihni dhe caktoni terminet tuaja, kartelën dhe faturat."
      footer={
        import.meta.env.DEV ? (
          <div className="mt-4 rounded-lg border border-dashed border-slate-300 bg-white p-4 text-xs text-slate-600">
            <p className="mb-2 font-semibold uppercase tracking-wide text-slate-500">Llogari demo</p>
            <button type="button" className="text-left hover:text-brand" onClick={() => setPhone(DEMO_PATIENT_PHONE)}>
              <span className="font-semibold">Pacient:</span> {DEMO_PATIENT_PHONE} · kodi shfaqet në ekran
            </button>
          </div>
        ) : null
      }
    >
      <div className="card p-6">
        <h2 className="text-xl font-semibold tracking-tight">Hyrje për pacientët</h2>
        <p className="mt-1 text-sm text-slate-500">Do të merrni një kod me SMS. Nuk ka nevojë për fjalëkalim.</p>
        {user ? (
          <p className="mt-4 rounded-md bg-amber-50 px-3 py-2 text-sm text-amber-900">
            Në këtë tab jeni i kyçur si staf ({user.full_name}). Hyrja si pacient e zëvendëson atë sesion këtu. Për të dyja njëkohësisht, hapni{" "}
            <a href="/staff/login" target="_blank" rel="noreferrer" className="font-medium underline">
              stafin në një tab të ri
            </a>
            .{" "}
            <button type="button" className="font-medium underline" onClick={logout}>
              Dil nga stafi
            </button>
          </p>
        ) : null}
        {sent ? (
          <div className="mt-5">
            <PhoneCodeStep
              phone={sent.phone}
              debugCode={sent.debug_code}
              submitLabel="Hyr"
              onVerify={async (code) => {
                await verifyCode({ purpose: "login", phone, code });
                navigate("/");
              }}
              onResend={() => requestCode({ purpose: "login", phone })}
              onBack={() => setSent(null)}
            />
          </div>
        ) : (
          <form className="mt-5 space-y-4" onSubmit={sendCode}>
            <div>
              <span className="label">Numri i telefonit</span>
              <PhoneInput value={phone} onChange={setPhone} required autoFocus />
            </div>
            {error ? <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
            <button className="btn-primary w-full" type="submit" disabled={busy}>
              {busy ? "Duke dërguar…" : "Dërgo kodin me SMS"}
            </button>
          </form>
        )}
        <p className="mt-5 border-t border-slate-200 pt-4 text-center text-sm text-slate-500">
          Nuk keni llogari?{" "}
          <Link to="/register" className="font-medium text-brand hover:underline">
            Regjistrohuni
          </Link>
        </p>
      </div>
    </AuthLayout>
  );
}
