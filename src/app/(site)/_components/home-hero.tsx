import { ContentText } from "@/components/content";
import type { HomeSearchProps } from "./home-search";
import { HomeSearch } from "./home-search";

export function HomeHero({
  image,
  search,
}: {
  image: string;
  search: HomeSearchProps;
}) {
  return (
    <section className="relative isolate w-full bg-surface-muted">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 z-[-1] h-[350px] bg-cover bg-[center_bottom] lg:h-[453px] lg:bg-[length:110%_auto] lg:bg-[left_bottom]"
        style={{ backgroundImage: `url(${JSON.stringify(image)})` }}
      >
        <div className="absolute inset-0 bg-gradient-to-r from-surface-brand/95 via-hero-overlay/45 to-transparent lg:right-[29%]" />
      </div>

      <div className="site-container w-full pb-10 pt-8 sm:pt-10">
        <div className="min-h-[236px] pb-5 sm:min-h-[280px] lg:min-h-[299px]">
          <img
            src="/images/figma/hero-kham-pha.png"
            alt=""
            width={334}
            height={112}
            className="-ml-2 -mb-4 h-auto w-48 select-none sm:-mb-7 sm:w-64 lg:w-[334px]"
          />
          <h1 className="w-fit bg-gradient-to-r from-blue-500 to-brand-deep bg-clip-text font-display text-[clamp(2.75rem,7vw,5.8125rem)] font-extrabold leading-[1.2] tracking-tight text-transparent">
            <ContentText contentKey="home.text-044" />{" "}
            <ContentText contentKey="home.text-045" />
          </h1>
          <div
            aria-hidden="true"
            className="ml-5 h-2 w-28 rounded-[50%] border-b-[3px] border-promo-highlight sm:w-40"
          />
        </div>

        <HomeSearch {...search} />
      </div>
    </section>
  );
}
