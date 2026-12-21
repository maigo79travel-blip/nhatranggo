import type { Locale } from "./locale";
import type { StaffSection } from "@/modules/admin/staff-permissions";
import type { Messages } from "./i18n/types";

export type ContentEntry = {
  kind: "text" | "attributes" | "settings";
  label: string;
  value: unknown;
};

export type Product = {
  amenity_ids?: string[];
  amenity_items?: import("@/modules/travel/amenities").Amenity[];
  id: string;
  type: string;
  title: string;
  price: number | null;
  supply_verified?: boolean;
  price_verified?: boolean;
  verified_details?: string;
  verified_stars?: string | null;
  image: string;
  location: string;
  rating: number;
  description: string;
  original_price?: number | null;
  collection_id?: string | null;
  template_id?: string | null;
  featured?: boolean;
  active?: boolean;
  position?: number;
  destination_id?: string | null;
  partner_id?: string | null;
  search_text?: string;
  content?: Record<string, ContentEntry>;
};

export type Fare = {
  route: string;
  vehicle: string;
  price: number;
};

export type TransferRoute = {
  code: string;
  title: string;
  category: "airport" | "local" | "intercity";
  pickup: string;
  dropoff: string;
};

export type TransferVehicleType = {
  code: string;
  seats: number;
  passenger_capacity: number;
};

export type SiteData = {
  products: Product[];
  content: Record<string, ContentEntry>;
  fares: Fare[];
  transferRoutes: TransferRoute[];
  transferVehicleTypes: TransferVehicleType[];
  hotelCapacities: Record<string, number>;
  destinations: { id: string; name: string; code: string }[];
  locale: Locale;
  messages?: Messages;
};

export type Booking = {
  id: string;
  product_id: string;
  customer_name: string;
  phone: string;
  departure_date: string;
  guests: number;
  unit_price: number;
  notes?: string;
  status: string;
  created_at?: string;
  title?: string;
};

export type AdminUser = {
  id: string;
  username: string;
  role: "super_admin" | "booking" | "editor" | "staff";
  permissions: StaffSection[];
};

export type AdminOverviewData = {
  stats: {
    services: number;
    active_services: number;
    empty_searches?: number;
    received_30d?: number;
    converted_30d?: number;
    inquiries?: number;
    followups?: number;
    bookings: number;
    new_today: number;
    pending: number;
    content: number;
    completed: number;
    revenue: number;
    cancelled: number;
    checkins: number;
    checkouts: number;
    tours_today: number;
    unassigned: number;
    failed_notifications: number;
    today_value: number;
    week_value: number;
    month_value: number;
    previous_month: number;
    outstanding: number;
    gross_profit: number;
    fares: number;
  };
  categories: { type: string; count: number }[];
  bookings: Record<string, unknown>[];
  updates: Record<string, unknown>[];
};

export const money = (value: number) =>
  new Intl.NumberFormat("vi-VN").format(value) + "đ";
