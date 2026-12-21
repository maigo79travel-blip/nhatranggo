"use client";
import { AmenityPicker } from "./primitives/amenity-picker";
import { navigationItems } from "@/lib/navigation";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { Product } from "@/lib/types";
import { CustomSelect } from "@/components/ui/custom-select";
import { tourDetailFields } from "@/modules/travel/tour-detail-fields";
import { GalleryField } from "./primitives/gallery-field";
import {
  hotelCardSlots,
  hotelDisplayDetails,
  hotelDetailFields,
  hotelPolicyOptions,
  confirmedPolicies,
} from "@/modules/travel/hotel-display-details";
import { fastTrackRatesKey } from "@/modules/support/fast-track-rates";
import { api, inputClass, type Row } from "./api";
import { ImageField } from "./primitives/admin-image";
import { Icon } from "@/components/ui/icon";
import type { ProductSection } from "../routes";
import {
  FastTrackRateFields,
  readFastTrackRateFields,
} from "./panels/fast-track-rate-fields";
export function Field({
  label,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string }) {
  return (
    <label className="block text-body-sm">
      {label}
      <input {...props} className={`${inputClass} mt-1`} />
    </label>
  );
}
export function Save({ busy }: { busy: boolean }) {
  return (
    <button
      disabled={busy}
      type="submit"
      className="ad-button ad-button-primary ad-save-button"
    >
      {busy ? "Đang lưu…" : "Lưu thay đổi"}
    </button>
  );
}
const attributeLabels: Record<string, string> = {
  src: "Đường dẫn ảnh",
  alt: "Mô tả ảnh",
  href: "Liên kết",
  title: "Chú thích",
  "aria-label": "Nhãn hỗ trợ đọc màn hình",
  target: "Cách mở liên kết",
};
export function ProductEditor({
  product,
  onArchive,
  fixedType,
  creating = false,
  busy,
  onSave,
}: {
  product: Product;
  onArchive?: () => Promise<void>;
  fixedType?: ProductSection;
  creating?: boolean;
  busy: boolean;
  onSave: (p: Record<string, unknown>) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const [tab, setTab] = useState("general");
  const [references, setReferences] = useState<{
    destinations: Row[];
    partners: Row[];
  }>({ destinations: [], partners: [] });
  const isHotel = (fixedType ?? product.type) === "hotel";
  const isTour = (fixedType ?? product.type) === "tour";
  const isCombo = (fixedType ?? product.type) === "combo";
  const detailFields = isCombo
    ? [
        ...tourDetailFields,
        {
          key: "combo-options",
          label: "Thành phần form đặt combo",
          hint: "Chọn các thông tin khách cần cung cấp. Chế độ tự động dựa vào mục Giá bao gồm.",
          rows: 1,
        },
      ].map((field) => ({
        ...field,
        label: field.label.replace("tour", "combo"),
        hint: field.hint.replace("tour", "combo"),
      }))
    : isTour
      ? tourDetailFields
      : isHotel
        ? hotelDetailFields
        : [];
  const slots: Record<string, string> = isHotel ? hotelCardSlots(product) : {};
  const hotel = isHotel ? hotelDisplayDetails(product) : undefined;
  function initial(key: string) {
    if (key === "hotel-amenities") return hotel?.amenities.join("\n") ?? "";
    if (key === "hotel-policy") return hotel?.policy ?? "";
    if (key === "hotel-meals") return hotel?.mealNote ?? "";
    const value = product.content?.[slots[key] ?? key]?.value;
    return typeof value === "string" ? value : "";
  }
  const [itinerary, setItinerary] = useState(() => initial("tour-itinerary"));
  const otherFields = Object.entries(product.content || {}).filter(
    ([key]) =>
      !(isHotel && key === "hotel-policy-options") &&
      !hotel?.amenitySlots.includes(key) &&
      !Object.values(slots).includes(key) &&
      !detailFields.some((field) => field.key === key),
  );
  const hasDetailFields = otherFields.length > 0;
  const productName = isHotel
    ? "khách sạn"
    : fixedType === "combo"
      ? "combo"
      : "tour";
  useEffect(() => {
    let live = true;
    void Promise.all([api("destinations?lookup=1"), api("partners?lookup=1")])
      .then(([d, p]) => {
        if (live) setReferences({ destinations: d.data, partners: p.data });
      })
      .catch((e) => {
        if (live) setError((e as Error).message);
      });
    return () => {
      live = false;
    };
  }, []);
  return (
    <form
      className={`ad-editor space-y-4${creating ? " ad-product-create-editor" : ""}`}
      id="ad-record-form"
      noValidate
      onSubmit={(e) => {
        e.preventDefault();
        if (busy) return;
        if (e.currentTarget.querySelector("[data-uploading]"))
          return setError("Vui lòng chờ ảnh tải xong trước khi lưu.");
        if (!e.currentTarget.checkValidity()) {
          const form = e.currentTarget;
          setTab("general");
          requestAnimationFrame(() => form.reportValidity());
          return;
        }
        setError("");
        try {
          const f = new FormData(e.currentTarget);
          const content = Object.fromEntries(
            otherFields.map(([key, entry]) => [
              key,
              {
                ...entry,
                value:
                  entry.kind === "text"
                    ? String(f.get("content:" + key))
                    : entry.kind === "attributes"
                      ? Object.fromEntries(
                          Object.keys(entry.value as object).map((attr) => [
                            attr,
                            String(f.get("attr:" + key + ":" + attr) ?? ""),
                          ]),
                        )
                      : JSON.parse(String(f.get("content:" + key))),
              },
            ]),
          );
          for (const field of detailFields) {
            const key = slots[field.key] ?? field.key;
            content[key] = {
              kind: "text",
              label: field.label,
              value: String(f.get("content:" + field.key) ?? "").trim(),
            };
            if (key !== field.key && product.content?.[field.key])
              content[field.key] = content[key];
          }
          if (isHotel)
            content["hotel-policy-options"] = {
              kind: "text",
              label: "Chính sách đã xác nhận",
              value: f.getAll("hotel-policy-option").join(","),
            };
          const amenities = String(f.get("content:hotel-amenities") ?? "")
            .split("\n")
            .map((s) => s.trim())
            .filter(Boolean);
          hotel?.amenitySlots.forEach((key, index) => {
            const original = product.content?.[key];
            if (original)
              content[key] = { ...original, value: amenities[index] ?? "" };
          });
          void onSave({
            ...product,
            amenity_ids: isHotel ? f.getAll("amenity_ids") : [],
            title: f.get("title"),
            type: fixedType ?? f.get("type"),
            price: Number(f.get("price")),
            original_price: f.get("original_price")
              ? Number(f.get("original_price"))
              : null,
            image: f.get("image"),
            location: f.get("location"),
            description: f.get("description"),
            rating: Number(f.get("rating")),
            position: Number(f.get("position")),
            active: creating
              ? (e.nativeEvent as SubmitEvent).submitter?.getAttribute(
                  "value",
                ) === "publish"
              : f.get("active") === "on",
            supply_verified: f.has("supply_verified"),
            price_verified: f.has("price_verified"),
            verified_details: f.get("verified_details"),
            featured: f.get("featured") === "on",
            content,
            destination_id: f.get("destination_id") || null,
            partner_id: f.get("partner_id") || null,
          }).catch((error: Error) => setError(error.message));
        } catch {
          setError("Thuộc tính bổ sung phải là JSON hợp lệ.");
        }
      }}
    >
      {hasDetailFields && (
        <div
          className="ad-editor-tabs"
          role="tablist"
          aria-label="Thông tin dịch vụ"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tab === "general"}
            onClick={() => setTab("general")}
          >
            Thông tin chung
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "details"}
            onClick={() => setTab("details")}
          >
            Ưu đãi & tiện ích
          </button>
        </div>
      )}
      <div className="ad-product-basic" hidden={tab !== "general"}>
        <Field
          label={creating ? `Tên ${productName}` : "Tên dịch vụ"}
          name="title"
          defaultValue={product.title}
          required
          minLength={2}
          maxLength={300}
        />
        <div className="grid sm:grid-cols-2 gap-3">
          {!fixedType && (
            <div className="block text-body-sm">
              <span className="mb-1 block">Loại</span>
              <CustomSelect
                name="type"
                ariaLabel="Loại"
                defaultValue={product.type}
                buttonClassName={`${inputClass} cursor-pointer`}
                options={[
                  { value: "hotel", label: "Khách sạn" },
                  { value: "tour", label: "Tour" },
                  { value: "combo", label: "Combo" },
                ]}
              />
            </div>
          )}
          <Field
            label={
              creating
                ? isHotel
                  ? "Giá từ / đêm (VND)"
                  : fixedType === "combo"
                    ? "Giá bán (VND)"
                    : "Giá bán / khách (VND)"
                : "Giá bán (VND)"
            }
            name="price"
            type="number"
            min={0}
            required
            defaultValue={product.price ?? ""}
          />
          <Field
            label="Giá gốc (VND, bỏ trống để ẩn)"
            name="original_price"
            type="number"
            min={0}
            defaultValue={product.original_price ?? ""}
          />
          <Field
            label="Thứ tự hiển thị"
            name="position"
            type="number"
            min={0}
            defaultValue={product.position || 0}
          />
          <Field
            label="Điểm đánh giá"
            name="rating"
            type="number"
            min={0}
            max={5}
            step="0.1"
            defaultValue={product.rating}
          />
        </div>
        <ImageField
          label={creating ? `Ảnh bìa ${productName}` : "Đường dẫn ảnh"}
          name="image"
          initialValue={product.image}
        />
        <div className="ad-product-create-half min-w-0">
          <span className="mb-1 block">Địa phương</span>
          <CustomSelect
            name="destination_id"
            ariaLabel="Địa phương"
            searchable
            searchPlaceholder="Tìm địa phương…"
            defaultValue={product.destination_id || ""}
            buttonClassName="ad-input cursor-pointer"
            options={[
              { value: "", label: "Chưa phân loại" },
              ...references.destinations.map((d) => ({
                value: String(d.id),
                label: String(d.name),
              })),
            ]}
          />
        </div>
        <div className="ad-product-create-half min-w-0">
          <span className="mb-1 block">Đối tác cung cấp</span>
          <CustomSelect
            name="partner_id"
            ariaLabel="Đối tác cung cấp"
            searchable
            searchPlaceholder="Tìm đối tác…"
            defaultValue={product.partner_id || ""}
            buttonClassName="ad-input cursor-pointer"
            options={[
              { value: "", label: "Chưa phân công" },
              ...references.partners.map((d) => ({
                value: String(d.id),
                label: String(d.name),
              })),
            ]}
          />
        </div>
        <Field
          label="Địa điểm"
          name="location"
          defaultValue={product.location}
        />
        <label className="block text-body-sm">
          {creating ? `Mô tả ${productName}` : "Mô tả"}
          <textarea
            className={`${inputClass} min-h-24`}
            name="description"
            defaultValue={product.description}
          />
        </label>
        {detailFields.length > 0 && (
          <details
            className="rounded-xl border border-border-subtle p-4"
            open={creating}
          >
            <summary className="cursor-pointer font-bold">
              {isHotel
                ? "Dịch vụ & tiện ích khách sạn"
                : isCombo
                  ? "Trang chi tiết combo & lịch trình"
                  : "Trang chi tiết tour & lịch trình"}
            </summary>
            <p className="mt-2 text-sm text-on-surface-variant">
              {isHotel &&
                "Nhập điểm đánh giá lớn hơn 0 để hiện phần nhận xét tổng hợp. "}{" "}
              Nội dung này hiển thị trên trang chi tiết. Chỉ nhập thông tin đã
              được nhà cung cấp xác nhận.
            </p>
            <div className="mt-4 grid gap-5">
              {isHotel && (
                <AmenityPicker key={product.id} initial={product.amenity_ids} />
              )}
              {isHotel && (
                <fieldset className="grid min-w-0 gap-2 sm:grid-cols-2">
                  <legend className="mb-2 font-semibold">
                    Chính sách đã xác nhận cho bộ lọc
                  </legend>
                  {Object.entries(hotelPolicyOptions).map(([key, label]) => (
                    <label key={key}>
                      <input
                        type="checkbox"
                        name="hotel-policy-option"
                        value={key}
                        defaultChecked={confirmedPolicies(product).some(
                          (id) => id === key,
                        )}
                      />
                      {label}
                    </label>
                  ))}
                </fieldset>
              )}
              {detailFields.map((field) =>
                field.key.endsWith("-gallery") ? (
                  <GalleryField
                    key={field.key}
                    name={"content:" + field.key}
                    label={field.label}
                    hint={field.hint}
                    initialValue={initial(field.key)}
                    itinerary={isTour || isCombo ? itinerary : undefined}
                    busy={busy}
                  />
                ) : (
                  <label className="block text-sm" key={field.key}>
                    <span className="font-semibold">{field.label}</span>
                    {field.key === "combo-options" ? (
                      <select
                        className={inputClass + " mt-2"}
                        name={"content:" + field.key}
                        aria-label={field.label}
                        defaultValue={initial(field.key)}
                        aria-describedby={"hint-" + field.key}
                      >
                        <option value="">Tự động theo giá bao gồm</option>
                        <option value="hotel flight">
                          Phòng và vé máy bay
                        </option>
                        <option value="hotel">Chỉ có phòng</option>
                        <option value="flight">Chỉ có vé máy bay</option>
                        <option value="none">
                          Không có phòng hoặc vé máy bay
                        </option>
                      </select>
                    ) : field.rows === 1 ? (
                      <input
                        name={"content:" + field.key}
                        aria-label={field.label}
                        className={inputClass + " mt-2"}
                        maxLength={field.key === "tour-child-price" ? 9 : 300}
                        inputMode={
                          field.key === "tour-child-price"
                            ? "numeric"
                            : undefined
                        }
                        pattern={
                          field.key === "tour-child-price"
                            ? "[0-9]{1,9}"
                            : undefined
                        }
                        aria-describedby={"hint-" + field.key}
                        defaultValue={initial(field.key)}
                      />
                    ) : (
                      <textarea
                        name={"content:" + field.key}
                        aria-label={field.label}
                        rows={field.rows}
                        maxLength={10000}
                        className={inputClass + " mt-2"}
                        defaultValue={initial(field.key)}
                        onChange={
                          field.key === "tour-itinerary"
                            ? (event) => setItinerary(event.target.value)
                            : undefined
                        }
                        aria-describedby={"hint-" + field.key}
                      />
                    )}
                    <span
                      id={`hint-${field.key}`}
                      className="mt-1 block text-xs text-on-surface-variant"
                    >
                      {field.hint}
                    </span>
                  </label>
                ),
              )}
            </div>
          </details>
        )}
        <label className="block text-body-sm">
          Thông tin công khai đã đối chiếu với nhà cung cấp
          <textarea
            className={inputClass}
            name="verified_details"
            defaultValue={product.verified_details ?? ""}
            maxLength={10000}
          />
        </label>
        <label className="flex gap-2 items-center">
          <input
            type="checkbox"
            name="supply_verified"
            defaultChecked={product.supply_verified}
          />
          Đã xác minh nhà cung cấp, tên dịch vụ, hình ảnh và địa điểm
        </label>
        <label className="flex gap-2 items-center">
          <input
            type="checkbox"
            name="price_verified"
            defaultChecked={product.price_verified}
          />
          Giá bán đã được nhà cung cấp xác nhận
        </label>
        <p className="ad-form-note">
          {isHotel
            ? "Khách sạn được hiển thị ngay khi đăng. Giá phòng chỉ hiện khi đã xác minh giá khách sạn, nguồn cung và giá từng phòng."
            : "Dịch vụ chỉ hiển thị khi đã đăng và xác minh nguồn cung. Giá chưa xác minh sẽ hiển thị theo yêu cầu."}
        </p>
        {!creating && (
          <label className="flex gap-2 items-center">
            <input
              type="checkbox"
              name="active"
              defaultChecked={product.active}
            />
            Hiển thị trên website
          </label>
        )}
        <label className="flex gap-2 items-center">
          <input
            type="checkbox"
            name="featured"
            defaultChecked={product.featured}
          />
          Ưu tiên trên trang chủ
        </label>
      </div>
      {hasDetailFields && (
        <details
          className="border border-border-subtle rounded-xl p-4"
          open={tab === "details"}
          hidden={tab !== "details"}
        >
          <summary className="cursor-pointer font-semibold">
            {isHotel
              ? "Nhãn ưu đãi, tiện ích và liên kết ("
              : "Nhãn ưu đãi, tiện ích, lịch trình và liên kết ("}
            {otherFields.length})
          </summary>
          <div className="mt-4 space-y-4">
            {otherFields.map(([key, entry]) =>
              entry.kind === "attributes" ? (
                <fieldset key={key} className="min-w-0 space-y-2">
                  <legend className="text-sm font-semibold">
                    {entry.label}
                  </legend>
                  {Object.entries(entry.value as Record<string, string>).map(
                    ([attr, value]) => (
                      <Field
                        key={attr}
                        name={"attr:" + key + ":" + attr}
                        defaultValue={value}
                        label={attributeLabels[attr] ?? attr}
                      />
                    ),
                  )}
                </fieldset>
              ) : (
                <label className="block text-body-sm" key={key}>
                  <span className="block text-on-surface-variant mb-1 break-words">
                    {key} · {entry.label}
                  </span>
                  <textarea
                    className={`${inputClass} ${entry.kind === "text" ? "min-h-16" : "min-h-28 font-mono"}`}
                    name={"content:" + key}
                    defaultValue={
                      entry.kind === "text"
                        ? String(entry.value)
                        : JSON.stringify(entry.value, null, 2)
                    }
                  />
                </label>
              ),
            )}
          </div>
        </details>
      )}
      {error && (
        <p className="text-error" role="alert">
          {error}
        </p>
      )}
      {product.active && onArchive && (
        <button
          type="button"
          className="ad-button"
          disabled={busy}
          onClick={onArchive}
        >
          Ẩn {productName} khỏi website
        </button>
      )}
      {creating ? (
        <div className="ad-product-create-actions">
          <button type="submit" className="ad-button" disabled={busy}>
            Lưu bản nháp
          </button>
          <button
            type="submit"
            value="publish"
            className="ad-button ad-button-primary"
            disabled={busy}
          >
            <Icon name="check" />
            {busy ? "Đang lưu…" : `Đăng ${productName}`}
          </button>
        </div>
      ) : (
        <Save busy={busy} />
      )}
    </form>
  );
}
type NavigationItem = { label: string; href: string };

