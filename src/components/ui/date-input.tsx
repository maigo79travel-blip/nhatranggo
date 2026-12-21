"use client";
import { useState, type InputHTMLAttributes } from "react";
import { useSiteData } from "@/components/content";
export function DateInput(props: InputHTMLAttributes<HTMLInputElement>) {
  const { locale } = useSiteData();
  const [day, setDay] = useState(String(props.defaultValue ?? ""));
  const value = String(props.value ?? day);
  if (locale !== "vi") return <input {...props} />;
  return (
    <span className="local-date relative block w-full min-w-0">
      <input
        {...props}
        onChange={(event) => {
          setDay(event.currentTarget.value);
          props.onChange?.(event);
        }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-0 flex items-center whitespace-nowrap"
      >
        {value ? value.split("-").reverse().join("/") : "dd/mm/yyyy"}
      </span>
    </span>
  );
}
