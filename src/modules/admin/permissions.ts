import type { AdminUser } from "@/lib/types";
import { resources } from "./resources";
import type { ProductSection } from "./routes";
import { staffSections, type StaffSection } from "./staff-permissions";

const productTypes: ProductSection[] = ["hotel", "tour", "combo"];

const relatedSections: Partial<Record<string, StaffSection>> = {
  rooms: "hotel",
  amenities: "hotel",
  departures: "tour",
  routes: "transfers",
  fares: "transfers",
  categories: "articles",
  "booking-export": "bookings",
};

export function allowedProductTypes(user: AdminUser) {
  return user.role === "staff"
    ? productTypes.filter((type) => user.permissions.includes(type))
    : productTypes;
}

export function canAccess(
  user: AdminUser,
  resource: string,
  product?: ProductSection,
) {
  if (user.role === "super_admin") return true;
  if (resource === "account" || resource === "overview") return true;
  if (user.role === "staff") {
    if (resource === "products") {
      const types = allowedProductTypes(user);
      return product ? types.includes(product) : types.length > 0;
    }
    const section = Object.hasOwn(relatedSections, resource)
      ? relatedSections[resource]
      : resource;
    return (
      !!section &&
      Object.hasOwn(staffSections, section) &&
      user.permissions.includes(section as StaffSection)
    );
  }
  if (resource === "bookings" || resource === "booking-export")
    return user.role === "booking";
  if (["products", "fares", "content", "departures"].includes(resource))
    return user.role === "editor";
  return (
    Object.hasOwn(resources, resource) &&
    resources[resource].roles.includes(user.role)
  );
}
