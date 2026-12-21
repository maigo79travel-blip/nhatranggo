"use client";
import { useEffect, useState } from "react";
import { api, type Row } from "../api";
import { AmenityIcon } from "@/modules/travel/amenity-icon";
import { amenityIcons } from "@/modules/travel/amenities";
import { normalizeSearch } from "@/modules/travel/search";

export function AmenityPicker({ initial }: { initial: unknown }) {
  const [items, setItems] = useState<Row[]>();
  const [selected, setSelected] = useState<string[]>(() =>
    Array.isArray(initial) ? initial : [],
  );
  const [query, search] = useState("");
  const [onlySelected, setOnlySelected] = useState(false);
  const [error, setError] = useState("");
  const [revision, reload] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    api("amenities", "GET", undefined, controller.signal)
      .then((r) => {
        setItems(r.data);
        setError("");
      })
      .catch((e) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [revision]);
  useEffect(() => {
    const refresh = () => reload((v) => v + 1);
    window.addEventListener("focus", refresh);
    return () => window.removeEventListener("focus", refresh);
  }, []);
  const available = items?.filter(
    (a) => a.active || selected.includes(String(a.id)),
  );
  const visible = available?.filter(
    (a) =>
      (!onlySelected || selected.includes(String(a.id))) &&
      normalizeSearch(String(a.title)).includes(normalizeSearch(query)),
  );
  return (
    <fieldset className="min-w-0 rounded-xl border border-border-default p-3">
      <legend className="px-1 font-bold">
        Tiện nghi đã chọn ({selected.length})
      </legend>
      {selected.map((id) => (
        <input key={id} type="hidden" name="amenity_ids" value={id} />
      ))}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <a
          className="font-semibold text-primary underline"
          href="/admin/khach-san/tien-nghi"
          target="_blank"
          rel="noopener noreferrer"
        >
          Quản lý tiện nghi ↗
        </a>
        <button
          type="button"
          className="min-h-10 text-sm font-semibold text-primary"
          onClick={() => reload((v) => v + 1)}
        >
          Tải lại danh sách
        </button>
      </div>
      {error ? (
        <p role="alert">{error}</p>
      ) : !items ? (
        <p role="status">Đang tải tiện nghi…</p>
      ) : null}
      {items && (
        <>
          <input
            type="search"
            className="ad-input mb-2"
            aria-label="Tìm tiện nghi"
            placeholder="Tìm tiện nghi…"
            value={query}
            onChange={(e) => search(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") e.preventDefault();
            }}
          />
          <div className="mb-2 flex flex-wrap items-center justify-between gap-1">
            <button
              type="button"
              aria-pressed={onlySelected}
              className="rounded-lg px-3 min-h-10 font-semibold text-primary bg-surface-tinted aria-pressed:bg-primary aria-pressed:text-on-primary"
              onClick={() => setOnlySelected(!onlySelected)}
            >
              {onlySelected
                ? "Hiện tất cả"
                : "Xem đã chọn (" + selected.length + ")"}
            </button>
            <a
              href="/admin/khach-san/tien-nghi/them-moi"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center min-h-10 text-primary font-semibold"
            >
              + Thêm tiện nghi ↗
            </a>
          </div>
          <div className="grid max-h-72 gap-2 overflow-y-auto sm:grid-cols-2">
            {visible?.map((row) => {
              const id = String(row.id),
                checked = selected.includes(id);
              return (
                <label
                  key={id}
                  className={
                    "ad-amenity-option flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border p-2 text-sm [&>svg]:size-6 [&>svg]:shrink-0 " +
                    (checked
                      ? "border-primary bg-surface-tinted"
                      : "border-border-default")
                  }
                >
                  <input
                    type="checkbox"
                    className="size-4 shrink-0 accent-primary"
                    checked={checked}
                    onChange={() =>
                      setSelected((prev) =>
                        checked ? prev.filter((k) => k !== id) : [...prev, id],
                      )
                    }
                  />
                  <AmenityIcon
                    text={String(row.title)}
                    icon={String(row.icon)}
                  />
                  <span className="min-w-0 break-words">
                    {String(row.title)}
                    {row.active ? "" : " (đã ẩn)"}
                  </span>
                </label>
              );
            })}
            {!visible?.length && (
              <p role="status">
                {onlySelected && !selected.length
                  ? "Chưa chọn tiện nghi nào."
                  : "Không tìm thấy tiện nghi."}
              </p>
            )}
          </div>
        </>
      )}
    </fieldset>
  );
}
export function AmenityIcons({ initial }: { initial: unknown }) {
  return (
    <fieldset className="col-span-full min-w-0">
      <legend className="mb-2 font-semibold">Biểu tượng</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
        {Object.entries(amenityIcons).map(([icon, label]) => (
          <label
            key={icon}
            className="ad-amenity-option flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border border-border-default p-2 text-sm has-[:checked]:border-primary has-[:checked]:bg-surface-tinted [&>svg]:size-6"
          >
            <input
              name="icon"
              type="radio"
              value={icon}
              defaultChecked={icon === (initial ?? "check")}
            />
            <AmenityIcon icon={icon} text={label} />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
