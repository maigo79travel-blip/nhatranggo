# Rà soát trải nghiệm đặt dịch vụ

Ngày kiểm tra 21/12/2026. Đã chạy bản build local, Chrome qua Playwright và PostgreSQL thử nghiệm riêng. Các yêu cầu thử không được gửi vào cơ sở dữ liệu vận hành.

## Kết quả kiểm tra

| Hành trình | Quan sát sau khi sửa |
| --- | --- |
| Trang chủ → tìm khách sạn | Đã thử 3 khách, 2 phòng, 1 trẻ 5 tuổi. Danh sách và liên kết chi tiết giữ ngày đến, ngày đi, số khách, phòng và tuổi. Trên điện thoại có thể mở rộng danh sách khách sạn và tour. |
| The Empyrean | Với 3 khách, Family hướng biển xuất hiện đầu tiên. Với 4 khách, trang gợi ý chọn 2 phòng khi còn đủ chỗ. Giá minh họa 2 phòng Deluxe × 2 đêm × 1.091.000đ là 4.364.000đ. |
| Tồn phòng | Hai yêu cầu đồng thời, mỗi yêu cầu 2 phòng khi còn 2 phòng. Chỉ một yêu cầu thành công. Ngày trả phòng không chiếm đêm tiếp theo. |
| Tour và combo | Combo thử với 2 người lớn × 700.000đ và 1 trẻ × 300.000đ cho tổng 1.700.000đ. Cả đơn có giá và yêu cầu báo giá đều giữ đúng loại dịch vụ và thông tin bổ sung. |
| Đặt xe | 6 khách chuyển sang xe 16 chỗ, khóa xe 4 và 7 chỗ. Gợi ý xe rộng hơn khi nhiều hành lý. |
| Lưu và chia sẻ | Trang /yeu-thich hiển thị mục đã lưu và tối đa 12 dịch vụ vừa xem trên cùng trình duyệt. Có thể bỏ lưu và xóa lịch sử. |
| Quản trị | Báo cáo 30 ngày lấy số đơn đang xác nhận thành công hoặc hoàn tất chia cho tất cả đơn tạo trong kỳ. Không tính phiếu báo giá, không đo lượt truy cập. |
| Hiển thị | Đã kiểm tra 320–1440 px tùy hành trình. Trang combo và form không tràn ngang ở 320, 390, 768 và 1280 px. Các trang chi tiết khách sạn, tour và combo có URL chuẩn và thông tin xem trước khi chia sẻ. |

## Cấu hình và giới hạn

- Mỗi đơn phòng đặt nhiều phòng cùng hạng. Chọn ít nhất một người lớn mỗi phòng. Trẻ em được tính vào sức chứa. Giá và tồn phòng The Empyrean vẫn là dữ liệu minh họa.
- Trong admin, chọn thành phần combo để bật trường sân bay hoặc hạng phòng. Chế độ tự động đọc mục Giá bao gồm. Đơn giá trẻ em cố định chỉ phù hợp khi nhà cung cấp có cùng mức giá cho mọi ngày. Nếu để trống, hệ thống tạm tính giá người lớn và thông báo cần xác nhận.
- Chỉ nhập nhận xét được phép công khai và có nguồn. Điểm combo cần có nguồn đánh giá để hiển thị. Chưa có dữ liệu thật để bổ sung nhận xét, giá, phụ thu và chính sách còn thiếu.
- Số vali là căn cứ gợi ý, không phải cam kết về dung tích cốp. Điều hành cần xác nhận kích thước hành lý. Yêu cầu xe khi đặt phòng được gửi kèm ghi chú để nhân viên tư vấn, không tự tạo đơn xe.
- Bản nháp giữ trong bộ nhớ khi đóng và mở lại cùng form với cùng thông số trên trang. Đổi dịch vụ, đổi thông số hoặc tải lại trang có thể xóa bản nháp. Không ghi họ tên và điện thoại vào bộ nhớ lưu trữ của trình duyệt.
- Trước khi triển khai ở môi trường khác, áp dụng migration 103 và 104 bằng quy trình migration của dự án. Đặt APP_URL theo tên miền thực tế. Chưa triển khai production hoặc đo hiệu năng trên mạng thực.

## Kiểm thử hồi quy

Các bộ kiểm thử trong tests/e2e gồm booking-reliability, party-booking, admin-catalog, home, tour-details, product-details, transfers-design, inquiries và public-ux. Chạy trên máy chủ local với database dùng riêng cho kiểm thử vì các bài này tạo dữ liệu và thay đổi cấu hình thông báo.
