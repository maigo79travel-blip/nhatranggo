import { Icon } from "@/components/ui/icon";
import type { ReactNode } from "react";

export function PublicEmptyState({
  children,
  heading = "Chưa tìm thấy kết quả",
}: {
  children: ReactNode;
  heading?: string;
}) {
  return (
    <div className="public-empty-state">
      <Icon name="search_off" className="text-primary text-4xl" />
      <h2 className="font-bold text-lg">{heading}</h2>
      <p className="text-on-surface-variant">{children}</p>
    </div>
  );
}
