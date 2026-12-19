import { useSiteData } from "@/components/content";
import { buildInfo } from "@/config/build-info";

const labels = {
  vi: "Phiên bản",
  en: "Version",
  ko: "버전",
  zh: "版本",
  ru: "Версия",
};
const environmentNames: Record<string, string> = {
  production: "Production",
  preview: "Preview",
  local: "Local",
  "self-hosted": "Self-hosted",
  unknown: "Unknown",
};

export function BuildVersion() {
  const { locale } = useSiteData();
  return (
    <span
      data-build-version={buildInfo.version}
      data-build-commit={buildInfo.commit}
      data-build-environment={buildInfo.environment}
      title={`Commit: ${buildInfo.commit}`}
      className="text-xs leading-5 text-on-surface-variant [overflow-wrap:anywhere]"
    >
      {labels[locale]} {buildInfo.version} ·{" "}
      {environmentNames[buildInfo.environment] || "Unknown"} ·{" "}
      <span className="font-mono">
        {buildInfo.commit === "unknown"
          ? "unknown"
          : buildInfo.commit.slice(0, 7)}
      </span>
    </span>
  );
}
