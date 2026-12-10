import assert from "node:assert/strict";
import test from "node:test";
import {
  escapeTelegramHtml,
  formatTelegramBookingMessage,
  maskBotToken,
  telegramMessageParts,
} from "../../src/modules/notifications/telegram-format.ts";

test("maskBotToken obscures middle characters without exposing secret", () => {
  assert.equal(maskBotToken(""), "");
  assert.equal(maskBotToken("short"), "***");
  assert.equal(
    maskBotToken("123456789:AAHsecretTokenXYZ1234"),
    "123456789:AA***1234",
  );
  assert.equal(maskBotToken("123456789:AA***1234").includes("secret"), false);
});

test("escapeTelegramHtml escapes HTML special characters", () => {
  assert.equal(
    escapeTelegramHtml('<script>alert("a & b")</script>'),
    '&lt;script&gt;alert("a &amp; b")&lt;/script&gt;',
  );
});

test("Telegram sends long trip details in order without losing notes or splitting HTML", () => {
  const lines = ["<b>Yêu cầu</b>", escapeTelegramHtml("&".repeat(2000)), "Điểm đón".repeat(75), "Ghi chú " + "A".repeat(1900)];
  const parts = telegramMessageParts(lines.join("\n"));
  assert.equal(parts.length, 2);
  assert.equal(parts.join("\n"), lines.join("\n"));
  assert.equal(parts[1], lines.at(-1));
});

test("formatTelegramBookingMessage formats transfer booking with addresses, round-trip, night surcharge and driving distance", () => {
  const text = formatTelegramBookingMessage({
    kind: "transfer",
    source: "booking",
    requestId: "11111111-1111-4111-8111-111111111111",
    customerName: "Nguyen <Van> A",
    phone: "0901234567",
    serviceTitle: "Sân bay Cam Ranh → Bắc Nha Trang · Xe 7 chỗ",
    vehicle: "Xe 7 chỗ",
    routeLabel: "Sân bay Cam Ranh → Bắc Nha Trang (P. Bắc Nha Trang)",
    pickupAddress: "Ga quốc nội Cam Ranh",
    distanceKm: 39.8,
    dropoffAddress: "12 Phạm Văn Đồng, P. Bắc Nha Trang",
    departureDate: "2026-12-20",
    departureTime: "22:00",
    returnDate: "2026-12-22",
    returnTime: "10:00",
    flightNumber: "VN1340",
    guests: 4,
    bags: 3,
    referencePrice: 850000,
    nightSurcharge: 50000,
    notes: "Cần ghế trẻ em",
    createdAt: "2026-12-09T10:00:00Z",
    appUrl: "https://nhatranggo.vercel.app",
  });

  assert.match(text, /ĐẶT XE MỚI/);
  assert.match(text, /Nguyen &lt;Van&gt; A/);
  assert.match(text, /Ga quốc nội Cam Ranh/);
  assert.match(text, /12 Phạm Văn Đồng, P\. Bắc Nha Trang/);
  assert.match(text, /Chiều về:.*2026-12-22 · 10:00/);
  assert.match(text, /Hình thức:.*Khứ hồi/);
  assert.match(text, /850\.000đ/);
  assert.match(text, /phụ thu đêm 50\.000đ/);
  assert.match(text, /\/admin\/dat-cho/);
  assert.match(text, /Quãng đường ước tính.*39,8 km/);
});

test("formatTelegramBookingMessage formats tour inquiry without price", () => {
  const text = formatTelegramBookingMessage({
    kind: "tour",
    source: "inquiry",
    requestId: "22222222-2222-4222-8222-222222222222",
    customerName: "Tran Thi B",
    phone: "0912345678",
    serviceTitle: "Đặt tour theo yêu cầu",
    departureDate: "2026-12-25",
    guests: 6,
    referencePrice: null,
    notes: "Tour riêng 3 đảo",
    appUrl: "https://nhatranggo.vercel.app",
  });

  assert.match(text, /ĐẶT TOUR MỚI/);
  assert.match(text, /Cần nhân viên liên hệ báo giá cuối cùng/);
  assert.match(text, /\/admin\/yeu-cau-bao-gia/);
});
