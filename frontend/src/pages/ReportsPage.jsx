import { Eye, FilePlus2, Pencil } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { formatDate } from "../utils/format";

export default function ReportsPage() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const isPatient = user.role === "patient";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(() => {
    const value = searchParams.get("status") || "";
    return ["draft", "final", "void"].includes(value) ? value : "";
  });
  const [reports, setReports] = useState([]);
  const [count, setCount] = useState(0);
  const [error, setError] = useState("");

  useEffect(() => {
    const handle = setTimeout(() => {
      api
        .get("/medical-reports/", {
          params: {
            search: isPatient ? undefined : query,
            status: isPatient ? undefined : status || undefined,
            page_size: 50,
          },
        })
        .then((response) => {
          setReports(response.data.results || []);
          setCount(response.data.count || 0);
        })
        .catch((err) => setError(errorMessage(err)));
    }, 250);
    return () => clearTimeout(handle);
  }, [query, status, isPatient]);

  return (
    <div>
      <PageHeader
        title="Raportet mjekësore"
        subtitle={
          isPatient
            ? `${count} raporte të finalizuara`
            : `${count} raporte`
        }
        action={
          isPatient ? null : (
            <Link to="/reports/new" className="btn-primary">
              <FilePlus2 size={16} strokeWidth={1.75} />
              Krijo raport mjekësor
            </Link>
          )
        }
      />
      {isPatient ? (
        <p className="mb-4 text-sm text-slate-500">
          Këtu shfaqen vetëm raportet e finalizuara nga psikologu juaj. Mund t’i hapni dhe t’i printoni.
        </p>
      ) : (
        <div className="mb-4 flex flex-wrap gap-3">
          <input
            className="field max-w-md"
            placeholder="Kërko me emër, mbiemër ose numër raporti"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <select className="field w-48" value={status} onChange={(event) => setStatus(event.target.value)}>
            <option value="">Të gjitha</option>
            <option value="draft">Draft</option>
            <option value="final">Të finalizuara</option>
            <option value="void">Të anuluara</option>
          </select>
        </div>
      )}
      {error ? <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}
      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Nr.</th>
              {!isPatient ? (
                <>
                  <th className="px-5 py-3 font-semibold">Emri</th>
                  <th className="px-5 py-3 font-semibold">Mbiemri</th>
                </>
              ) : (
                <th className="px-5 py-3 font-semibold">Titulli</th>
              )}
              <th className="px-5 py-3 font-semibold">Data</th>
              <th className="px-5 py-3 font-semibold">Psikologu</th>
              <th className="px-5 py-3 font-semibold">Statusi</th>
              <th className="px-5 py-3" />
            </tr>
          </thead>
          <tbody>
            {reports.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-slate-500" colSpan={isPatient ? 5 : 7}>
                  {isPatient ? "Nuk keni ende raporte të finalizuara." : "Nuk ka raporte."}
                </td>
              </tr>
            ) : (
              reports.map((report) => (
                <tr
                  key={report.id}
                  className="cursor-pointer border-b border-slate-50 last:border-0 hover:bg-slate-50"
                  onClick={() =>
                    isPatient
                      ? window.open(`/reports/${report.id}/print`, "_blank")
                      : navigate(`/reports/${report.id}`)
                  }
                >
                  <td className="px-5 py-3 text-slate-600">{report.number || "—"}</td>
                  {!isPatient ? (
                    <>
                      <td className="px-5 py-3 font-medium">{report.patient_first_name}</td>
                      <td className="px-5 py-3 font-medium">{report.patient_last_name}</td>
                    </>
                  ) : (
                    <td className="px-5 py-3 font-medium">{report.title}</td>
                  )}
                  <td className="px-5 py-3 text-slate-600">{formatDate(report.assessment_date)}</td>
                  <td className="px-5 py-3 text-slate-600">{report.therapist_name}</td>
                  <td className="px-5 py-3">
                    <StatusBadge value={report.status} />
                  </td>
                  <td className="px-5 py-3">
                    <div className="flex justify-end gap-1" onClick={(event) => event.stopPropagation()}>
                      <Link
                        to={`/reports/${report.id}/print`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft"
                      >
                        <Eye size={14} strokeWidth={1.75} />
                        Shiko raportin
                      </Link>
                      {!isPatient ? (
                        <Link
                          to={`/reports/${report.id}`}
                          className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                        >
                          <Pencil size={14} strokeWidth={1.75} />
                          {report.status === "draft" ? "Edito" : "Detajet"}
                        </Link>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
