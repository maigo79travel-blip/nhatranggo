"use client";
import { useSiteData, useT } from "@/components/content";
import { DialogField } from "./dialog-field";
import { CustomSelect } from "@/components/ui/custom-select";
import { intlLocaleFor } from "@/lib/i18n/format";
import { vietnamToday } from "@/modules/travel/search";
import type { TourDeparture } from "@/modules/travel/tour-departure-types";

const requestLabels = {
  vi: {
    pickupArea: "Khu vực đón",
    dropoffArea: "Khu vực trả",
    terminal: "Nhà ga hoặc điểm hẹn (tùy chọn)",
    address: "Số nhà, tên khách sạn hoặc điểm hẹn",
    tour: "Yêu cầu đặt tour",
    combo: "Yêu cầu đặt combo",
    submitCombo: "Gửi yêu cầu đặt combo",
    comboSubmitted:
      "Đã nhận yêu cầu đặt combo. Nhân viên sẽ liên hệ để xác nhận lịch trình và giá.",
    transfer: "Yêu cầu đặt xe đưa đón",
    trip: "Thông tin chuyến đi",
    car: "Chọn loại xe",
    estimate: "Chi phí dự kiến",
    reply: "Nhận phản hồi qua",
    pickup: "Thông tin đón khách",
    hotel: "Đón tại khách sạn",
    meet: "Tự đến điểm hẹn",
    children: "Trong đó có trẻ em",
    swap: "Đảo điểm đón và điểm đến",
    confirmation: "Nhân viên sẽ liên hệ để xác nhận lịch trình và giá.",
    childNote: "Tạm tính theo giá mỗi khách. Nhân viên sẽ xác nhận giá trẻ em.",
    phone: "Điện thoại",
  },
  en: {
    pickupArea: "Pickup area",
    dropoffArea: "Drop-off area",
    terminal: "Terminal or meeting point (optional)",
    address: "Street address, hotel or meeting point",
    tour: "Tour request",
    combo: "Combo request",
    submitCombo: "Send combo request",
    comboSubmitted:
      "We've received your combo request. Our team will contact you to confirm the itinerary and price.",
    transfer: "Transfer request",
    trip: "Trip details",
    car: "Choose a vehicle",
    estimate: "Estimated total",
    reply: "Contact via",
    pickup: "Pickup details",
    hotel: "Hotel pickup",
    meet: "Meet on site",
    children: "Children included",
    swap: "Swap locations",
    confirmation: "Our staff will confirm the schedule and price.",
    childNote:
      "Estimate uses the per-person rate. Child fares will be confirmed.",
    phone: "Phone call",
  },
  ru: {
    pickupArea: "Район подачи",
    dropoffArea: "Район высадки",
    terminal: "Терминал или место встречи (необязательно)",
    address: "Адрес, отель или место встречи",
    tour: "Заявка на тур",
    combo: "Заявка на пакетный тур",
    submitCombo: "Отправить заявку на пакетный тур",
    comboSubmitted:
      "Заявка на пакетный тур получена. Мы свяжемся с вами для подтверждения программы и стоимости.",
    transfer: "Заявка на трансфер",
    trip: "Детали поездки",
    car: "Выбор машины",
    estimate: "Ориентировочно",
    reply: "Способ связи",
    pickup: "Место встречи",
    hotel: "Из отеля",
    meet: "Приеду сам",
    children: "Из них детей",
    swap: "Поменять местами",
    confirmation: "Мы свяжемся с вами для подтверждения времени и цены.",
    childNote: "Расчёт по общей ставке. Детский тариф уточнит сотрудник.",
    phone: "Звонок",
  },
  ko: {
    pickupArea: "출발 지역",
    dropoffArea: "도착 지역",
    terminal: "터미널 또는 만남 장소 (선택)",
    address: "주소, 호텔 또는 만남 장소",
    tour: "투어 예약 요청",
    combo: "패키지 예약 요청",
    submitCombo: "패키지 예약 요청 보내기",
    comboSubmitted:
      "패키지 예약 요청이 접수되었습니다. 담당자가 일정과 요금 확인을 위해 연락드리겠습니다.",
    transfer: "차량 예약 요청",
    trip: "여행 정보",
    car: "차량 선택",
    estimate: "예상 금액",
    reply: "연락 방법",
    pickup: "픽업 정보",
    hotel: "호텔 픽업",
    meet: "직접 이동",
    children: "포함된 어린이",
    swap: "출발지와 도착지 바꾸기",
    confirmation: "직원이 일정과 요금을 확인해 드립니다.",
    childNote: "인당 가격 기준이며 어린이 요금은 별도 확인됩니다.",
    phone: "전화",
  },
  zh: {
    pickupArea: "上车区域",
    dropoffArea: "下车区域",
    terminal: "航站楼或集合点（选填）",
    address: "地址、酒店或集合点",
    tour: "预订行程",
    combo: "套餐预订申请",
    submitCombo: "提交套餐预订申请",
    comboSubmitted:
      "已收到您的套餐预订申请。工作人员将与您联系，确认行程和价格。",
    transfer: "预约接送",
    trip: "行程信息",
    car: "选择车型",
    estimate: "预计费用",
    reply: "联系方式",
    pickup: "接送信息",
    hotel: "酒店接送",
    meet: "自行前往",
    children: "其中儿童",
    swap: "交换地点",
    confirmation: "工作人员将与您联系确认行程和价格。",
    childNote: "按每人价格估算，儿童价格另行确认。",
    phone: "电话",
  },
} as const;
export function useRequestLabels() {
  return requestLabels[useSiteData().locale];
}
export function Counter({
  label,
  name,
  value,
  onChange,
  min = 1,
  max = 100,
  stepMax = max,
}: {
  label: string;
  name?: string;
  value: string;
  onChange: (value: string) => void;
  min?: number;
  max?: number;
  stepMax?: number;
}) {
  const stepButton = (step: -1 | 1) => (
    <button
      type="button"
      className={`h-11 w-11 text-xl text-primary disabled:text-on-surface-variant disabled:opacity-40`}
      aria-label={`${step === 1 ? "+" : "−"} ${label}`}
      disabled={step === 1 ? Number(value) >= stepMax : Number(value) <= min}
      onClick={() =>
        onChange(String(Math.min(stepMax, Math.max(min, Number(value) + step))))
      }
    >
      {step === 1 ? "+" : "−"}
    </button>
  );

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 text-sm font-semibold">
      <span>{label}</span>
      <div className="flex items-center rounded-xl border border-border-default bg-surface text-base">
        {stepButton(-1)}{" "}
        <input
          name={name}
          aria-label={label}
          type="number"
          min={min}
          max={max}
          required
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className="h-11 w-11 rounded-lg bg-transparent text-center [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none"
        />
        {stepButton(1)}
      </div>
    </div>
  );
}

