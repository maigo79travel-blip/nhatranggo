"use client";

import Link from "next/link";
import { adminCreateHref, tourDeparturesPath } from "../../routes";
import {
  DepartureForm,
  departureHref,
  formId,
  useTourOptions,
} from "./departure-form";
import { useEffect, useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { money } from "@/lib/types";
import { vietnamToday } from "@/modules/travel/search";
import type { AdminTourDeparture } from "@/modules/travel/tour-departure-types";
import { api, dateLabel } from "../api";
import { Badge } from "../primitives/admin-badge";
import { Empty } from "../primitives/admin-empty";
import { Filter } from "../primitives/admin-filter";
import { Icon } from "../primitives/admin-icon";
import { AdminNotice, useAdminNotice } from "../primitives/admin-notice";
import { AdminPageHeading } from "../primitives/admin-page-heading";
import { EditorDrawer } from "../primitives/editor-drawer";

const rangeOptions = [
  ["upcoming", "Sắp tới"],
  ["past", "Đã qua"],
  ["all", "Tất cả ngày"],
];
const statusOptions = [
  ["all", "Tất cả trạng thái"],
  ["open", "Còn nhận đặt"],
  ["full", "Hết chỗ"],
  ["closed", "Đóng bán"],
];

function departureStatus(row: AdminTourDeparture, today: string) {
  if (!row.active) return <Badge>Đóng bán</Badge>;
  if (!row.supply_verified) return <Badge>Chờ xác minh</Badge>;
  if (row.date < today) return <Badge>Đã qua</Badge>;
  if (!row.product_active) return <Badge>Tour đang ẩn</Badge>;
  if (row.capacity !== null && row.booked_guests >= row.capacity)
    return <Badge tone="amber">Hết chỗ</Badge>;
  return <Badge tone="green">Đang mở bán</Badge>;
}

export function TourDeparturesPanel({
  initialTour,
  title,
  description,
}: {
  initialTour: string;
  title: string;
  description?: string;
}) {
  const [tour, setTour] = useState(initialTour);
  const [range, setRange] = useState("upcoming");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<AdminTourDeparture[]>([]);
  const [hasNext, setHasNext] = useState(false);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [reload, setReload] = useState(0);
  const [reloadOptions, setReloadOptions] = useState(0);
  const { tourOptions, optionsError } = useTourOptions(reloadOptions);
  const [selected, setSelected] = useState<AdminTourDeparture | null>(null);
  const [saving, setSaving] = useState(false);
  const { notice, notify, clearNotice } = useAdminNotice();

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ range, status, page: String(page) });
    if (tour) params.set("tour", tour);
    setLoading(true);
    setListError("");
    void api("departures?" + params, "GET", undefined, controller.signal)
      .then(({ data, hasNext }) => {
        if (controller.signal.aborted) return;
        if (!data.length && page > 1) {
          setPage(page - 1);
          return;
        }
        setRows(data);
        setHasNext(hasNext);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setListError(error.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [tour, range, status, page, reload]);

  const today = vietnamToday();

  function refresh() {
    setReload((value) => value + 1);
    setReloadOptions((value) => value + 1);
  }

  return (
    <>
      <AdminPageHeading title={title} description={description}>
        <Link
          className="ad-button ad-button-primary"
          href={departureHref(adminCreateHref(tourDeparturesPath), tour)}
        >
          <Icon name="add" /> Thêm lịch
        </Link>
      </AdminPageHeading>
      <section className="ad-panel" aria-busy={loading}>
        <div className="ad-toolbar ad-module-toolbar ad-departure-toolbar">
          <div className="ad-departure-tour">
            <CustomSelect
              ariaLabel="Lọc theo tour"
              value={tour}
              searchable
              searchPlaceholder="Tìm tên tour…"
              buttonClassName="ad-input cursor-pointer"
              options={[{ value: "", label: "Tất cả tour" }, ...tourOptions]}
              onChange={(value) => {
                setTour(value);
                setPage(1);
              }}
            />
          </div>
          <Filter
            label="Khoảng lịch"
            value={range}
            options={rangeOptions}
            onChange={(value) => {
              setRange(value);
              setPage(1);
            }}
          />
          <Filter
            label="Trạng thái lịch"
            value={status}
            options={statusOptions}
            onChange={(value) => {
              setStatus(value);
              setPage(1);
            }}
          />
          <button
            type="button"
            className="ad-icon-button"
            aria-label="Tải lại lịch"
            title="Tải lại lịch"
            disabled={loading}
            onClick={refresh}
          >
            <Icon name="refresh" />
          </button>
        </div>
        {optionsError && (
          <p role="alert" className="ad-module-message text-error">
            {optionsError}
          </p>
        )}
        {listError ? (
          <Empty icon="error" title="Chưa tải được lịch" text={listError}>
            <button type="button" className="ad-text-button" onClick={refresh}>
              Thử lại
            </button>
          </Empty>
        ) : loading ? (
          <p role="status" className="ad-module-message">
            Đang tải lịch khởi hành…
          </p>
        ) : rows.length ? (
          <>
            <div
              className="ad-table-scroll"
              role="region"
              aria-label={title}
              tabIndex={0}
            >
              <table className="ad-table ad-table-departures">
                <thead>
                  <tr>
                    {[
                      "Ngày khởi hành",
                      "Tour",
                      "Giá / khách",
                      "Chỗ đã giữ",
                      "Trạng thái",
                      "Thao tác",
                    ].map((heading) => (
                      <th key={heading} scope="col">
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{dateLabel(row.date)}</strong>
                      </td>
                      <td className="ad-departure-title">{row.title}</td>
                      <td>
                        <strong>
                          {money(row.price_override ?? row.base_price)}
                        </strong>
                        <small>
                          {row.price_override === null
                            ? "Giá chung"
                            : "Giá riêng"}
                        </small>
                      </td>
                      <td>
                        <strong>
                          {row.booked_guests}
                          {row.capacity !== null ? ` / ${row.capacity}` : ""}
                        </strong>
                        {row.capacity === null ? (
                          <small>Không giới hạn</small>
                        ) : (
                          row.active &&
                            row.supply_verified &&
                          row.product_active &&
                          row.date >= today && (
                            <small>
                              Còn{" "}
                              {Math.max(row.capacity - row.booked_guests, 0)}{" "}
                              chỗ
                            </small>
                          )
                        )}
                      </td>
                      <td>{departureStatus(row, today)}</td>
                      <td>
                        <button
                          type="button"
                          className="ad-text-button"
                          aria-label={`Sửa lịch ${row.title} ngày ${dateLabel(row.date)}`}
                          onClick={() => {
                            clearNotice();
                            setSelected(row);
                          }}
                        >
                          Sửa lịch
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {(page > 1 || hasNext) && (
              <div className="ad-pagination">
                <p>Trang {page}</p>
                <div>
                  <button
                    type="button"
                    className="ad-page-button"
                    aria-label="Trang trước"
                    disabled={page === 1}
                    onClick={() => setPage(page - 1)}
                  >
                    <Icon name="chevron_left" />
                  </button>
                  <button
                    type="button"
                    className="ad-page-button"
                    aria-label="Trang sau"
                    disabled={!hasNext || page >= 1000}
                    onClick={() => setPage(page + 1)}
                  >
                    <Icon name="chevron_right" />
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <Empty icon="calendar_month" title="Chưa có lịch khởi hành phù hợp" />
        )}
      </section>
      <EditorDrawer
        open={Boolean(selected)}
        title="Chỉnh sửa lịch khởi hành"
        onClose={() => setSelected(null)}
        saveForm={formId}
        busy={saving}
      >
        {selected && (
          <DepartureForm
            selected={selected}
            saving={saving}
            setSaving={setSaving}
            onSaved={(message) => {
              setSelected(null);
              setReload((value) => value + 1);
              notify(message);
            }}
          />
        )}
      </EditorDrawer>
      <AdminNotice notice={notice} dismiss={clearNotice} />
    </>
  );
}
