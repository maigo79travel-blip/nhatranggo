"use client";
import { useState, useEffect, type FormEvent } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { vietnamToday } from "@/modules/travel/search";
import type {
  AdminTourDeparture,
  AdminTourOption,
} from "@/modules/travel/tour-departure-types";
import { api } from "../api";
import { Field } from "../editors";
import { Icon } from "../primitives/admin-icon";

export const formId = "admin-tour-departure-form";
export function departureHref(path: string, tour: string) {
  return tour ? path + "?" + new URLSearchParams({ tour }) : path;
}
export function useTourOptions(reloadOptions = 0) {
  const [tours, setTours] = useState<AdminTourOption[]>([]);
  const [optionsError, setOptionsError] = useState("");
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    const controller = new AbortController();
    setOptionsError("");
    void api("departures?options=1", "GET", undefined, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setTours(data);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setOptionsError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadOptions]);

  const tourOptions = tours.map(({ id, title, active }) => ({
    value: id,
    label: active ? title : `${title} (tour đang ẩn)`,
  }));

  return { tourOptions, optionsError, loading };
}
type Props = {
  selected?: AdminTourDeparture;
  tour?: string;
  tourOptions?: { value: string; label: string }[];
  saving: boolean;
  setSaving: (value: boolean) => void;
  onSaved: (message: string, tour: string) => void;
};
export function DepartureForm({
  selected,
  tour = "",
  tourOptions = [],
  saving,
  setSaving,
  onSaved,
}: Props) {
  const [formError, setFormError] = useState("");
  const today = vietnamToday();
  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const row = selected;
    const form = new FormData(event.currentTarget);
    const capacity = form.get("capacity");
    const price = form.get("price_override");
    const endDate = form.get("end_date");
    setSaving(true);
    setFormError("");
    try {
      const result = await api("departures", row ? "PATCH" : "POST", {
        id: row?.id,
        revision: row?.revision,
        product_id: row?.product_id ?? form.get("product_id"),
        date: form.get("date"),
        end_date: endDate || undefined,
        active: form.get("active") === "on",
        supply_verified: form.has("supply_verified"),
        notes: form.get("notes"),
        capacity: capacity === "" ? null : Number(capacity),
        price_override: price === "" ? null : Number(price),
      });
      onSaved(
        row
          ? "Đã cập nhật lịch khởi hành."
          : `Đã thêm ${result.saved} ngày khởi hành.${result.skipped ? ` Giữ nguyên ${result.skipped} ngày đã có lịch.` : ""}`,
        String(row?.product_id ?? form.get("product_id")),
      );
    } catch (error) {
      setFormError((error as Error).message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form id={formId} className="ad-editor space-y-4" onSubmit={save}>
      {formError && (
        <p className="ad-form-error" role="alert">
          {formError}
        </p>
      )}
      {selected ? (
        <p className="ad-field">
          <strong>{selected.title}</strong>
        </p>
      ) : (
        <div className="ad-field">
          <span>Tour</span>
          <CustomSelect
            name="product_id"
            ariaLabel="Tour"
            required
            searchable
            searchPlaceholder="Tìm tên tour…"
            defaultValue={
              tourOptions.some((entry) => entry.value === tour) ? tour : ""
            }
            buttonClassName="ad-input cursor-pointer"
            options={[{ value: "", label: "Chọn tour" }, ...tourOptions]}
          />
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Ngày khởi hành"
          name="date"
          type="date"
          min={selected && selected.date < today ? undefined : today}
          defaultValue={selected?.date ?? today}
          required
        />
        {!selected && (
          <Field
            label="Đến ngày (tùy chọn)"
            name="end_date"
            type="date"
            min={today}
          />
        )}
      </div>
      {!selected && (
        <p className="ad-form-note">
          <Icon name="info" />
          Bỏ trống ngày kết thúc để tạo một lịch. Tạo tối đa 60 ngày mỗi lần và
          giữ nguyên lịch đã có.
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label="Sức chứa (chỗ)"
          name="capacity"
          type="number"
          min={1}
          max={10000}
          defaultValue={selected?.capacity ?? ""}
          placeholder="Không giới hạn"
        />
        <Field
          label="Giá riêng / khách (VND)"
          name="price_override"
          type="number"
          min={0}
          max={2000000000}
          defaultValue={selected?.price_override ?? ""}
          placeholder="Dùng giá chung"
        />
      </div>
      {selected && selected.booked_guests > 0 && (
        <p className="ad-form-note">
          <Icon name="confirmation_number" /> Đã giữ {selected.booked_guests}{" "}
          chỗ cho các đơn hiện có.
        </p>
      )}
      <label className="ad-field">
        Ghi chú nội bộ
        <textarea
          className="ad-input min-h-24"
          name="notes"
          maxLength={20000}
          defaultValue={selected?.notes ?? ""}
        />
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="supply_verified"
          defaultChecked={selected?.supply_verified ?? false}
        />
        Nguồn cung đã xác minh
      </label>
      <label className="flex items-center gap-2">
        <input
          type="checkbox"
          name="active"
          defaultChecked={selected?.active ?? true}
        />
        Mở bán lịch này
      </label>
      <p className="ad-form-note">
        <Icon name="lock" />
        {selected
          ? "Đóng bán để dừng nhận đơn mới. Các đơn đã đặt vẫn được giữ."
          : "Sau khi tour có lịch, khách chỉ đặt được các ngày đang mở bán và còn chỗ."}
      </p>
      {!selected && (
        <button className="ad-button ad-button-primary" disabled={saving}>
          {" "}
          {saving ? "Đang lưu…" : "Lưu lịch khởi hành"}
        </button>
      )}
    </form>
  );
}
