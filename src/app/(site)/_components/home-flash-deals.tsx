import Link from "next/link";
import { getCurrentMessages } from "@/lib/i18n";
import { CatalogCard, ProductField } from "@/components/catalog";
import { PriceStack } from "@/components/price-stack";
import type { Product } from "@/lib/types";
import {
  serviceSearchHref,
} from "@/modules/travel/service-routes";
import { HomeSectionLink } from "./home-heading";
import { HomeCardRating } from "./home-card-rating";

export async function HomeFlashDeals({ products }: { products: Product[] }) {
  const t = await getCurrentMessages();
  const combos = products.filter((product) => product.type === "combo");
  return (
    <section
      id="combo"
      className="site-container w-full bg-surface-muted pt-3 pb-10 lg:pb-12"
    >
      <Link
        href="/tra-cuu"
        className="mb-7 inline-flex min-h-11 flex-wrap items-center gap-x-2 gap-y-1 rounded-3xl bg-white px-4 py-2 text-sm text-on-surface-variant shadow-card hover:text-primary lg:mb-[42px] lg:rounded-full"
      >
        <span
          className="material-symbols-outlined text-[19px] text-primary"
          aria-hidden="true"
        >
          bolt
        </span>
        <span>{t.home.lookupBannerPrefix}</span>
        <strong className="text-primary">{t.home.lookupBannerAction}</strong>
      </Link>

      {!!combos.length && (
        <>
          <div className="home-heading mb-6 flex items-center justify-between">
            <h2 className="text-2xl font-bold">{t.home.tabs.combo}</h2>
            <HomeSectionLink href={serviceSearchHref("combo")}>
              {t.common.viewMore}
            </HomeSectionLink>
          </div>
          <div className="rounded-[28px] bg-gradient-to-b from-primary via-primary via-30% to-brand-light p-4 sm:p-6 lg:p-[30px]">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 lg:gap-5">
              {combos.map((product) => (
                <CatalogCard
                  key={product.id}
                  productId={product.id}
                  tag="article"
                  className="group flex min-w-0 flex-col overflow-hidden rounded-2xl border border-border-subtle bg-surface-muted text-on-surface"
                >
                  <div className="relative aspect-[2.58] overflow-hidden bg-surface-tinted">
                    <ProductField
                      id={product.id}
                      field="image"
                      tag="img"
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col gap-3 p-4 lg:px-5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="line-clamp-2 text-lg font-extrabold leading-snug">
                        {product.title}
                      </h3>
                      <HomeCardRating rating={product.rating} variant="tour" />
                    </div>
                    {product.description && (
                      <p className="line-clamp-2 text-sm text-on-surface-variant">
                        {product.description}
                      </p>
                    )}
                    <div className="price-actions mt-auto flex flex-wrap items-end justify-between gap-2">
                      <PriceStack productId={product.id}>
                        <ProductField
                          id={product.id}
                          field="price"
                          tag="span"
                          className="text-[22px] font-extrabold leading-tight text-sale-price"
                        />
                      </PriceStack>
                      <button type="button" className="home-booking-button">
                        {product.price == null ? t.common.requestQuote : t.home.bookCombo}
                      </button>
                    </div>
                  </div>
                </CatalogCard>
              ))}
            </div>
          </div>
        </>
      )}

    </section>
  );
}
