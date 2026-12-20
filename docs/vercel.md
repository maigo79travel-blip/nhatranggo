# Deploy NhaTrangGo lên Vercel và Supabase

Repository đã có `vercel.json` chọn Next.js, Node.js 22 được pin trong `package.json`, build command `node scripts/vercel-build.mjs` và function region `icn1` (Seoul). Điều chỉnh region nếu chuyển database sang khu vực khác.

## Supabase

Lấy hai URI tại **Connect**:

- Transaction pooler, cổng 6543 → `DATABASE_URL` dùng bởi website.
- Session pooler, cổng 5432 → `DIRECT_URL` dùng bởi migration, seed và tạo admin.

Các script ưu tiên `DIRECT_URL`, sau đó mới dùng `DATABASE_URL`. Đây là điều cần thiết vì migration dùng advisory lock theo phiên. Không chạy migration qua transaction pooler.

Kết nối đến hostname Supabase dùng CA công khai tại `db/supabase-ca.json`, được tải từ nguồn chính thức `https://supabase-downloads.s3-ap-southeast-1.amazonaws.com/prod/ssl/prod-ca-2021.crt`. Adapter dùng chung `db/connection.mjs` kiểm tra chuỗi chứng chỉ và hostname; không dùng `rejectUnauthorized: false`. CA hiện hết hạn ngày 26/04/2031 và cần được thay khi nhà cung cấp đổi CA.

Tạo file local `.env.supabase` (được Git bỏ qua):

```dotenv
DATABASE_URL="<transaction-pooler-URI>"
DIRECT_URL="<session-pooler-URI>"
NODE_ENV=production
ADMIN_USERNAME=admin
ADMIN_INITIAL_PASSWORD="<mật-khẩu-admin-riêng-tối-thiểu-12-ký-tự>"
```

Trên database mới, chạy lần lượt:

```sh
node --env-file=.env.supabase scripts/database.mjs migrate
node --env-file=.env.supabase scripts/database.mjs seed
node --env-file=.env.supabase scripts/setup-admin.mjs
```

Nếu đã có dữ liệu, chỉ chạy migration, không khởi tạo lại dữ liệu để thay thế database vận hành. Chạy migration trước khi deploy phiên bản dùng các cột mới. Các migration 013–014 bổ sung nhóm tuyến, trạng thái mức giá và chỉ mục đọc danh mục. Bản hiện tại cần chạy qua migration 020 để tra cứu sức chứa và lưu thông tin chuyến xe khứ hồi. API sức khỏe kiểm tra mốc schema này trước khi báo sẵn sàng. Migration 009 bật RLS và thu hồi quyền trực tiếp của `anon`/`authenticated` trên các bảng ứng dụng. Website dùng kết nối server với tài khoản sở hữu bảng; không dùng Supabase Data API hay Supabase Auth.

## Vercel

1. Import repository GitHub `maigo79travel-blip/nhatranggo`, nhánh `main`.
2. Framework Next.js, Root Directory `./`, Install/Build/Output để theo cấu hình repository.
   Install Command là `npm ci --include=dev`, bảo đảm Tailwind, Autoprefixer và TypeScript vẫn được cài khi môi trường đặt `NODE_ENV=production` hoặc `NPM_CONFIG_OMIT=dev`. Các gói này cần trong lúc build. Nếu đã ghi đè Install Command trên dashboard, dùng cùng lệnh này.
3. Thêm biến môi trường **Production**: `DATABASE_URL` là URI transaction pooler (6543), `DIRECT_URL` là URI session pooler (5432) hoặc kết nối trực tiếp. Đánh dấu các giá trị này là Sensitive. Không dùng tiền tố `NEXT_PUBLIC_`. Bật tự cung cấp System Environment Variables để có `VERCEL_ENV`. Nếu dashboard có ghi đè Build Command, bỏ ghi đè hoặc dùng `node scripts/vercel-build.mjs`.
4. `APP_URL` là URL HTTPS chính thức khi đã có domain; nếu chưa đặt, server tự lấy production URL từ Vercel. Preview chấp nhận deployment URL và branch URL do Vercel cung cấp. Vercel tự bật cookie Secure và sử dụng IP do proxy Vercel cung cấp; self-host vẫn dùng cấu hình `TRUST_PROXY` riêng.
5. Deploy và kiểm tra `/api/health`, trang chủ, `/khach-san`, đăng nhập `/admin` và một yêu cầu đặt chỗ được phép thử nghiệm.

Chỉ dùng database riêng cho Preview/Development. Các test e2e trong repository có ghi dữ liệu, không chạy toàn bộ các test đó trên database production.

