import { Lock, Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useParams, useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import DateInput from "../components/DateInput";
import Modal from "../components/Modal";
import PageHeader from "../components/PageHeader";
import PatientPicker from "../components/PatientPicker";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { formatDate, formatWhen } from "../utils/format";
import { REPORT_SECTIONS } from "../utils/reports";

const today = () => new Date().toLocaleDateString("en-CA");

const EMPTY = {
  title: "Vlerësim psikologjik",
  assessment_date: today(),
  therapist: "",
  ...Object.fromEntries(REPORT_SECTIONS.map((section) => [section.key, ""])),
};

function patientFromReport(report) {
  return {
    id: report.patient,
    first_name: report.patient_first_name,
    last_name: report.patient_last_name,
    date_of_birth: report.patient_date_of_birth,
  };
}

export default function ReportEditorPage() {
  const { reportId } = useParams();
  const [searchParams] = useSearchParams();
  const presetPatient = searchParams.get("patient");
  const { user } = useAuth();
  const isAdmin = user.role === "admin";
  const navigate = useNavigate();
  const [report, setReport] = useState(null);
  const [patient, setPatient] = useState(null);
  const [dob, setDob] = useState("");
  const [therapists, setTherapists] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(Boolean(reportId || presetPatient));
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmFinal, setConfirmFinal] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [voidReason, setVoidReason] = useState("");

  useEffect(() => {
    if (isAdmin) api.get("/therapists/").then((response) => setTherapists(response.data));
  }, [isAdmin]);

  useEffect(() => {
    let active = true;
    setError("");
    if (reportId) {
      setLoading(true);
      api
        .get(`/medical-reports/${reportId}/`)
        .then(({ data }) => {
          if (!active) return;
          setReport(data);
          setPatient(patientFromReport(data));
          setDob(data.patient_date_of_birth || "");
          setForm(Object.fromEntries(Object.keys(EMPTY).map((key) => [key, data[key] ?? ""])));
        })
        .catch((err) => active && setError(errorMessage(err)))
        .finally(() => active && setLoading(false));
    } else {
      setReport(null);
      setForm(EMPTY);
      setPatient(null);
      if (presetPatient) {
        setLoading(true);
        api
          .get(`/patients/${presetPatient}/`)
          .then(({ data }) => active && choosePatient(data))
          .catch((err) => active && setError(errorMessage(err)))
          .finally(() => active && setLoading(false));
      }
    }
    return () => {
      active = false;
    };
  }, [reportId, presetPatient]);

  const editable = !report || (report.status === "draft" && (isAdmin || report.therapist === user.id));
  const canVoid = report?.status === "final" && (isAdmin || report.therapist === user.id);

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  function choosePatient(selected) {
    setPatient(selected);
    setDob(selected.date_of_birth || "");
    if (isAdmin && selected.assigned_therapist) {
      setForm((current) => ({ ...current, therapist: current.therapist || String(selected.assigned_therapist) }));
    }
  }

  function payload() {
    const body = { ...form };
    if (isAdmin && form.therapist) body.therapist = Number(form.therapist);
    else delete body.therapist;
    return body;
  }

  async function save() {
    if (!patient) {
      setError("Zgjidhni pacientin.");
      return null;
    }
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (dob !== (patient.date_of_birth || "")) {
        await api.patch(`/patients/${patient.id}/`, { date_of_birth: dob || null });
        setPatient((current) => ({ ...current, date_of_birth: dob || null }));
      }
      if (report) {
        const { data } = await api.patch(`/medical-reports/${report.id}/`, payload());
        setReport(data);
        setNotice("Draft-i u ruajt.");
        return data;
      }
      const { data } = await api.post("/medical-reports/", { ...payload(), patient: patient.id });
      navigate(`/reports/${data.id}`, { replace: true });
      return data;
    } catch (err) {
      setError(errorMessage(err));
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function finalize() {
    setConfirmFinal(false);
    if (!dob) {
      setError("Plotësoni datëlindjen e pacientit para finalizimit.");
      return;
    }
    const saved = await save();
    if (!saved || !report) return;
    setBusy(true);
    try {
      const { data } = await api.post(`/medical-reports/${report.id}/finalize/`);
      setReport(data);
      setNotice(`Raporti u finalizua me numrin ${data.number}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function removeDraft() {
    if (!window.confirm("Ta fshij këtë draft?")) return;
    try {
      await api.delete(`/medical-reports/${report.id}/`);
      navigate("/reports");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  async function voidReport(event) {
    event.preventDefault();
    try {
      const { data } = await api.post(`/medical-reports/${report.id}/void/`, { reason: voidReason });
      setReport(data);
      setVoiding(false);
      setNotice("Raporti u anulua.");
    } catch (err) {
      setError(errorMessage(err));
    }
  }

  if (user.role === "patient") {
    return <Navigate to={user.patient_profile_id ? `/patients/${user.patient_profile_id}` : "/"} replace />;
  }
  if (loading) {
    return <p className="text-sm text-slate-500">Duke hapur raportin…</p>;
  }
  if (reportId && !report) {
    return <p className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error || "Nuk u gjet."}</p>;
  }

  return (
    <div className="max-w-4xl">
      <PageHeader
        title={report?.number ? `Raporti ${report.number}` : report ? "Draft raporti" : "Krijo raport mjekësor"}
        subtitle={
          <Link to="/reports" className="text-brand hover:underline">
            ← Të gjitha raportet
          </Link>
        }
        action={
          report ? (
            <div className="flex items-center gap-2">
              <StatusBadge value={report.status} />
              <Link to={`/reports/${report.id}/print`} target="_blank" className="btn-ghost">
                <Printer size={16} strokeWidth={1.75} />
                Printo
              </Link>
            </div>
          ) : null
        }
      />

      {error ? <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      {notice ? <p className="mb-4 rounded-md bg-brand-soft px-3 py-2 text-sm text-brand-dark">{notice}</p> : null}
      {report?.status === "final" ? (
        <p className="mb-4 flex items-center gap-2 rounded-md bg-slate-50 px-3 py-2 text-sm text-slate-600">
          <Lock size={14} />
          Finalizuar më {formatWhen(report.finalized_at)}. Raporti nuk ndryshohet më; nëse ka gabim, anulojeni dhe shkruani një të ri.
        </p>
      ) : null}
      {report?.status === "void" ? (
        <p className="mb-4 rounded-md bg-rose-50 px-3 py-2 text-sm text-rose-800">
          Anuluar më {formatWhen(report.voided_at)}. Arsyeja: {report.void_reason}
        </p>
      ) : null}

      <section className="card mb-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="section-title">Pacienti</h2>
          {patient && !report ? (
            <button type="button" className="text-sm text-brand hover:underline" onClick={() => setPatient(null)}>
              Ndrysho pacientin
            </button>
          ) : null}
        </div>
        {patient ? (
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="block">
              <span className="label">Emri</span>
              <input className="field" value={patient.first_name || ""} readOnly />
            </label>
            <label className="block">
              <span className="label">Mbiemri</span>
              <input className="field" value={patient.last_name || ""} readOnly />
            </label>
            <label className="block">
              <span className="label">
                Datëlindja <span className="text-red-600">*</span>
              </span>
              {editable ? (
                <DateInput max={today()} value={dob} onChange={setDob} />
              ) : (
                <input className="field" value={formatDate(dob)} readOnly />
              )}
            </label>
            <p className="text-xs text-slate-500 sm:col-span-3">
              Datëlindja ruhet edhe në kartelën e pacientit. Emrin dhe mbiemrin i ndryshoni te{" "}
              <Link to={`/patients/${patient.id}`} className="text-brand hover:underline">
                kartela e pacientit
              </Link>
              .
            </p>
          </div>
        ) : (
          <PatientPicker onSelect={choosePatient} therapists={therapists} />
        )}
      </section>

      <section className="card space-y-4">
        <div className={`grid gap-3 ${isAdmin ? "sm:grid-cols-[1fr_200px_220px]" : "sm:grid-cols-[1fr_200px]"}`}>
          <label className="block">
            <span className="label">Titulli</span>
            <input className="field" value={form.title} onChange={(event) => setField("title", event.target.value)} readOnly={!editable} required />
          </label>
          <label className="block">
            <span className="label">Data e vlerësimit</span>
            {editable ? (
              <DateInput max={today()} value={form.assessment_date} onChange={(value) => setField("assessment_date", value)} />
            ) : (
              <input className="field" value={formatDate(form.assessment_date)} readOnly />
            )}
          </label>
          {isAdmin ? (
            <label className="block">
              <span className="label">Psikologu që nënshkruan</span>
              <select className="field" value={form.therapist} onChange={(event) => setField("therapist", event.target.value)} disabled={!editable}>
                <option value="">Zgjidhni…</option>
                {therapists.map((therapist) => (
                  <option key={therapist.id} value={therapist.id}>{therapist.full_name}</option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
        {REPORT_SECTIONS.map((section) => (
          <label key={section.key} className="block">
            <span className="label">
              {section.label}
              {section.required ? <span className="text-red-600"> *</span> : null}
            </span>
            <textarea
              className="field min-h-28"
              placeholder={editable ? section.hint : ""}
              value={form[section.key]}
              onChange={(event) => setField(section.key, event.target.value)}
              readOnly={!editable}
            />
          </label>
        ))}
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Lock size={14} />
          Përmbajtja e raportit enkriptohet para se të ruhet. Pacienti nuk e sheh në llogarinë e tij.
        </p>

        {editable ? (
          <div className="flex flex-wrap justify-between gap-2 border-t border-slate-200 pt-4">
            <div>
              {report ? (
                <button type="button" className="btn-danger" onClick={removeDraft} disabled={busy}>Fshi draft-in</button>
              ) : null}
            </div>
            <div className="flex gap-2">
              <button type="button" className="btn-ghost" onClick={save} disabled={busy || !patient}>
                {busy ? "Duke ruajtur…" : report ? "Ruaj draft" : "Krijo draft"}
              </button>
              {report ? (
                <button type="button" className="btn-primary" onClick={() => setConfirmFinal(true)} disabled={busy}>
                  Finalizo
                </button>
              ) : null}
            </div>
          </div>
        ) : null}
        {canVoid ? (
          <div className="flex justify-end border-t border-slate-200 pt-4">
            <button type="button" className="btn-danger" onClick={() => setVoiding(true)}>Anulo raportin</button>
          </div>
        ) : null}
      </section>

      {confirmFinal ? (
        <Modal title="Finalizo raportin" onClose={() => setConfirmFinal(false)}>
          <p className="text-sm text-slate-600">
            Raporti merr numër zyrtar dhe nuk mund të ndryshohet më. Sigurohuni që gjetjet dhe përfundimi janë të sakta.
          </p>
          <div className="mt-5 flex justify-end gap-2">
            <button type="button" className="btn-ghost" onClick={() => setConfirmFinal(false)}>Kthehu</button>
            <button type="button" className="btn-primary" onClick={finalize}>Po, finalizo</button>
          </div>
        </Modal>
      ) : null}

      {voiding ? (
        <Modal title="Anulo raportin" onClose={() => setVoiding(false)}>
          <form className="space-y-3" onSubmit={voidReport}>
            <p className="text-sm text-slate-600">Raporti mbetet në arkiv me shënimin "I anuluar". Numri i tij nuk ripërdoret.</p>
            <label className="block">
              <span className="label">Arsyeja</span>
              <input className="field" value={voidReason} onChange={(event) => setVoidReason(event.target.value)} required autoFocus />
            </label>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-ghost" onClick={() => setVoiding(false)}>Kthehu</button>
              <button type="submit" className="btn-danger">Anulo raportin</button>
            </div>
          </form>
        </Modal>
      ) : null}
    </div>
  );
}
