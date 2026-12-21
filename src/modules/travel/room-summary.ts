export function roomSummary(description: string) {
  const first = description.split("\n", 1)[0].trim();
  const [area, beds, ...perks] = first.split(/\s*·\s*/);
  if (!/^\d+(?:[.,]\d+)?(?:\s*[-–]\s*\d+(?:[.,]\d+)?)?\s*m[²2]$/i.test(area))
    return { excerpt: first };
  return {
    area: area.replace(/\s*m[²2]$/i, " m²"),
    beds,
    benefit: perks.join(" · "),
  };
}
