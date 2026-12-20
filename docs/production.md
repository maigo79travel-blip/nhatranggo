# Chạy NhaTrangGo trên production

Dự án có bản build Next.js standalone, Docker chạy bằng user không phải root, health check, migration có lịch sử, kiểm tra đầu vào API và CI. Kiểm thử local không thay thế việc xác nhận domain, HTTPS, database và khôi phục backup trên hạ tầng thực tế.

## Cấu hình

- Node.js 22 trở lên và PostgreSQL 17.
- `DATABASE_URL`: database riêng của môi trường đích; tài khoản và mật khẩu do người vận hành cấp. Không dùng thông tin database phát triển cho production.
- `APP_URL`: origin HTTPS chính thức, không thêm đường dẫn. HTTP chỉ được chấp nhận cho localhost để kiểm thử. Giá trị này quyết định kiểm tra Origin và thuộc tính Secure của cookie, kể cả khi Next.js chạy sau reverse proxy HTTP nội bộ.
- `TRUST_PROXY=true` chỉ khi ingress/reverse proxy ghi đè `X-Forwarded-For` bằng IP thực; không công khai cổng Node.js trực tiếp trong cấu hình này. Khi tắt, giới hạn yêu cầu dùng một nhóm chung cho kết nối trực tiếp; phù hợp local và cần cấu hình proxy trước khi phục vụ nhiều khách.
- `PORT` đổi cổng của `npm start`; mặc định 3001. `APP_HOST` mặc định `127.0.0.1`. Docker dùng cổng 3001 nội bộ và Compose chỉ publish trên loopback.

`npm start` kiểm tra cấu hình trước khi khởi động. Tên thương hiệu nằm tại `src/config/brand.json`, bảng màu tại `src/theme/colors.json`, thông tin 6 kênh liên hệ tại CMS `site.contact`. Chỉ hiển thị email khi đã cấu hình địa chỉ thực.

## Nâng cấp bản đã có dữ liệu

1. Tạo backup database và xác nhận có thể khôi phục trên database thử nghiệm.
2. Cấp cấu hình môi trường và chạy `npm ci`.
3. Chạy `npm run db:migrate`; không chạy seed để thay thế dữ liệu vận hành.
4. Chạy `npm run build`, sau đó `npm start` dưới process supervisor.
5. Kiểm tra `/api/health`, đăng nhập, gửi yêu cầu thử, tra cứu và 6 kênh liên hệ qua domain HTTPS thực tế.

`db/007_request_limits.sql` thêm bộ đếm yêu cầu dùng chung giữa các process. `db/008_nhatranggo_identity.sql` đổi nhận diện mặc định sang placeholder thương hiệu và đưa các kênh Maigo vào `site.contact`; kiểm tra lại các tài khoản liên hệ này trước khi đưa website mới lên domain chính thức.

## Docker

```sh
docker compose --env-file /path/to/production.env -f compose.production.yml build
docker compose --env-file /path/to/production.env -f compose.production.yml run --rm web node scripts/database.mjs migrate
docker compose --env-file /path/to/production.env -f compose.production.yml up -d
docker compose --env-file /path/to/production.env -f compose.production.yml ps
```

Database phải truy cập được từ container; `localhost` trong container là chính container. Lần khởi tạo mới có thể chạy `node scripts/database.mjs seed` và `node scripts/setup-admin.mjs` bằng cùng cấu hình môi trường trước khi phục vụ người dùng. Đặt `ADMIN_USERNAME` và `ADMIN_INITIAL_PASSWORD` qua secret một lần khi tạo tài khoản; script không ghi đè tài khoản đã có.

Docker không copy `.env`, `.local`, tài khoản admin hay kết quả kiểm thử vào image. Migration là bước triển khai riêng, không tự chạy đồng thời từ từng instance web.

Reverse proxy cần TLS và giới hạn request body (ví dụ 1 MB). Với Nginx, cấu hình upstream nội bộ theo mẫu sau trong virtual host đã cấu hình certificate:

```nginx
location / {
    proxy_pass http://127.0.0.1:3001;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $remote_addr;
    proxy_set_header X-Forwarded-Proto $scheme;
    client_max_body_size 1m;
    proxy_read_timeout 60s;
}
```

## Xác minh và vận hành

`/api/health` trả 200 khi database truy cập được, 503 khi không truy cập được; không trả chi tiết kết nối. HTTP API và admin được đặt `Cache-Control: private, no-store`. Lỗi API chung trả thông báo an toàn; mã lỗi hạ tầng được ghi log mà không ghi payload khách hàng.

Bộ đếm đăng nhập và gửi yêu cầu lưu tại PostgreSQL, không mất khi restart ứng dụng và không tách riêng theo từng instance. API trả 429 kèm `Retry-After` khi vượt hạn mức. Dữ liệu quá lớn trả 413, JSON không hợp lệ trả 400. Ranh giới quyền CRUD vẫn được kiểm tra tại server.

