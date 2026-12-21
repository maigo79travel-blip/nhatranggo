"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useSiteData } from "@/components/content";
import { libraryText } from "./library-text";
import { productDetailHref } from "./product-detail-href";
import { isPublicImageUrl } from "@/lib/content-attributes";
type Entry = { id: string; type: string; image: string; title: string };
const historyKey = "nhatranggo:recent";
const key = (p: Entry) => "nhatranggo:" + p.type + ":" + p.id;
function recent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(historyKey) || "[]");
    return Array.isArray(v)
      ? v.filter((x) => typeof x === "string").slice(0, 12)
      : [];
  } catch {
    return [];
  }
}
export function Remember({ id }: { id: string }) {
  useEffect(() => {
    try {
      localStorage.setItem(
        historyKey,
        JSON.stringify([id, ...recent().filter((x) => x !== id)].slice(0, 12)),
      );
    } catch {}
  }, [id]);
  return null;
}
export function Library({ items }: { items: Entry[] }) {
  const { locale } = useSiteData(),
    l = libraryText[locale];
  const [saved, setSaved] = useState<Entry[]>([]),
    [viewed, setViewed] = useState<Entry[]>([]);
  useEffect(() => {
    function sync() {
      try {
        setSaved(items.filter((p) => localStorage.getItem(key(p)) === "1"));
        setViewed(recent().flatMap((id) => items.filter((p) => p.id === id)));
      } catch {}
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, [items]);
  return (
    <main className="site-container space-y-10 py-10">
      {[saved, viewed].map((list, i) => (
        <section key={i}>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            {i ? (
              <h2 className="text-xl font-bold">{l[1]}</h2>
            ) : (
              <h1 className="text-3xl font-bold">{l[6]}</h1>
            )}
            {i === 1 && list.length > 0 && (
              <button
                className="text-sm font-bold text-primary"
                onClick={() => {
                  localStorage.removeItem(historyKey);
                  setViewed([]);
                }}
              >
                {l[5]}
              </button>
            )}
          </div>
          {i === 0 && !list.length && <p>{l[4]}</p>}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p) => (
              <article
                key={p.id}
                className="rounded-xl border border-border-subtle p-3"
              >
                <Link
                  href={productDetailHref(p)!}
                  className="font-bold hover:text-primary"
                >
                  {isPublicImageUrl(p.image) && (
                    <img
                      alt=""
                      src={p.image}
                      loading="lazy"
                      className="mb-3 aspect-[2] w-full rounded-lg object-cover"
                    />
                  )}
                  {p.title}
                </Link>
                {i === 0 && (
                  <button
                    className="block min-h-11 text-sm text-primary"
                    onClick={() => {
                      localStorage.removeItem(key(p));
                      setSaved(saved.filter((v) => v.id !== p.id));
                    }}
                  >
                    {l[3]}
                  </button>
                )}
              </article>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
