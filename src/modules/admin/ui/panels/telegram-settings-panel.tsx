"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { api, dateLabel } from "../api";
import { Badge } from "../primitives/admin-badge";
import { AdminPageHeading } from "../primitives/admin-page-heading";

type TelegramSettingsState = {
  enabled: boolean;
  botTokenMasked: string;
  hasBotToken: boolean;
  chatId: string;
  threadId: string;
  notifyTransfers: boolean;
  notifyTours: boolean;
  notifyOther: boolean;
  envFallbackActive: boolean;
  updatedAt: string;
  updatedBy: string;
};

export function TelegramSettingsPanel({
  title,
  description,
}: {
  title: string;
  description?: string;
}) {
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [updatedAt, setUpdatedAt] = useState("");
  const formRef = useRef<HTMLFormElement>(null);
  const feedbackRef = useRef<HTMLParagraphElement>(null);
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [savedEnabled, setSavedEnabled] = useState(false);
  const [botToken, setBotToken] = useState("");
  const [clearBotToken, setClearBotToken] = useState(false);
  const [botTokenMasked, setBotTokenMasked] = useState("");
  const [hasBotToken, setHasBotToken] = useState(false);
  const [chatId, setChatId] = useState("");
  const [threadId, setThreadId] = useState("");
  const [notifyTransfers, setNotifyTransfers] = useState(true);
  const [notifyTours, setNotifyTours] = useState(true);
  const [notifyOther, setNotifyOther] = useState(false);
  const [envFallbackActive, setEnvFallbackActive] = useState(false);
  const [updatedBy, setUpdatedBy] = useState("");
  const [feedback, setFeedback] = useState<{
    text: string;
    error?: boolean;
  } | null>(null);

  function applyState(data: TelegramSettingsState) {
    setEnabled(Boolean(data.enabled));
    setSavedEnabled(Boolean(data.enabled));
    setBotTokenMasked(data.botTokenMasked || "");
    setHasBotToken(Boolean(data.hasBotToken));
    setChatId(data.chatId || "");
    setThreadId(data.threadId || "");
    setNotifyTransfers(Boolean(data.notifyTransfers));
    setNotifyTours(Boolean(data.notifyTours));
    setNotifyOther(Boolean(data.notifyOther));
    setEnvFallbackActive(Boolean(data.envFallbackActive));
    setUpdatedBy(data.updatedBy || "");
    setUpdatedAt(data.updatedAt || "");
    setBotToken("");
    setClearBotToken(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setLoadFailed(false);
    void api("telegram", "GET", undefined, controller.signal)
      .then((res: { data: TelegramSettingsState }) => {
        if (!controller.signal.aborted && res.data) applyState(res.data);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          setLoadFailed(true);
          setFeedback({ text: err.message, error: true });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  useEffect(() => {
    if (feedback) feedbackRef.current?.focus();
  }, [feedback]);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
    if (saving || testing || loading || loadFailed) return;
    setSaving(true);
    setFeedback(null);
    try {
      const res = (await api("telegram", "PUT", {
        enabled,
        botToken: botToken.trim() || undefined,
        clearBotToken,
        chatId: chatId.trim(),
        threadId: threadId.trim(),
        notifyTransfers,
        notifyTours,
        notifyOther,
      })) as { data: TelegramSettingsState; message?: string };
      applyState(res.data);
      setFeedback({ text: res.message || "Đã lưu cấu hình Telegram." });
    } catch (err) {
      setFeedback({ text: (err as Error).message, error: true });
    } finally {
      setSaving(false);
    }
  }

  async function handleTest() {
    if (
      saving ||
      testing ||
      loading ||
      loadFailed ||
      !formRef.current?.reportValidity()
    )
      return;
    setTesting(true);
    setFeedback(null);
    try {
      const res = (await api("telegram", "POST", {
        botToken: botToken.trim() || undefined,
        chatId: chatId.trim(),
        threadId: threadId.trim(),
      })) as { message?: string };
      setFeedback({ text: res.message || "Đã gửi tin nhắn thử thành công." });
    } catch (err) {
      setFeedback({ text: (err as Error).message, error: true });
    } finally {
      setTesting(false);
    }
  }

  return (
    <>
      <AdminPageHeading title={title} description={description} />
      <section className="ad-panel p-5 sm:p-6" aria-busy={loading}>
        {feedback && (
          <p
            ref={feedbackRef}
            tabIndex={-1}
            role={feedback.error ? "alert" : "status"}
            className={`ad-module-message mb-4 ${feedback.error ? "text-error" : "text-primary font-semibold"}`}
          >
            {feedback.text}
          </p>
        )}

        {loading ? (
          <p role="status">Đang tải cấu hình Telegram…</p>
        ) : loadFailed ? (
          <button
            type="button"
            className="ad-button"
            onClick={() => {
              setFeedback(null);
              setReloadKey((key) => key + 1);
            }}
          >
            Tải lại cấu hình
          </button>
        ) : (
          <>
            <div className="mb-6 flex flex-wrap items-center gap-3">
              <Badge tone={savedEnabled ? "green" : "neutral"}>
                {savedEnabled ? "Thông báo đang bật" : "Thông báo đang tắt"}
              </Badge>
              <span className="text-sm text-on-surface-variant">
                {hasBotToken ? "Đã có Bot Token" : "Chưa cấu hình bot"}
              </span>
            </div>
            <details className="mb-6 rounded-xl border border-border-subtle p-4">
              <summary className="cursor-pointer font-bold">
                Hướng dẫn kết nối Telegram
              </summary>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm leading-relaxed">
                <li>
                  Mở @BotFather trên Telegram, dùng /newbot để tạo bot và sao
                  chép Bot Token vào ô bên dưới.{" "}
                  <a
                    className="text-primary underline"
                    href="https://core.telegram.org/bots/tutorial"
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Hướng dẫn chính thức
                  </a>
                  .
                </li>
                <li>
                  Thêm bot vào nhóm nhận đơn và cho phép bot gửi tin. Nhập Chat
                  ID của nhóm; với tài khoản cá nhân, mở bot và bấm Start trước.
                  Nhóm/kênh công khai có thể dùng @username.
                </li>
                <li>
                  Chọn loại đơn, lưu cấu hình rồi gửi tin nhắn thử. Chỉ nhập
                  Topic ID khi muốn nhận tin trong một chủ đề của nhóm.
                </li>
              </ol>
            </details>
            <form
              ref={formRef}
              className="ad-editor max-w-2xl"
              onSubmit={handleSave}
            >
              <fieldset className="space-y-4" disabled={saving || testing}>
                <label className="flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={enabled}
                    onChange={(event) => setEnabled(event.target.checked)}
                    disabled={loading || saving}
                  />
                  Bật gửi thông báo Telegram tự động khi có yêu cầu mới
                </label>

                {envFallbackActive && (
                  <p className="ad-form-note">
                    <Icon name="info" />
                    Đang dùng cấu hình ban đầu của hệ thống. Bấm Lưu cấu hình để
                    quản lý toàn bộ tại trang này.
                  </p>
                )}

                <label className="ad-field">
                  Bot Token
                  <input
                    name="botToken"
                    type="password"
                    maxLength={300}
                    required={enabled && !hasBotToken}
                    aria-describedby="telegram-token-help"
                    autoComplete="off"
                    className="ad-input"
                    value={botToken}
                    disabled={loading || saving || clearBotToken}
                    placeholder={
                      hasBotToken
                        ? `Đang lưu: ${botTokenMasked} (để trống nếu giữ nguyên)`
                        : "123456789:AA..."
                    }
                    onChange={(event) => setBotToken(event.target.value)}
                  />
                </label>

                <p
                  id="telegram-token-help"
                  className="text-sm text-on-surface-variant"
                >
                  Token được ẩn sau khi lưu. Để trống để giữ token hiện tại;
                  nhập token mới khi cần thay bot.
                </p>
                {hasBotToken && (
                  <label className="flex items-center gap-2 text-sm text-on-surface-variant">
                    <input
                      type="checkbox"
                      checked={clearBotToken}
                      onChange={(event) =>
                        setClearBotToken(event.target.checked)
                      }
                      disabled={loading || saving}
                    />
                    Xóa Bot Token đã lưu trong cơ sở dữ liệu
                  </label>
                )}

                <label className="ad-field">
                  Chat ID (nhóm nhân viên trực hoặc tài khoản nhận tin)
                  <input
                    name="chatId"
                    type="text"
                    required={enabled}
                    maxLength={120}
                    pattern="-?[1-9][0-9]*|@[A-Za-z][A-Za-z0-9_]{4,31}"
                    autoComplete="off"
                    className="ad-input"
                    value={chatId}
                    disabled={loading || saving}
                    placeholder="-1001234567890 hoặc 123456789"
                    onChange={(event) => setChatId(event.target.value)}
                  />
                </label>

                <label className="ad-field">
                  Thread ID / Topic ID (tùy chọn, dùng cho nhóm Telegram có bật
                  Topic)
                  <input
                    name="threadId"
                    type="text"
                    inputMode="numeric"
                    pattern="[1-9][0-9]*"
                    maxLength={16}
                    autoComplete="off"
                    className="ad-input"
                    value={threadId}
                    disabled={loading || saving}
                    placeholder="Ví dụ: 42 (để trống nếu không dùng Topic)"
                    onChange={(event) => setThreadId(event.target.value)}
                  />
                </label>

                <fieldset className="space-y-2 rounded-xl border border-border-subtle p-4">
                  <legend className="px-1 text-sm font-bold">
                    Loại đơn gửi thông báo
                  </legend>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={notifyTransfers}
                      onChange={(event) =>
                        setNotifyTransfers(event.target.checked)
                      }
                      disabled={loading || saving}
                    />
                    Đặt xe (cả tuyến có giá và tuyến chờ báo giá)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={notifyTours}
                      onChange={(event) => setNotifyTours(event.target.checked)}
                      disabled={loading || saving}
                    />
                    Đặt tour (tour niêm yết và tour theo yêu cầu)
                  </label>
                  <label className="flex items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={notifyOther}
                      onChange={(event) => setNotifyOther(event.target.checked)}
                      disabled={loading || saving}
                    />
                    Khách sạn & Combo
                  </label>
                </fieldset>

                {updatedBy && (
                  <p className="text-xs text-on-surface-variant">
                    Cập nhật lần cuối: {dateLabel(updatedAt, true)} ·{" "}
                    <strong>{updatedBy}</strong>
                  </p>
                )}

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="submit"
                    className="ad-button ad-button-primary"
                    disabled={loading || saving || testing}
                  >
                    <Icon name="check" />
                    {saving ? "Đang lưu…" : "Lưu cấu hình"}
                  </button>
                  <button
                    type="button"
                    className="ad-button"
                    disabled={
                      loading ||
                      saving ||
                      testing ||
                      clearBotToken ||
                      (!botToken.trim() && !hasBotToken) ||
                      !chatId.trim()
                    }
                    onClick={() => void handleTest()}
                  >
                    <Icon name="arrow_forward" />
                    {testing ? "Đang gửi thử…" : "Gửi tin nhắn thử"}
                  </button>
                </div>
                <p className="text-sm text-on-surface-variant">
                  Gửi thử dùng thông tin đang nhập và không tự lưu. Bấm Lưu cấu
                  hình để áp dụng cho các đơn mới.
                </p>
              </fieldset>
            </form>
          </>
        )}
      </section>
    </>
  );
}