Workflow `.github/workflows/check.yml` chạy typecheck, build và các bộ e2e trên PostgreSQL thử nghiệm. Test có ghi dữ liệu, chỉ chạy trên database phát triển hoặc CI. `test:production` kiểm tra header, JSON, giới hạn đăng nhập giữa hai client, nhận diện và các nút nổi; không gửi tin nhắn đến các tài khoản liên hệ.

Backup, retention, cảnh báo uptime, thu thập log và thao tác rollback do người vận hành cấu hình. Khi rollback, dùng image trước và database/schema tương thích; không tự chạy SQL xóa dữ liệu để hoàn tác migration. Chưa có thanh toán online, tồn kho trực tiếp, email/SMS tự động hoặc kho upload ảnh.

## Vận hành yêu cầu đặt dịch vụ qua Zalo

- Kiểm tra liên kết Zalo trong `site.contact` trước khi mở bán. Dùng dạng `https://zalo.me/<số-điện-thoại>`. Khách bấm nút để sao chép thông tin và mở Zalo, sau đó tự dán và gửi. Chỉ bấm liên kết sẽ không tạo bản ghi hay gửi Telegram.
- Khi khách gửi form, hệ thống lưu yêu cầu chờ xử lý. Khách có thể gửi mã qua Zalo để nhân viên đối chiếu và xác nhận. Website không tự chốt đơn hoặc thu tiền. Số tiền đã thu và chi phí đối tác chỉ phục vụ sổ nội bộ.
- Với phòng có số lượng giới hạn, nhập số phòng cùng hạng trong admin. Để trống khi phải hỏi nhà cung cấp. Nhập 0 khi đóng bán. Đơn chưa hủy, kể cả đơn đang chờ, chiếm một phòng từ ngày nhận tới trước ngày trả. Hủy yêu cầu hết hiệu lực để trả phòng về kho.
- Trong cấu hình Telegram của admin, kiểm tra đúng nhóm nhận và từng loại dịch vụ. Tắt Telegram sẽ bỏ qua thông báo. Thiết lập biến máy chủ `CRON_SECRET` bằng chuỗi ngẫu nhiên riêng cho production. Vercel gọi `/api/cron/notifications` lúc 01:15 UTC mỗi ngày để xử lý tối đa 5 lượt. Yêu cầu mới cũng kích hoạt xử lý hàng đợi. Không ghi token vào Git.
- Mỗi thông báo thử tối đa sáu lần. Nếu dashboard báo gửi thất bại, kiểm tra cấu hình và đối chiếu yêu cầu trong admin. Sau khi khắc phục, người vận hành có thể đưa từng thông báo trở lại hàng đợi bằng câu SQL tham số hóa bên dưới. Xác minh nhóm chưa nhận trước khi chạy vì Telegram có thể đã nhận tin trong lúc kết nối bị gián đoạn.

```sql
UPDATE notification_jobs
SET attempts = 0, next_attempt = now()
WHERE source = $1 AND request_id = $2 AND attempts >= 6;
```

## Xác thực quản trị hai bước

Tùy chọn này áp dụng theo UUID của từng tài khoản. Dùng một bí mật ngẫu nhiên riêng 20 byte mã hóa Base32, gồm 32 ký tự in hoa không có dấu đệm, cho từng người. Cài ứng dụng xác thực TOTP với 6 chữ số, chu kỳ 30 giây và SHA-1. Lưu bí mật trong kho bí mật của tổ chức, đăng ký trên thiết bị của đúng chủ tài khoản và cấu hình `ADMIN_TOTP_SECRETS` ở môi trường server dưới dạng JSON như `{"<uuid>":"<base32>"}`. Không dùng giá trị ví dụ làm khóa thật.

Kiểm tra bằng tài khoản thử trước khi áp dụng cho chủ website. Tài khoản không có UUID trong cấu hình tiếp tục dùng mật khẩu. Khi đổi hoặc mất thiết bị, xác minh danh tính qua kênh quản trị độc lập, thay bí mật của đúng UUID, triển khai lại và thu hồi các phiên của tài khoản. Dùng nút **Đăng xuất trên mọi thiết bị** trong Tài khoản cá nhân khi còn truy cập được. Không xóa cấu hình của tất cả nhân viên để khôi phục một tài khoản.

## Xác nhận sau triển khai

1. Sao lưu database và kiểm tra khả năng khôi phục. Bản này dùng các migration 099–101. Với Vercel Production, giữ lệnh build trong `vercel.json` và dùng `DIRECT_URL` của cùng database với `DATABASE_URL`. Preview cần database thử nghiệm đã migrate riêng.
2. Xác nhận `APP_URL` là domain chính thức. Chạy `npm run check:release -- https://nhatranggo.vercel.app <SHA-của-commit-đã-deploy>`. Lệnh chỉ đọc, kiểm tra commit, tình trạng migration, sitemap, bốn trang danh sách/trang chủ và một chi tiết mỗi loại khách sạn, tour, combo.
3. Khi thiếu trang chi tiết trong sitemap, kiểm tra trạng thái xuất bản và xác minh nguồn cung trong admin. Database chỉ seed chưa chắc có tour hoặc combo được duyệt. Không đưa dữ liệu phòng thử nghiệm lên production hay tự xác minh giá để qua kiểm thử.
