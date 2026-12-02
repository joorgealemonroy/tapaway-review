import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, ChevronRight, Mail, MessageSquare, RefreshCw, Send, Star } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
interface Thread { id: string; phone: string; unread: boolean; contact_allowed: boolean; opted_out: boolean; last_message: string | null; updated_at?: string; review: { rating: number; comment: string | null } | null; }
interface Message { id: string; direction: "inbound" | "outbound"; body: string; status: string; notification_status?: string; email_notification_status?: string | null; created_at: string; }
interface Inbox { email_alert_preference?: "on" | "pending" | "off"; channel?: "sms" | "hub"; senderReady: boolean; senderNumber: string | null; brandName: string; threads: Thread[]; messages: Message[]; hasMore: boolean; }
const statusLabels: Record<string, string> = { sent: "Sent in hub", read: "Read in hub", received: "Received", pending: "Submitting", accepted: "Accepted for delivery", delivered: "Delivered", failed: "Not sent", unconfirmed: "Delivery unconfirmed — check before resending" };
const notificationLabels: Record<string, string> = {
  not_requested: "Customer hadn’t opted into reply texts",
  unavailable: "SMS reply alerts weren’t active when you replied",
  suppressed: "Text alert blocked by messaging preferences",
  throttled: "Text alert skipped because of the frequency limit",
  pending: "Submitting text alert",
  accepted: "Text alert submitted to messaging provider",
  delivered: "Text alert delivered",
  failed: "Text alert failed",
  unconfirmed: "Text alert delivery unconfirmed",
};

const emailLabels: Record<string, string> = {
  pending: "Email alert submitting",
  accepted: "Email alert accepted for delivery",
  failed: "Email alert failed",
  unconfirmed: "Email alert delivery unconfirmed",
  suppressed: "Email alert skipped",
};

function displayPhone(phone: string) {
  return phone.replace(/^\+1(\d{3})(\d{3})(\d{4})$/, "($1) $2-$3");
}

function messageTime(timestamp: string) {
  return new Date(timestamp).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}

