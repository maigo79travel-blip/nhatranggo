"use client";
import { createElement, type MouseEvent, type ReactNode } from "react";
import { useCatalog } from "./catalog-context";
import { useProduct } from "@/components/content";

export function shouldOpenCard(event: MouseEvent) {
  if (event.defaultPrevented) return false;
  if (
    typeof window !== "undefined" &&
    window.getSelection()?.toString().trim()
  ) {
    return false;
  }
  const target = event.target as HTMLElement;
  const interactive = target.closest("a,input,select,textarea,label");
  if (interactive) {
    if (
      interactive.tagName === "A" &&
      interactive.getAttribute("href") === "#"
    ) {
      event.preventDefault();
      return true;
    }
    return false;
  }
  return true;
}

export function CatalogCard({
  productId,
  tag,
  children,
  className,
  ...props
}: {
  productId: string;
  tag: string;
  children: ReactNode;
  className?: string;
  [key: string]: unknown;
}) {
  const c = useCatalog();
  const p = useProduct(productId);
  if (!p) return null;

  return createElement(
    tag,
    {
      ...props,
      className: className
        ? `${className} relative cursor-pointer`
        : "relative cursor-pointer",
      "data-product-id": productId,
      onClick: (event: MouseEvent) => {
        if (shouldOpenCard(event)) {
          c.open(p);
        }
      },
    },
    children,
  );
}
