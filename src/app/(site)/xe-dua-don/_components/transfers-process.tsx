"use client";
import { transferAnswers } from "@/modules/travel/transfer-faq";
import { Icon } from "@/components/ui/icon";
import { useState } from "react";
import { ContentText, useSiteData, useT } from "@/components/content";
import brand from "@/config/brand.json";
import {
  TransferCallout,
  TransferHeading,
  TransferZaloLink,
} from "./transfers-ui";

type FaqCategory = "all" | "rental" | "airport" | "payment" | "other";

const faqItems = [
  {
    id: 1,
    icon: "flight_land",
    category: "airport" as FaqCategory,
    titleKey: "transfers.text-165",
  },
  {
    id: 2,
    icon: "directions_car",
    category: "airport" as FaqCategory,
    titleKey: "transfers.text-169",
  },
  {
    id: 3,
    icon: "sell",
    category: "payment" as FaqCategory,
    titleKey: "transfers.text-172",
  },
  {
    id: 4,
    icon: "photo_camera",
    category: "rental" as FaqCategory,
    titleKey: "transfers.text-176",
  },
  {
    id: 5,
    icon: "credit_card",
    category: "other" as FaqCategory,
    titleKey: "transfers.text-178",
  },
] as const;

const answers = {
  vi: transferAnswers,
  en: {
    1: "Dispatch shares the vehicle and driver details before the trip. Your driver will contact you to agree on a meeting point.",
    2: "For airport routes in the MAIGO79 quotation, the driver follows the actual landing time. There is no waiting fee.",
    4: "Include stops in your request. Dispatch confirms the route and any extra cost before booking.",
    5: "MAIGO79 accepts cash or VietQR bank transfer after the trip. Dispatch confirms payment arrangements for your booking.",
  },
  zh: {
    1: "出发前，调度会发送车辆和司机信息。司机会与您确认上车地点。",
    2: "MAIGO79 报价单中的机场路线按实际落地时间接机，等候不另收费。",
    4: "请在申请中注明停靠点。调度会提前确认路线和可能产生的额外费用。",
    5: "MAIGO79 接受行程结束后现金或 VietQR 转账。调度会确认具体付款方式。",
  },
  ko: {
    1: "배차 담당자가 출발 전에 차량과 기사 정보를 전달하며 기사가 만날 장소를 확인합니다.",
    2: "MAIGO79 견적서의 공항 노선은 실제 도착 시각을 확인하며 대기 요금이 없습니다.",
    4: "경유지를 요청에 기재하세요. 담당자가 일정과 추가 비용을 미리 확인합니다.",
    5: "MAIGO79는 운행 후 현금 또는 VietQR 계좌이체를 받습니다. 담당자가 결제 방법을 확인합니다.",
  },
  ru: {
    1: "Перед поездкой диспетчер сообщит данные машины и водителя. Водитель согласует место встречи.",
    2: "На аэропортовых маршрутах из прайс-листа MAIGO79 водитель учитывает фактическое время прилёта. Ожидание без доплаты.",
    4: "Укажите остановки в заявке. Диспетчер согласует маршрут и возможную доплату.",
    5: "MAIGO79 принимает наличные или перевод VietQR после поездки. Диспетчер уточнит способ оплаты.",
  },
} as const;

export function TransfersProcess() {
  const t = useT();
  const { locale, content } = useSiteData();
  function answerText(id: 1 | 2 | 4 | 5) {
    const value = content["transfers.answer-" + id]?.value;
    return typeof value === "string" ? value : answers[locale][id];
  }
  const [tab, setTab] = useState<FaqCategory>("all");
  const [openId, setOpenId] = useState<number | null>(1);
  const visible =
    tab === "all" ? faqItems : faqItems.filter((item) => item.category === tab);

  return (
    <section className="transfer-section">
      <div className="site-container">
        <TransferHeading
          eyebrow="transfers.text-163"
          titleKey="transfers.text-164"
          accent={t.transfers.faq.title}
          centered
        >
          <p className="mt-3 text-sm text-on-surface-variant">
            {t.transfers.faq.subtitle.replace("{brand}", brand.name)}
          </p>
        </TransferHeading>
        <div
          className="my-7 flex flex-wrap justify-center gap-3 sm:my-8"
          role="group"
          aria-label={t.transfers.faq.categoryAria}
        >
          {t.transfers.faq.tabs.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={tab === item.id}
              onClick={() => setTab(item.id)}
              className="transfer-pill transfer-pill-white"
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="grid gap-3">
          {visible.map((item) => {
            const expanded = openId === item.id;
            const answer = `transfer-answer-${item.id}`;
            return (
              <div
                key={item.id}
                className={`rounded-[22px] ${expanded ? "" : "bg-surface"}`}
              >
                <h3 className="text-base font-bold sm:text-xl">
                  <button
                    type="button"
                    aria-controls={answer}
                    aria-expanded={expanded}
                    onClick={() => setOpenId(expanded ? null : item.id)}
                    className="flex min-h-[72px] w-full items-center gap-4 rounded-[22px] px-4 py-3 text-left [white-space:normal] sm:px-6"
                  >
                    <Icon
                      name={item.icon}
                      className="shrink-0 transfer-feature-icon text-xl"
                    />
                    <span className="flex-1">
                      <ContentText contentKey={item.titleKey} />
                    </span>
                    <Icon
                      name={expanded ? "expand_less" : "expand_more"}
                      className="shrink-0 text-xl text-primary"
                    />
                  </button>
                </h3>
                <p
                  id={answer}
                  hidden={!expanded}
                  className="pb-5 pl-[72px] pr-5 text-sm leading-relaxed text-on-surface-variant sm:pl-[82px] sm:text-base"
                >
                  {item.id === 3
                    ? [
                        t.transfers.airportTerms,
                        t.transfers.localTerms,
                        t.transfers.intercityTerms,
                      ].map((text, i) => (
                        <span className="block" key={i}>
                          {
                            [
                              t.transfers.routes.airport.tableLabel,
                              t.transfers.routes.local.tableLabel,
                              t.transfers.routes.intercity.tableLabel,
                            ][i]
                          }{" "}
                          · {text} {i < 2 && t.transfers.nightTerms}
                        </span>
                      ))
                    : answerText(item.id as 1 | 2 | 4 | 5)}
                </p>
              </div>
            );
          })}
        </div>

        <TransferCallout
          className="mt-8 sm:px-8"
          title={t.transfers.faq.stillHaveQuestions}
          actions={
            <TransferZaloLink>{t.transfers.faq.zaloConsult}</TransferZaloLink>
          }
        >
          {t.transfers.faq.contactTeamTemplate.replace("{brand}", brand.name)}
        </TransferCallout>
      </div>
    </section>
  );
}
