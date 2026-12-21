"use client";
import { DateInput } from "@/components/ui/date-input";
import { PartyFields } from "@/modules/travel/party";
import Link from "next/link";
import type { HomeSuggestion } from "./home-navigation";
import { SearchSubmit } from "@/components/site/search-submit";

import { Icon, type IconName } from "@/components/ui/icon";
import Form from "next/form";
import { serviceRoutes } from "@/modules/travel/service-routes";
import { useState, type ReactNode } from "react";
import { ContentText, useSiteData, useT } from "@/components/content";
import { CustomSelect } from "@/components/ui/custom-select";
import { nextDate, vietnamToday } from "@/modules/travel/search";
import { SearchInput, type SearchChoice } from "@/modules/travel/search-input";
import type { ServiceType } from "@/modules/travel/service-routes";

const tabs = [
  { type: "hotel", icon: "hotel", key: "home.text-047" },
  { type: "tour", icon: "map", key: "home.text-048" },
  { type: "combo", icon: "luggage", key: "home.text-049" },
  { type: "transfer", icon: "directions_car", key: "header.text-028" },
] as const;

const inputClass =
  "block w-full min-w-0 bg-transparent text-sm font-bold text-on-surface focus:outline-none";

const searchFieldClass =
  "flex min-h-[64px] min-w-0 items-center gap-2.5 rounded-2xl bg-surface-muted px-3 py-2.5 focus-within:ring-2 focus-within:ring-focus-ring xl:min-h-[73px]";

function SearchField({
  icon,
  label,
  children,
  wide = false,
}: {
  icon: IconName;
  label: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <label
      className={`${searchFieldClass} ${wide ? "min-[380px]:col-span-2 xl:col-span-1" : ""}`}
    >
      <Icon
        name={icon}
        className={`shrink-0 text-[25px] text-primary xl:text-[28px] ${wide ? "" : "min-[380px]:max-sm:hidden"}`}
      />
      <span className="min-w-0 flex-1">
        <span className="mb-0.5 block text-xs font-medium text-on-surface">
          {label}
        </span>
        {children}
      </span>
    </label>
  );
}

export type HomeSearchProps = {
  hotelChoices: SearchChoice[];
  transferChoices: SearchChoice[];
  initialType: ServiceType;
  suggestions?: HomeSuggestion[];
};

