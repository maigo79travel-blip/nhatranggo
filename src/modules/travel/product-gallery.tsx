"use client";
import { useRef, useState } from "react";
import { useT, useSiteData } from "@/components/content";
import { Icon } from "@/components/ui/icon";
const allPhotos = {
  vi: "Xem tất cả ảnh",
  en: "View all photos",
  ko: "사진 모두 보기",
  zh: "查看所有照片",
  ru: "Все фото",
};
const outline =
  "grid h-11 w-11 place-items-center rounded-xl border border-border-default hover:bg-surface-tinted";
export function ProductGallery({
  photos,
  title,
}: {
  photos: string[];
  title: string;
}) {
  const { locale } = useSiteData(),
    t = useT();
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const visible = photos.slice(0, 5);
  if (!photos.length) return null;
  function move(step: number) {
    setIndex((i) => (i + step + photos.length) % photos.length);
  }
  const layout =
    visible.length === 1
      ? "grid-cols-1"
      : visible.length <= 3
        ? "grid-cols-[1.6fr_1fr] grid-rows-2"
        : "grid-cols-[2.6fr_1fr_1fr] grid-rows-2";
  return (
    <>
      <div
        className={
          "trip-gallery grid h-[clamp(215px,30vw,420px)] gap-1.5 sm:gap-2.5 " +
          layout
        }
      >
        {visible.map((src, i) => (
          <button
            key={src}
            type="button"
            className={
              "group relative min-h-0 min-w-0 overflow-hidden rounded-xl " +
              (visible.length > 1 && (i === 0 || visible.length === 2)
                ? "row-span-2"
                : visible.length === 4 && i === 3
                  ? "col-span-2"
                  : "")
            }
            onClick={() => {
              setIndex(i);
              dialog.current?.showModal();
            }}
          >
            <img
              alt={title + " · " + (i + 1)}
              fetchPriority={i === 0 ? "high" : "auto"}
              src={src}
              className="h-full w-full object-cover motion-safe:transition-transform motion-safe:group-hover:scale-105"
            />
            {photos.length > 1 && i === visible.length - 1 && (
              <span className="absolute bottom-1.5 right-1.5 flex items-center gap-1.5 rounded-lg bg-dialog-scrim/80 px-2 py-2 text-xs font-bold text-on-primary sm:bottom-3 sm:right-3 sm:px-3 sm:text-sm">
                <Icon name="image" size={18} />
                <span className="hidden lg:inline">{allPhotos[locale]}</span>
                <span>({photos.length})</span>
              </span>
            )}
          </button>
        ))}
      </div>
      <dialog
        ref={dialog}
        aria-label={title}
        className="rounded-2xl bg-surface p-3 backdrop:bg-dialog-scrim/80"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") move(-1);
          if (e.key === "ArrowRight") move(1);
        }}
      >
        <img
          src={photos[index]}
          alt={title + " · " + (index + 1)}
          className="mx-auto max-h-[75dvh] max-w-[85vw] object-contain"
        />
        <div className="mt-3 flex items-center gap-2">
          {photos.length > 1 && (
            <>
              <button
                className={outline}
                onClick={() => move(-1)}
                aria-label={t.common.prevPage}
              >
                <Icon name="chevron_left" />
              </button>
              <span className="text-sm" aria-live="polite">
                {index + 1} / {photos.length}
              </span>
              <button
                className={outline}
                onClick={() => move(1)}
                aria-label={t.common.nextPage}
              >
                <Icon name="chevron_right" />
              </button>
            </>
          )}
          <button
            className="ml-auto min-h-11 px-2 font-semibold text-primary"
            onClick={() => dialog.current?.close()}
          >
            {t.common.close}
          </button>
        </div>
      </dialog>
    </>
  );
}
