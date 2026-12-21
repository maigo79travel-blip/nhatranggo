"use client";
import { useState } from "react";
import { useSiteData, useT } from "@/components/content";
import { Counter } from "@/components/catalog/request-controls";
import type { BookingDraft } from "./search";

import { partyText } from "./party-text";
export { partyText };
export function PartyFields({
  draft = {},
  onChange,
  expanded = false,
  wrapper = "",
}: {
  draft?: BookingDraft;
  onChange?: (next: BookingDraft) => void;
  expanded?: boolean | "dialog";
  wrapper?: string;
}) {
  const { locale } = useSiteData(),
    t = useT(),
    l = partyText[locale];
  const [state, set] = useState(draft);
  const rooms = state.roomCount ?? 1,
    ages = state.childAges !== undefined ? state.childAges.split(",") : [],
    total = state.guests ?? 2,
    adults = Math.max(rooms, Math.min(100, Math.floor(total)) - ages.length);
  function update(a: number, values: string[], r: number) {
    const next = {
      guests: a + values.length,
      childAges: values.length ? values.join(",") : undefined,
      roomCount: Math.min(r, a),
    };
    set(next);
    onChange?.(next);
  }
  const inDialog = expanded === "dialog";
  const roomCounter = (
    <Counter
      label={l.roomCount}
      value={String(rooms)}
      max={adults}
      onChange={(v) => update(adults, ages, Math.max(1, Math.trunc(Number(v))))}
    />
  );
  const fields = (
    <div
      className={
        inDialog ? "divide-y divide-border-subtle [&>div]:py-3" : "space-y-3"
      }
    >
      {inDialog && roomCounter}
      <Counter
        label={l.adults}
        value={String(adults)}
        max={100 - ages.length}
        onChange={(v) =>
          update(
            Math.max(1, Math.min(100 - ages.length, Math.trunc(Number(v)))),
            ages,
            rooms,
          )
        }
      />
      <Counter
        label={l.children}
        value={String(ages.length)}
        min={0}
        max={100 - adults}
        onChange={(v) =>
          update(
            adults,
            Array.from(
              {
                length: Math.min(
                  100 - adults,
                  Math.max(0, Math.trunc(Number(v))),
                ),
              },
              (_, i) => ages[i] ?? "",
            ),
            rooms,
          )
        }
      />
      {ages.length > 0 && (
        <div
          className={
            inDialog
              ? "rounded-xl bg-surface-tinted px-3"
              : "grid grid-cols-2 gap-2"
          }
        >
          <p
            className={
              inDialog ? "mb-2 text-sm font-semibold" : "col-span-2 text-xs"
            }
          >
            {inDialog && locale === "vi"
              ? "Tuổi trẻ em khi nhận phòng"
              : l.ageHint}
          </p>
          {ages.map((age, i) => (
            <label
              key={i}
              className={
                inDialog
                  ? "flex items-center justify-between gap-2 py-1 text-sm"
                  : "text-xs"
              }
            >
              {inDialog && locale === "vi" ? "Trẻ" : l.age} {i + 1}
              <select
                className={
                  (inDialog ? "w-32 min-h-11" : "block w-full") +
                  " rounded-lg border border-border-default bg-surface p-2 text-base"
                }
                value={age}
                required
                onChange={(e) =>
                  update(
                    adults,
                    ages.map((a, j) => (i === j ? e.target.value : a)),
                    rooms,
                  )
                }
              >
                <option value="">
                  {inDialog && locale === "vi" ? "Chọn tuổi" : "—"}
                </option>
                {Array.from({ length: 18 }, (_, n) => (
                  <option key={n} value={n}>
                    {inDialog && locale === "vi"
                      ? n === 0
                        ? "Dưới 1 tuổi"
                        : n + " tuổi"
                      : n}
                  </option>
                ))}
              </select>
            </label>
          ))}
        </div>
      )}
      {!inDialog && roomCounter}
    </div>
  );
  return (
    <div className={"relative min-w-0 " + wrapper}>
      {inDialog ? (
        <input type="hidden" name="guests" value={total} />
      ) : expanded ? (
        <label className="mb-2 flex items-center justify-between text-sm font-bold">
          {t.booking.guests}
          <input
            readOnly
            aria-label={t.booking.guests}
            className="w-12 text-center text-primary"
            name="guests"
            value={total}
          />
        </label>
      ) : (
        <label className="flex items-center justify-between gap-1 text-sm">
          <span>{t.booking.guests}</span>
          <input
            aria-label={t.booking.guests}
            className="h-11 w-12 rounded-lg bg-transparent text-center text-base font-bold"
            type="number"
            name="guests"
            min={ages.length + rooms}
            max={100}
            value={total || ""}
            required
            onChange={(e) => {
              const next = { ...state, guests: Number(e.target.value) };
              set(next);
              onChange?.(next);
            }}
          />
        </label>
      )}
      {rooms > 1 && <input type="hidden" name="roomCount" value={rooms} />}
      {ages.length > 0 && (
        <input type="hidden" name="childAges" value={ages.join(",")} />
      )}
      {expanded ? (
        fields
      ) : (
        <details
          className="group"
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              e.currentTarget.open = false;
              e.currentTarget.querySelector("summary")?.focus();
            }
          }}
        >
          <summary className="cursor-pointer text-sm font-bold text-primary">
            {rooms} {l.roomUnit} · {ages.length} {l.children.toLowerCase()}
          </summary>
          <div
            className="party-panel absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-3rem)] rounded-2xl border border-border-default bg-surface p-4 shadow-xl"
            onInvalidCapture={(e) =>
              e.currentTarget.closest("details")?.setAttribute("open", "")
            }
          >
            {fields}
            <button
              type="button"
              className="mt-3 w-full rounded-xl bg-primary p-2 font-bold text-on-primary"
              onClick={(e) => {
                const panel = e.currentTarget.closest("details");
                const invalid =
                  panel?.querySelector<HTMLSelectElement>("select:invalid");
                if (invalid) {
                  invalid.reportValidity();
                  return;
                }
                panel?.removeAttribute("open");
              }}
            >
              {locale === "vi" ? "Xong" : l.apply}
            </button>
          </div>
        </details>
      )}
    </div>
  );
}
