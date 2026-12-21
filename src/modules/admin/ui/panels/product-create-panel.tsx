"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import type { Product } from "@/lib/types";
import {
  newRoomHref,
  tourDeparturesPath,
  adminCreateHref,
  type ProductSection,
} from "../../routes";
import { api, catalogVisible } from "../api";
import { ProductEditor } from "../editors";
import { Icon } from "@/components/ui/icon";
import { AdminPageHeading } from "../primitives/admin-page-heading";

const emptyProduct: Omit<Product, "type"> = {
  id: "",
  title: "",
  price: 0,
  image: "",
  location: "",
  rating: 0,
  description: "",
};

type TemplateOption = Pick<Product, "id" | "title">;

const section = {
  combo: {
    name: "combo",
    listPath: "/admin/combo",
    nextLabel: "Danh sách combo",
    nextIcon: "luggage",
    templateHint: "Áp dụng mẫu để điền sẵn thông tin combo.",
  },
  hotel: {
    name: "khách sạn",
    listPath: "/admin/khach-san",
    nextLabel: "Thêm phòng cho khách sạn này",
    nextIcon: "bed",
    templateHint:
      "Mẫu điền sẵn thông tin. Bạn có thể thêm loại phòng sau khi lưu.",
  },
  tour: {
    name: "tour",
    listPath: "/admin/tour",
    nextLabel: "Thêm lịch khởi hành",
    nextIcon: "calendar_month",
    templateHint:
      "Áp dụng mẫu sẽ điền lại biểu mẫu. Lịch khởi hành được tạo riêng.",
  },
} as const;

export function ProductCreatePanel({
  title,
  type,
}: {
  title: string;
  type: ProductSection;
}) {
  const { name, listPath, nextLabel, nextIcon, templateHint } = section[type];
  const [templates, setTemplates] = useState<TemplateOption[]>([]);
  const [templateId, setTemplateId] = useState("");
  const [initialValues, setInitialValues] = useState<Product>({
    ...emptyProduct,
    type,
  });
  const [templateError, setTemplateError] = useState("");
  const [applying, setApplying] = useState(false);
  const [saving, setSaving] = useState(false);
  const [created, setCreated] = useState<Product>();

  useEffect(() => {
    const controller = new AbortController();
    const query = new URLSearchParams({ type, options: "1" });
    void api("products?" + query, "GET", undefined, controller.signal)
      .then(({ data }) => {
        if (!controller.signal.aborted) setTemplates(data);
      })
      .catch((error: Error) => {
        if (!controller.signal.aborted) setTemplateError(error.message);
      });
    return () => controller.abort();
  }, [type]);

  async function applyTemplate() {
    setTemplateError("");
    if (templateId === "") {
      setInitialValues({ ...emptyProduct, type });
      return;
    }
    setApplying(true);
    try {
      const { data } = await api(
        "products?" + new URLSearchParams({ type, template: templateId }),
      );
      setInitialValues({
        ...data,
        title: "",
        active: false,
        featured: false,
        supply_verified: false,
        price_verified: false,
        verified_details: "",
      });
    } catch (error) {
      setTemplateError((error as Error).message);
    } finally {
      setApplying(false);
    }
  }

  async function save(values: Record<string, unknown>) {
    setSaving(true);
    try {
      const { data } = await api("products", "POST", {
        ...values,
        action: `create-${type}`,
        cloneId: initialValues.id || undefined,
      });
      setCreated(data);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ad-product-create">
      <AdminPageHeading title={title}>
        <Link href={listPath} className="ad-button">
          <Icon name="arrow_back" />
          Danh sách {name}
        </Link>
      </AdminPageHeading>
      {created ? (
        <section className="ad-panel ad-product-create-card">
          <div role="status">
            <h2>
              {created.active
                ? catalogVisible(created)
                  ? `Đã đăng ${name}`
                  : "Đã lưu, chờ xác minh nguồn cung"
                : "Đã lưu bản nháp"}
            </h2>
            <p className="ad-product-created-name">{created.title}</p>
          </div>
          <Link
            className="ad-button ad-button-primary"
            href={
              type === "tour"
                ? adminCreateHref(tourDeparturesPath) +
                  "?" +
                  new URLSearchParams({ tour: created.id })
                : type === "hotel"
                  ? newRoomHref(created.id)
                  : listPath
            }
          >
            <Icon name={nextIcon} />
            {nextLabel}
          </Link>
          {type === "hotel" && (
            <Link href="/admin/khach-san/loai-phong" className="ad-button">
              Quản lý loại phòng
            </Link>
          )}
        </section>
      ) : (
        <>
          {templates.length > 0 && (
            <section
              className="ad-panel ad-product-create-card"
              aria-labelledby="product-template-heading"
            >
              <h2 id="product-template-heading">Sao chép {name} có sẵn</h2>
              <p className="ad-product-create-hint">{templateHint}</p>
              <div className="ad-product-template-row">
                <CustomSelect
                  ariaLabel={`Chọn ${name} mẫu`}
                  value={templateId}
                  onChange={setTemplateId}
                  searchable
                  searchPlaceholder={`Tìm ${name} mẫu…`}
                  disabled={saving || applying}
                  buttonClassName="ad-input cursor-pointer"
                  options={[
                    { value: "", label: "Tạo từ đầu" },
                    ...templates.map(({ id, title }) => ({
                      value: id,
                      label: title,
                    })),
                  ]}
                />
                <button
                  type="button"
                  className="ad-button"
                  onClick={() => void applyTemplate()}
                  disabled={
                    saving || applying || templateId === initialValues.id
                  }
                >
                  {applying ? "Đang áp dụng…" : "Áp dụng mẫu"}
                </button>
              </div>
            </section>
          )}
          {templateError && (
            <p className="ad-form-error" role="alert">
              {templateError}
            </p>
          )}
          <section
            className="ad-panel ad-product-create-card"
            aria-labelledby="product-create-heading"
          >
            <h2 id="product-create-heading">Thông tin {name}</h2>
            <ProductEditor
              key={initialValues.id}
              product={initialValues}
              fixedType={type}
              creating
              busy={saving || applying}
              onSave={save}
            />
          </section>
        </>
      )}
    </div>
  );
}
