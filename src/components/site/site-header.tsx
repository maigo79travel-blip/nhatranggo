"use client";
import {
  ContentText,
  ContentLink,
  useSiteData,
  useT,
} from "@/components/content";
import Link from "next/link";
import { Icon } from "@/components/ui/icon";
import type { ReactNode } from "react";
import { NavigationPending } from "./navigation-pending";
import { LanguageSelector } from "./language-selector";
import { MobileNav } from "./mobile-nav";
import { isLegacyServiceHref } from "@/modules/travel/service-routes";

import { usePathname, useSearchParams } from "next/navigation";
import brand from "@/config/brand.json";
import { contentImageUrl } from "@/lib/content-values";
import {
  activeNavigationHref,
  localizedNavLabel,
  navigationItems,
} from "@/lib/navigation";
function HeaderNavLink({
  children,
  href,
  active,
}: {
  href: string;
  active: boolean;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`group relative flex min-h-11 flex-col items-center justify-center px-2 py-2 font-label-lg text-label-lg font-bold transition-colors action-link 2xl:px-3 ${
        active ? "text-on-surface" : "text-on-surface/85 hover:text-primary"
      }`}
    >
      <span>{children}</span>
      <NavigationPending />
      <span
        aria-hidden="true"
        className={`mt-1 h-[4px] rounded-full bg-primary transition-all duration-200 ${
          active
            ? "w-12 opacity-100"
            : "w-0 opacity-0 group-hover:w-6 group-hover:opacity-100"
        }`}
      />
    </Link>
  );
}
export function SiteHeader() {
  const { content, locale } = useSiteData();
  const t = useT();
  const pathname = usePathname();
  const search = useSearchParams();
  const navigation = navigationItems(content["site.navigation"]?.value).filter(
    ({ href }) =>
      !isLegacyServiceHref(href) &&
      href.split(/[?#]/)[0].replace(/\/$/, "") !== "/tra-cuu",
  );
  const contactLink = navigation.find((item) => item.href === "/lien-he");
  const activeHref = activeNavigationHref(
    [...navigation, { href: "/lien-he" }],
    pathname,
    search,
  );
  return (
    <header className="fixed top-0 left-0 w-full z-50 bg-white shadow-header border-b border-border-subtle/70">
      <div className="h-[76px] site-container flex items-center justify-between gap-4">
        <ContentLink
          contentKey="header.attributes-004"
          className="flex items-center gap-3 shrink-0"
          data-path="trang-chu"
        >
          <div className="w-11 h-11 rounded-xl overflow-hidden shrink-0 bg-surface-muted flex items-center justify-center">
            <img
              src={contentImageUrl(
                content["site.logo"]?.value,
                "/images/figma/logo-mark.png",
              )}
              alt={brand.name}
              className="w-full h-full object-contain"
            />
          </div>
          <div className="flex flex-col leading-tight">
            <span className="font-headline-sm text-[20px] font-extrabold text-on-surface tracking-tight uppercase">
              <ContentText contentKey="header.text-021" />
              <ContentText contentKey="header.text-022" />
            </span>
            <span className="font-label-sm text-[11px] font-normal text-on-surface-variant tracking-wider uppercase">
              <ContentText contentKey="header.text-023" />
            </span>
          </div>
        </ContentLink>
        <nav
          aria-label={t.nav.mainLabel}
          className="hidden xl:flex shrink-0 items-center gap-1 whitespace-nowrap"
        >
          {navigation
            .filter((item) => item.href !== "/lien-he")
            .map((item) => (
              <HeaderNavLink
                key={item.href}
                href={item.href}
                active={item.href === activeHref}
              >
                {localizedNavLabel(item.href, item.label, locale, t.nav)}
              </HeaderNavLink>
            ))}
        </nav>
        <div className="flex items-center gap-2.5 shrink-0">
          <div className="hidden sm:block">
            <LanguageSelector />
          </div>
          <Link
            href="/tra-cuu"
            aria-label={t.pages.lookupTitle}
            title={t.pages.lookupTitle}
            className="hidden min-h-11 items-center justify-center gap-2 rounded-full px-3 text-sm font-semibold text-primary hover:bg-surface-muted sm:inline-flex"
            aria-current={pathname === "/tra-cuu" ? "page" : undefined}
          >
            <Icon name="manage_search" size={20} />
            <span className="hidden 2xl:inline">{t.nav.lookup}</span>
          </Link>
          <Link
            href="/lien-he"
            aria-current={activeHref === "/lien-he" ? "page" : undefined}
            className="hidden h-10 items-center justify-center rounded-full border border-brand-light px-5 font-label-lg text-label-lg font-bold text-on-surface transition-colors hover:border-primary hover:bg-surface-muted sm:inline-flex"
          >
            {locale === "vi"
              ? contactLink?.label || t.nav.contact
              : t.nav.contact}
          </Link>
          <MobileNav />
        </div>
      </div>
    </header>
  );
}
