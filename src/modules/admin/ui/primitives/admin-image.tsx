"use client";

import { useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";
import { isPublicImageUrl } from "@/lib/content-attributes";

export function ImageUpload({
  label = "Tải ảnh lên",
  multiple = false,
  onBusy,
  onUploaded,
}: {
  multiple?: boolean;
  onBusy?: (busy: boolean) => void;
  label?: string;
  onUploaded: (url: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  return (
    <div aria-busy={busy} data-uploading={busy || undefined}>
      <input
        ref={input}
        type="file"
        multiple={multiple}
        accept="image/jpeg,image/png,image/webp"
        hidden
        onChange={async (event) => {
          const files = Array.from(event.currentTarget.files ?? []);
          event.currentTarget.value = "";
          if (!files.length) return;
          setError("");
          if (files.some((file) => file.size > 3 * 1024 * 1024)) {
            setError("Ảnh phải nhỏ hơn hoặc bằng 3 MB.");
            return;
          }
          setBusy(true);
          onBusy?.(true);
          try {
            for (const file of files) {
              const response = await fetch("/api/admin/media", {
                method: "POST",
                headers: { "Content-Type": file.type },
                body: file,
              });
              const result = await response.json();
              if (!response.ok) throw new Error(result.error);
              onUploaded(result.url);
            }
          } catch (err) {
            setError((err as Error).message || "Không tải được ảnh");
          } finally {
            setBusy(false);
            onBusy?.(false);
          }
        }}
      />
      <button
        type="button"
        className="ad-button"
        disabled={busy}
        onClick={() => input.current?.click()}
      >
        <Icon name="upload" />
        {busy ? "Đang tải ảnh…" : label}
      </button>
      {error && (
        <p className="text-error" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

export function ImageField({
  label,
  name,
  initialValue,
  onChange,
}: {
  label: string;
  name?: string;
  initialValue: string;
  onChange?: (url: string) => void;
}) {
  const [value, setValue] = useState(initialValue);
  const update = (url: string) => {
    setValue(url);
    onChange?.(url);
  };
  return (
    <div className="space-y-2">
      <label className="ad-field">
        {label}
        <input
          name={name}
          className="ad-input"
          maxLength={2000}
          value={value}
          onChange={(event) => update(event.target.value)}
        />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <ImageUpload onUploaded={update} />
        {value && (
          <button
            type="button"
            className="ad-text-button"
            onClick={() => update("")}
          >
            Gỡ ảnh
          </button>
        )}
        <small>JPG, PNG, WebP · tối đa 3 MB</small>
      </div>
      {isPublicImageUrl(value) && (
        <img
          src={value}
          alt="Xem trước ảnh"
          className="h-24 max-w-full rounded-lg object-contain"
        />
      )}
    </div>
  );
}
