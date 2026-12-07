import { cloneElement, type ComponentProps, type ReactElement } from "react";
import { CustomSelect } from "@/components/ui/custom-select";
import { Icon, type IconName } from "@/components/ui/icon";

export function FilterField({
  label,
  icon,
  children,
  className = "",
}: {
  label: string;
  icon: IconName;
  children: ReactElement<{ "aria-label"?: string }>;
  className?: string;
}) {
  return (
    <label className={`catalog-filter-field ${className}`}>
      <Icon name={icon} className="catalog-filter-icon" />
      <span className="catalog-filter-body">
        <span className="catalog-filter-label">{label}</span>
        {cloneElement(children, { "aria-label": label })}
      </span>
    </label>
  );
}

export function FilterSelect({
  label,
  icon,
  ...props
}: Omit<
  ComponentProps<typeof CustomSelect>,
  "ariaLabel" | "leadingIcon" | "fieldLabel" | "buttonClassName"
> & {
  label: string;
  icon: IconName;
}) {
  return (
    <CustomSelect
      {...props}
      ariaLabel={label}
      leadingIcon={<Icon name={icon} className="catalog-filter-icon" />}
      fieldLabel={<span className="catalog-filter-label">{label}</span>}
      buttonClassName="catalog-filter-field cursor-pointer text-left font-medium"
    />
  );
}
