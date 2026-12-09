import type { HTMLAttributes } from "react";

// Each name corresponds to a standalone SVG in public/icons/.
export type IconName =
  | "add"
  | "admin_panel_settings"
  | "airport_shuttle"
  | "arrow_back"
  | "arrow_downward"
  | "arrow_forward"
  | "arrow_upward"
  | "article"
  | "badge"
  | "bed"
  | "bolt"
  | "calendar"
  | "calendar_month"
  | "calendar_today"
  | "call"
  | "cancel"
  | "category"
  | "check"
  | "check_circle"
  | "chevron_left"
  | "chevron_right"
  | "close"
  | "cloud_off"
  | "confirmation_number"
  | "contact_support"
  | "credit_card"
  | "delete"
  | "description"
  | "directions_boat"
  | "directions_car"
  | "download"
  | "edit"
  | "edit_calendar"
  | "edit_note"
  | "edit_square"
  | "error"
  | "event_available"
  | "expand_less"
  | "expand_more"
  | "filter_list"
  | "flag"
  | "flight_land"
  | "flight_takeoff"
  | "format_bold"
  | "format_italic"
  | "format_list_bulleted"
  | "format_list_numbered"
  | "format_quote"
  | "group"
  | "handshake"
  | "headset_mic"
  | "history"
  | "home"
  | "hotel"
  | "hotel-type"
  | "hotel_class"
  | "hourglass_empty"
  | "image"
  | "info"
  | "link"
  | "location_on"
  | "lock"
  | "logout"
  | "luggage"
  | "mail"
  | "manage_accounts"
  | "manage_search"
  | "map"
  | "menu"
  | "notes"
  | "open_in_new"
  | "phone_in_talk"
  | "photo_camera"
  | "pin"
  | "price_check"
  | "receipt_long"
  | "redo"
  | "refresh"
  | "restart_alt"
  | "route"
  | "schedule"
  | "search"
  | "search_off"
  | "sell"
  | "sentiment_satisfied"
  | "settings"
  | "social-facebook"
  | "social-instagram"
  | "social-tiktok"
  | "social-youtube"
  | "sort"
  | "space_dashboard"
  | "star"
  | "star-filled"
  | "support_agent"
  | "sync"
  | "task_alt"
  | "translate"
  | "travel_explore"
  | "tsunami"
  | "tune"
  | "undo"
  | "update"
  | "upload"
  | "users"
  | "verified_user"
  | "visibility"
  | "visibility_off"
  | "web";

export function Icon({
  name,
  className,
  size = "1em",
  style,
  ...props
}: HTMLAttributes<HTMLSpanElement> & {
  name: IconName;
  size?: number | string;
}) {
  return (
    <span
      aria-hidden="true"
      {...props}
      style={style}
      className={className ? `ui-icon ${className}` : "ui-icon"}
    >
      {name.startsWith("social-") ? (
        <img
          src={`/icons/${name}.svg`}
          alt=""
          style={{ width: size, height: size }}
        />
      ) : (
        <span
          className="ui-icon-shape"
          style={{
            width: `var(--icon-size, ${typeof size === "number" ? `${size}px` : size})`,
            height: `var(--icon-size, ${typeof size === "number" ? `${size}px` : size})`,
            maskImage: `url("/icons/${name}.svg")`,
            WebkitMaskImage: `url("/icons/${name}.svg")`,
          }}
        />
      )}
    </span>
  );
}
