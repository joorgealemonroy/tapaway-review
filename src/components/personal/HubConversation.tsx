import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Check, Loader2, Send, ShieldCheck } from "lucide-react";
import { requestProfileReview, ReviewRequestError } from "@/lib/profileReviewClient";
interface Conversation { success: true; brandName: string; closed: boolean; reviewContact?: boolean; notifications: boolean; smsSuppressed: boolean; consentVersion: number; consentText: string; messages: { id: string; direction: "inbound" | "outbound"; body: string; created_at: string; status: string }[]; }
export default function HubConversation({ profileId, token, hubOnly, onBack, onExpired }: { profileId: string; token: string; hubOnly: boolean; onBack: (conversation?: Conversation) => void; onExpired: () => void }) {
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expanded, setExpanded] = useState(false);
  const lock = useRef(false);
  const attempt = useRef<{ id: string; body: string } | null>(null);
  const query = useQuery({ queryKey: ["hub-conversation", profileId, token], staleTime: 0, refetchInterval: 10_000, retry: false,
    queryFn: async () => {
      const result = await requestProfileReview<Conversation>({ action: "conversation", profileId, token });
      if (result.success !== true || !Array.isArray(result.messages)) throw new Error("Your conversation couldn’t load.");
      return result;
    } });
  const conversation = query.data;
  useEffect(() => { if (query.error instanceof ReviewRequestError && query.error.code === "SESSION_EXPIRED") onExpired(); }, [query.error, onExpired]);
  const act = async (action: "send_message" | "message_preferences" | "close_conversation", notify = conversation?.notifications === true) => {
    if (lock.current || !conversation) return;
    lock.current = true; setBusy(true); setError(null);
    const message = draft.trim();
    try {
      if (action === "send_message" && (!message || Array.from(message).length > 600)) throw new Error("Enter a message of 1 to 600 characters.");
      if (action === "send_message" && (!attempt.current || attempt.current.body !== message)) attempt.current = { id: crypto.randomUUID(), body: message };
      const result = await requestProfileReview<Conversation>({ action, profileId, token, requestId: action === "send_message" ? attempt.current!.id : crypto.randomUUID(),
        ...(action === "send_message" ? { message } : {}), notificationConsent: !hubOnly && notify, notificationVersion: hubOnly ? 3 : 2 });
      if (!result.success || !Array.isArray(result.messages)) throw new Error("We couldn’t confirm that change. Please refresh and try again.");
      if (action === "send_message") { setDraft(""); attempt.current = null; }
      await query.refetch();
    } catch (problem) {
      if (problem instanceof ReviewRequestError && problem.code === "SESSION_EXPIRED") onExpired();
      else setError(problem instanceof Error ? problem.message : "Please try again.");
    } finally { lock.current = false; setBusy(false); }
  };
  return <section aria-label="Private conversation" className="space-y-4 rounded-2xl border border-gray-200 bg-white p-4 text-gray-900">
    <div className="flex items-center gap-3"><button type="button" onClick={() => onBack(conversation)} disabled={busy} aria-label="Back to reviews" className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-gray-200"><ArrowLeft className="h-4 w-4" /></button><div><h3 className="text-base font-semibold">{conversation?.brandName || "Private messages"}</h3><p className="mt-0.5 flex items-center gap-1 text-xs text-gray-600"><ShieldCheck className="h-3.5 w-3.5" />Only you and the business can see this.</p></div></div>
    {query.isPending ? <p role="status" className="py-5 text-center text-sm text-gray-600">Loading your conversation…</p> : query.isError ? <div role="alert" className="text-sm text-red-700">Your messages couldn’t refresh.<button type="button" onClick={() => void query.refetch()} className="ml-2 min-h-11 font-semibold underline">Try again</button></div> : null}
    {conversation && <>
      <div role="log" aria-label="Private messages" className="max-h-96 space-y-3 overflow-y-auto overscroll-contain">
        {conversation.messages.length === 0 && <p className="rounded-xl bg-gray-50 p-4 text-sm leading-relaxed text-gray-600">Have a question or need help with your meal? Send a private message below. Replies will appear here.</p>}
        {conversation.messages.map(message => <div key={message.id} className={`max-w-[92%] rounded-xl p-3 ${message.direction === "inbound" ? "ml-auto bg-emerald-50" : "mr-auto bg-gray-100"}`}><p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{message.body}</p><p className="mt-1.5 text-xs text-gray-500">{message.direction === "inbound" ? "You" : conversation.brandName} · {new Date(message.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}{message.direction === "inbound" && message.status === "read" ? " · Read" : ""}</p></div>)}
      </div>
      {conversation.messages.length >= 100 && <p className="text-xs text-gray-500">Showing the most recent 100 messages.</p>}
      {conversation.closed && <p className="text-sm text-gray-600">You closed this conversation. Sending a new message lets the business reply again.</p>}
      <form onSubmit={event => { event.preventDefault(); void act("send_message"); }} className="space-y-2">
        <label htmlFor="hub-private-message" className="text-sm font-semibold">Your message</label>
        <textarea id="hub-private-message" value={draft} onChange={event => setDraft(event.target.value)} rows={3} disabled={busy} placeholder="Ask a question or tell us how we can help…" className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-base text-gray-900 placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-emerald-700" />
        <div className="flex items-center justify-between gap-3"><span className="text-xs text-gray-500">{Array.from(draft.trim()).length}/600</span><button type="submit" disabled={busy || query.isError || !draft.trim() || Array.from(draft.trim()).length > 600} className="flex min-h-12 items-center justify-center gap-2 rounded-xl bg-emerald-800 px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}{busy ? "Sending…" : "Send message"}</button></div>
        <p className="text-xs leading-relaxed text-gray-600">Sending lets this business reply privately here. It does not sign you up for offers.</p>
      </form>
      <div className="space-y-2 border-t border-gray-100 pt-3">
        {hubOnly ? <p className="text-xs leading-relaxed text-gray-600">Come back to My messages on this hub to read replies.</p> : <>
        <button type="button" role="checkbox" aria-checked={conversation.notifications} onClick={() => void act("message_preferences", !conversation.notifications)} disabled={busy || conversation.smsSuppressed || query.isError || conversation.closed} className={`flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold disabled:opacity-60 ${conversation.notifications ? "border-emerald-700 bg-emerald-50" : "border-gray-300 bg-white"}`}><span>Text me when they reply</span><span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border ${conversation.notifications ? "border-emerald-700 bg-emerald-700 text-white" : "border-gray-400"}`}>{conversation.notifications && <Check className="h-4 w-4" />}</span></button>
        <p className="text-xs leading-relaxed text-gray-600">Optional TapAway text alerts. Frequency varies. Msg & data rates may apply. Reply STOP to stop texts. HELP for help.</p>
        {conversation.smsSuppressed && <p className="text-xs text-gray-600">Text alerts are off because this number opted out. You can still read and reply here.</p>}
        <button type="button" aria-expanded={expanded} onClick={() => setExpanded(value => !value)} className="min-h-9 text-xs font-semibold text-gray-600 underline">{expanded ? "Show less" : "Show more"}</button>
        {expanded && <p className="rounded-xl bg-gray-50 p-3 text-xs leading-relaxed text-gray-600">{conversation.consentText} <a href="/terms#customer-conversations" target="_blank" rel="noopener noreferrer" className="underline">Terms</a> · <a href="/privacy#customer-conversations" target="_blank" rel="noopener noreferrer" className="underline">Privacy</a></p>}
        </>}
        {!conversation.closed && (conversation.messages.length > 0 || conversation.reviewContact) && <button type="button" disabled={busy} onClick={() => void act("close_conversation", false)} className="block min-h-11 text-xs font-medium text-gray-600 underline">{hubOnly ? "Close conversation" : "Close conversation and turn off alerts"}</button>}
      </div>
    </>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
  </section>;
}
