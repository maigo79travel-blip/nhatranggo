"use client";
import { AmenityPicker, AmenityIcons } from "./primitives/amenity-picker";
import { api, type Row } from "./api";
import { resources } from "../resources";
import { GalleryField } from "./primitives/gallery-field";
import { ImageField } from "./primitives/admin-image";
import { lazy, Suspense, useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import type { FieldDefinition } from "../types";
import { StaffRoleFields } from "./panels/staff-role-fields";
import { TranslationFields } from "./panels/translation-fields";

const MarkdownEditor = lazy(() =>
  import("@/modules/blog/markdown-editor").then(({ MarkdownEditor }) => ({
    default: MarkdownEditor,
  })),
);

function inputValue(field: FieldDefinition, value: unknown) {
  if (field.type === "json") return JSON.stringify(value ?? {}, null, 2);
  if (field.type === "datetime-local" && value)
    return new Date(String(value))
      .toLocaleString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" })
      .replace(" ", "T")
      .slice(0, 16);
  if (field.type === "date" && value) return String(value).slice(0, 10);
  return String(value ?? "");
}

export async function loadModuleOptions(resource: string, signal: AbortSignal) {
  const definition = resources[resource];
  const refs = [
    ...new Set(
      definition.fields.flatMap((f) => (f.resource ? [f.resource] : [])),
    ),
  ];

  const result = await Promise.all(
    refs.map((ref) => {
      const endpoint =
        ref === "destinations"
          ? "destinations?lookup=1"
          : ref === "products" && resource === "rooms"
            ? "products?type=hotel"
            : ref;
      return api(endpoint, "GET", undefined, signal);
    }),
  );
  return Object.fromEntries(
    refs.map((ref, i) => [ref, result[i].data as Row[]]),
  );
}
export function readModuleFields(resource: string, form: FormData) {
  const fields = resources[resource].fields;
  const value: Row = {};
  for (const f of fields) {
    const raw = form.get(f.name);
    if (f.type === "checkbox") value[f.name] = raw === "on";
    else if (f.type === "json") value[f.name] = JSON.parse(String(raw || "{}"));
    else if (f.type === "datetime-local")
      value[f.name] = new Date(String(raw) + "+07:00").toISOString();
    else if (f.type === "select" && f.resource) value[f.name] = raw || null;
    else if (f.type === "password" && !raw) continue;
    else value[f.name] = raw;
  }
  if (resource === "rooms") value.amenity_ids = form.getAll("amenity_ids");
  if (resource === "users")
    value.permissions =
      value.role === "staff" ? form.getAll("permissions") : [];

  return value;
}
export function ModuleFields({
  resource,
  selected,
  options,
}: {
  resource: string;
  selected: Row;
  options: Record<string, Row[]>;
}) {
  const fields = resources[resource].fields;
  if (resource === "translations") return <TranslationFields row={selected} />;
  const renderField = (field: FieldDefinition) =>
    resource === "amenities" && field.name === "icon" ? (
      <AmenityIcons key="icon" initial={selected.icon} />
    ) : resource === "users" && field.name === "role" ? (
      <StaffRoleFields key={field.name} row={selected} />
    ) : field.type === "markdown" ? (
      <Suspense
        key={field.name}
        fallback={
          <>
            <input
              type="hidden"
              name={field.name}
              value={String(selected[field.name] || "")}
            />
            <p role="status">Đang tải trình soạn thảo…</p>
          </>
        }
      >
        <MarkdownEditor
          name={field.name}
          label={field.label}
          initialValue={String(selected[field.name] || "")}
        />
      </Suspense>
    ) : field.type === "image" ? (
      <ImageField
        key={field.name}
        name={field.name}
        label={field.label}
        initialValue={inputValue(field, selected[field.name])}
      />
    ) : (
      <div key={field.name} className="ad-field">
        {field.type === "select" ? (
          <span>{field.label}</span>
        ) : (
          <label htmlFor={`ad-module-${field.name}`}>{field.label}</label>
        )}
        {field.type === "checkbox" ? (
          <input
            className="ml-3"
            id={`ad-module-${field.name}`}
            type="checkbox"
            name={field.name}
            defaultChecked={Boolean(
              selected[field.name] ?? field.name === "active",
            )}
          />
        ) : field.type === "select" ? (
          <CustomSelect
            id={`ad-module-${field.name}`}
            name={field.name}
            ariaLabel={field.label}
            searchable={Boolean(field.resource)}
            searchPlaceholder={`Tìm ${field.label.toLowerCase()}…`}
            required={field.required}
            defaultValue={String(
              selected[field.name] ?? field.options?.[0]?.value ?? "",
            )}
            buttonClassName="ad-input cursor-pointer"
            options={[
              ...(field.resource ? [{ value: "", label: "Chọn…" }] : []),
              ...(field.options ?? []).map((option) => ({
                value: String(option.value),
                label: option.label,
              })),
              ...(options[field.resource || ""] || [])
                .filter(
                  (row) =>
                    !["rooms", "departures"].includes(resource) ||
                    field.name !== "product_id" ||
                    row.type === (resource === "rooms" ? "hotel" : "tour"),
                )
                .map((row) => ({
                  value: String(row.id),
                  label:
                    String(row.title || row.name || row.id) +
                    (resource === "rooms" && field.name === "product_id"
                      ? " · " + row.id
                      : ""),
                })),
            ]}
          />
        ) : ["textarea", "json"].includes(field.type || "") ? (
          <textarea
            id={`ad-module-${field.name}`}
            className="ad-input min-h-28"
            name={field.name}
            required={field.required}
            readOnly={resource === "contacts" && field.name === "message"}
            defaultValue={inputValue(field, selected[field.name])}
          />
        ) : (
          <input
            id={`ad-module-${field.name}`}
            className="ad-input"
            name={field.name}
            type={field.type || "text"}
            required={field.required}
            readOnly={resource === "contacts" && field.name !== "status"}
            min={
              field.type === "number"
                ? resource === "rooms" && field.name === "capacity"
                  ? 1
                  : 0
                : undefined
            }
            step={field.step}
            defaultValue={inputValue(field, selected[field.name])}
          />
        )}
      </div>
    );

  const group = (...names: string[]) =>
    names.map((name) =>
      renderField(fields.find((field) => field.name === name)!),
    );
  if (resource === "amenities")
    return (
      <div className="col-span-full min-w-0 space-y-4">
        {Boolean(
          Number(selected.hotel_count) || Number(selected.room_count),
        ) && (
          <p className="ad-form-note">
            Đang dùng ở {Number(selected.hotel_count)} khách sạn và{" "}
            {Number(selected.room_count)} loại phòng. Thay đổi sẽ áp dụng cho
            tất cả. Tắt “Hiển thị” để tạm ẩn mà vẫn giữ các lựa chọn.
          </p>
        )}
        {group("title", "icon")}
        <div className="grid gap-3 sm:grid-cols-2">
          {group("position", "active")}
        </div>
        <details>
          <summary className="cursor-pointer font-semibold">
            Bản dịch (tùy chọn)
          </summary>
          <p className="ad-form-note">
            Nếu để trống, website dùng tên tiếng Việt.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {group("en", "zh", "ko", "ru")}
          </div>
        </details>
      </div>
    );
  if (resource === "rooms")
    return (
      <div className="col-span-full min-w-0 space-y-4">
        {group("product_id", "title")}
        <div className="grid gap-3 sm:grid-cols-2">
          {group("price", "capacity")}
        </div>
        {group("stock", "description")}
        <p className="text-sm text-on-surface-variant">
          Dòng đầu hiển thị trên thẻ phòng, ví dụ “35 m² · 1 giường đôi · Bao
          gồm bữa sáng”. Xuống dòng để viết mô tả chi tiết.
        </p>
        {group("image")}
        <GalleryField
          name="gallery"
          label="Ảnh bổ sung của phòng"
          hint="Ảnh bìa luôn đứng đầu. Chỉ thêm ảnh đúng hạng phòng này."
          initialValue={String(selected.gallery ?? "")}
          busy={false}
        />
        <AmenityPicker
          key={String(selected.id)}
          initial={selected.amenity_ids}
        />
        {group("amenities", "stay_rules")}
        <p className="ad-form-note">
          Số phòng bằng 0 sẽ ẩn hạng phòng. Để hiện giá, cần xác minh cả giá
          khách sạn, nguồn cung và giá phòng.
        </p>
        {group("supply_verified", "price_verified", "active")}
      </div>
    );
  if (resource !== "articles") return fields.map(renderField);
  return (
    <div className="ad-article-form">
      <ArticleTitle selected={selected} />
      {group("excerpt", "body", "image")}
      <div className="ad-create-fields">
        {group("category_id", "locale")}
        {Boolean(selected.id) && group("status")}
      </div>
      <details>
        <summary>Cài đặt SEO</summary>
        <div className="ad-article-meta">
          {group("seo_title", "seo_description")}
        </div>
      </details>
    </div>
  );
}

function ArticleTitle({ selected }: { selected: Row }) {
  const [slug, setSlug] = useState(String(selected.slug || ""));
  const [custom, setCustom] = useState(Boolean(selected.id));
  return (
    <>
      <label className="ad-article-title">
        Tiêu đề
        <input
          className="ad-input"
          name="title"
          required
          maxLength={300}
          defaultValue={String(selected.title || "")}
          onChange={(e) => {
            if (!custom)
              setSlug(
                e.target.value
                  .toLowerCase()
                  .normalize("NFD")
                  .replace(/\p{M}/gu, "")
                  .replace(/đ/g, "d")
                  .replace(/[^a-z0-9]+/g, "-")
                  .slice(0, 160)
                  .replace(/^-|-$/g, ""),
              );
          }}
        />
      </label>
      <label>
        Đường dẫn
        <div className="ad-slug">
          <span>/blog/</span>
          <input
            aria-label="Đường dẫn"
            className="ad-input"
            name="slug"
            required
            maxLength={160}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            title="Dùng chữ thường, số và dấu gạch ngang"
            value={slug}
            onChange={(e) => {
              setCustom(true);
              setSlug(e.target.value);
            }}
          />
        </div>
      </label>
    </>
  );
}
