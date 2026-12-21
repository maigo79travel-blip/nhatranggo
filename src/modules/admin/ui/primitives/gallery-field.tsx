"use client";
import { useState } from "react";
import { isPublicImageUrl } from "@/lib/content-attributes";
import { ImageUpload } from "./admin-image";

function lines(value: string) {
  return value.trim()
    ? value
        .trim()
        .split("\n")
        .map((url) => url.trim() || "-")
    : [];
}

export function GalleryField({
  name,
  label,
  hint,
  initialValue,
  itinerary,
  busy,
}: {
  name: string;
  label: string;
  hint: string;
  initialValue: string;
  itinerary?: string;
  busy: boolean;
}) {
  const [value, setValue] = useState(initialValue);
  const [uploading, setUploading] = useState(false);
  const urls = lines(value);
  const stops =
    itinerary
      ?.trim()
      .split(/\n\s*\n/)
      .filter(Boolean) ?? [];
  const slots = Array.from(
    { length: Math.max(stops.length, urls.length) },
    (_, i) => urls[i] || "-",
  );
  function change(index: number, url: string) {
    const next = [...slots];
    if (url) next[index] = url;
    else if (index < stops.length) next[index] = "-";
    else next.splice(index, 1);
    setValue(next.join("\n"));
  }
  function move(index: number, offset: number) {
    const next = [...slots];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    setValue(next.join("\n"));
  }
  return (
    <fieldset className="min-w-0 space-y-3" disabled={busy || uploading}>
      <legend className="font-semibold text-sm">
        {label} · {urls.filter(isPublicImageUrl).length} ảnh
      </legend>
      <p className="text-xs text-on-surface-variant">
        {hint} JPG, PNG, WebP · tối đa 3 MB mỗi ảnh.
      </p>
      <ImageUpload
        onBusy={setUploading}
        multiple
        label="Thêm nhiều ảnh"
        onUploaded={(url) =>
          setValue((previous) => {
            const next = lines(previous);
            const hole = next.indexOf("-");
            if (hole >= 0) next[hole] = url;
            else next.push(url);
            return next.join("\n");
          })
        }
      />
      {itinerary !== undefined && (
        <small className="block">
          Ảnh tải lên sẽ lấp chặng trống trước. Ảnh sau chặng cuối chỉ xuất hiện
          trong thư viện. Khi sửa thứ tự lịch trình, hãy kiểm tra lại ảnh từng
          chặng.
        </small>
      )}
      <div className="grid gap-3 [grid-template-columns:repeat(auto-fit,minmax(min(100%,170px),1fr))]">
        {slots.map((url, i) => (
          <div
            key={i}
            className="min-w-0 space-y-2 rounded-xl border border-border-subtle p-2 text-sm"
          >
            <strong className="block truncate" title={stops[i]}>
              {stops[i]
                ? i + 1 + ". " + stops[i].split("\n")[0]
                : "Ảnh " + (i + 1)}
            </strong>
            {isPublicImageUrl(url) ? (
              <img
                className="h-28 w-full rounded-lg object-cover"
                alt={"Ảnh " + (i + 1)}
                src={url}
              />
            ) : (
              <div className="grid h-28 place-items-center rounded-lg bg-surface-container">
                {url === "-" ? "Chưa có ảnh" : "Sai đường dẫn"}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                aria-label={"Đưa ảnh " + (i + 1) + " lên trước"}
                className="size-9 rounded-lg border border-border-subtle disabled:opacity-30"
                disabled={!i}
                onClick={() => move(i, -1)}
              >
                ←
              </button>
              <button
                type="button"
                aria-label={"Đưa ảnh " + (i + 1) + " ra sau"}
                className="size-9 rounded-lg border border-border-subtle disabled:opacity-30"
                disabled={i === slots.length - 1}
                onClick={() => move(i, 1)}
              >
                →
              </button>
              {(itinerary === undefined ||
                url !== "-" ||
                i >= stops.length) && (
                <button
                  type="button"
                  className="ad-text-button"
                  aria-label={"Gỡ ảnh " + (i + 1)}
                  onClick={() => change(i, "")}
                >
                  Gỡ
                </button>
              )}
            </div>
            <ImageUpload
              onBusy={setUploading}
              label={url === "-" ? "Chọn ảnh" : "Đổi ảnh"}
              onUploaded={(url) => change(i, url)}
            />
          </div>
        ))}
      </div>
      <label className="block text-sm">
        Dán hoặc chỉnh sửa đường dẫn
        <textarea
          aria-label={label}
          className="ad-input mt-1"
          rows={3}
          name={name}
          value={value}
          maxLength={10000}
          onChange={(event) => setValue(event.target.value)}
        />
      </label>
      {urls.some(
        (url) =>
          !isPublicImageUrl(url) && (itinerary === undefined || url !== "-"),
      ) && (
        <p className="text-error" role="alert">
          Kiểm tra các ô báo sai đường dẫn trước khi lưu.
        </p>
      )}
    </fieldset>
  );
}
