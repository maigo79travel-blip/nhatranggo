import { PublicPage } from "@/components/site/public-page";
import { InquiryForm } from "@/modules/support/inquiry-form";
import { getPublicLocale } from "@/lib/catalog";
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
  const copy = inquiryCopy[await getPublicLocale()];
  return (
    <PublicPage title={copy.title} intro={copy.intro}>
      <InquiryForm defaults={defaults} />
    </PublicPage>
  );
}
