import { useT } from "@/components/content";
import { areaKeywords, type ArrayFilterKey, type FilterState } from "./hotel-filters";

export function HotelFilterPanel({ filters, areaCounts, onToggle, onReset }: {
  filters: FilterState;
  areaCounts: Record<string, number>;
  onToggle: (key: ArrayFilterKey, id: string) => void;
  onReset: () => void;
}) {
  const t = useT();
  return (
    <fieldset className="grid gap-2">
      <legend className="mb-2 font-bold">{t.hotels.filterGroups.areas}</legend>
      {Object.keys(areaKeywords).map((id) => (
        <label key={id} className="hotel-filter-option">
          <input type="checkbox" checked={filters.areas.includes(id)} onChange={() => onToggle("areas", id)} />
          <span>{t.hotels.areaOptions[id as keyof typeof t.hotels.areaOptions]} ({areaCounts[id] ?? 0})</span>
        </label>
      ))}
      <button className="hotel-button hotel-button-secondary" onClick={onReset} type="button">{t.common.reset}</button>
    </fieldset>
  );
}
