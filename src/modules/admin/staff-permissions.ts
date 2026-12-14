export const staffSections = {
  hotel: "Khách sạn và loại phòng",
  tour: "Tour và lịch khởi hành",
  combo: "Combo",
  transfers: "Tuyến xe và bảng giá",
  destinations: "Điểm đến",
  bookings: "Đặt chỗ và xuất danh sách đơn",
  inquiries: "Yêu cầu báo giá",
  customers: "Khách hàng",
  partners: "Đối tác và tài xế",
  requests: "Yêu cầu Fast-track",
  contacts: "Liên hệ và hỗ trợ",
  articles: "Bài viết và chuyên mục",
  pages: "Trang thông tin và chính sách",
  content: "Nội dung và cấu hình website",
  translations: "Bản dịch website",
} as const;

export type StaffSection = keyof typeof staffSections;
export const staffSectionKeys = Object.keys(staffSections) as StaffSection[];
