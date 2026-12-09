import {
  Calendar,
  Clock,
  CreditCard,
  FileText,
  UserPlus,
  Users,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api, { errorMessage } from "../api/client";
import PageHeader from "../components/PageHeader";
import StatusBadge from "../components/StatusBadge";
import { useAuth } from "../context/AuthContext";
import { formatWhen, money } from "../utils/format";

export default function DashboardPage() {
  const { user } = useAuth();
  const isPatient = user.role === "patient";
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    api
      .get("/dashboard/")
      .then((response) => {
        if (active) setData(response.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });
    return () => {
      active = false;
    };
  }, []);

  const hour = new Date().getHours();
  const hello = hour < 12 ? "Mirëmëngjes" : hour < 18 ? "Mirëdita" : "Mirëmbrëma";

  const staffCards = [
    {
      label: "Pacientë",
      value: data?.patients ?? "—",
      hint: data ? `${data.patients_new_month} të rinj këtë muaj` : "",
      icon: Users,
      to: "/patients",
    },
    {
      label: "Termine sot",
      value: data?.appointments_today ?? "—",
      hint: data ? `${data.confirmed_today} të konfirmuara` : "",
      icon: Calendar,
      to: "/calendar",
    },
    {
      label: "Këtë javë",
      value: data?.appointments_week ?? "—",
      hint: data ? `${data.pending} në pritje` : "",
      icon: Clock,
      to: "/calendar",
    },
    {
      label: "Fatura të papaguara",
      value: data?.unpaid_invoices ?? "—",
      hint: data ? money(data.unpaid_amount, data.currency) : "",
      icon: CreditCard,
      to: "/patients",
    },
    {
      label: "Raporte draft",
      value: data?.reports_draft ?? "—",
      hint: "Për t’u finalizuar",
      icon: FileText,
      to: "/reports?status=draft",
    },
    {
      label: "Raporte të finalizuara",
      value: data?.reports_final ?? "—",
      hint: "Të gatshme për printim",
      icon: FileText,
      to: "/reports?status=final",
    },
  ];

  const patientCards = [
    {
      label: "Termine sot",
      value: data?.appointments_today ?? "—",
      hint: "Seancat e ditës",
      icon: Calendar,
      to: "/calendar",
    },
    {
      label: "Këtë javë",
      value: data?.appointments_week ?? "—",
      hint: data ? `${data.pending} në pritje` : "",
      icon: Clock,
      to: "/calendar",
    },
    {
      label: "Fatura të papaguara",
      value: data?.unpaid_invoices ?? "—",
      hint: data ? money(data.unpaid_amount, data.currency) : "",
      icon: CreditCard,
      to: user.patient_profile_id ? `/patients/${user.patient_profile_id}` : "/",
    },
    {
      label: "Raportet e mia",
      value: data?.reports_final ?? "—",
      hint: "Të finalizuara",
      icon: FileText,
      to: "/reports",
    },
  ];

  const cards = isPatient ? patientCards : staffCards;

  return (
    <div>
      <PageHeader
        title={`${hello}, ${user.first_name || user.full_name}`}
        subtitle={isPatient ? "Pamja juaj e ditës." : "Pamja e ditës në klinikë."}
        action={
          <Link to="/calendar" className="btn-primary w-full sm:w-auto">
            <Calendar size={16} strokeWidth={1.75} />
            Hap kalendarin
          </Link>
        }
      />
      {error ? <p className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p> : null}

      <div className={`grid gap-3 sm:gap-4 ${isPatient ? "sm:grid-cols-2 xl:grid-cols-4" : "sm:grid-cols-2 xl:grid-cols-3"}`}>
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Link
              key={card.label}
              to={card.to}
              className="card flex items-start justify-between transition hover:border-brand/40 hover:shadow-md"
            >
              <div className="min-w-0 pr-3">
                <div className="text-xs font-medium uppercase tracking-wider text-slate-500">{card.label}</div>
                <div className="mt-2 text-3xl font-light tabular-nums text-ink">{card.value}</div>
                {card.hint ? <div className="mt-1 truncate text-xs text-slate-500">{card.hint}</div> : null}
              </div>
              <div className="grid h-9 w-9 shrink-0 place-items-center rounded-md bg-brand-soft text-brand">
                <Icon size={17} strokeWidth={1.75} />
              </div>
            </Link>
          );
        })}
      </div>

      {!isPatient && data ? (
        <div className="mt-4 flex flex-wrap gap-2 text-sm">
          <Link
            to="/patients"
            className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-slate-600 ring-1 ring-slate-200 hover:text-brand"
          >
            <UserPlus size={14} strokeWidth={1.75} />
            {data.patients_new_month} pacientë të rinj këtë muaj
          </Link>
          <Link
            to="/reports?status=draft"
            className="inline-flex items-center gap-1.5 rounded-md bg-white px-3 py-1.5 text-slate-600 ring-1 ring-slate-200 hover:text-brand"
          >
            <FileText size={14} strokeWidth={1.75} />
            {data.reports_draft} draft për finalizim
          </Link>
        </div>
      ) : null}

      <section className="card mt-6 overflow-hidden p-0">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <h2 className="section-title">Terminet e ardhshme</h2>
          <Link to="/calendar" className="text-sm font-medium text-brand hover:underline">
            Kalendari
          </Link>
        </div>
        {(data?.upcoming || []).length === 0 ? (
          <p className="px-4 py-6 text-sm text-slate-500 sm:px-5">S&apos;ka termine të ardhshme.</p>
        ) : (
          <>
            <ul className="divide-y divide-slate-100 sm:hidden">
              {data.upcoming.map((item) => (
                <li key={item.id} className="px-4 py-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="font-medium text-ink">
                        {isPatient ? (
                          item.therapist_name
                        ) : (
                          <Link to={`/patients/${item.patient}`} className="hover:text-brand">
                            {item.patient_name}
                          </Link>
                        )}
                      </div>
                      <div className="mt-0.5 text-xs tabular-nums text-slate-500">{formatWhen(item.starts_at)}</div>
                      <div className="mt-1 text-sm text-slate-600">{item.reason || "Seancë"}</div>
                    </div>
                    <StatusBadge value={item.status} />
                  </div>
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto sm:block">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs font-medium uppercase tracking-wider text-slate-500">
                  <tr>
                    <th className="px-5 py-2.5 font-medium">Data dhe ora</th>
                    <th className="px-5 py-2.5 font-medium">{isPatient ? "Psikologu" : "Pacienti"}</th>
                    <th className="px-5 py-2.5 font-medium">Arsyeja</th>
                    <th className="px-5 py-2.5 text-right font-medium">Statusi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {data.upcoming.map((item) => (
                    <tr key={item.id} className="hover:bg-slate-50">
                      <td className="whitespace-nowrap px-5 py-3 tabular-nums text-slate-600">
                        {formatWhen(item.starts_at)}
                      </td>
                      <td className="px-5 py-3">
                        {isPatient ? (
                          item.therapist_name
                        ) : (
                          <Link to={`/patients/${item.patient}`} className="font-medium text-ink hover:text-brand">
                            {item.patient_name}
                          </Link>
                        )}
                      </td>
                      <td className="px-5 py-3 text-slate-600">{item.reason || "Seancë"}</td>
                      <td className="px-5 py-3 text-right">
                        <StatusBadge value={item.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </section>
    </div>
  );
}
