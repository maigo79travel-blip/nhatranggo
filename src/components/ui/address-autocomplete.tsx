"use client";

import { useEffect, useId, useRef, useState } from "react";
import { Icon } from "@/components/ui/icon";

import type {
  Coordinates,
  PlaceSuggestion,
} from "@/modules/travel/road-distance";

export function AddressAutocomplete({
  label,
  name,
  value,
  onValueChange,
  placeholder,
  required,
  compact = false,
  maxLength = 300,
}: {
  label: string;
  name: string;
  value: string;
  onValueChange: (value: string, point?: Coordinates) => void;
  placeholder?: string;
  required?: boolean;
  compact?: boolean;
  maxLength?: number;
}) {
  const listId = useId();
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  const skipNextFetchRef = useRef(false);

  useEffect(() => {
    const trimmed = value.trim();
    if (skipNextFetchRef.current) {
      skipNextFetchRef.current = false;
      return;
    }
    if (trimmed.length < 2) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/places?${new URLSearchParams({ q: trimmed })}`,
          { signal: controller.signal },
        );
        if (!response.ok || controller.signal.aborted) return;
        const body = (await response.json()) as { places?: PlaceSuggestion[] };
        if (!controller.signal.aborted) {
          setSuggestions(Array.isArray(body.places) ? body.places : []);
          setActiveIndex(-1);
        }
      } catch {
        if (!controller.signal.aborted) {
          setSuggestions([]);
        }
      }
    }, 300);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  function chooseSuggestion(item: PlaceSuggestion) {
    skipNextFetchRef.current = value !== item.label.slice(0, maxLength);
    onValueChange(item.label.slice(0, maxLength), item.coordinates);
    setSuggestions([]);
    setActiveIndex(-1);
    setOpen(false);
  }

  return (
    <div className="relative block text-body-sm">
      <label className="block">
        <span className={compact ? "sr-only" : undefined}>{label}</span>
        {required && !compact && (
          <span aria-hidden="true" className="ml-1 text-error">
            *
          </span>
        )}
        {compact && required && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-2 text-error"
          >
            *
          </span>
        )}
        <input
          aria-label={label}
          name={name}
          type="text"
          value={value}
          required={required}
          maxLength={maxLength}
          placeholder={placeholder}
          autoComplete="off"
          role="combobox"
          aria-expanded={open && suggestions.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          aria-activedescendant={
            open && activeIndex >= 0 ? `${listId}-${activeIndex}` : undefined
          }
          className={
            compact
              ? "block min-h-12 w-full min-w-0 rounded-xl bg-surface pl-3 pr-5 py-2 text-base text-on-surface"
              : "mt-2 block min-h-12 w-full min-w-0 rounded-xl border border-border-default bg-surface px-3 py-2.5 text-base text-on-surface focus:border-primary"
          }
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
          onChange={(event) => {
            setSuggestions([]);
            setActiveIndex(-1);
            onValueChange(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setOpen(false);
              setActiveIndex(-1);
              return;
            }
            if (!suggestions.length) return;
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((prev) =>
                Math.min(prev + 1, suggestions.length - 1),
              );
              return;
            }
            if (event.key === "ArrowUp") {
              event.preventDefault();
              setOpen(true);
              setActiveIndex((prev) => Math.max(prev - 1, 0));
              return;
            }
            if (
              event.key === "Enter" &&
              open &&
              activeIndex >= 0 &&
              suggestions[activeIndex]
            ) {
              event.preventDefault();
              chooseSuggestion(suggestions[activeIndex]);
            }
          }}
        />
      </label>
      {open && suggestions.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          aria-label={label}
          className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-surface shadow-lg"
        >
          {suggestions.map((item, idx) => (
            <li
              key={`${item.label}-${idx}`}
              id={`${listId}-${idx}`}
              role="option"
              aria-selected={idx === activeIndex}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => chooseSuggestion(item)}
              className={`flex min-h-11 cursor-pointer items-start gap-2 px-3 py-2 text-xs text-on-surface hover:bg-surface-muted ${
                idx === activeIndex ? "bg-surface-muted" : ""
              }`}
            >
              <Icon
                name="location_on"
                className="mt-0.5 shrink-0 text-base text-primary"
              />
              <span className="min-w-0 flex-1 break-words">{item.label}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
