"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type Row } from "../api";
import {
  loadModuleOptions,
  ModuleFields,
  readModuleFields,
} from "../module-fields";
import { AdminPageHeading } from "../primitives/admin-page-heading";
import { Icon } from "@/components/ui/icon";
import { DepartureForm, departureHref, useTourOptions } from "./departure-form";
import { FareCreate } from "./fare-create";
import { ManualBooking } from "./manual-booking";

function NewDeparture({
  tour,
  onSaved,
}: {
  tour: string;
  onSaved: (message: string, tour: string) => void;
}) {
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const { tourOptions, optionsError, loading } = useTourOptions(revision);
  if (optionsError)
    return (
      <div role="alert">
        {optionsError}{" "}
        <button className="ad-button" onClick={() => setRevision((v) => v + 1)}>
          Thử lại
        </button>
      </div>
    );
  if (loading) return <p role="status">Đang tải danh sách tour…</p>;
  if (!tourOptions.length)
    return <p>Thêm tour trước khi tạo lịch khởi hành.</p>;
  return (
    <DepartureForm
      tour={tour}
      tourOptions={tourOptions}
      saving={saving}
      setSaving={setSaving}
      onSaved={onSaved}
    />
  );
}

function NewRecord({
  initialHotel,
  resource,
  onSaved,
}: {
  initialHotel: string;
  resource: string;
  onSaved: () => void;
}) {
  const [options, setOptions] = useState<Record<string, Row[]> | null>(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [saving, setSaving] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setError("");
    void loadModuleOptions(resource, controller.signal)
      .then((data) => {
        if (!controller.signal.aborted) setOptions(data);
      })
      .catch((e: Error) => {
        if (!controller.signal.aborted) setError(e.message);
      });
    return () => controller.abort();
  }, [resource, revision]);
  if (!options)
    return error ? (
      <div role="alert">
        {error}{" "}
        <button className="ad-button" onClick={() => setRevision((v) => v + 1)}>
          Thử lại
        </button>
      </div>
    ) : (
      <p role="status">Đang tải biểu mẫu…</p>
    );
  return (
    <form
      className="ad-editor space-y-4"
      onSubmit={async (event) => {
        event.preventDefault();
        if (saving) return;
        if (event.currentTarget.querySelector("[data-uploading]"))
          return setError("Vui lòng chờ ảnh tải xong trước khi lưu.");
        setSaving(true);
        setError("");
        try {
          const value = readModuleFields(
            resource,
            new FormData(
              event.currentTarget,
              (event.nativeEvent as SubmitEvent).submitter,
            ),
          );
          if (resource === "articles") value.status ??= "draft";
          await api(resource, "POST", value);
          onSaved();
        } catch (e) {
          setError((e as Error).message);
          setSaving(false);
        }
      }}
    >
      <div className="ad-create-fields">
        <ModuleFields
          resource={resource}
          selected={
            resource === "rooms" &&
            options.products?.some((row) => row.id === initialHotel)
              ? { product_id: initialHotel }
              : {}
          }
          options={options}
        />
      </div>
      {error && (
        <p className="ad-form-error" role="alert">
          {error}
        </p>
      )}
      {resource === "articles" ? (
        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            name="status"
            value="draft"
            className="ad-button"
            disabled={saving}
          >
            Lưu bản nháp
          </button>
          <button
            type="submit"
            name="status"
            value="published"
            className="ad-button ad-button-primary"
            disabled={saving}
          >
            Đăng bài
          </button>
          {saving && <span role="status">Đang lưu…</span>}
        </div>
      ) : (
        <button
          type="submit"
          className="ad-button ad-button-primary self-start"
          disabled={saving}
        >
          {saving ? "Đang lưu…" : "Lưu thay đổi"}
        </button>
      )}
    </form>
  );
}

export function ResourceCreatePage({
  initialHotel,
  resource,
  title,
  listHref,
  initialTour,
}: {
  resource: string;
  title: string;
  listHref: string;
  initialHotel: string;
  initialTour: string;
}) {
  const router = useRouter();
  const [receipt, setReceipt] = useState("");
  const [tour, setTour] = useState(initialTour);
  const back =
    resource === "departures" ? departureHref(listHref, tour) : listHref;
  const returnToList = () => router.replace(back);
  return (
    <>
      <AdminPageHeading title={title}>
        <Link href={back} className="ad-button">
          <Icon name="arrow_back" />
          Quay lại danh sách
        </Link>
      </AdminPageHeading>
      <section className="ad-panel ad-product-create-card">
        {receipt ? (
          <p role="status">{receipt}</p>
        ) : resource === "bookings" ? (
          <ManualBooking onSaved={(id) => setReceipt(`Đã tạo đơn ${id}.`)} />
        ) : resource === "fares" ? (
          <FareCreate onSaved={returnToList} />
        ) : resource === "departures" ? (
          <NewDeparture
            tour={initialTour}
            onSaved={(message, productId) => {
              setTour(productId);
              setReceipt(message);
            }}
          />
        ) : (
          <NewRecord
            key={initialHotel}
            initialHotel={initialHotel}
            resource={resource}
            onSaved={returnToList}
          />
        )}
      </section>
    </>
  );
}
