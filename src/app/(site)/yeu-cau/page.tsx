import { PublicPage } from "@/components/site/public-page";
import { InquiryForm } from "@/modules/support/inquiry-form";
import { getPublicLocale } from "@/lib/catalog";
import { getMessages } from "@/lib/i18n";
import { inquiryCopy } from "@/modules/support/inquiry-copy";
export default async function InquiryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const defaults = Object.fromEntries(
    Object.entries(params)
      .filter((e): e is [string, string] => typeof e[1] === "string")
      .map(([k, v]) => [k, v.slice(0, 300)]),
  );
  const locale = await getPublicLocale();
  const copy = inquiryCopy[locale];
  const booking = getMessages(locale).booking;
  const title = defaults.type === "tour" ? booking.tourTitle
    : defaults.type === "transfer" ? booking.transferTitle : copy.title;
  return (
    <PublicPage title={title} intro={copy.intro}>
      <InquiryForm defaults={defaults} />
    </PublicPage>
  );
}