Trên Vercel, build bỏ qua đóng gói standalone; local/Docker vẫn giữ standalone và `npm start`. Pool runtime trên Vercel được giới hạn 3 kết nối mỗi instance và gắn `attachDatabasePool` để thu hồi kết nối idle khi function tạm nghỉ. Vercel không chạy `npm start` hay `prestart`; môi trường triển khai phải được cấu hình tại dashboard.

Tài liệu đối chiếu: [Supabase connections](https://supabase.com/docs/guides/database/connecting-to-postgres), [Vercel pool lifecycle](https://vercel.com/docs/functions/functions-api-reference/vercel-functions-package#attachdatabasepool), [Vercel system variables](https://vercel.com/docs/environment-variables/system-environment-variables).

## Tự migrate khi merge vào main

Merge/push vào production branch `main` kích hoạt Vercel: build ứng dụng → chạy `scripts/database.mjs migrate` qua `DIRECT_URL` → hoàn tất deploy. Thiếu `DIRECT_URL`, dùng transaction pooler, build lỗi hoặc migration lỗi sẽ chặn deployment mới. Không tự chạy seed hoặc tạo/reset tài khoản admin.

`VERCEL_ENV=production` quyết định có chạy migration; Preview/Development chỉ build. CI vẫn migrate database kiểm thử riêng, không kết nối Supabase production. Không cấu hình `VERCEL_ENV` thủ công cho Preview.

Runner dùng advisory lock theo phiên để tuần tự hóa migration đồng thời. Mỗi file chạy trong transaction; `schema_migrations` ghi nhận file đã áp dụng nên redeploy không chạy lại. Nếu file thứ hai lỗi, file thứ nhất đã commit vẫn được giữ; sửa lỗi rồi redeploy sẽ tiếp tục phần còn thiếu. Không sửa nội dung migration đã áp dụng, hãy thêm file SQL mới.

Migration tự động chỉ phù hợp với thay đổi tương thích code đang chạy (thêm bảng/cột, backfill có điều kiện). Xóa/đổi tên cột cần triển khai nhiều bước. Giữ backup trước thay đổi dữ liệu lớn; rollback code không tự rollback database. Luồng này không chờ workflow GitHub hoàn tất: bật branch protection yêu cầu CI thành công trước khi merge vào main.

## Cấu hình thông báo Telegram trong Admin

Đăng nhập tài khoản Quản trị viên (`super_admin`), vào **Cài đặt → Thông báo Telegram** (`/admin/cai-dat/telegram`). Nhập Bot Token, Chat ID, Topic ID nếu cần; bật loại đơn muốn nhận (xe, tour, khách sạn/combo), bật thông báo tự động và lưu. Nút gửi thử dùng thông tin đang nhập, không tự lưu.

Token không được trả nguyên vẹn qua API hoặc điền lại vào input. Để trống ô token để giữ nguyên, nhập token mới để thay bot; muốn xóa thì tắt thông báo và chọn xóa token. Xóa Topic ID sẽ gửi vào cuộc trò chuyện chính. Cấu hình lưu ở bảng `notification_settings` có sẵn, không cần migration mới, không cần sửa biến môi trường hoặc redeploy sau mỗi lần thay đổi.

Các biến TELEGRAM_* chỉ hỗ trợ chuyển tiếp cấu hình cũ. Lần lưu đầu sẽ giữ token dự phòng nếu vẫn đang dùng; sau khi admin chủ động xóa và lưu, giá trị môi trường không tự bật token/topic trở lại. Chỉ super_admin được xem hoặc sửa; gửi thử giới hạn 5 lần/phút cho mỗi tài khoản.

Kiểm thử `test:telegram-settings` chỉ chạy với `TEST_DISPOSABLE_DB=1` trên database riêng, dùng token giả và chặn gửi tin thử ở lớp trình duyệt; không dùng database hoặc bot production.

## Nhận biết phiên bản đang chạy

Cuối footer hiển thị phiên bản từ `package.json`, môi trường và 7 ký tự đầu của commit. `/api/version` trả về cùng ba thông tin, không cần kết nối database và không cache. Khi build trên Vercel, mã commit lấy từ `VERCEL_GIT_COMMIT_SHA`; local lấy từ Git HEAD. Bật System Environment Variables trong Vercel để nhận đúng thông tin này. Thay đổi cấu hình cần build lại.

Footer dùng email trong CMS trước, nếu chưa nhập thì dùng `lienhe@nhatranggo.vn` từ `src/config/brand.json`. Các trang thông tin chỉ hiện khi đã xuất bản; khi chưa có trang nào, cột giới thiệu dùng các đường dẫn liên hệ, blog và tra cứu đang hoạt động. Thay đổi footer và phiên bản không cần migration hoặc seed database.
