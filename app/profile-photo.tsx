"use client";

import { useRef, useState } from "react";

const MAX_SIDE = 512;
const MAX_BYTES = 1_048_576;

// Downscale in the browser so phone photos fit the 1 MB server limit. The server re-checks type and size.
async function shrink(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.88));
  if (!blob) throw new Error("encode");
  return blob;
}

export default function ProfilePhoto({ initials, version }: { initials: string; version: string | null }) {
  const [current, setCurrent] = useState(version);
  const [pending, setPending] = useState(false);
  const [status, setStatus] = useState<{ error?: string; message?: string }>({});
  const input = useRef<HTMLInputElement>(null);

  async function upload(file: File) {
    setStatus({});
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      setStatus({ error: "Yalnızca JPEG, PNG veya WebP fotoğraf seçebilirsin." });
      return;
    }
    setPending(true);
    try {
      const blob = await shrink(file).catch(() => file);
      if (blob.size > MAX_BYTES) throw new Error("Fotoğraf küçültüldükten sonra da 1 MB’tan büyük. Başka bir fotoğraf seç.");
      const body = new FormData();
      body.set("photo", blob, "profil.webp");
      const response = await fetch("/api/profil/foto", { method: "POST", body });
      const data = await response.json().catch(() => null) as { version?: string; error?: string } | null;
      if (!response.ok || !data?.version) throw new Error(data?.error ?? "Fotoğraf yüklenemedi. Tekrar dene.");
      setCurrent(data.version);
      setStatus({ message: "Profil fotoğrafı güncellendi." });
    } catch (failure) {
      setStatus({ error: failure instanceof Error ? failure.message : "Fotoğraf yüklenemedi. Tekrar dene." });
    } finally {
      setPending(false);
      if (input.current) input.current.value = "";
    }
  }

  async function remove() {
    setStatus({});
    setPending(true);
    try {
      const response = await fetch("/api/profil/foto", { method: "DELETE" });
      if (!response.ok) throw new Error();
      setCurrent(null);
      setStatus({ message: "Profil fotoğrafı kaldırıldı." });
    } catch {
      setStatus({ error: "Fotoğraf kaldırılamadı. Tekrar dene." });
    } finally {
      setPending(false);
    }
  }

  return <div className="profile-photo">
    <div className="avatar" aria-hidden="true">
      {current ? <img src={"/api/profil/foto?v=" + current} alt="" width={96} height={96} /> : <span>{initials}</span>}
    </div>
    <div className="profile-photo-actions">
      <label className="button secondary">
        {pending ? "İşleniyor…" : current ? "Fotoğrafı değiştir" : "Fotoğraf ekle"}
        <input ref={input} className="sr-only" type="file" accept="image/jpeg,image/png,image/webp" disabled={pending}
          onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} />
      </label>
      {current && <button type="button" className="button secondary" onClick={remove} disabled={pending}>Fotoğrafı kaldır</button>}
      <p className="form-note">JPEG, PNG veya WebP. Fotoğraf 512 piksele küçültülür ve yalnızca senin hesabında görünür.</p>
      {status.error && <p className="form-error" role="alert">{status.error}</p>}
      {status.message && <p className="success-note" role="status">{status.message}</p>}
    </div>
  </div>;
}
