"use client";

import { useId, useState } from "react";
import { normalizeSearch } from "./search";

export type SearchChoice = { label: string; id?: string; area?: string };

export function SearchInput({
  name,
  label,
  choices,
  defaultValue = "",
  defaultChoice,
  placeholder,
  className,
}: {
  name: string;
  label: string;
  choices: SearchChoice[];
  defaultValue?: string;
  defaultChoice?: SearchChoice;
  placeholder?: string;
  className: string;
}) {
  const listId = useId();
  const [text, setText] = useState(defaultValue);
  const [selection, setSelection] = useState(defaultChoice);
  const [open, setOpen] = useState(false);
  const [index, setIndex] = useState(-1);
  const term = normalizeSearch(text);
  const matches = choices.filter((item) =>
    normalizeSearch(item.label).includes(term),
  );
  function choose(item: SearchChoice) {
    setText(item.label);
    setSelection(item);
    setIndex(-1);
    setOpen(false);
  }
  return (
    <span className="relative block min-w-0">
      <input
        name={name}
        type="text"
        className={className}
        value={text}
        role="combobox"
        aria-label={label}
        autoComplete="off"
        maxLength={150}
        aria-expanded={open && !!matches.length}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          open && index >= 0 ? listId + "-" + index : undefined
        }
        placeholder={placeholder}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onChange={(event) => {
          setText(event.target.value);
          setSelection(undefined);
          setIndex(-1);
          setOpen(true);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            setOpen(false);
            setIndex(-1);
          }
          if (open && index >= 0 && event.key === "Enter" && matches[index]) {
            event.preventDefault();
            choose(matches[index]);
          }
          if (
            matches.length &&
            (event.key === "ArrowDown" || event.key === "ArrowUp")
          ) {
            event.preventDefault();
            setOpen(true);
            const next =
              event.key === "ArrowDown"
                ? Math.min(index + 1, matches.length - 1)
                : Math.max(index - 1, 0);
            setIndex(next);
            document
              .getElementById(listId + "-" + next)
              ?.scrollIntoView({ block: "nearest" });
          }
        }}
      />
      {selection?.id && (
        <input type="hidden" name="productId" value={selection.id} />
      )}
      {selection?.area && (
        <input type="hidden" name="area" value={selection.area} />
      )}
      <span
        role="listbox"
        id={listId}
        aria-label={label}
        hidden={!open || !matches.length}
        className="absolute -left-3 right-0 top-full z-40 mt-2 max-h-60 overflow-y-auto overscroll-contain rounded-xl border border-border-subtle bg-surface shadow-lg"
      >
        {matches.map((item, i) => (
          <span
            key={item.id || item.area || item.label}
            id={listId + "-" + i}
            role="option"
            aria-selected={i === index}
            className={`flex min-h-11 cursor-pointer items-center gap-2 px-3 py-2 text-sm text-on-surface hover:bg-surface-muted ${i === index ? "bg-surface-muted" : ""}`}
            onMouseDown={(event) => event.preventDefault()}
            onClick={(event) => {
              event.preventDefault();
              choose(item);
            }}
          >
            <span
              aria-hidden="true"
              className="material-symbols-outlined text-base"
            >
              {item.id ? "hotel" : "location_on"}
            </span>
            {item.label}
          </span>
        ))}
      </span>
    </span>
  );
}