export function HomeSearch({
  hotelChoices,
  transferChoices,
  initialType,
  suggestions = [],
}: HomeSearchProps) {
  const [type, setType] = useState<ServiceType>(initialType);
  const [date, setDate] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const { content, locale } = useSiteData();
  const t = useT();
  const attributes = content["home.attributes-002"]?.value as
    { placeholder?: string } | undefined;
  const hotel = type === "hotel";
  const departureLabel = hotel
    ? t.home.search.checkIn
    : type === "transfer"
      ? t.transfers.dateLabel
      : t.home.search.useDate;
  const today = vietnamToday();

  return (
    <div
      id="home-search"
      data-home-search
      className="relative z-10 drop-shadow-[0_8px_14px_rgb(var(--color-shadow-brand)_/_0.12)]"
    >
      <div
        className="grid w-full max-w-full grid-cols-2 gap-2 rounded-t-[24px] bg-surface p-3 sm:flex sm:w-fit sm:flex-wrap sm:rounded-t-[30px] sm:px-5 sm:pt-5 sm:pb-4"
        role="group"
        aria-label="Loại dịch vụ tìm kiếm"
      >
        {tabs.map((tab) => (
          <a
            href={`/?service=${tab.type}#home-search`}
            role="button"
            key={tab.type}
            data-service-type={tab.type}
            aria-pressed={type === tab.type}
            onKeyDown={(event) => {
              if (event.key === " ") {
                event.preventDefault();
                setType(tab.type);
              }
            }}
            onClick={(event) => {
              event.preventDefault();
              setType(tab.type);
            }}
            className={`search-tab-btn flex min-h-11 min-w-0 items-center justify-center gap-1.5 rounded-full px-2.5 text-xs font-bold transition-colors sm:gap-2 sm:px-4 sm:text-sm lg:text-base ${
              type === tab.type
                ? "bg-gradient-to-r from-primary to-brand-deep text-on-primary"
                : "bg-surface-muted text-on-surface hover:bg-surface-tinted"
            }`}
          >
            <Icon
              name={tab.icon}
              className="shrink-0 text-[21px] sm:text-[24px]"
            />
            <ContentText contentKey={tab.key} />
          </a>
        ))}
      </div>

      <div className="w-full rounded-b-[24px] bg-surface p-3 sm:rounded-b-[30px] sm:rounded-tr-[30px] sm:px-5 sm:py-4">
        <Form
          action={serviceRoutes[type]}
          className={`grid grid-cols-1 items-center gap-3 min-[380px]:grid-cols-2 xl:gap-4 ${
            hotel
              ? "xl:grid-cols-[minmax(0,1.45fr)_repeat(3,minmax(0,1fr))_minmax(0,1.25fr)_auto]"
              : type === "transfer"
                ? "xl:grid-cols-[repeat(2,minmax(0,1.3fr))_repeat(3,minmax(0,1fr))_auto]"
                : "xl:grid-cols-[minmax(0,1.6fr)_repeat(2,minmax(0,1fr))_auto]"
          }`}
        >
          <input type="hidden" name="type" value={type} />
          {type === "transfer" ? (
            <>
              <SearchField icon="location_on" label={t.transfers.pickup} wide>
                <SearchInput
                  key="pickup"
                  name="pickup"
                  label={t.transfers.pickup}
                  choices={transferChoices}
                  className={inputClass}
                  placeholder={t.transfers.searchPickup}
                />
              </SearchField>
              <SearchField icon="flag" label={t.transfers.dropoff} wide>
                <SearchInput
                  key="dropoff"
                  name="dropoff"
                  label={t.transfers.dropoff}
                  choices={transferChoices}
                  className={inputClass}
                  placeholder={t.transfers.searchDropoff}
                />
              </SearchField>
            </>
          ) : (
            <SearchField
              icon="location_on"
              label={
                hotel
                  ? t.home.search.destinationHotel
                  : t.home.search.destinationService
              }
              wide
            >
              <SearchInput
                key={type}
                name="q"
                choices={hotel ? hotelChoices : []}
                label={
                  hotel
                    ? t.home.search.destinationHotel
                    : t.home.search.destinationService
                }
                className={inputClass}
                placeholder={
                  locale === "vi"
                    ? attributes?.placeholder
                    : t.home.search.destinationPlaceholder
                }
              />
            </SearchField>
          )}

          <SearchField icon="calendar_today" label={departureLabel}>
            <DateInput
              className={inputClass}
              name="date"
              type="date"
              aria-label={departureLabel}
              min={today}
              value={date}
              required={hotel && Boolean(returnDate)}
              onChange={(event) => {
                const value = event.target.value;
                setDate(value);
                if (!value) setReturnDate("");
                else if (returnDate && returnDate <= value)
                  setReturnDate(nextDate(value));
              }}
            />
          </SearchField>

          {type === "transfer" && (
            <SearchField icon="schedule" label={t.transfers.timeLabel}>
              <input
                className={inputClass}
                type="time"
                name="departureTime"
                aria-label={t.transfers.timeLabel}
              />
            </SearchField>
          )}

          {hotel && (
            <SearchField icon="calendar_today" label={t.home.search.checkOut}>
              <DateInput
                className={inputClass}
                name="returnDate"
                type="date"
                aria-label={t.home.search.checkOut}
                min={date ? nextDate(date) : today}
                value={returnDate}
                required={Boolean(date)}
                onChange={(event) => setReturnDate(event.target.value)}
              />
            </SearchField>
          )}

          {hotel ? (
            <PartyFields wrapper="self-center rounded-xl bg-surface-tinted p-2" />
          ) : (
            <SearchField icon="group" label={t.home.search.guests}>
              <input
                className={inputClass}
                name="guests"
                type="number"
                aria-label={t.home.search.guests}
                min={1}
                max={100}
                defaultValue={2}
                required
              />
            </SearchField>
          )}

          {hotel && (
            <CustomSelect
              name="category"
              defaultValue=""
              ariaLabel={t.home.search.categoryLabel}
              buttonClassName={`${searchFieldClass} cursor-pointer text-sm font-bold`}
              fieldLabel={
                <span className="mb-0.5 block text-xs font-medium">
                  {t.home.search.categoryLabel}
                </span>
              }
              leadingIcon={
                <Icon
                  name="hotel_class"
                  className="shrink-0 text-[25px] text-primary min-[380px]:max-sm:hidden xl:text-[28px]"
                />
              }
              options={[
                { value: "", label: t.home.search.categoryAll },
                { value: "5 sao", label: t.home.search.category5Star },
                { value: "resort", label: t.home.search.categoryResort },
                { value: "4 sao", label: t.home.search.category4Star },
              ]}
            />
          )}

          <SearchSubmit className="flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 text-sm font-bold text-on-primary transition-colors hover:bg-primary-hover min-[380px]:col-span-2 xl:col-span-1">
            {locale === "vi" ? (
              <ContentText contentKey="home.text-058" />
            ) : (
              t.home.search.submit
            )}
          </SearchSubmit>
        </Form>
        {suggestions.length > 0 && (
          <div
            data-home-suggestions
            className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm"
          >
            <span className="text-on-surface-variant">
              <ContentText contentKey="home.text-059" />
            </span>
            {suggestions.map((item) => (
              <Link
                key={item.contentKey}
                href={item.href}
                className="inline-flex min-h-11 items-center font-semibold text-primary hover:underline"
              >
                <ContentText contentKey={item.title} />
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
