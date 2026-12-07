"use client";

import { MessageCircle, Sprout, X } from "lucide-react";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { useT } from "./LangProvider";

type Msg = { role: "user" | "assistant"; content: string; offline?: boolean };

const STORE_KEY = "hijaulab-chat";
const MAX_HISTORY = 12; // messages sent to the server (the API accepts up to 12)

/** Floating "Tanya HijauLab" assistant (bilingual). Conversation lives in this tab only. */
export function ChatWidget() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  // Restore this tab's conversation (sessionStorage: cleared when the tab closes).
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(STORE_KEY);
      // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time restore from storage
      if (saved) setMessages(JSON.parse(saved) as Msg[]);
    } catch {
      /* ignore */
    }
  }, []);
  useEffect(() => {
    try {
      sessionStorage.setItem(STORE_KEY, JSON.stringify(messages.slice(-30)));
    } catch {
      /* ignore */
    }
    listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  async function send(text: string) {
    const content = text.trim();
    if (!content || busy) return;
    const next: Msg[] = [...messages, { role: "user", content }];
    setMessages(next);
    setInput("");
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next.slice(-MAX_HISTORY).map(({ role, content }) => ({ role, content })) }),
      });
      const body = (await res.json()) as { reply?: string; offline?: boolean; error?: string };
      if (!res.ok || !body.reply) setError(body.error ?? t("common.error"));
      else setMessages((m) => [...m, { role: "assistant", content: body.reply!, offline: body.offline }]);
    } catch {
      setError(t("common.error"));
    } finally {
      setBusy(false);
    }
  }

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    void send(input);
  }

  return (
    <div className="print:hidden">
      {open && (
        <section
          role="dialog"
          aria-modal="false"
          aria-labelledby="chat-title"
          className="fixed bottom-[calc(9.5rem+env(safe-area-inset-bottom))] right-3 z-40 flex h-[min(34rem,calc(100svh-12rem))] w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-line-strong bg-surface shadow-2xl shadow-emerald-950/15 lg:bottom-24 lg:right-6"
        >
          <header className="flex items-start gap-3 border-b border-line bg-gradient-to-r from-brand-light to-transparent px-4 py-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-brand text-on-brand" aria-hidden="true"><Sprout className="h-5 w-5" /></span>
            <div className="min-w-0 flex-1">
              <h2 id="chat-title" className="font-black tracking-tight">{t("chat.title")}</h2>
              <p className="text-xs text-muted">{t("chat.sub")}</p>
            </div>
            {messages.length > 0 && (
              <button type="button" onClick={() => setMessages([])} className="rounded-full px-2 py-1 text-xs text-muted hover:bg-surface-2 hover:text-ink">
                {t("chat.clear")}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setOpen(false);
                buttonRef.current?.focus();
              }}
              aria-label={t("chat.close")}
              className="rounded-full px-2 py-1 text-lg leading-none text-muted hover:bg-surface-2 hover:text-ink"
            >
              ×
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-4 py-4" aria-live="polite">
            <Bubble role="assistant">{t("chat.hello")}</Bubble>
            {messages.length === 0 && (
              <div className="flex flex-wrap gap-2 pt-1">
                {(["chat.s1", "chat.s2", "chat.s3"] as const).map((k) => (
                  <button key={k} type="button" onClick={() => void send(t(k))} className="rounded-full border border-brand/40 px-3 py-1.5 text-left text-xs text-brand hover:bg-brand-light">
                    {t(k)}
                  </button>
                ))}
              </div>
            )}
            {messages.map((m, i) => (
              <Bubble key={i} role={m.role} offlineLabel={m.offline ? t("chat.offline") : undefined}>
                {m.content}
              </Bubble>
            ))}
            {busy && (
              <p className="flex items-center gap-2 text-xs text-muted">
                <span className="inline-flex gap-1" aria-hidden="true">
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.3s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand [animation-delay:-0.15s]" />
                  <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-brand" />
                </span>
                {t("chat.thinking")}
              </p>
            )}
            {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
          </div>

          <form onSubmit={onSubmit} className="border-t border-line p-3">
            <div className="flex items-end gap-2">
              <label htmlFor="chat-input" className="sr-only">{t("chat.placeholder")}</label>
              <textarea
                id="chat-input"
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={1500}
                placeholder={t("chat.placeholder")}
                className="input max-h-28 min-h-10 flex-1 resize-none rounded-2xl"
              />
              <button type="submit" disabled={busy || !input.trim()} className="btn-primary h-10 px-4">
                {t("chat.send")}
              </button>
            </div>
            <p className="mt-2 text-[10px] text-muted">{t("chat.disclaimer")}</p>
          </form>
        </section>
      )}

      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-label={t("chat.open")}
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-3 z-40 flex h-14 items-center gap-2 rounded-full bg-brand pl-4 pr-5 font-bold text-on-brand shadow-xl shadow-emerald-900/25 transition hover:bg-brand-dark lg:bottom-6 lg:right-6"
      >
        {open ? <X className="h-5 w-5" aria-hidden="true" /> : <MessageCircle className="h-5 w-5" aria-hidden="true" />}
        <span className="hidden sm:inline">{t("chat.open")}</span>
      </button>
    </div>
  );
}

function Bubble({ role, children, offlineLabel }: { role: Msg["role"]; children: React.ReactNode; offlineLabel?: string }) {
  const mine = role === "user";
  return (
    <div className={`flex ${mine ? "justify-end" : "justify-start"}`}>
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          mine ? "rounded-br-md bg-brand text-on-brand" : "rounded-bl-md border border-line bg-surface-2 text-ink"
        }`}
      >
        {offlineLabel && <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wide text-amber-700">{offlineLabel}</span>}
        {typeof children === "string" && !mine ? <RichText text={children} /> : children}
      </div>
    </div>
  );
}

/** Inline **bold**; strips stray single-asterisk emphasis. React nodes only, never raw HTML. */
function Inline({ text }: { text: string }) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return (
    <>
      {parts.map((p, i) =>
        p.startsWith("**") && p.endsWith("**") && p.length > 4 ? (
          <strong key={i} className="font-semibold">{p.slice(2, -2)}</strong>
        ) : (
          <span key={i}>{p.replace(/(^|\s)\*([^*\s][^*]*?)\*(?=\s|[.,!?)]|$)/g, "$1$2")}</span>
        ),
      )}
    </>
  );
}

/** Minimal formatting for assistant replies: paragraphs and "-", "*" or "•" bullet lists. */
function RichText({ text }: { text: string }) {
  const blocks: { list: boolean; lines: string[] }[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) {
      blocks.push({ list: false, lines: [] });
      continue;
    }
    const bullet = /^([-*•]|\d+[.)])\s+/.exec(line);
    const last = blocks[blocks.length - 1];
    if (bullet) {
      const item = line.slice(bullet[0].length);
      if (last?.list) last.lines.push(item);
      else blocks.push({ list: true, lines: [item] });
    } else if (last && !last.list && last.lines.length) last.lines.push(line);
    else blocks.push({ list: false, lines: [line] });
  }
  return (
    <div className="space-y-2">
      {blocks
        .filter((b) => b.lines.length)
        .map((b, i) =>
          b.list ? (
            <ul key={i} className="list-disc space-y-1 pl-4">
              {b.lines.map((l, j) => <li key={j}><Inline text={l} /></li>)}
            </ul>
          ) : (
            <p key={i}><Inline text={b.lines.join(" ")} /></p>
          ),
        )}
    </div>
  );
}
