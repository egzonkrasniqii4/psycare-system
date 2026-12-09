import { Search, UserPlus } from "lucide-react";
import { useEffect, useState } from "react";
import api, { errorMessage } from "../api/client";
import Modal from "./Modal";
import NewPatientForm from "./NewPatientForm";

export default function PatientPicker({ onSelect, therapists = [] }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    const handle = setTimeout(() => {
      api
        .get("/patients/", { params: { search: query, page_size: 8 } })
        .then((response) => setResults(response.data.results || []))
        .catch((err) => setError(errorMessage(err)));
    }, 250);
    return () => clearTimeout(handle);
  }, [query]);

  return (
    <div>
      <div className="relative">
        <Search size={16} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
        <input
          className="field pl-9"
          placeholder="Kërko pacientin me emër, mbiemër ose telefon"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          autoFocus
        />
      </div>
      {error ? <p className="mt-2 text-sm text-red-700">{error}</p> : null}
      <ul className="mt-2 divide-y divide-slate-100 rounded-md border border-slate-200">
        {results.map((patient) => (
          <li key={patient.id}>
            <button
              type="button"
              className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-slate-50"
              onClick={() => onSelect(patient)}
            >
              <span className="font-medium">{patient.full_name}</span>
              <span className="text-xs text-slate-500">{patient.phone || "—"}</span>
            </button>
          </li>
        ))}
        {results.length === 0 ? <li className="px-3 py-2 text-sm text-slate-500">Nuk u gjet asnjë pacient.</li> : null}
        <li>
          <button
            type="button"
            className="flex w-full items-center gap-2 px-3 py-2 text-left text-sm font-medium text-brand hover:bg-brand-soft"
            onClick={() => setAdding(true)}
          >
            <UserPlus size={16} strokeWidth={1.75} />
            Pacienti nuk është në listë? Shto pacient të ri
          </button>
        </li>
      </ul>

      {adding ? (
        <Modal title="Pacient i ri" onClose={() => setAdding(false)}>
          <NewPatientForm
            therapists={therapists}
            submitLabel="Krijo dhe vazhdo me raportin"
            onCancel={() => setAdding(false)}
            onCreated={(patient) => {
              setAdding(false);
              onSelect(patient);
            }}
          />
        </Modal>
      ) : null}
    </div>
  );
}
