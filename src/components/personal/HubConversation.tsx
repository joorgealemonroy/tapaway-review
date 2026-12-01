import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, MoreHorizontal, Send, ShieldCheck } from "lucide-react";
import { requestProfileReview, ReviewRequestError } from "@/lib/profileReviewClient";
interface Conversation { success: true; brandName: string; closed: boolean; reviewContact?: boolean; notifications: boolean; smsSuppressed: boolean; consentVersion: number; consentText: string; messages: { id: string; direction: "inbound" | "outbound"; body: string; created_at: string; status: string }[]; }
type Action = "send_message" | "message_preferences" | "close_conversation";

export function ConversationHeader({ brandName, onBack, busy, children }: {
  brandName?: string; onBack: () => void; busy: boolean; children?: ReactNode;
}) {
  return <header className="flex items-center gap-2 border-b border-gray-100 pb-3">
    <button type="button" onClick={onBack} disabled={busy} aria-label="Back to reviews"
      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-gray-50 text-gray-700 hover:bg-gray-100">
      <ArrowLeft className="h-5 w-5" aria-hidden="true" />
    </button>
    <div className="min-w-0 flex-1">
      <h2 className="text-lg font-bold leading-snug">My messages</h2>
      <p className="break-words text-sm leading-snug text-gray-600">{brandName || "Private conversation"}</p>
    </div>
    {children}
  </header>;
}

