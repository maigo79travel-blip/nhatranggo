# Bàn giao cho người trực NhaTrangGo

## Trước khi mở cho khách

1. Chụp lại bảng giá xe theo từng chiều và loại xe từ cơ sở dữ liệu sẽ triển khai. Sao lưu dữ liệu, chạy migration rồi so lại giá. Chạy migration trước khi chuyển lưu lượng sang phiên bản mới.
2. Trong **Bảng giá xe**, đối chiếu giá đang thu với giá nhận MAIGO79 ngày 19/11/2026. Xe 16 chỗ tuyến trung tâm Nha Trang đi Đà Lạt và chiều ngược lại đang niêm yết 2.200.000đ so với giá nhận 2.500.000đ. Tuy Hòa chiều đi đang niêm yết 2.000.000đ so với giá nhận 2.500.000đ. Điều hành cần quyết định cách xử lý những yêu cầu này. Tuyến sân bay ↔ Bãi Dài chưa có báo giá tương ứng.
3. Trong **Khách sạn**, **Tour** và **Combo**, xác minh đối tác có thể cung cấp trước khi duyệt hiển thị. Kiểm tra từng loại phòng và lịch khởi hành. Chỉ duyệt giá khi có mức bán và điều kiện thật. Khi giá thay đổi, rà lại nguồn trước khi duyệt. Có thể tiếp nhận yêu cầu theo khu vực khi danh mục chưa được duyệt.
4. Dùng số thử trên staging để gửi yêu cầu phòng và chuyến xe ngoài danh mục. Người trực mở **Yêu cầu báo giá**, gọi lại hoặc dùng kênh khách đã liên hệ, nhập người phụ trách, tổng giá và xác nhận khả năng cung cấp. Với chuyến có bảng giá, xử lý trong **Đặt chỗ**. Kiểm tra lại bằng mã yêu cầu và số điện thoại.

## Kiểm chứng với khách thật

Cho khách thử trên điện thoại ba việc: tìm một khách sạn biết tên, hỏi phòng trong khu vực và đặt xe đến một địa chỉ tự nhập. Ghi nơi khách dừng lại, dữ liệu phải nhập lại và thông tin người trực còn thiếu. Khi cần hỏi lại, đánh dấu trên yêu cầu trong admin.

Tổng hợp câu hỏi Zalo/Facebook theo **loại dịch vụ, nhu cầu, thông tin còn thiếu, kết quả xử lý**. Bỏ tên, số điện thoại, địa chỉ cá nhân và mã đơn trước khi chia sẻ. Đọc số lượt tìm trống cùng số yêu cầu đã nhận trên trang Tổng quan. Chỉ ưu tiên tìm quanh bán kính 1 km khi ghi nhận nhu cầu thực và có tọa độ đã kiểm tra.
