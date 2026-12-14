"use client";
import { useEffect, type ReactNode } from "react";
import { useSiteData } from "@/components/content";
import { publicUxCopy } from "./public-ux-copy";
import { SiteHeader } from "./site-header";
import { SiteFooter } from "./site-footer";
import { FloatingContacts } from "@/modules/support/floating-contacts";
export function WebsiteShell({
  children,
  informationLinks,
}: {
  children: ReactNode;
  informationLinks: ReactNode;
}) {
  const { locale } = useSiteData();
  useEffect(() => {
    document.body.dataset.hydrated = "true";
    return () => {
      delete document.body.dataset.hydrated;
    };
  }, []);

  return (
    <>
      <a
        href="#noi-dung-chinh"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[100] focus:rounded-xl focus:bg-primary focus:px-5 focus:py-3 focus:font-semibold focus:text-on-primary"
      >
        {publicUxCopy[locale].skip}
      </a>
      <SiteHeader />
      <div
        id="noi-dung-chinh"
        tabIndex={-1}
        className="site-content min-w-0 outline-none"
      >
        {children}
      </div>
      <SiteFooter informationLinks={informationLinks} />
      <FloatingContacts />
    </>
  );
}
