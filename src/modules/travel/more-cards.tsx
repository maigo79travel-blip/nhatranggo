"use client";
import { useState } from "react";
import { useSiteData } from "@/components/content";
export function MoreCards({
  className,
  count,
  children,
}: {
  className: string;
  count: number;
  children: React.ReactNode;
}) {
  const [more, set] = useState(false),
    { locale } = useSiteData();
  const text = {
    vi: ["Xem thêm", "Thu gọn"],
    en: ["Show more", "Show less"],
    ko: ["더 보기", "접기"],
    ru: ["Ещё", "Свернуть"],
    zh: ["查看更多", "收起"],
  }[locale];
  return (
    <>
      <div
        className={
          className +
          (more ? "" : " max-md:[&>article:nth-of-type(n+4)]:hidden")
        }
      >
        {children}
      </div>
      {count > 3 && (
        <button
          type="button"
          aria-expanded={more}
          className="mx-auto mt-4 block min-h-11 rounded-full border border-primary px-5 font-semibold text-primary md:hidden"
          onClick={() => set(!more)}
        >
          {text[Number(more)]}
          {!more && " (" + (count - 3) + ")"}
        </button>
      )}
    </>
  );
}