export function TourDate({
  date,
  setDate,
  departures,
  scheduled,
}: {
  date: string;
  setDate: (v: string) => void;
  departures: TourDeparture[];
  scheduled: boolean;
}) {
  const t = useT(),
    { locale } = useSiteData();
  const fmt = new Intl.DateTimeFormat(intlLocaleFor(locale), {
    dateStyle: "medium",
    timeZone: "UTC",
  });
  if (!scheduled)
    return (
      <DialogField
        label={t.tours.departureDate}
        type="date"
        name="date"
        min={vietnamToday()}
        required
        value={date}
        onChange={(e) => setDate(e.target.value)}
      />
    );
  if (!departures.length)
    return (
      <p role="status" className="text-error">
        {t.errors.tourNoOpenDates}
      </p>
    );
  return (
    <div className="min-w-0 text-sm font-medium">
      {t.tours.departureDate}
      <CustomSelect
        name="date"
        ariaLabel={t.tours.departureDate}
        required
        value={departures.some((d) => d.date === date) ? date : ""}
        onChange={setDate}
        placeholder={t.booking.selectDeparture}
        buttonClassName="mt-2 w-full min-h-12 rounded-xl border border-border-default bg-surface p-3 text-base"
        options={departures.map((item) => ({
          value: item.date,
          label:
            fmt.format(new Date(item.date)) +
            (item.remaining_seats !== null
              ? " · " +
                t.booking.tourSeatsLeft.replace(
                  "{count}",
                  String(item.remaining_seats),
                )
              : ""),
        }))}
      />
    </div>
  );
}
