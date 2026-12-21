export const tourDetailFields = [
  {
    key: "tour-child-price",
    label: "Giá một trẻ em (VND)",
    hint: "Chỉ nhập số khi có đơn giá trẻ em cố định cho mọi ngày đi. Nhập 0 nếu miễn phí. Để trống khi cần xác nhận.",
    rows: 1,
  },
  {
    key: "tour-review-source",
    label: "Nguồn và số lượt đánh giá",
    hint: "Ghi số lượt và nguồn công khai đã kiểm chứng. Điểm combo chỉ hiển thị khi có nguồn.",
    rows: 1,
  },
  {
    key: "tour-gallery",
    label: "Ảnh lịch trình",
    hint: "Mỗi dòng một đường dẫn ảnh theo thứ tự các chặng. Dùng dấu - để bỏ qua một chặng.",
    rows: 5,
  },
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
