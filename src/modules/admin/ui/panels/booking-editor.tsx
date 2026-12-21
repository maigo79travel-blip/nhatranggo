"use client";
import { useEffect, useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { api } from "../api";
import { money } from "@/lib/types";
import { Status } from "../primitives/admin-badge";
import { dateLabel, typeLabels, type Row } from "../api";
import { Save } from "../editors";

export function BookingEditor({
  row,
  busy,
  onSave,
}: {
  row: Row;
  busy: boolean;
  onSave: (b: unknown) => Promise<void>;
}) {
  const quote = row.transfer_quote as {
    basePrice: number;
    nightSurcharge: number;
    returnBasePrice: number | null;
    returnNightSurcharge: number | null;
    total: number;
  } | null;
  const [partners, setPartners] = useState<Row[]>([]);
  const [history, setHistory] = useState<Row[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let live = true;
    void Promise.all([
      api("partners?lookup=1"),
      api("bookings?history=" + row.id),
    ])
      .then(([p, h]) => {
        if (live) {
          setPartners(p.data);
          setHistory(h.data);
        }
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      });
    return () => {
      live = false;
    };
  }, [row.id]);
  function saveForm(element: HTMLFormElement, markContacted = false) {
    const form = new FormData(element);
    void onSave({
      id: row.id,
      revision: row.revision,
      paid_amount: form.get("paid_amount"),
      partner_cost: form.get("partner_cost"),
      status: markContacted ? "contacted" : form.get("status"),
      partner_id: form.get("partner_id") || null,
      internal_notes: form.get("internal_notes"),
      confirmed_total: form.get("confirmed_total") || null,
      assignee: form.get("assignee"),
      availability_checked: form.has("availability_checked"),
      needs_followup: form.has("needs_followup"),
      name: form.get("name"),
      phone: form.get("phone"),
    });
  }
  return (
    <form
      className="ad-editor"
      id="ad-record-form"
      onSubmit={(event) => {
        event.preventDefault();
        saveForm(event.currentTarget);
      }}
    >
      <div className="ad-booking-title">
        <Status value={row.status} />
        <h2>{String(row.title)}</h2>
        <small>Mã yêu cầu: {String(row.id)}</small>
        {row.status === "pending" && (
          <div className="mt-2">
            <button
              type="button"
              onClick={({ currentTarget: { form } }) => {
                if (form?.reportValidity()) saveForm(form, true);
              }}
              className="ad-button"
              disabled={busy}
            >
              Đánh dấu đã liên hệ
            </button>
          </div>
        )}
      </div>
      <dl className="ad-detail-grid">
        {[
          ["Khách hàng", row.customer_name],
          ["Số điện thoại", row.phone],
          ["Loại dịch vụ", typeLabels[String(row.product_type)]],
          ["Ngày sử dụng", dateLabel(row.departure_date)],
          ...(row.return_date
            ? [
                [
                  row.return_time ? "Ngày đón lượt về" : "Ngày trả phòng",
                  dateLabel(row.return_date),
                ],
              ]
            : []),
          ...(row.departure_time
            ? [["Giờ đón", String(row.departure_time).slice(0, 5)]]
            : []),
          ...(row.room_title ? [["Loại phòng", row.room_title]] : []),
          ...(row.return_time
            ? [["Giờ đón lượt về", String(row.return_time).slice(0, 5)]]
            : []),
          ...(row.flight_number
            ? [["Số hiệu chuyến bay", row.flight_number]]
            : []),
          ...(row.return_unit_price != null
            ? [["Giá tham khảo lượt về", money(Number(row.return_unit_price))]]
            : []),
          ...(row.pickup_address ? [["Địa chỉ đón", row.pickup_address]] : []),
          ...(row.dropoff_address
            ? [["Địa chỉ trả", row.dropoff_address]]
            : []),
          ...(row.distance_km != null
            ? [["Quãng đường ước tính (lượt đi)", `${row.distance_km} km`]]
            : []),
          ...(row.bags != null ? [["Kiện hành lý", row.bags]] : []),
          ...(quote
            ? [
                ["Giá cơ bản lượt đi", money(quote.basePrice)],
                ["Phụ thu đêm lượt đi", money(quote.nightSurcharge)],
                ...(quote.returnBasePrice != null
                  ? [
                      ["Giá cơ bản lượt về", money(quote.returnBasePrice)],
                      [
                        "Phụ thu đêm lượt về",
                        money(quote.returnNightSurcharge ?? 0),
                      ],
                    ]
                  : []),
                ["Tổng tham khảo khi đặt", money(quote.total)],
              ]
            : []),
          ["Số khách", row.guests],
          ...(row.room_id ? [["Số phòng", row.room_count ?? 1]] : []),
          ["Giá tham khảo đã ghi nhận", money(Number(row.unit_price))],
          ["Ghi chú", row.notes],
        ].map(([label, value]) => (
          <div key={String(label)}>
            <dt>{String(label)}</dt>
            <dd>{String(value ?? "—")}</dd>
          </div>
        ))}
      </dl>
      <div className="ad-field">
        <span>Trạng thái</span>
        <CustomSelect
          name="status"
          ariaLabel="Trạng thái"
          defaultValue={String(row.status)}
          buttonClassName="ad-input cursor-pointer"
          options={[
            { value: "pending", label: "Yêu cầu mới" },
            { value: "contacted", label: "Đã liên hệ" },
            { value: "confirmed", label: "Đã xác nhận" },
            { value: "completed", label: "Hoàn tất" },
            { value: "cancelled", label: "Đã hủy" },
          ]}
        />
      </div>
      <label className="ad-field">
        Họ tên
        <input
          name="name"
          className="ad-input"
          required
          defaultValue={String(row.customer_name)}
        />
      </label>
      <label className="ad-field">
        Điện thoại
        <input
          name="phone"
          className="ad-input"
          required
          defaultValue={String(row.phone)}
        />
      </label>
      <div className="ad-field">
        <span>Phân tài xế / Đối tác</span>
        <CustomSelect
          name="partner_id"
          ariaLabel="Phân tài xế / Đối tác"
          searchable
          searchPlaceholder="Tìm đối tác…"
          defaultValue={String(row.partner_id || "")}
          buttonClassName="ad-input cursor-pointer"
          options={[
            { value: "", label: "Chưa phân công" },
            ...partners
              .filter((p) => p.active || p.id === row.partner_id)
              .map((p) => ({
                value: String(p.id),
                label: `${String(p.name)} · ${
                  p.kind === "driver"
                    ? "Tài xế"
                    : p.kind === "hotel"
                      ? "Khách sạn"
                      : "Nhà tour"
                }${!p.active ? " (đã ẩn)" : ""}`,
              })),
          ]}
        />
      </div>
      <>
        <label className="ad-field">
          Người phụ trách
          <input
            className="ad-input"
            name="assignee"
            maxLength={120}
            defaultValue={String(row.assignee ?? "")}
          />
        </label>
        <label>
          <input
            type="checkbox"
            name="availability_checked"
            defaultChecked={Boolean(row.availability_checked)}
          />{" "}
          Đã xác minh khả năng cung cấp và điều kiện với đối tác
        </label>
        <label>
          <input
            type="checkbox"
            name="needs_followup"
            defaultChecked={Boolean(row.needs_followup)}
          />{" "}
          Cần hỏi lại khách
        </label>
      </>
      <label className="ad-field">
        Tổng giá đã xác nhận (VND)
        <input
          name="confirmed_total"
          type="number"
          min={0}
          className="ad-input"
          defaultValue={String(row.confirmed_total ?? "")}
        />
      </label>
      <label className="ad-field">
        Đã thu, gồm tiền cọc (VND)
        <input
          type="number"
          name="paid_amount"
          min="0"
          max="1000000000000"
          defaultValue={String(row.paid_amount ?? 0)}
          className="ad-input"
          required
        />
      </label>
      <label className="ad-field">
        Chi phí đối tác (VND)
        <input
          type="number"
          name="partner_cost"
          min="0"
          max="1000000000000"
          defaultValue={String(row.partner_cost ?? 0)}
          className="ad-input"
          required
        />
      </label>
      {row.confirmed_total != null && (
        <p>
          Còn phải thu{" "}
          {money(Number(row.confirmed_total) - Number(row.paid_amount ?? 0))} ·
          Lãi gộp{" "}
          {money(Number(row.confirmed_total) - Number(row.partner_cost ?? 0))}
        </p>
      )}
      <label className="ad-field">
        Ghi chú nội bộ
        <textarea
          className="ad-input"
          name="internal_notes"
          defaultValue={String(row.internal_notes || "")}
        />
      </label>
      {error && <p role="alert">{error}</p>}
      <h3>Lịch sử xử lý</h3>
      <ul>
        {history.map((h, i) => (
          <li key={i}>
            {dateLabel(h.created_at)} · {String(h.status)} ·{" "}
            {String(h.username || "Khách")} · {String(h.notes)}{" "}
            {h.confirmed_total != null &&
              " · " + money(Number(h.confirmed_total))}
          </li>
        ))}
      </ul>
      <Save busy={busy} />
    </form>
  );
}
