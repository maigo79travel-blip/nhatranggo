"use client";
import Link from "next/link";
import { money } from "@/lib/types";
import { productDetailHref } from "@/modules/travel/product-detail-href";
import type { Product } from "@/lib/types";
import { newRoomHref, tourDeparturesPath } from "../../routes";
import { Icon } from "@/components/ui/icon";
import { Badge, Status } from "../primitives/admin-badge";
import {
  catalogVisible,
  typeLabels,
  scopeLabels,
  dateLabel,
  rowKey,
  type Row,
} from "../api";

export function ResourceTable({
  section,
  rows,
  loading,
  tourCatalog = false,
  onEdit,
  routeLabel = String,
}: {
  section: string;
  rows: Row[];
  loading: boolean;
  tourCatalog?: boolean;
  onEdit: (r: Row) => void;
  routeLabel?: (v: unknown, row?: Row) => string;
}) {
  const headings =
    section === "products"
      ? [
          "Dịch vụ",
          "Giá bán",
          "Trạng thái",
          "Trang chủ",
          ...(tourCatalog ? ["Lịch khởi hành"] : []),
        ]
      : section === "content"
        ? ["Nội dung", "Trang", "Loại nội dung", "Cập nhật"]
        : section === "fares"
          ? ["Tuyến đường", "Loại xe", "Giá mỗi chuyến"]
          : section === "bookings"
            ? ["Khách hàng", "Dịch vụ", "Ngày sử dụng", "Trạng thái"]
            : [];

  return (
    <div
      className="ad-table-scroll"
      role="region"
      aria-label="Bảng dữ liệu"
      tabIndex={0}
    >
      <table className={`ad-table ad-table-${section}`}>
        <thead>
          <tr>
            {headings.map((h) => (
              <th scope="col" key={h}>
                {h}
              </th>
            ))}
            <th scope="col">
              <span className="sr-only">Thao tác</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {loading
            ? Array.from({ length: 4 }, (_, i) => (
                <tr key={i}>
                  {[...headings, "action"].map((h, k) => (
                    <td key={h}>
                      <span
                        className={`ad-skeleton ${k === 0 ? "ad-skeleton-wide" : ""}`}
                      />
                    </td>
                  ))}
                </tr>
              ))
            : rows.map((row) => (
                <tr key={rowKey(row)}>
                  {section === "products" ? (
                    <>
                      <td>
                        <div className="ad-product-cell">
                          {row.image ? (
                            <img
                              src={String(row.image)}
                              alt=""
                              loading="lazy"
                            />
                          ) : (
                            <span className="ad-thumbnail">
                              <Icon name="luggage" />
                            </span>
                          )}
                          <div>
                            <button
                              type="button"
                              className="ad-row-title"
                              onClick={() => onEdit(row)}
                            >
                              {String(row.title)}
                            </button>
                            <small>
                              <Icon name="location_on" />
                              {String(row.location || "Chưa cập nhật địa điểm")}
                            </small>
                            <div className="flex flex-wrap gap-x-3">
                              {catalogVisible(row) && (
                                <a
                                  className="ad-text-button"
                                  href={productDetailHref({
                                    id: String(row.id),
                                    type: row.type as Product["type"],
                                  })}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                >
                                  Xem trên web ↗
                                </a>
                              )}
                              {row.type === "hotel" && (
                                <Link
                                  className="ad-text-button"
                                  href={newRoomHref(String(row.id))}
                                  prefetch={false}
                                >
                                  Thêm phòng
                                </Link>
                              )}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <strong className="ad-price">
                          {row.price_verified
                            ? money(Number(row.price))
                            : "Nhận báo giá"}
                        </strong>
                      </td>
                      <td>
                        <Badge tone={catalogVisible(row) ? "green" : "neutral"}>
                          {catalogVisible(row)
                            ? "Đang hiển thị"
                            : row.active
                              ? "Chờ xác minh"
                              : "Bản nháp / Ẩn"}
                        </Badge>
                      </td>
                      <td className="ad-cell-muted">
                        {row.featured ? "Ưu tiên" : "—"}
                      </td>
                      {tourCatalog && (
                        <td>
                          <small>
                            {row.next_departure
                              ? `Tiếp theo ${dateLabel(row.next_departure)}`
                              : row.has_departures
                                ? "Chưa có ngày còn chỗ"
                                : "Theo yêu cầu"}
                          </small>
                          <Link
                            className="ad-text-button"
                            href={
                              tourDeparturesPath +
                              "?" +
                              new URLSearchParams({ tour: String(row.id) })
                            }
                            aria-label={`Quản lý lịch ${String(row.title)}`}
                            prefetch={false}
                          >
                            Quản lý lịch
                          </Link>
                        </td>
                      )}
                    </>
                  ) : section === "content" ? (
                    <>
                      <td>
                        <div className="ad-content-cell">
                          <span className="ad-file-icon">
                            <Icon
                              name={
                                row.kind === "text"
                                  ? "notes"
                                  : row.kind === "settings"
                                    ? "tune"
                                    : "link"
                              }
                            />
                          </span>
                          <div>
                            <button
                              type="button"
                              className="ad-row-title"
                              onClick={() => onEdit(row)}
                            >
                              {String(row.display_label ?? row.label).replace(
                                /\s+/g,
                                " ",
                              )}
                            </button>
                            <small>
                              {row.kind === "text"
                                ? String(row.value).replace(/\s+/g, " ")
                                : row.kind === "settings"
                                  ? "Cấu hình hiển thị và thông tin dùng chung"
                                  : "Liên kết, ảnh và các thuộc tính hiển thị"}
                            </small>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="ad-scope">
                          {scopeLabels[String(row.scope)] || String(row.scope)}
                        </span>
                      </td>
                      <td className="ad-cell-muted">
                        {row.kind === "text"
                          ? "Văn bản"
                          : row.kind === "settings"
                            ? "Cấu hình"
                            : "Thuộc tính"}
                      </td>
                      <td className="ad-cell-muted">
                        {dateLabel(row.updated_at)}
                      </td>
                    </>
                  ) : section === "fares" ? (
                    <>
                      <td>
                        <div className="ad-content-cell">
                          <span className="ad-file-icon">
                            <Icon name="route" />
                          </span>
                          <button
                            type="button"
                            className="ad-row-title"
                            onClick={() => onEdit(row)}
                          >
                            {routeLabel(row.route, row)}
                            {row.partner_cost == null && (
                              <small>Chờ xác minh đối tác</small>
                            )}
                            {row.partner_cost != null &&
                              Number(row.price) < Number(row.partner_cost) && (
                                <small>Giá công khai thấp hơn giá nhận</small>
                              )}
                            {row.captured_price != null &&
                              Number(row.price) !==
                                Number(row.captured_price) && (
                                <small>Khác mức giá web khi đối chiếu</small>
                              )}
                          </button>
                        </div>
                      </td>
                      <td>
                        <span className="ad-scope">
                          {`Xe ${String(row.vehicle).replace("cho", " chỗ")}`}
                        </span>
                      </td>
                      <td>
                        <strong className="ad-price">
                          {money(Number(row.price))}
                        </strong>
                      </td>
                    </>
                  ) : section === "bookings" ? (
                    <>
                      <td>
                        <button
                          type="button"
                          className="ad-row-title"
                          onClick={() => onEdit(row)}
                        >
                          {String(row.customer_name)}
                        </button>
                        <small>{String(row.phone)}</small>
                      </td>
                      <td className="ad-cell-service">
                        {String(row.title)}
                        <small>{typeLabels[String(row.product_type)]}</small>
                      </td>
                      <td className="ad-cell-muted">
                        {dateLabel(row.departure_date)}
                      </td>
                      <td>
                        <Status value={row.status} />
                      </td>
                    </>
                  ) : null}
                  <td>
                    <button
                      type="button"
                      className="ad-icon-button ad-edit-button"
                      aria-label={`Chỉnh sửa ${String(row.title || row.display_label || row.label || row.email || routeLabel(row.route, row))}`}
                      onClick={() => onEdit(row)}
                    >
                      <Icon name="edit_square" />
                    </button>
                  </td>
                </tr>
              ))}
        </tbody>
      </table>
    </div>
  );
}
