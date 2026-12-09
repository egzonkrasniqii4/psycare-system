import { Printer } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import { formatDate, money } from "../utils/format";

export default function BillingPrintPage() {
  const { billId } = useParams();
  const [bill, setBill] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get(`/billing/${billId}/`)
      .then(({ data }) => {
        setBill(data);
        document.title = `Fatura ${data.id}`;
      })
      .catch((err) => setError(errorMessage(err)));
  }, [billId]);

  if (error) return <p className="m-8 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>;
  if (!bill) return <p className="m-8 text-sm text-slate-500">Duke përgatitur faturën…</p>;

  const { clinic } = bill;
  const contact = [clinic?.address, clinic?.phone, clinic?.email].filter(Boolean).join(" · ");

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <div className="no-print mx-auto mb-4 flex max-w-[210mm] items-center justify-between px-2">
        <p className="text-sm text-slate-500">Për PDF: zgjidhni &quot;Save as PDF&quot; te printeri.</p>
        <button type="button" className="btn-primary" onClick={() => window.print()}>
          <Printer size={16} strokeWidth={1.75} />
          Printo / Ruaj PDF
        </button>
      </div>
      <article className="mx-auto min-h-[297mm] w-full max-w-[210mm] bg-white p-10 shadow-sm print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-slate-200 pb-6">
          <div>
            <div className="text-xl font-semibold tracking-tight text-ink">{clinic?.name || "PsyCare"}</div>
            {contact ? <p className="mt-1 text-sm text-slate-500">{contact}</p> : null}
          </div>
          <div className="text-right text-sm">
            <div className="font-medium uppercase tracking-wide text-slate-500">Faturë</div>
            <div className="mt-1 tabular-nums">Nr. {bill.id}</div>
            <div className="text-slate-500">{formatDate(bill.issued_on)}</div>
          </div>
        </header>

        <section className="mt-8 grid gap-6 sm:grid-cols-2">
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Pacienti</div>
            <div className="mt-1 text-lg font-medium">{bill.patient_name}</div>
          </div>
          <div>
            <div className="text-xs font-medium uppercase tracking-wider text-slate-400">Statusi</div>
            <div className="mt-1 font-medium">
              {bill.status === "paid" ? "E paguar" : "E papaguar"}
              {bill.paid_on ? ` · ${formatDate(bill.paid_on)}` : ""}
            </div>
          </div>
        </section>

        <table className="mt-10 w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase tracking-wide text-slate-500">
            <tr>
              <th className="py-2 font-semibold">Përshkrimi</th>
              <th className="py-2 text-right font-semibold">Shuma</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-slate-100">
              <td className="py-4">{bill.description || "Shërbim klinik"}</td>
              <td className="py-4 text-right tabular-nums">{money(bill.amount, bill.currency)}</td>
            </tr>
          </tbody>
          <tfoot>
            <tr>
              <td className="pt-4 text-right font-medium">Totali</td>
              <td className="pt-4 text-right text-lg font-semibold tabular-nums">
                {money(bill.amount, bill.currency)}
              </td>
            </tr>
          </tfoot>
        </table>

        {bill.therapist_name ? (
          <p className="mt-10 text-sm text-slate-500">Psikologu: {bill.therapist_name}</p>
        ) : null}
      </article>
    </div>
  );
}
