import Link from "next/link";
import type { AdminUser } from "@/lib/types";
import { canAccess } from "../permissions";
import {
  adminContentHref,
  adminNav,
  adminPage,
  scopedContent,
} from "../routes";
import { Icon } from "@/components/ui/icon";
import { AdminPageHeading } from "./primitives/admin-page-heading";
import {
  AdminAccount,
  AdminBookings,
  AdminOverview,
} from "./panels/operations";
import { CatalogAdminPanel } from "./panels/catalog-admin-panel";
import { TelegramSettingsPanel } from "./panels/telegram-settings-panel";
import { TourDeparturesPanel } from "./panels/tour-departures-panel";
import { ProductCreatePanel } from "./panels/product-create-panel";
import { ResourceCreatePage } from "./panels/resource-create-page";
import { ModulePanel } from "./module-panel";

const scopedRelated = {
  home: ["/admin/khach-san", "/admin/tour", "/admin/combo"],
  hotels: ["/admin/khach-san"],
  tours: ["/admin/tour", "/admin/combo"],
  transfers: ["/admin/xe-dua-don"],
  "fast-track": ["/admin/fast-track"],
  contact: ["/admin/lien-he"],
  lookup: ["/admin/dat-cho"],
  blog: ["/admin/bai-viet"],
  shared: ["/admin/trang-thong-tin"],
};

export function AdminPageView({
  href,
  page,
  user,
  initialHotel = "",
  initialTour = "",
}: {
  href: string;
  page: NonNullable<ReturnType<typeof adminPage>>;
  user: AdminUser;
  initialHotel?: string;
  initialTour?: string;
}) {
  const { resource, label, description, scope, product } = page;
  const related = [
    ...(scope
      ? ["/admin/noi-dung", ...scopedRelated[scope]]
      : (page.related ?? [])),
  ].flatMap((href) => {
    const target = adminPage(href);
    return target && canAccess(user, target.resource, target.product)
      ? [{ href, target }]
      : [];
  });

  if (page.listHref) {
    return product ? (
      <ProductCreatePanel title={label} type={product} />
    ) : (
      <ResourceCreatePage
        initialHotel={initialHotel}
        resource={resource}
        title={label}
        listHref={page.listHref}
        initialTour={initialTour}
      />
    );
  }
  if (resource === "overview" && user.role === "staff") {
    const assigned = adminNav
      .flatMap(({ paths }) => paths)
      .flatMap((href) => {
        const entry = adminPage(href);
        return entry &&
          href !== "/admin" &&
          canAccess(user, entry.resource, entry.product)
          ? [{ href, entry }]
          : [];
      });
    return (
      <>
        <AdminPageHeading title="Mục được giao" />
        {assigned.length ? (
          <div className="ad-content-directory">
            {assigned.map(({ href, entry }) => (
              <Link
                key={href}
                href={href}
                className="ad-panel ad-content-destination"
              >
                <span className="ad-heading-icon">
                  <Icon name={entry.icon} />
                </span>
                <strong>{entry.label}</strong>
                <Icon name="chevron_right" />
              </Link>
            ))}
          </div>
        ) : (
          <p>Chưa có mục quản lý nào được giao cho tài khoản này.</p>
        )}
      </>
    );
  }
  if (resource === "overview")
    return (
      <AdminOverview
        canManageBookings={canAccess(user, "bookings")}
        canManageProducts={canAccess(user, "products")}
      />
    );
  if (resource === "bookings")
    return <AdminBookings description={description} />;
  if (resource === "account") return <AdminAccount user={user} />;
  if (resource === "telegram")
    return <TelegramSettingsPanel title={label} description={description} />;
  if (resource === "content" && !scope)
    return (
      <>
        <AdminPageHeading title={label} description={description} />
        <div className="ad-content-directory">
          {scopedContent.map(([scope, entry]) => (
            <Link
              className="ad-panel ad-content-destination"
              key={scope}
              href={adminContentHref(scope)}
              prefetch={false}
            >
              <span className="ad-heading-icon">
                <Icon name={entry.icon} />
              </span>
              <strong>{entry.label}</strong>
              <Icon name="chevron_right" />
            </Link>
          ))}
        </div>
      </>
    );
  return (
    <>
      {related.length > 0 && (
        <nav aria-label="Mục liên quan" className="ad-related-links">
          {related.map(({ href: targetHref, target }) => (
            <Link
              key={targetHref}
              href={targetHref}
              prefetch={false}
              className="ad-related-link"
            >
              <Icon
                name={
                  targetHref === "/admin/noi-dung" ? "arrow_back" : target.icon
                }
              />
              {target.scope ? "Nội dung trang" : target.label}
            </Link>
          ))}
        </nav>
      )}
      {resource === "products" ||
      resource === "content" ||
      resource === "fares" ? (
        <CatalogAdminPanel
          listHref={href}
          createTitle={page.createTitle}
          resource={resource}
          title={scope ? `Nội dung ${label}` : label}
          description={description}
          product={product}
          scope={scope}
        />
      ) : resource === "departures" ? (
        <TourDeparturesPanel
          key={initialTour}
          initialTour={initialTour}
          title={label}
          description={description}
        />
      ) : (
        <>
          <AdminPageHeading title={label} description={description} />
          <ModulePanel
            listHref={href}
            key={href}
            resource={resource}
            showCustomerHistory={canAccess(user, "bookings")}
          />
        </>
      )}
    </>
  );
}
