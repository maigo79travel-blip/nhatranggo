export const amenityIcons = {
  check: "Tiện nghi khác",
  wifi: "WiFi",
  pool: "Hồ bơi",
  food: "Ăn uống",
  beach: "Bãi biển",
  gym: "Phòng gym",
  spa: "Spa",
  car: "Đưa đón",
  kids: "Trẻ em",
  ac: "Điều hòa",
  tv: "TV",
  fridge: "Tủ lạnh",
  safe: "Két an toàn",
  dryer: "Máy sấy tóc",
  shower: "Vòi sen",
} as const;
export type Amenity = {
  id: string;
  title: string;
  icon: string;
  position: number;
};
export function amenityLabels(items: Amenity[] = [], extra: string[] = []) {
  const values = [...items.map((item) => item.title), ...extra];
  const seen = new Set<string>();
  return values.filter((value) => {
    const key = value.trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
