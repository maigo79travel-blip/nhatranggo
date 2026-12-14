"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Icon } from "@/components/ui/icon";
import { api } from "../api";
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
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [enabled, setEnabled] = useState(false);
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
  const [feedback, setFeedback] = useState<{ text: string; error?: boolean } | null>(null);

  function applyState(data: TelegramSettingsState) {
    setEnabled(Boolean(data.enabled));
    setBotTokenMasked(data.botTokenMasked || "");
    setHasBotToken(Boolean(data.hasBotToken));
    setChatId(data.chatId || "");
    setThreadId(data.threadId || "");
    setNotifyTransfers(Boolean(data.notifyTransfers));
    setNotifyTours(Boolean(data.notifyTours));
    setNotifyOther(Boolean(data.notifyOther));
    setEnvFallbackActive(Boolean(data.envFallbackActive));
    setUpdatedBy(data.updatedBy || "");
    setBotToken("");
    setClearBotToken(false);
  }

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    void api("telegram", "GET", undefined, controller.signal)
      .then((res: { data: TelegramSettingsState }) => {
        if (!controller.signal.aborted && res.data) applyState(res.data);
      })
      .catch((err: Error) => {
        if (!controller.signal.aborted) {
          setFeedback({ text: err.message, error: true });
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  async function handleSave(event: FormEvent) {
    event.preventDefault();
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
    setTesting(true);
    setFeedback(null);
    try {
      const res = (await api("telegram", "POST", {
        botToken: botToken.trim() || undefined,
        chatId: chatId.trim() || undefined,
        threadId: threadId.trim() || undefined,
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
            role={feedback.error ? "alert" : "status"}
            className={`ad-module-message mb-4 ${feedback.error ? "text-error" : "text-primary font-semibold"}`}
          >
            {feedback.text}
          </p>
        )}

        <form className="ad-editor space-y-4 max-w-2xl" onSubmit={handleSave}>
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
              Đang dùng giá trị dự phòng từ biến môi trường (.env) cho trường chưa lưu trong cơ sở dữ liệu.
            </p>
          )}

          <label className="ad-field">
            Bot Token
            <input
              name="botToken"
              type="password"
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

          {hasBotToken && (
            <label className="flex items-center gap-2 text-sm text-on-surface-variant">
              <input
                type="checkbox"
                checked={clearBotToken}
                onChange={(event) => setClearBotToken(event.target.checked)}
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
              className="ad-input"
              value={chatId}
              disabled={loading || saving}
              placeholder="-1001234567890 hoặc 123456789"
              onChange={(event) => setChatId(event.target.value)}
            />
          </label>

          <label className="ad-field">
            Thread ID / Topic ID (tùy chọn, dùng cho nhóm Telegram có bật Topic)
            <input
              name="threadId"
              type="text"
              className="ad-input"
              value={threadId}
              disabled={loading || saving}
              placeholder="Ví dụ: 42 (để trống nếu không dùng Topic)"
              onChange={(event) => setThreadId(event.target.value)}
            />
          </label>

          <fieldset className="space-y-2 rounded-xl border border-border-subtle p-4">
            <legend className="px-1 text-sm font-bold">Loại đơn gửi thông báo</legend>
            <label className="flex items-center gap-2 text-sm">
              <input
                type="checkbox"
                checked={notifyTransfers}
                onChange={(event) => setNotifyTransfers(event.target.checked)}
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
              Cập nhật lần cuối bởi: <strong>{updatedBy}</strong>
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
              disabled={loading || saving || testing}
              onClick={() => void handleTest()}
            >
              <Icon name="arrow_forward" />
              {testing ? "Đang gửi thử…" : "Gửi tin nhắn thử"}
            </button>
          </div>
        </form>
      </section>
    </>
  );
}
