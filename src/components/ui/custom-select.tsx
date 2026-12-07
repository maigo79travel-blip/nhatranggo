"use client";

import { Icon } from "@/components/ui/icon";
import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from "react";
import { useSiteData } from "@/components/content";

export interface CustomSelectOption {
  value: string;
  label: string;
}

function normalizeText(text: string) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .replace(/đ/g, "d");
}

export function CustomSelect({
  options,
  value,
  defaultValue,
  onChange,
  name,
  id,
  ariaLabel,
  placeholder,
  disabled = false,
  required = false,
  searchable = false,
  searchPlaceholder,
  emptyText,
  fieldLabel,
  leadingIcon,
  className = "",
  buttonClassName = "",
}: {
  options: readonly CustomSelectOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (value: string) => void;
  name?: string;
  id?: string;
  ariaLabel?: string;
  placeholder?: string;
  disabled?: boolean;
  required?: boolean;
  searchable?: boolean;
  searchPlaceholder?: string;
  emptyText?: string;
  fieldLabel?: ReactNode;
  leadingIcon?: ReactNode;
  className?: string;
  buttonClassName?: string;
}) {
  const { messages } = useSiteData();
  const resolvedSearchPlaceholder =
    searchPlaceholder ?? messages?.common.searchPlaceholder ?? "Tìm kiếm...";
  const resolvedEmptyText =
    emptyText ?? messages?.common.emptySelect ?? "Không tìm thấy kết quả";
  const isControlled = value !== undefined;
  const initialValue = defaultValue ?? options[0]?.value ?? "";
  const [internalValue, setInternalValue] = useState(initialValue);
  useEffect(() => {
    if (!isControlled && defaultValue !== undefined) {
      setInternalValue(defaultValue);
    }
  }, [defaultValue, isControlled]);

  const currentValue = isControlled ? value : internalValue;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const generatedId = useId();
  const listboxId = `${id ?? generatedId}-listbox`;

  useEffect(() => {
    if (!open) {
      setQuery("");
      return;
    }
    if (searchable) {
      requestAnimationFrame(() => searchRef.current?.focus());
    }
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, searchable]);

  useLayoutEffect(() => {
    const root = rootRef.current;
    const trigger = triggerRef.current;
    const menu = menuRef.current;
    const list = listRef.current;
    if (!open || !root || !trigger || !menu || !list) return;

    const position = (event?: Event) => {
      if (event?.target instanceof Node && menu.contains(event.target)) return;
      let top = 0;
      let bottom = window.innerHeight;
      for (
        let parent = root.parentElement;
        parent && parent !== document.body;
        parent = parent.parentElement
      ) {
        if (getComputedStyle(parent).overflowY === "visible") continue;
        const edge = parent.getBoundingClientRect().top + parent.clientTop;
        top = Math.max(top, edge);
        bottom = Math.min(bottom, edge + parent.clientHeight);
      }
      const anchor = trigger.getBoundingClientRect();
      const above = anchor.top - top - 8;
      const below = bottom - anchor.bottom - 8;
      const chrome = menu.offsetHeight - list.offsetHeight;
      const desiredHeight = chrome + Math.min(240, list.scrollHeight);
      const opensAbove = below < desiredHeight && above > below;
      menu.dataset.side = opensAbove ? "top" : "bottom";
      const space = (opensAbove ? above : below) - chrome;
      list.style.maxHeight = `${Math.max(0, Math.min(240, Math.floor(space)))}px`;
    };

    position();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
    };
  }, [open]);

  const selected = useMemo(
    () => options.find((option) => option.value === currentValue),
    [options, currentValue],
  );

  const filteredOptions = useMemo(() => {
    if (!searchable || !query.trim()) return options;
    const needle = normalizeText(query.trim());
    return options.filter((option) =>
      normalizeText(option.label).includes(needle),
    );
  }, [options, searchable, query]);

  const selectValue = (next: string) => {
    triggerRef.current?.focus({ preventScroll: true });
    if (!isControlled) setInternalValue(next);
    onChange?.(next);
    setOpen(false);
  };

  function moveOptionFocus(event: ReactKeyboardEvent) {
    if (event.key !== "ArrowDown" && event.key !== "ArrowUp") return;
    event.preventDefault();
    if (!open) {
      setOpen(true);
      return;
    }
    const optionButtons = Array.from(
      listRef.current?.querySelectorAll("button") ?? [],
    );
    if (!optionButtons.length) return;
    const index = optionButtons.findIndex((button) => button === event.target);
    const nextIndex =
      event.key === "ArrowDown"
        ? (index + 1) % optionButtons.length
        : index <= 0
          ? optionButtons.length - 1
          : index - 1;
    optionButtons[nextIndex].focus();
  }

  useEffect(() => {
    const form = rootRef.current?.closest("form");
    if (!form || !name) return;
    const onFormData = (event: FormDataEvent) => {
      event.formData.set(name, currentValue);
    };
    const onReset = () => {
      if (!isControlled) setInternalValue(initialValue);
      setOpen(false);
    };
    form.addEventListener("formdata", onFormData);
    form.addEventListener("reset", onReset);
    return () => {
      form.removeEventListener("formdata", onFormData);
      form.removeEventListener("reset", onReset);
    };
  }, [name, currentValue, initialValue, isControlled]);

  return (
    <div
      ref={rootRef}
      className={`relative min-w-0 ${fieldLabel ? "grid" : ""} ${className}`}
      onKeyDown={moveOptionFocus}
    >
      {required && (
        <input
          tabIndex={-1}
          aria-hidden="true"
          required
          disabled={disabled}
          value={currentValue}
          onChange={() => {}}
          className="pointer-events-none absolute inset-0 h-full min-h-11 w-full rounded-lg opacity-0"
        />
      )}
      <button
        ref={triggerRef}
        id={id}
        type="button"
        disabled={disabled}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listboxId}
        onClick={() => setOpen((prev) => !prev)}
        className={`!flex w-full min-w-0 items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60 ${buttonClassName}`}
      >
        <span className="flex min-w-0 items-center gap-2">
          {leadingIcon}
          <span className="min-w-0">
            {fieldLabel}
            <span className="block truncate">
              {selected?.label ?? placeholder ?? options[0]?.label ?? ""}
            </span>
          </span>
        </span>
        <Icon
          name="expand_more"
          className={`shrink-0 text-[18px] transition-transform duration-150 ${open ? "rotate-180" : ""}`}
        />
      </button>

      {open && (
        <div
          ref={menuRef}
          data-select-menu=""
          className="absolute left-0 top-full z-50 mt-2 w-full rounded-2xl border border-brand-light bg-surface p-1.5 shadow-floating data-[side=top]:bottom-full data-[side=top]:top-auto data-[side=top]:mb-2 data-[side=top]:mt-0"
        >
          {searchable && (
            <div className="mb-1.5 flex items-center gap-2 rounded-xl border border-border-subtle bg-surface-muted px-2.5 py-1.5">
              <Icon
                name="search"
                className="text-[16px] text-on-surface-variant"
              />
              <input
                ref={searchRef}
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onClick={(event) => event.stopPropagation()}
                placeholder={resolvedSearchPlaceholder}
                aria-label={resolvedSearchPlaceholder}
                className="w-full min-w-0 bg-transparent text-sm text-on-surface placeholder:text-on-surface-variant focus:outline-none"
              />
            </div>
          )}
          <ul
            ref={listRef}
            id={listboxId}
            role="listbox"
            aria-label={ariaLabel}
            className="max-h-60 overflow-y-auto"
          >
            {filteredOptions.length === 0 ? (
              <li className="px-3 py-2 text-sm text-on-surface-variant">
                {resolvedEmptyText}
              </li>
            ) : (
              filteredOptions.map((option) => {
                const active = option.value === currentValue;
                return (
                  <li key={option.value} role="option" aria-selected={active}>
                    <button
                      type="button"
                      onClick={() => selectValue(option.value)}
                      className={`flex w-full items-center justify-between gap-3 rounded-xl px-3 py-2 text-left text-sm transition-colors ${
                        active
                          ? "bg-surface-brand font-bold text-primary"
                          : "font-medium text-on-surface hover:bg-surface-muted"
                      }`}
                    >
                      <span className="min-w-0 [overflow-wrap:anywhere]">
                        {option.label}
                      </span>
                      {active && (
                        <Icon
                          name="check"
                          className="shrink-0 text-[16px] text-primary"
                        />
                      )}
                    </button>
                  </li>
                );
              })
            )}
          </ul>
        </div>
      )}
    </div>
  );
}
