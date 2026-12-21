import { Icon } from "@/components/ui/icon";
export function AmenityIcon({ text }: { text: string }) {
  const paths: [RegExp, string][] = [
    [
      /điều hòa|air condition/i,
      "M4 4h16q2 0 2 2v7H2V6q0-2 2-2ZM5 10h14M7 16q2 2 0 4m5-4q2 2 0 5m5-5q2 2 0 4",
    ],
    [/tv|tivi/i, "M2 4h20v13H2zM8 20h8M12 17v3"],
    [
      /minibar|tủ lạnh/i,
      "M4 2h16v20H4zM4 9h16M7 5v1m0 6v3M14 12v2l-1 1v4h4v-4l-1-1v-2z",
    ],
    [
      /sấy tóc|hair dryer/i,
      "M7 4l14 2v7L7 15a5.5 5.5 0 1 1 0-11ZM7 15l2 7h4l-2-7M17 6v7M7 8a1.5 1.5 0 1 0 .1 0",
    ],
    [
      /két|safe/i,
      "M3 4h18v16H3zM6 7h12v10H6zM12 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0m3-1v2",
    ],
    [
      /vòi sen|shower/i,
      "M4 11a8 7 0 0 1 16 0M2 11h20M12 4V2M6 15v1m6-1v1m6-1v1M9 19v2m6-2v2",
    ],
    [
      /hồ bơi|bể bơi|pool|泳池|수영|бассейн/i,
      "M5 16V5a2 2 0 0 1 4 0m3 11V5a2 2 0 0 1 4 0M5 9h7m-7 4h7M2 17q2-2 5 0t5 0 5 0 5 0M2 21q2-2 5 0t5 0 5 0 5 0",
    ],
    [
      /wi-?fi|internet|무선/i,
      "M2 8q10-9 20 0M5 12q7-7 14 0M8 16q4-4 8 0M12 20h.1",
    ],
    [
      /sáng|buffet|ăn|breakfast|meal|餐|조식|завтрак/i,
      "M3 8h14v5a6 6 0 0 1-6 6H9a6 6 0 0 1-6-6ZM17 9h2a3 3 0 0 1 0 6h-2M2 22h18M7 5V2m4 3V2m4 3V2",
    ],
    [
      /biển|vịnh|beach|bay|sea|海|바다|мор/i,
      "M2 10a10 8 0 0 1 20 0ZM7 10q5-16 10 0M12 10v8M2 20q2-2 5 0t5 0 5 0 5 0",
    ],
    [
      /gym|fitness|thể hình|健身|피트니스|тренаж/i,
      "M2 10v4m20-4v4M5 6v12m14-12v12M8 4v16M16 4v16M8 12h8",
    ],
    [
      /spa|massage/i,
      "M12 21Q2 19 2 9q9 1 10 12Q22 19 22 9q-9 1-10 12ZM8 11q0-5 4-9 4 4 4 9",
    ],
  ];
  const path = paths.find(([pattern]) => pattern.test(text))?.[1];
  if (!path)
    return (
      <Icon
        name={
          /đón|shuttle|pickup/i.test(text)
            ? "airport_shuttle"
            : /trung tâm|đối diện/i.test(text)
              ? "location_on"
              : "check_circle"
        }
        size={34}
        className="text-primary"
      />
    );
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      width="34"
      height="34"
      stroke="currentColor"
      fill="none"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="text-primary"
    >
      <path d={path} />
    </svg>
  );
}
