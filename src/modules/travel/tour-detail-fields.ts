export const tourDetailFields = [
  {
    key: "tour-summary",
    label: "Giới thiệu tour",
    hint: "Điểm nổi bật và trải nghiệm của tour.",
    rows: 4,
  },
  {
    key: "tour-duration",
    label: "Thời lượng",
    hint: "Ví dụ: 1 ngày hoặc 3 ngày 2 đêm.",
    rows: 1,
  },
  {
    key: "tour-meeting-point",
    label: "Điểm đón / tập trung",
    hint: "Ghi rõ địa điểm và hướng dẫn đón khách.",
    rows: 2,
  },
  {
    key: "tour-itinerary",
    label: "Lịch trình chi tiết",
    hint: "Mỗi chặng viết một đoạn, cách nhau một dòng trống. Có thể ghi giờ hoặc ngày ở đầu đoạn.",
    rows: 10,
  },
  {
    key: "tour-included",
    label: "Giá bao gồm",
    hint: "Mỗi dịch vụ viết một dòng.",
    rows: 4,
  },
  {
    key: "tour-excluded",
    label: "Giá không bao gồm",
    hint: "Mỗi khoản chi phí viết một dòng.",
    rows: 4,
  },
  {
    key: "tour-policy",
    label: "Lưu ý & chính sách",
    hint: "Điều kiện tham gia, trẻ em, đổi ngày và hủy tour đã được xác nhận.",
    rows: 5,
  },
] as const;
export const tourDetailKeys = new Set<string>(
  tourDetailFields.map(({ key }) => key),
);
export const tourDetailHref = (id: string) =>
  `/tour-hang-ngay/${encodeURIComponent(id)}`;
