"use client";
import Link from "next/link";
import { AmenityIcon } from "@/modules/travel/amenity-icon";
import { adminCreateHref } from "../routes";
import {
  loadModuleOptions,
  ModuleFields,
  readModuleFields,
} from "./module-fields";
import { useEffect, useState } from "react";
import { normalizeSearch } from "@/modules/travel/search";
import { resources } from "../resources";
import { api, dateLabel, type Row } from "./api";
import { EditorDrawer } from "./primitives/editor-drawer";
import { Icon } from "@/components/ui/icon";
import { Empty } from "./primitives/admin-empty";
import { Filter } from "./primitives/admin-filter";
import { staffSectionKeys, staffSections } from "../staff-permissions";
export function ModulePanel({
  resource,
  showCustomerHistory,
  listHref,
}: {
  resource: string;
  showCustomerHistory: boolean;
  listHref: string;
}) {
  const definition = resources[resource];
  const { columns } = definition;
  const isRequest = resource === "requests";
  const moduleLabel = isRequest ? "yêu cầu Fast-track" : definition.label;
  const [rows, setRows] = useState<Row[]>([]);
  const [selected, setSelected] = useState<Row | null>(null);
  const [options, setOptions] = useState<Record<string, Row[]>>({});
  const [query, setQuery] = useState("");
  const [stateFilter, setStateFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState("all");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [history, setHistory] = useState<Row[] | null>(null);
  const [loadingHistory, setLoadingHistory] = useState(false);
  const [revision, setRevision] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setFailed(false);
    setMessage("");
    void (async () => {
      try {
        const [result, options] = await Promise.all([
          api(resource, "GET", undefined, controller.signal),
          loadModuleOptions(resource, controller.signal),
        ]);
        if (controller.signal.aborted) return;
        setRows(result.data);
        setOptions(options);
      } catch (e) {
        if (!controller.signal.aborted) {
          setFailed(true);
          setMessage((e as Error).message);
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    })();
    return () => controller.abort();
  }, [resource, definition, revision]);
  const displayCell = (column: string, value: unknown, row: Row) => {
    if (resource === "users" && column === "permissions") {
      if (row.role !== "staff")
        return row.role === "super_admin" ? "Toàn quyền" : "Theo vai trò";
      const labels = staffSectionKeys
        .filter((key) => Array.isArray(value) && value.includes(key))
        .map((key) => staffSections[key]);
      return labels.join(", ") || "Chưa giao mục";
    }
    if (resource === "users" && column === "active")
      return value ? "Đang hoạt động" : "Đã khóa";
    if (typeof value === "boolean") return value ? "Hiển thị" : "Đã ẩn";
    if (column === "spent") return Number(value).toLocaleString("vi-VN");
    if (column === "last_visit") return dateLabel(value);
    if (column === "updated_at" || column === "created_at")
      return dateLabel(value);
    const field = definition.fields.find((field) => field.name === column);
    if (field?.type === "datetime-local") return dateLabel(value, true);
    const option = field?.options?.find(
      (option) => option.value === String(value),
    );
    if (option) return option.label;
    const reference = field?.resource
      ? options[field.resource]?.find((row) => row.id === value)
      : undefined;
    return String(reference?.title ?? reference?.name ?? value ?? "—");
  };
  const statusField = definition.fields.find(
    (field) => field.name === "status" || field.name === "active",
  );
  const statusOptions: string[][] =
    statusField?.name === "active"
      ? [
          ["true", "Đang hoạt động"],
          ["false", resource === "users" ? "Đã khóa" : "Đã ẩn"],
        ]
      : (statusField?.options ?? []).map(({ value, label }) => [value, label]);
  const search = normalizeSearch(query);
  const filtered = rows.filter(
    (row) =>
      (kindFilter === "all" || row.kind === kindFilter) &&
      (stateFilter === "all" ||
        String(row[statusField?.name ?? ""]) === stateFilter) &&
      (!search ||
        [...columns, "id", "phone", "email"].some((column) =>
          normalizeSearch(displayCell(column, row[column], row)).includes(
            search,
          ),
        )),
  );
  const [page, setPage] = useState(1);
  const pageCount = Math.max(1, Math.ceil(filtered.length / 15));
  const actualPage = Math.min(page, pageCount);
  async function saveSelected(form: HTMLFormElement, markContacted = false) {
    if (!selected) return;
    if (form.querySelector("[data-uploading]"))
      return setMessage("Vui lòng chờ ảnh tải xong trước khi lưu.");
    setBusy(true);
    setMessage("");
    try {
      const value = readModuleFields(resource, new FormData(form));
      const { data } = await api(resource, "PATCH", {
        ...value,
        ...(markContacted && { status: "contacted" }),
        id: selected.id,
      });
      setRows((previous) => {
        const updated = previous.map((row) =>
          row.id === data.id ? { ...row, ...data } : row,
        );
        if (resource === "amenities")
          updated.sort(
            (a, b) =>
              Number(a.position) - Number(b.position) ||
              String(a.title).localeCompare(String(b.title), "vi"),
          );
        return updated;
      });
      setSelected(null);
      setMessage(markContacted ? "Đã đánh dấu đã liên hệ" : "Đã lưu thay đổi");
    } catch (err) {
      setMessage((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="ad-panel" data-module={resource}>
      <div className="ad-toolbar ad-module-toolbar">
        <label className="ad-search">
          <Icon name="search" />
          <input
            aria-label="Tìm dữ liệu"
            placeholder={
              resource === "amenities"
                ? "Tìm tên hoặc biểu tượng…"
                : "Tìm trong danh sách…"
            }
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </label>
        {resource === "inquiries" && (
          <Filter
            label="Loại dịch vụ"
            value={kindFilter}
            onChange={(value) => {
              setKindFilter(value);
              setPage(1);
            }}
            options={[
              ["all", "Tất cả loại"],
              ["transfer", "Xe đưa đón"],
              ["hotel", "Khách sạn"],
              ["tour", "Tour du lịch"],
              ["combo", "Combo"],
            ]}
          />
        )}
        {statusOptions.length > 0 && (
          <Filter
            label="Lọc theo trạng thái"
            value={stateFilter}
            onChange={(value) => {
              setStateFilter(value);
              setPage(1);
            }}
            options={[
              [
                "all",
                resource === "amenities" ? "Tất cả" : "Tất cả trạng thái",
              ],
              ...statusOptions,
            ]}
          />
        )}
        <button
          type="button"
          className="ad-icon-button"
          aria-label="Tải lại dữ liệu"
          title="Tải lại dữ liệu"
          disabled={loading || busy}
          onClick={() => setRevision((value) => value + 1)}
        >
          <Icon name="refresh" />
        </button>
        {resource !== "contacts" && resource !== "inquiries" && (
          <Link
            className="ad-button ad-button-primary"
            href={adminCreateHref(listHref)}
          >
            <Icon name="add" />
            {resource === "articles"
              ? "Viết bài mới"
              : resource === "users"
                ? "Thêm nhân viên"
                : "Thêm mới"}
          </Link>
        )}
      </div>
      {message && !selected && (
        <p
          role={failed ? "alert" : "status"}
          className={`ad-module-message break-words ${failed ? "text-error" : ""}`}
        >
          {message}
        </p>
      )}
      {loading ? (
        <p className="ad-module-message" role="status">
          Đang tải dữ liệu…
        </p>
      ) : (
        <>
          {resource === "amenities" ? (
            <ul className="ad-amenity-list" aria-label="Tiện nghi">
              {filtered
                .slice((actualPage - 1) * 15, actualPage * 15)
                .map((row) => (
                  <li key={String(row.id)}>
                    <span className="ad-amenity-symbol">
                      <AmenityIcon
                        icon={String(row.icon)}
                        text={String(row.title)}
                      />
                    </span>
                    <div className="min-w-0 flex-1">
                      <strong className="break-words">
                        {String(row.title)}
                      </strong>
                      <div className="text-xs text-on-surface-variant mt-1">
                        {Number(row.hotel_count) || Number(row.room_count)
                          ? String(row.hotel_count) +
                            " khách sạn · " +
                            String(row.room_count) +
                            " loại phòng"
                          : "Chưa sử dụng"}
                      </div>
                    </div>
                    <div className="ad-amenity-state">
                      <span data-active={Boolean(row.active)}>
                        {row.active ? "Hiển thị" : "Đã ẩn"}
                      </span>
                      <small>Thứ tự {String(row.position)}</small>
                    </div>
                    <button
                      className="ad-text-button min-h-11"
                      type="button"
                      onClick={() => {
                        setSelected(row);
                        setMessage("");
                      }}
                    >
                      Sửa
                    </button>
                  </li>
                ))}
            </ul>
          ) : (
            <div
              className="ad-table-scroll"
              role="region"
              aria-label={definition.label}
              tabIndex={0}
            >
              <table className="ad-table ad-table-module">
                <thead>
                  <tr>
                    {columns.map((column) => (
                      <th scope="col" key={column}>
                        {definition.fields.find((f) => f.name === column)
                          ?.label ||
                          (
                            {
                              updated_at: "Cập nhật",
                              created_at: "Ngày tạo",
                              title: "Dịch vụ / Lịch trình",
                              name: "Khách",
                              permissions: "Mục được quản lý",
                              orders: "Đơn hoàn tất",
                              spent: "Tổng giá trị (VND)",
                              last_visit: "Lần gần nhất",
                            } as Record<string, string>
                          )[column] ||
                          column}
                      </th>
                    ))}
                    <th scope="col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered
                    .slice((actualPage - 1) * 15, actualPage * 15)
                    .map((row) => (
                      <tr key={String(row.id)}>
                        {columns.map((column) => (
                          <td key={column}>
                            {displayCell(column, row[column], row)}
                          </td>
                        ))}
                        <td>
                          <button
                            type="button"
                            className="ad-text-button"
                            onClick={() => {
                              setSelected(row);
                              setHistory(null);
                              setMessage("");
                            }}
                          >
                            {isRequest ||
                            resource === "contacts" ||
                            resource === "inquiries"
                              ? "Xử lý"
                              : resource === "users"
                                ? "Phân quyền"
                                : "Sửa"}
                          </button>
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          )}
          {!filtered.length && (
            <Empty icon="search_off" title="Chưa có bản ghi phù hợp" />
          )}
          <div className="ad-pagination">
            <p>{filtered.length} kết quả</p>
            <div>
              <button
                type="button"
                className="ad-page-button"
                aria-label="Trang trước"
                disabled={actualPage === 1}
                onClick={() => setPage(actualPage - 1)}
              >
                <Icon name="chevron_left" />
              </button>
              <span>
                {actualPage} / {pageCount}
              </span>
              <button
                type="button"
                className="ad-page-button"
                aria-label="Trang sau"
                disabled={actualPage >= pageCount}
                onClick={() => setPage(actualPage + 1)}
              >
                <Icon name="chevron_right" />
              </button>
            </div>
          </div>
        </>
      )}
      <EditorDrawer
        open={Boolean(selected)}
        title={`Chỉnh sửa ${moduleLabel}`}
        onClose={() => setSelected(null)}
        saveForm="admin-module-form"
        busy={busy}
      >
        {selected && (
          <form
            key={String(selected.id || "new")}
            id="admin-module-form"
            className="ad-editor space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              void saveSelected(event.currentTarget);
            }}
          >
            {resource === "inquiries" && (
              <div className="ad-panel p-4 space-y-2">
                <p>
                  <strong>{String(selected.title)}</strong>
                </p>
                <p>Mã yêu cầu · {String(selected.id)}</p>
                <p>
                  {String(selected.name)} ·{" "}
                  <a className="underline" href={"tel:" + selected.phone}>
                    {String(selected.phone)}
                  </a>
                </p>
                <p>
                  {String(selected.departure_date).slice(0, 10)}{" "}
                  {String(selected.departure_time ?? "").slice(0, 5)}
                  {selected.return_date
                    ? " → " +
                      String(selected.return_date).slice(0, 10) +
                      " " +
                      String(selected.return_time ?? "").slice(0, 5)
                    : ""}{" "}
                  · {String(selected.guests)} khách
                </p>
                {selected.vehicle ? (
                  <p>Loại xe: {String(selected.vehicle)}</p>
                ) : null}
                {selected.pickup_address ? (
                  <p>Điểm đón: {String(selected.pickup_address)}</p>
                ) : null}
                {selected.distance_km != null && (
                  <p>
                    Quãng đường ước tính (lượt đi):{" "}
                    {String(selected.distance_km)} km
                  </p>
                )}
                {selected.dropoff_address ? (
                  <p>Điểm trả: {String(selected.dropoff_address)}</p>
                ) : null}
                {selected.flight_number ? (
                  <p>Chuyến bay: {String(selected.flight_number)}</p>
                ) : null}
                {selected.bags != null ? (
                  <p>Số kiện hành lý: {String(selected.bags)}</p>
                ) : null}
                {selected.details ? (
                  <p className="whitespace-pre-wrap">
                    {String(selected.details)}
                  </p>
                ) : null}
                {selected.status === "pending" && (
                  <button
                    type="button"
                    onClick={({ currentTarget: { form } }) => {
                      if (form?.reportValidity()) void saveSelected(form, true);
                    }}
                    className="ad-button"
                    disabled={busy}
                  >
                    Đánh dấu đã liên hệ
                  </button>
                )}
              </div>
            )}
            <ModuleFields
              resource={resource}
              selected={selected}
              options={options}
            />
            {resource === "contacts" && selected.email ? (
              <a
                className="ad-button"
                href={"mailto:" + encodeURIComponent(String(selected.email))}
              >
                <Icon name="mail" /> Soạn email trả lời
              </a>
            ) : null}
            {message && (
              <p role="alert" className="text-error">
                {message}
              </p>
            )}
            {Boolean(selected.id) && (
              <>
                {resource !== "inquiries" &&
                  resource !== "requests" &&
                  resource !== "contacts" &&
                  (!definition.archive || selected.active !== false) && (
                    <button
                      type="button"
                      className="ad-button"
                      disabled={busy}
                      onClick={async () => {
                        if (
                          !window.confirm(
                            definition.archive
                              ? "Ẩn bản ghi này?"
                              : "Xóa bản ghi này?",
                          )
                        )
                          return;
                        setBusy(true);
                        try {
                          await api(resource, "DELETE", { id: selected.id });
                          setRows((previous) =>
                            definition.archive
                              ? previous.map((row) =>
                                  row.id === selected.id
                                    ? { ...row, active: false }
                                    : row,
                                )
                              : previous.filter(
                                  (row) => row.id !== selected.id,
                                ),
                          );
                          setSelected(null);
                          setMessage(
                            definition.archive
                              ? "Đã ngừng hiển thị bản ghi"
                              : "Đã xóa bản ghi",
                          );
                        } catch (e) {
                          setMessage((e as Error).message);
                        } finally {
                          setBusy(false);
                        }
                      }}
                    >
                      {definition.archive ? "Ẩn / Ngừng hoạt động" : "Xóa"}
                    </button>
                  )}
                {resource === "customers" && showCustomerHistory && (
                  <button
                    type="button"
                    className="ad-button"
                    disabled={loadingHistory}
                    onClick={async () => {
                      setLoadingHistory(true);
                      try {
                        const data = await api(
                          "bookings?phone=" +
                            encodeURIComponent(String(selected.phone)),
                        );
                        setHistory(data.data);
                      } catch (e) {
                        setMessage((e as Error).message);
                      } finally {
                        setLoadingHistory(false);
                      }
                    }}
                  >
                    {loadingHistory ? "Đang tải lịch sử…" : "Lịch sử booking"}
                  </button>
                )}
              </>
            )}
            {history?.length === 0 && (
              <p role="status">Khách hàng chưa có đơn đặt chỗ.</p>
            )}
            {!!history?.length && (
              <ul className="space-y-2">
                {history.map((row) => (
                  <li key={String(row.id)}>
                    {String(row.title)} ·{" "}
                    {String(row.departure_date).slice(0, 10)} ·{" "}
                    {String(row.status)}
                  </li>
                ))}
              </ul>
            )}
          </form>
        )}
      </EditorDrawer>
    </section>
  );
}