function NavigationFields({
  items,
  update,
}: {
  items: NavigationItem[];
  update: (items: NavigationItem[]) => void;
}) {
  function move(index: number, target: number) {
    const next = [...items];
    [next[index], next[target]] = [next[target], next[index]];
    update(next);
  }

  return (
    <div className="space-y-3">
      {items.map((item, index) => (
        <div key={index} className="ad-nav-edit-row">
          <Field
            label={`Nhãn mục ${index + 1}`}
            value={item.label}
            required
            maxLength={100}
            onChange={(event) =>
              update(
                items.map((entry, i) =>
                  i === index ? { ...entry, label: event.target.value } : entry,
                ),
              )
            }
          />
          <Field
            label={`Liên kết mục ${index + 1}`}
            value={item.href}
            required
            maxLength={2000}
            onChange={(event) =>
              update(
                items.map((entry, i) =>
                  i === index ? { ...entry, href: event.target.value } : entry,
                ),
              )
            }
          />
          <div className="flex gap-1">
            <button
              type="button"
              className="ad-icon-button"
              aria-label={`Đưa mục ${index + 1} lên`}
              disabled={index === 0}
              onClick={() => move(index, index - 1)}
            >
              <Icon name="arrow_upward" />
            </button>
            <button
              type="button"
              className="ad-icon-button"
              aria-label={`Đưa mục ${index + 1} xuống`}
              disabled={index === items.length - 1}
              onClick={() => move(index, index + 1)}
            >
              <Icon name="arrow_downward" />
            </button>
            <button
              type="button"
              className="ad-icon-button"
              aria-label={`Xóa mục ${index + 1}`}
              onClick={() => update(items.filter((_, i) => i !== index))}
            >
              <Icon name="delete" />
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="ad-button"
        disabled={items.length >= 30}
        onClick={() => update([...items, { label: "", href: "" }])}
      >
        <Icon name="add" /> Thêm mục menu
      </button>
    </div>
  );
}

export function ContentEditor({
  row,
  busy,
  onSave,
}: {
  row: Row;
  busy: boolean;
  onSave: (p: unknown) => Promise<void>;
}) {
  const [error, setError] = useState("");
  const isNavigation =
    row.key === "site.navigation" || row.key === "site.mobile-navigation";
  const isFastTrackRates = row.key === fastTrackRatesKey;
  const [value, setValue] = useState(() =>
    isNavigation ? navigationItems(row.value) : row.value,
  );
  const [raw, setRaw] = useState(JSON.stringify(row.value, null, 2));
  const flat =
    value != null &&
    typeof value === "object" &&
    !Array.isArray(value) &&
    Object.values(value).every((v) => typeof v === "string");
  const [rawMode, setRawMode] = useState(
    !isNavigation && !isFastTrackRates && !flat && row.kind !== "text",
  );
  function setAttribute(key: string, text: string) {
    setValue((previous: unknown) => {
      const attributes = { ...(previous as Record<string, string>) };
      if (key === "backgroundImage" && !text) delete attributes[key];
      else
        attributes[key] =
          key === "backgroundImage" ? `url(${JSON.stringify(text)})` : text;
      return attributes;
    });
  }
  const labels: Record<string, string> = {
    href: "Liên kết",
    src: "Đường dẫn ảnh",
    alt: "Mô tả ảnh",
    title: "Tiêu đề",
    placeholder: "Gợi ý nhập liệu",
    defaultValue: "Giá trị mặc định",
    backgroundImage: "Ảnh nền",
    phone: "Hotline hiển thị",
    telephone: "Số điện thoại",
    email: "Email liên hệ",
    zalo: "Liên kết Zalo",
    whatsapp: "Liên kết WhatsApp",
    telegram: "Liên kết Telegram",
    facebook: "Liên kết Facebook / Messenger",
    kakao: "ID KakaoTalk",
    international: "Số quốc tế hiển thị",
    website: "Đường dẫn website",
    description: "Mô tả",
    "aria-label": "Nhãn hỗ trợ truy cập",
    "data-alt": "Mô tả hình ảnh",
    "data-location": "Địa điểm",
  };
  return (
    <form
      className="ad-editor space-y-4"
      id="ad-record-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (e.currentTarget.querySelector("[data-uploading]"))
          return setError("Vui lòng chờ ảnh tải xong trước khi lưu.");
        try {
          void onSave({
            ...row,
            value: isFastTrackRates
              ? readFastTrackRateFields(new FormData(e.currentTarget))
              : rawMode
                ? JSON.parse(raw)
                : value,
          });
          setError("");
        } catch {
          setError("Vui lòng nhập JSON hợp lệ.");
        }
      }}
    >
      <h3 className="text-title-md font-bold break-words">
        {String(row.display_label ?? row.label).trim()}
      </h3>
      {isFastTrackRates ? (
        <FastTrackRateFields value={value} />
      ) : isNavigation ? (
        <NavigationFields
          items={Array.isArray(value) ? value : []}
          update={setValue}
        />
      ) : row.kind === "text" ? (
        <label className="ad-field">
          Nội dung
          <textarea
            className={`${inputClass} min-h-56`}
            name="value"
            aria-label="Nội dung"
            value={String(value)}
            onChange={(e) => setValue(e.target.value)}
          />
        </label>
      ) : (
        <>
          {flat && (
            <div
              className="ad-editor-tabs"
              role="tablist"
              aria-label="Chế độ chỉnh sửa"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!rawMode}
                onClick={() => {
                  if (!rawMode) return;
                  try {
                    setValue(JSON.parse(raw));
                    setRawMode(false);
                    setError("");
                  } catch {
                    setError("Vui lòng kiểm tra lại cấu hình JSON.");
                  }
                }}
              >
                Biểu mẫu
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={rawMode}
                onClick={() => {
                  if (rawMode) return;
                  setRaw(JSON.stringify(value, null, 2));
                  setRawMode(true);
                }}
              >
                JSON nâng cao
              </button>
            </div>
          )}
          {!rawMode && flat ? (
            <div className="ad-product-basic">
              {Object.entries(value as Record<string, string>).map(
                ([key, text]) =>
                  key === "src" || key === "backgroundImage" ? (
                    <ImageField
                      key={key}
                      label={labels[key]}
                      initialValue={
                        key === "src"
                          ? text
                          : text.replace(/^url\(["']?(.*?)["']?\)$/, "$1")
                      }
                      onChange={(url) => setAttribute(key, url)}
                    />
                  ) : (
                    <Field
                      key={key}
                      label={labels[key] || key}
                      value={text}
                      onChange={(e) =>
                        setValue({
                          ...(value as object),
                          [key]: e.target.value,
                        })
                      }
                    />
                  ),
              )}
            </div>
          ) : (
            <label className="ad-field">
              Cấu hình JSON
              <textarea
                className={`${inputClass} min-h-56 font-mono`}
                name="value"
                aria-label="Nội dung"
                value={raw}
                onChange={(e) => setRaw(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      {error && (
        <p className="text-error" role="alert">
          {error}
        </p>
      )}
      <details className="ad-field-key">
        <summary>Mã trường nội dung</summary>
        <code>{String(row.key)}</code>
      </details>
      <Save busy={busy} />
    </form>
  );
}
export function AccountEditor({
  onMessage,
}: {
  onMessage: (message: string, error?: boolean) => void;
}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="ad-editor space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          const f = new FormData(e.currentTarget);
          await api("account", "PATCH", Object.fromEntries(f));
          onMessage("Đã đổi mật khẩu. Vui lòng đăng nhập lại.");
          router.refresh();
        } catch (error) {
          onMessage((error as Error).message, true);
        } finally {
          setBusy(false);
        }
      }}
    >
      <Field
        label="Mật khẩu hiện tại"
        name="currentPassword"
        type="password"
        autoComplete="current-password"
        required
      />
      <Field
        label="Mật khẩu mới (ít nhất 12 ký tự)"
        name="newPassword"
        type="password"
        autoComplete="new-password"
        minLength={12}
        required
      />
      <Save busy={busy} />
    </form>
  );
}
