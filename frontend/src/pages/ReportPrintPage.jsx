import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { formatDate } from "../utils/format";
import { REPORT_SECTIONS } from "../utils/reports";

export default function ReportPrintPage() {
  const { reportId } = useParams();
  const [report, setReport] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/medical-reports/${reportId}/`)
      .then(({ data }) => {
        setReport(data);
        document.title = data.number ? `Raporti ${data.number}` : "Draft raporti";
      })
      .catch((err) => setError(errorMessage(err)));
  }, [reportId]);

  if (error) return <p className="m-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  if (!report) return <p className="m-8 text-sm text-slate-500">Duke përgatitur raportin…</p>;

  const { clinic } = report;
  const contact = [clinic.address, clinic.phone, clinic.email].filter(Boolean).join(" · ");
  const watermark = report.status === "draft" ? "DRAFT" : report.status === "void" ? "I ANULUAR" : "";

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-2">
        <p className="text-sm text-slate-500">
          {report.status === "final"
            ? "Për PDF: zgjidhni \"Save as PDF\" te printeri."
            : "Ky dokument nuk është i vlefshëm derisa raporti të finalizohet."}
        </p>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          <Printer size={16} strokeWidth={1.75} />
          Printo / Ruaj PDF
        </button>
      </div>

      <article className="report-sheet relative mx-auto max-w-[210mm] bg-white px-[18mm] py-[16mm] text-[11pt] leading-relaxed text-ink shadow-card print:max-w-none print:p-0 print:shadow-none">
        {watermark ? (
          <div className="pointer-events-none absolute inset-0 grid place-items-center overflow-hidden">
            <span className="-rotate-[30deg] select-none text-[72pt] font-semibold tracking-widest text-slate-200/70">{watermark}</span>
          </div>
        ) : null}

        <header className="relative flex items-start justify-between border-b-2 border-brand pb-4">
          <div>
            <h1 className="text-[16pt] font-semibold text-brand-dark">{clinic.name}</h1>
            {contact ? <p className="text-[9pt] text-slate-600">{contact}</p> : null}
            {clinic.license ? <p className="text-[9pt] text-slate-600">Licenca: {clinic.license}</p> : null}
          </div>
          <div className="text-right text-[9pt] text-slate-600">
            <p>Nr. {report.number || "—"}</p>
            <p>Data: {formatDate(report.finalized_at || report.updated_at)}</p>
          </div>
        </header>

        <h2 className="relative mt-6 text-center text-[14pt] font-semibold uppercase tracking-wide">{report.title}</h2>

        <table className="relative mt-5 w-full text-[10pt]">
          <tbody>
            <tr>
              <td className="w-44 py-0.5 text-slate-500">Pacienti</td>
              <td className="py-0.5 font-medium">{report.patient_name}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-500">Datëlindja</td>
              <td className="py-0.5">{formatDate(report.patient_date_of_birth)}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-500">Data e vlerësimit</td>
              <td className="py-0.5">{formatDate(report.assessment_date)}</td>
            </tr>
            <tr>
              <td className="py-0.5 text-slate-500">Psikologu</td>
              <td className="py-0.5">{report.therapist_name}</td>
            </tr>
          </tbody>
        </table>

        <div className="relative mt-6 space-y-5">
          {REPORT_SECTIONS.filter((section) => report[section.key]?.trim()).map((section) => (
            <section key={section.key} className="break-inside-avoid">
              <h3 className="mb-1 text-[11pt] font-semibold text-brand-dark">{section.label}</h3>
              <p className="whitespace-pre-wrap">{report[section.key]}</p>
            </section>
          ))}
        </div>

        <footer className="relative mt-16 grid grid-cols-2 gap-10 break-inside-avoid text-[10pt]">
          <div>
            <div className="h-16" />
            <div className="border-t border-slate-400 pt-1 text-slate-600">Vula e klinikës</div>
          </div>
          <div>
            <div className="h-16" />
            <div className="border-t border-slate-400 pt-1">
              <p className="font-medium">{report.therapist_name}</p>
              <p className="text-slate-600">Psikolog</p>
            </div>
          </div>
        </footer>

        <p className="relative mt-10 text-[8pt] text-slate-500">
          Dokument konfidencial. Përmban të dhëna shëndetësore dhe i jepet vetëm pacientit ose institucionit të autorizuar prej tij.
        </p>
      </article>
    </div>
  );
}
