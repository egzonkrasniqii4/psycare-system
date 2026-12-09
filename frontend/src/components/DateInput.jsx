import { CalendarDays } from "lucide-react";
import { useEffect, useRef, useState } from "react";

function isoToText(iso) {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso || "");
  return match ? `${match[3]}/${match[2]}/${match[1]}` : "";
}

function textToIso(text) {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(text);
  if (!match) return "";
  const [, dd, mm, yyyy] = match;
  const date = new Date(Number(yyyy), Number(mm) - 1, Number(dd));
  if (date.getFullYear() !== Number(yyyy) || date.getMonth() !== Number(mm) - 1 || date.getDate() !== Number(dd)) {
    return "";
  }
  return `${yyyy}-${mm}-${dd}`;
}

function mask(raw) {
  const digits = raw.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  return `${digits.slice(0, 2)}/${digits.slice(2, 4)}/${digits.slice(4)}`;
}

/** Date field typed as dd/mm/yyyy; `value` and `onChange` use ISO yyyy-mm-dd ("" when empty or invalid). */
export default function DateInput({ value, onChange, min, max, required = false, disabled = false }) {
  const [text, setText] = useState(() => isoToText(value));
  const emitted = useRef(value || "");
  const picker = useRef(null);

  useEffect(() => {
    if ((value || "") !== emitted.current) {
      emitted.current = value || "";
      setText(isoToText(value));
    }
  }, [value]);

  const iso = textToIso(text);
  let problem = "";
  if (text.length === 10 && !iso) problem = "Datë e pavlefshme.";
  else if (iso && min && iso < min) problem = `Data duhet të jetë nga ${isoToText(min)} e tutje.`;
  else if (iso && max && iso > max) problem = `Data nuk mund të jetë pas ${isoToText(max)}.`;

  function emit(nextText) {
    setText(nextText);
    const nextIso = textToIso(nextText);
    const valid = nextIso && !(min && nextIso < min) && !(max && nextIso > max);
    const out = valid ? nextIso : "";
    if (out !== emitted.current) {
      emitted.current = out;
      onChange(out);
    }
  }

  function openPicker() {
    const input = picker.current;
    if (!input) return;
    if (typeof input.showPicker === "function") input.showPicker();
    else input.click();
  }

  return (
    <div>
      <div className="relative">
        <input
          className={`field pr-9 ${problem ? "border-red-400 focus:border-red-500 focus:ring-red-100" : ""}`}
          inputMode="numeric"
          placeholder="dd/mm/yyyy"
          value={text}
          onChange={(event) => emit(mask(event.target.value))}
          required={required}
          disabled={disabled}
          pattern="\d{2}/\d{2}/\d{4}"
          title="dd/mm/yyyy"
        />
        <button
          type="button"
          className="absolute right-1.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-brand disabled:pointer-events-none"
          onClick={openPicker}
          disabled={disabled}
          aria-label="Zgjidh datën nga kalendari"
          tabIndex={-1}
        >
          <CalendarDays size={16} strokeWidth={1.75} />
        </button>
        <input
          ref={picker}
          type="date"
          className="pointer-events-none absolute inset-0 -z-10 opacity-0"
          tabIndex={-1}
          aria-hidden="true"
          min={min}
          max={max}
          value={iso}
          onChange={(event) => emit(isoToText(event.target.value))}
        />
      </div>
      {problem ? <p className="mt-1 text-xs text-red-600">{problem}</p> : null}
    </div>
  );
}
