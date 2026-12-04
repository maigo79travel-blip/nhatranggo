"use client";
import type { ReactNode } from "react";
export function PriceStack({
  children,
  className = "",
}: {
  productId: string;
  children: ReactNode;
  className?: string;
}) {
  return <div className={`price-stack ${className}`}>{children}</div>;
}
