"use client";
import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { hotelRequestHref } from "@/modules/travel/product-detail-href";
import { type BookingDraft } from "@/modules/travel/search";
import type { Product } from "@/lib/types";
import { useT } from "@/components/content";
import { CatalogContext } from "./catalog-context";
import { BookingDialogContent } from "./booking-dialog";
import { useRequestLabels } from "./request-controls";
import { ToastNotification } from "./toast-notification";

export function CatalogProvider({ children }: { children: ReactNode }) {
  const [visible, setVisible] = useState(false);
  const [selected, setSelected] = useState<Product | null>(null);
  const [initialValues, setInitialValues] = useState<BookingDraft>({});
  const router = useRouter();
  const openProduct = useCallback(
    (product: Product, values: BookingDraft = {}) => {
      if (product.type === "hotel") {
        router.push(hotelRequestHref(product.id, values));
        return;
      }
      setInitialValues(values);
      setSelected(product);
      setVisible(true);
    },
    [router],
  );
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const pathname = usePathname();
  const t = useT();
  const labels = useRequestLabels();
  const tripForm = selected?.type === "tour" || selected?.type === "combo";
  useEffect(() => {
    setSelected(null);
    setMessage("");
  }, [pathname]);

  useEffect(() => {
    if (selected && visible) {
      dialog.current?.showModal();
      const previous = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = previous;
      };
    } else {
      dialog.current?.close();
    }
  }, [selected, visible]);

  const closeDialog = () => {
    setVisible(false);
    if (!dialog.current?.querySelector("form")) setSelected(null);
  };

  return (
    <CatalogContext.Provider value={{ open: openProduct }}>
      {children}
      <ToastNotification message={message} onClose={() => setMessage("")} />
      <dialog
        ref={dialog}
        aria-label={selected?.type === "tour" ? t.booking.tourTitle : undefined}
        aria-labelledby={
          selected?.type === "tour" ? undefined : "catalog-dialog-title"
        }
        onCancel={closeDialog}
        className={`${tripForm ? "max-w-6xl bg-surface-tinted" : "max-w-2xl"} max-h-[94dvh] w-[calc(100%-1rem)] overflow-y-auto overscroll-contain rounded-2xl p-4 text-on-surface shadow-2xl backdrop:bg-dialog-scrim/50 sm:p-6`}
      >
        <div className="sticky -top-4 z-20 -mx-4 -mt-4 mb-5 flex items-center justify-between gap-3 border-b border-border-subtle bg-surface px-4 py-3 sm:-top-6 sm:-mx-6 sm:-mt-6 sm:px-6">
          <h2 id="catalog-dialog-title" className="text-headline-md">
            {selected?.type === "transfer"
              ? t.booking.transferTitle
              : selected?.type === "tour"
                ? labels.tour
                : selected?.type === "combo"
                  ? labels.combo
                  : t.booking.title}
          </h2>
          <button
            type="button"
            aria-label={t.common.close}
            className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-2xl text-on-surface-variant transition-colors hover:bg-surface-muted hover:text-on-surface"
            onClick={closeDialog}
          >
            ×
          </button>
        </div>
        {selected && (
          <BookingDialogContent
            key={JSON.stringify([selected.id, initialValues])}
            product={selected}
            initialValues={initialValues}
            onError={setMessage}
          />
        )}
      </dialog>
    </CatalogContext.Provider>
  );
}
