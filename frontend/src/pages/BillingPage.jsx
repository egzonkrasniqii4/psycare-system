import { Eye, Printer } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { formatDate, money } from "../utils/format";

function currentMonth() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export default function BillingPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const isPatient = user.role === "patient";
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState(() => {
    const value = searchParams.get("status") || "";
    return value === "paid" || value === "unpaid" ? value : "";
  });
  const [month, setMonth] = useState(currentMonth);
  const [rows, setRows] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  const params = useMemo(
    () => ({
      search: isPatient ? undefined : query || undefined,
      status: status || undefined,
      month: month || undefined,
      page_size: 100,
    }),
    [query, status, month, isPatient],
  );

  useEffect(() => {
    const handle = setTimeout(() => {
      Promise.all([
        api.get("/billing/", { params }),
        api.get("/billing/summary/", { params }),
      ])
        .then(([listRes, sumRes]) => {
          setRows(listRes.data.results || []);
          setSummary(sumRes.data);
          setError("");
        })
        .catch((err) => setError(errorMessage(err)));
    }, 250);
    return () => clearTimeout(handle);
  }, [params]);

  async function togglePaid(bill) {
    if (isPatient) return;
    setBusyId(bill.id);
    try {
      const next = bill.status === "paid" ? "unpaid" : "paid";
      const { data } = await api.patch(`/billing/${bill.id}/`, { status: next });
      setRows((current) => current.map((row) => (row.id === data.id ? data : row)));
      const { data: sum } = await api.get("/billing/summary/", { params });
      setSummary(sum);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div>
      <PageHeader
        title="Faturat"
        subtitle={
          summary
            ? `${summary.count} fatura · ${money(summary.amount, summary.currency)} gjithsej`
            : "Duke ngarkuar…"
        }
        action={
          <button type="button" className="btn-ghost w-full sm:w-auto" onClick={() => window.print()}>
            <Printer size={16} strokeWidth={1.75} />
            Printo listën
          </button>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        <article className="card py-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Muaji</div>
          <div className="mt-1 text-xl font-light tabular-nums">
            {summary ? money(summary.amount, summary.currency) : "—"}
          </div>
        </article>
        <article className="card py-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Të paguara</div>
          <div className="mt-1 text-xl font-light tabular-nums text-emerald-800">
            {summary ? money(summary.paid_amount, summary.currency) : "—"}
            <span className="ml-2 text-sm text-slate-500">({summary?.paid_count ?? 0})</span>
          </div>
        </article>
        <article className="card py-4">
          <div className="text-xs font-medium uppercase tracking-wider text-slate-500">Të papaguara</div>
          <div className="mt-1 text-xl font-light tabular-nums text-amber-900">
            {summary ? money(summary.unpaid_amount, summary.currency) : "—"}
            <span className="ml-2 text-sm text-slate-500">({summary?.unpaid_count ?? 0})</span>
          </div>
        </article>
      </div>

      <div className="mb-4 flex flex-wrap gap-3 no-print">
        {!isPatient ? (
          <input
            className="field max-w-md"
            placeholder="Kërko me emër ose përshkrim"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        ) : null}
        <select className="field w-44" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option value="">Të gjitha</option>
          <option value="unpaid">Të papaguara</option>
          <option value="paid">Të paguara</option>
        </select>
        <input
          className="field w-44"
          type="month"
          value={month}
          onChange={(event) => setMonth(event.target.value)}
        />
      </div>

      {error ? <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className="card overflow-x-auto p-0">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="border-b border-slate-100 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="px-5 py-3 font-semibold">Data</th>
              {!isPatient ? <th className="px-5 py-3 font-semibold">Pacienti</th> : null}
              <th className="px-5 py-3 font-semibold">Përshkrimi</th>
              <th className="px-5 py-3 font-semibold">Shuma</th>
              <th className="px-5 py-3 font-semibold">Statusi</th>
              <th className="px-5 py-3 no-print" />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td className="px-5 py-8 text-slate-500" colSpan={isPatient ? 5 : 6}>
                  Nuk ka fatura për këtë filtër.
                </td>
              </tr>
            ) : (
              rows.map((bill) => (
                <tr key={bill.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-5 py-3 text-slate-600">{formatDate(bill.issued_on)}</td>
                  {!isPatient ? (
                    <td className="px-5 py-3 font-medium">
                      <Link to={`/patients/${bill.patient}`} className="hover:text-brand">
                        {bill.patient_name}
                      </Link>
                    </td>
                  ) : null}
                  <td className="px-5 py-3 text-slate-600">{bill.description || "Faturë"}</td>
                  <td className="px-5 py-3 tabular-nums font-medium">{money(bill.amount, bill.currency)}</td>
                  <td className="px-5 py-3">
                    <StatusBadge value={bill.status} />
                  </td>
                  <td className="px-5 py-3 no-print">
                    <div className="flex justify-end gap-1">
                      <Link
                        to={`/billing/${bill.id}/print`}
                        target="_blank"
                        className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-xs font-medium text-brand hover:bg-brand-soft"
                      >
                        <Eye size={14} strokeWidth={1.75} />
                        Shiko
                      </Link>
                      {!isPatient ? (
                        <button
                          type="button"
                          className="rounded px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                          disabled={busyId === bill.id}
                          onClick={() => togglePaid(bill)}
                        >
                          {bill.status === "paid" ? "Shëno të papaguar" : "Shëno të paguar"}
                        </button>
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