export default function CustomerInbox({ profileId, readOnly = false }: { profileId: string; readOnly?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const attempt = useRef<{ id: string; body: string; thread: string } | null>(null);
  const lock = useRef(false);
  const messageList = useRef<HTMLDivElement>(null);
  const followNewest = useRef(true);
  const client = useQueryClient();
  const query = useQuery({ queryKey: ["customer-inbox", profileId, selected, page], staleTime: 0, refetchInterval: 15_000,
    queryFn: async ({ signal }) => {
      const { data, error } = await (supabase.rpc as any)("get_profile_customer_inbox", { p_profile_id: profileId, p_thread_id: selected, p_offset: page * 50 }).abortSignal(signal);
      if (error || !data || !Array.isArray(data.threads) || !Array.isArray(data.messages)) throw new Error("Messages couldn’t load.");
      return data as Inbox;
    },
  });
  const inbox = query.data;
  const hubChat = inbox?.channel === "hub";
  const thread = inbox?.threads.find(item => item.id === selected);
  const draftLength = Array.from(draft.trim()).length;
  const newestMessage = inbox?.messages.at(-1)?.id;
  useEffect(() => {
    const list = messageList.current;
    if (list && followNewest.current) list.scrollTop = list.scrollHeight;
  }, [selected, newestMessage]);
  useEffect(() => {
    if (readOnly || !selected || !inbox) return;
    const markRead = async () => {
      await (supabase.rpc as any)("mark_profile_customer_thread_read", { p_profile_id: profileId, p_thread_id: selected });
    };
    void markRead();
  }, [readOnly, profileId, selected, inbox?.messages.at(-1)?.id]);
  const choose = (id: string | null) => { if (lock.current) return; followNewest.current = true; setSelected(id); setDraft(""); attempt.current = null; };
  const canSend = !readOnly && inbox?.senderReady && thread?.contact_allowed && draftLength > 0 && draftLength <= 600 && !sending && !query.isError;
  const send = async () => {
    if (!canSend || !selected || lock.current) return;
    lock.current = true; setSending(true);
    const message = draft.trim();
    if (!attempt.current || attempt.current.body !== message || attempt.current.thread !== selected) attempt.current = { id: crypto.randomUUID(), body: message, thread: selected };
    try {
      const { data, error } = await supabase.functions.invoke("profile-customer-message", { body: { profileId, threadId: selected, requestId: attempt.current.id, message } });
      if (error || data?.success !== true || !statusLabels[data.status]) {
        let detail = data?.error;
        if (!detail && error && "context" in error) { try { detail = (await (error as any).context.json()).error; } catch { /* Keep the draft and idempotency key for retry. */ } }
        throw new Error(typeof detail === "string" ? detail : "Couldn’t confirm sending. Your draft is here; retrying this draft won’t send it twice.");
      }
      if (data.channel === "hub") {
        toast.success("Reply saved in the customer’s inbox.", { description: emailLabels[data.emailNotificationStatus] || notificationLabels[data.notificationStatus] });
      } else if (["pending", "unconfirmed"].includes(data.status)) toast.message("Delivery is unconfirmed. Check the conversation before sending again.");
      else if (data.status === "failed") toast.error("The text wasn’t sent. Check customer permission and your messaging setup.");
      else toast.success(data.status === "delivered" ? "Text delivered." : "Text accepted for delivery.");
      followNewest.current = true;
      setDraft(""); attempt.current = null;
      await client.invalidateQueries({ queryKey: ["customer-inbox", profileId] });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn’t send. Please try again."); }
    finally { lock.current = false; setSending(false); }
  };
  const emailPreferenceLabel = inbox?.email_alert_preference && {
    on: "Email alerts on",
    pending: "Email confirmation pending",
    off: "Email alerts off",
  }[inbox.email_alert_preference];
  const refresh = <Button variant="ghost" size="icon" aria-label="Refresh messages" title="Refresh messages"
    disabled={query.isFetching || sending} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" /></Button>;

  return <section aria-label="Customer inbox" className="min-w-0 space-y-3">
    {!selected && <header className="flex items-center justify-between gap-3">
      <div className="min-w-0"><h2 className="text-2xl font-semibold tracking-tight">Customer inbox</h2>
        <p className="mt-1 text-sm text-muted-foreground">Private questions and review follow-ups.</p></div>{refresh}
    </header>}
    {inbox && (readOnly ? <p className="rounded-lg bg-muted px-3 py-2 text-sm text-muted-foreground">Admin view · Opening a conversation keeps its read status.</p> :
      !hubChat && <p className="rounded-lg border bg-card px-3 py-2 text-sm">{inbox.senderReady
        ? <>Business texts use <strong>{inbox.senderNumber}</strong>.</>
        : "Connect an approved business number to send and receive texts."}</p>)}
    {query.isPending ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading conversations…</p> :
      query.isError ? <div role="alert" className="flex items-center justify-between rounded-xl border p-4 text-sm">Messages couldn’t load.{refresh}</div> :
      inbox && (!selected ? <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        {inbox.threads.length === 0 ? <div className="space-y-2 px-5 py-9 text-center">
          <MessageSquare className="mx-auto h-7 w-7 text-muted-foreground" aria-hidden="true" />
          <p className="font-semibold">No conversations yet</p>
          <p className="mx-auto max-w-sm text-sm text-muted-foreground">{hubChat
            ? "A conversation appears when a customer sends a question or allows a review follow-up."
            : "A conversation appears when a customer texts your business or allows a review follow-up."}</p>
        </div> : <ul className="divide-y divide-border">{inbox.threads.map(item => <li key={item.id}>
          <button type="button" onClick={() => choose(item.id)} className="flex min-h-20 w-full items-center gap-3 p-4 text-left hover:bg-muted/50">
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <strong className="break-all text-base">{displayPhone(item.phone)}</strong>
                {item.unread && <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-900">Unread</span>}
              </span>
              <span className="my-1 line-clamp-2 break-words text-sm">{item.last_message || item.review?.comment || "Permission to follow up on a review"}</span>
              <span className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                {item.review ? <span className="inline-flex items-center gap-1"><Star size={13} aria-hidden="true"/>{item.review.rating}/5 review</span> : "Question"}
                {item.updated_at && <time dateTime={item.updated_at}>{messageTime(item.updated_at)}</time>}
              </span>
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          </button>
        </li>)}</ul>}
        {(page > 0 || inbox.hasMore) && <div className="flex items-center justify-between gap-2 border-t p-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button>
          <span className="text-xs text-muted-foreground">Page {page + 1}</span><Button variant="outline" disabled={!inbox.hasMore} onClick={() => setPage(value => value + 1)}>Next</Button></div>}
      </div> : <div className="min-w-0 overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
        <header className="flex items-center gap-2 border-b border-border p-2 sm:px-4">
          <Button variant="ghost" size="icon" aria-label="Back to conversations" disabled={sending} onClick={() => choose(null)}><ArrowLeft className="h-5 w-5" /></Button>
          <div className="min-w-0 flex-1"><h2 className="break-all text-base font-semibold">{thread?.phone ? displayPhone(thread.phone) : "Conversation"}</h2>
            {emailPreferenceLabel && <p className="mt-0.5 inline-flex items-center gap-1.5 text-xs text-muted-foreground"><Mail size={13} aria-hidden="true" />{emailPreferenceLabel}</p>}</div>{refresh}
        </header>
        {thread?.review && <details className="group border-b border-border bg-muted/40 text-sm">
          <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 px-4 py-2 font-medium [&::-webkit-details-marker]:hidden">
            <Star size={15} className="text-primary" aria-hidden="true" /><span className="flex-1">Customer review · {thread.review.rating}/5</span>
            <ChevronRight size={15} className="shrink-0 text-muted-foreground group-open:rotate-90" aria-hidden="true" />
          </summary><p className="whitespace-pre-wrap break-words px-4 pb-3 text-muted-foreground">{thread.review.comment || "Rating only"}</p>
        </details>}
        <div ref={messageList} role="log" aria-label="Customer conversation" aria-relevant="additions text"
          onScroll={event => { const list = event.currentTarget; followNewest.current = list.scrollHeight - list.scrollTop - list.clientHeight < 48; }}
          className="max-h-[min(52dvh,32rem)] min-h-24 space-y-3 overflow-y-auto overscroll-contain p-3 sm:p-5">
          {inbox.messages.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{readOnly ? "No messages yet." : "Start the conversation with a reply about their review."}</p>}
          {inbox.messages.map(item => {
            const outgoing = item.direction === "outbound";
            const emailStatus = item.email_notification_status && (emailLabels[item.email_notification_status] ?? "Email alert status unavailable");
            const smsStatus = item.notification_status && (notificationLabels[item.notification_status] ?? "Text alert status unavailable");
            return <div key={item.id} className={`w-fit max-w-[90%] rounded-2xl px-3.5 py-2.5 ${outgoing ? "ml-auto rounded-br-sm bg-primary/10" : "mr-auto rounded-bl-sm bg-muted"}`}>
              <p className="whitespace-pre-wrap text-sm leading-relaxed [overflow-wrap:anywhere]">{item.body}</p>
              <p className="mt-1.5 text-xs text-muted-foreground"><time dateTime={item.created_at}>{messageTime(item.created_at)}</time> · {outgoing || !hubChat ? statusLabels[item.status] || item.status : "Customer"}</p>
              {hubChat && outgoing && <>
                {emailStatus && <p className="mt-1 flex items-start gap-1.5 text-xs text-muted-foreground"><Mail className="mt-px h-3 w-3 shrink-0" aria-hidden="true" />{emailStatus}</p>}
                {smsStatus && (emailStatus ? <details className="mt-1 text-xs text-muted-foreground"><summary className="cursor-pointer py-1">Text alert details</summary><p>{smsStatus}</p></details> : <p className="mt-1 text-xs text-muted-foreground">{smsStatus}</p>)}
              </>}
            </div>;
          })}
        </div>
        {!thread?.contact_allowed && <p className="px-4 pb-3 text-sm text-muted-foreground">{thread?.opted_out ? "This customer opted out. Replies are disabled." : "This customer hasn’t allowed a review follow-up."}</p>}
        {!readOnly && <form onSubmit={event => { event.preventDefault(); void send(); }} className="border-t border-border p-3 sm:p-4">
          <label htmlFor="customer-reply" className="sr-only">Your reply</label>
          <div className="rounded-xl border border-input bg-background p-2 focus-within:border-primary focus-within:ring-1 focus-within:ring-primary">
            <Textarea id="customer-reply" value={draft} onChange={event => setDraft(event.target.value)} disabled={sending || !inbox.senderReady || !thread?.contact_allowed}
              aria-invalid={draftLength > 600} aria-describedby={draftLength >= 480 ? "reply-length" : undefined} rows={2} placeholder="Write a reply…"
              className="min-h-12 resize-y border-0 bg-transparent px-1.5 py-1 text-base shadow-none focus-visible:ring-0 focus-visible:ring-offset-0" />
            <div className="flex items-center justify-end gap-3">
              {draftLength >= 480 && <span id="reply-length" className={`text-xs tabular-nums ${draftLength > 600 ? "text-destructive" : "text-muted-foreground"}`}>{draftLength}/600</span>}
              <Button type="submit" disabled={!canSend} className="min-h-11 rounded-lg px-4"><Send className="mr-2 h-4 w-4" />{sending ? "Sending…" : hubChat ? "Send reply" : "Send text"}</Button>
            </div>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">For questions and review follow-ups. Promotions require a separate opt-in.</p>
        </form>}
      </div>)}
  </section>;
}
