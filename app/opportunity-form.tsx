"use client";

import { useRouter } from "next/navigation";
import { useId, useState, useTransition, type ClipboardEvent, type FormEvent } from "react";
import { beginInspection } from "./inspection-flow";
import { normalizeInspectionAddress } from "../lib/inspection-address";
import { homeSearch, searchQuery } from "../lib/account-path";

export default function OpportunityForm({ initialValue = "", compact = false, onSearch }: {
  initialValue?: string; compact?: boolean; onSearch?: (query: string) => void;
}) {
  const id = useId();
  const router = useRouter();
  const [value, setValue] = useState(initialValue);
  const [error, setError] = useState("");
  const [pending, transition] = useTransition();
  const looksLikeUrl = normalizeInspectionAddress(value) || /^https?:\/\//i.test(value.trim());

  function go(input: string) {
    setError("");
    const url = normalizeInspectionAddress(input);
    if (url) {
      const destination = beginInspection(url);
      transition(() => router.push(destination));
      return;
    }
    if (/^https?:\/\//i.test(input)) {
      setError("Geçerli bir HTTP veya HTTPS bağlantısı gir.");
      return;
    }
    const query = searchQuery(input);
    if (!query) {
      setError("1–180 karakterlik bir fırsat veya kurum adı gir.");
      return;
    }
    if (onSearch) onSearch(query);
    else transition(() => router.push(homeSearch(query)));
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending) go(value.trim());
  }

  function paste(event: ClipboardEvent<HTMLInputElement>) {
    const text = event.clipboardData.getData("text/plain").trim();
    if (pending || !normalizeInspectionAddress(text)) return;
    event.preventDefault();
    setValue(text);
    go(text);
  }

  return (
    <form className={"url-form" + (compact ? " compact-form" : "")} onSubmit={submit}>
      <label htmlFor={id}>İlan bağlantısı, fırsat veya kurum adı</label>
      <div className="input-row">
        <input id={id} type="text" placeholder="Örn. TÜBİTAK bursu veya https://…"
          maxLength={2048} spellCheck={false} autoComplete="off" value={value} required
          aria-describedby={id + "-hint"} aria-invalid={error ? true : undefined}
          onChange={(event) => { setValue(event.target.value); setError(""); }} onPaste={paste} />
        <button className="button primary" disabled={pending} type="submit">
          {pending ? "Açılıyor…" : looksLikeUrl ? "İncele" : "Ara"} <span aria-hidden="true">↗</span>
        </button>
      </div>
      <p className="form-note sr-only" id={id + "-hint"}>Bağlantı yapıştırınca inceleme otomatik başlar.</p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </form>
  );
}
