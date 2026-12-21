import { z } from "zod";
const bookingTime = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
export const bookingSchema = z.object({
  productId: z.string().min(1).max(100),
  name: z.string().trim().min(2, "Vui lòng nhập họ tên").max(120),
  phone: z
    .string()
    .trim()
    .regex(/^(\+84|0)[0-9]{9,10}$/, "Số điện thoại không hợp lệ"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .refine((value) => {
      const date = new Date(value + "T00:00:00+07:00");
      return (
        !Number.isNaN(date.getTime()) &&
        date.toLocaleDateString("sv-SE", { timeZone: "Asia/Ho_Chi_Minh" }) ===
          value &&
        value >=
          new Date().toLocaleDateString("sv-SE", {
            timeZone: "Asia/Ho_Chi_Minh",
          })
      );
    }, "Ngày đi phải từ hôm nay"),
  returnDate: z.iso.date().optional(),
  departureTime: bookingTime.optional(),
  returnTime: bookingTime.optional(),
  pickupAddress: z.string().trim().min(1).max(300).optional(),
  dropoffAddress: z.string().trim().min(1).max(300).optional(),
  distanceKm: z
    .union([z.number(), z.string().regex(/^\d+(?:\.\d+)?$/)])
    .transform(Number)
    .pipe(z.number().min(0).max(10000))
    .optional(),
  bags: z.coerce.number().int().min(0).max(100).optional(),
  flightNumber: z
    .string()
    .trim()
    .max(30)
    .regex(/^[A-Za-z0-9 -]*$/)
    .optional(),
  roomCount: z.coerce.number().int().min(1).max(100).optional(),
  roomId: z.uuid().optional(),
  guests: z.coerce.number().int().min(1).max(100),
  notes: z.string().trim().max(2000).default(""),
});