export default function HubConversation({ profileId, token, hubOnly, brandName, onBack, onChangeNumber, onExpired }: {
  profileId: string; token: string; hubOnly: boolean; brandName?: string;
  onBack: (conversation?: Conversation) => void; onChangeNumber: () => void; onExpired: () => void;
}) {
  const id = useId();
  const [draft, setDraft] = useState("");
  const [pendingAction, setPendingAction] = useState<Action | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [optionsOpen, setOptionsOpen] = useState(false);
  const list = useRef<HTMLDivElement>(null);
  const followLatest = useRef(true);
  const lock = useRef(false);
  const attempt = useRef<{ id: string; body: string } | null>(null);
  const busy = pendingAction !== null;
  const length = Array.from(draft.trim()).length;
  const query = useQuery({ queryKey: ["hub-conversation", profileId, token], staleTime: 0, refetchInterval: 10_000, retry: false,
    queryFn: async () => {
      const result = await requestProfileReview<Conversation>({ action: "conversation", profileId, token });
      if (result.success !== true || !Array.isArray(result.messages)) throw new Error("Your conversation couldn’t load.");
      return result;
    } });
  const conversation = query.data;
  const newestId = conversation?.messages[conversation.messages.length - 1]?.id;
  useEffect(() => {
    if (list.current && followLatest.current) list.current.scrollTop = list.current.scrollHeight;
  }, [newestId]);
  useEffect(() => { if (query.error instanceof ReviewRequestError && query.error.code === "SESSION_EXPIRED") onExpired(); }, [query.error, onExpired]);
  const act = async (action: Action, notify = conversation?.notifications === true) => {
    if (lock.current || !conversation) return;
    lock.current = true; setPendingAction(action); setError(null);
    const message = draft.trim();
    try {
      if (action === "send_message" && (!message || Array.from(message).length > 600)) throw new Error("Enter a message of 1 to 600 characters.");
      if (action === "send_message" && (!attempt.current || attempt.current.body !== message)) attempt.current = { id: crypto.randomUUID(), body: message };
      const result = await requestProfileReview<Conversation>({ action, profileId, token, requestId: action === "send_message" ? attempt.current!.id : crypto.randomUUID(),
        ...(action === "send_message" ? { message } : {}), notificationConsent: !hubOnly && notify, notificationVersion: hubOnly ? 3 : 2 });
      if (!result.success || !Array.isArray(result.messages)) throw new Error("We couldn’t confirm that change. Please refresh and try again.");
      if (action === "send_message") { setDraft(""); attempt.current = null; followLatest.current = true; }
      await query.refetch();
    } catch (problem) {
      if (problem instanceof ReviewRequestError && problem.code === "SESSION_EXPIRED") onExpired();
      else setError(problem instanceof Error ? problem.message : "Please try again.");
    } finally { lock.current = false; setPendingAction(null); }
  };
  return <section aria-label="Private conversation" className="min-w-0 space-y-3 text-gray-900">
    <ConversationHeader brandName={conversation?.brandName || brandName} busy={busy} onBack={() => onBack(conversation)}>
      <button type="button" aria-label="Conversation options" title="Conversation options"
        aria-expanded={optionsOpen} aria-controls={`${id}-options`} onClick={() => setOptionsOpen(value => !value)}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-gray-700 hover:bg-gray-100 ${optionsOpen ? "bg-gray-100" : ""}`}>
        <MoreHorizontal className="h-5 w-5" aria-hidden="true" />
      </button>
    </ConversationHeader>

    {optionsOpen && <div id={`${id}-options`} className="space-y-2 rounded-xl bg-gray-50 px-3 py-2 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-x-3">
        <span className="inline-flex items-center gap-1.5 font-medium text-emerald-800"><ShieldCheck className="h-4 w-4" aria-hidden="true" />Phone verified</span>
        <button type="button" disabled={busy} onClick={onChangeNumber} className="min-h-11 text-sm font-medium underline">Use a different number</button>
      </div>
      {conversation && !hubOnly && <div className="space-y-1 border-t border-gray-200 pt-2">
        <button type="button" role="checkbox" aria-checked={conversation.notifications} aria-describedby={`${id}-alert-terms`}
          disabled={busy || conversation.smsSuppressed || query.isError || conversation.closed}
          onClick={() => void act("message_preferences", !conversation.notifications)}
          className="flex min-h-11 w-full items-center justify-between gap-3 text-left font-semibold disabled:opacity-60">
          Text me when they reply
          <span className={`flex h-5 w-5 shrink-0 items-center justify-center rounded border ${conversation.notifications ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-400 bg-white"}`}>{conversation.notifications && <Check className="h-4 w-4" aria-hidden="true" />}</span>
        </button>
        <p id={`${id}-alert-terms`} className="text-xs leading-relaxed text-gray-600">Optional TapAway text alerts. Frequency varies. Msg &amp; data rates may apply. Reply STOP to stop texts. HELP for help.</p>
        {conversation.smsSuppressed && <p className="text-xs text-gray-600">Text alerts are off because this number opted out. You can still read and reply here.</p>}
        <details className="text-xs text-gray-600"><summary className="min-h-9 cursor-pointer py-2 font-semibold underline">Show more</summary>
          <p className="pb-2 leading-relaxed">{conversation.consentText} <a href="/terms#customer-conversations" target="_blank" rel="noopener noreferrer" className="underline">Terms</a> · <a href="/privacy#customer-conversations" target="_blank" rel="noopener noreferrer" className="underline">Privacy</a></p>
        </details>
      </div>}
      {conversation && !conversation.closed && (conversation.messages.length > 0 || conversation.reviewContact || conversation.notifications) && <button type="button" disabled={busy}
        onClick={() => void act("close_conversation", false)} className="min-h-11 w-full border-t border-gray-200 text-left text-sm font-medium text-gray-700">
        {hubOnly ? "Close conversation" : "Close conversation and turn off alerts"}
      </button>}
    </div>}

    {query.isPending && <p role="status" className="py-3 text-sm text-gray-600">Loading your conversation…</p>}
    {query.isError && <div role="alert" className="text-sm text-red-700">Your messages couldn’t refresh.<button type="button" onClick={() => void query.refetch()} className="ml-2 min-h-11 font-semibold underline">Try again</button></div>}
    {conversation && <>
      <div ref={list} role="log" aria-label="Private messages" aria-relevant="additions text"
        onScroll={event => { const el = event.currentTarget; followLatest.current = el.scrollHeight - el.scrollTop - el.clientHeight < 32; }}
        className="max-h-72 space-y-2.5 overflow-y-auto overscroll-contain py-1">
        {conversation.messages.length === 0 && !conversation.closed && <p className="py-3 text-center text-sm text-gray-600">Send a question. Replies will appear here.</p>}
        {conversation.messages.map(message => {
          const mine = message.direction === "inbound";
          return <div key={message.id} className={`w-fit max-w-[88%] rounded-2xl px-3.5 py-2 ${mine ? "ml-auto rounded-br-sm bg-emerald-50" : "rounded-bl-sm bg-gray-100"}`}>
            <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p>
            <p className="mt-1 break-words text-xs text-gray-600">{mine ? "You" : conversation.brandName} · <time dateTime={message.created_at}>{new Date(message.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</time>{mine && message.status === "read" && " · Read"}</p>
          </div>;
        })}
      </div>
      {conversation.messages.length >= 100 && <p className="text-xs text-gray-600">Showing the most recent 100 messages.</p>}
      {conversation.closed && <p className="text-sm text-gray-600" role="status">You closed this conversation. Sending a new message lets the business reply again.</p>}

      <form onSubmit={event => { event.preventDefault(); void act("send_message"); }} className="space-y-2">
        <div className="rounded-2xl border border-gray-300 bg-white p-2 focus-within:border-emerald-700">
          <label htmlFor={`${id}-draft`} className="sr-only">Your message</label>
          <textarea id={`${id}-draft`} value={draft} onChange={event => setDraft(event.target.value)} rows={2} disabled={busy}
            placeholder="Write a message…" aria-invalid={length > 600} aria-describedby={`${id}-permission${length >= 480 ? ` ${id}-length` : ""}`}
            className="block w-full resize-y bg-transparent px-2 py-1.5 text-base leading-relaxed text-gray-900 placeholder:text-gray-500 focus:outline-none" />
          <div className="flex items-center justify-end gap-3">
            {length >= 480 && <span id={`${id}-length`} className={`text-xs tabular-nums ${length > 600 ? "font-semibold text-red-700" : "text-gray-500"}`}>{length}/600</span>}
            <button type="submit" aria-label="Send message" disabled={busy || query.isError || length === 0 || length > 600}
              className="inline-flex min-h-11 items-center gap-2 rounded-xl bg-emerald-800 px-4 text-sm font-semibold text-white disabled:bg-gray-100 disabled:text-gray-500">
              {pendingAction === "send_message" ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Send className="h-4 w-4" aria-hidden="true" />}
              {pendingAction === "send_message" ? "Sending…" : "Send"}
            </button>
          </div>
        </div>
        <p id={`${id}-permission`} className="text-xs leading-relaxed text-gray-600">Sending lets this business reply privately here. It does not sign you up for offers.</p>
      </form>
    </>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
