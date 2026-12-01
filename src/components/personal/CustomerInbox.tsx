import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { MessageSquare, RefreshCw, Send, ArrowLeft } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { toast } from "sonner";
interface Thread { id: string; phone: string; unread: boolean; contact_allowed: boolean; opted_out: boolean; last_message: string | null; review: { rating: number; comment: string | null } | null; }
interface Message { id: string; direction: "inbound" | "outbound"; body: string; status: string; notification_status?: string; created_at: string; }
interface Inbox { channel?: "sms" | "hub"; senderReady: boolean; senderNumber: string | null; brandName: string; threads: Thread[]; messages: Message[]; hasMore: boolean; }
const statusLabels: Record<string, string> = { sent: "Sent in hub", read: "Read in hub", received: "Received", pending: "Submitting", accepted: "Accepted for delivery", delivered: "Delivered", failed: "Not sent", unconfirmed: "Delivery unconfirmed — check before resending" };
export default function CustomerInbox({ profileId, readOnly = false }: { profileId: string; readOnly?: boolean }) {
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const attempt = useRef<{ id: string; body: string; thread: string } | null>(null);
  const lock = useRef(false);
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
  useEffect(() => {
    if (readOnly || !selected || !inbox) return;
    const markRead = async () => {
      await (supabase.rpc as any)("mark_profile_customer_thread_read", { p_profile_id: profileId, p_thread_id: selected });
    };
    void markRead();
  }, [readOnly, profileId, selected, inbox?.messages.at(-1)?.id]);
  const choose = (id: string | null) => { if (lock.current) return; setSelected(id); setDraft(""); attempt.current = null; };
  const canSend = !readOnly && inbox?.senderReady && thread?.contact_allowed && draft.trim().length > 0 && Array.from(draft.trim()).length <= 600 && !sending && !query.isError;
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
      if (data.channel === "hub") toast.success(["accepted", "delivered"].includes(data.notificationStatus) ? "Reply sent. TapAway text alert submitted." : data.notificationStatus === "throttled" ? "Reply sent. A recent text alert already covers this conversation." : "Reply sent to the customer’s private hub inbox.");
      else if (["pending", "unconfirmed"].includes(data.status)) toast.message("Delivery is unconfirmed. Check the conversation before sending again.");
      else if (data.status === "failed") toast.error("The text wasn’t sent. Check customer permission and your messaging setup.");
      else toast.success(data.status === "delivered" ? "Text delivered." : "Text accepted for delivery.");
      setDraft(""); attempt.current = null;
      await client.invalidateQueries({ queryKey: ["customer-inbox", profileId] });
    } catch (error) { toast.error(error instanceof Error ? error.message : "Couldn’t send. Please try again."); }
    finally { lock.current = false; setSending(false); }
  };
  return <div className="space-y-4">
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-lg font-semibold">Customer inbox</h2><p className="text-sm text-muted-foreground">Private questions and review follow-ups, all in one place.</p></div><Button variant="outline" size="icon" aria-label="Refresh messages" disabled={query.isFetching || sending} onClick={() => void query.refetch()}><RefreshCw className="h-4 w-4" /></Button></div>
    {inbox && <div className="rounded-xl border bg-muted/40 p-4 text-sm">{readOnly ? <p>Viewing the owner’s inbox. Opening a conversation keeps its read status.</p> : hubChat ? <><p className="font-semibold">Reply here. Customers answer in their hub.</p><p className="mt-1 text-muted-foreground">Customers can open My messages on your hub to read your reply. Your personal number stays private.</p></> : inbox.senderReady ? <>Texts use <strong>{inbox.senderNumber}</strong>, your business number. Your personal number stays private.</> : <><p className="font-semibold">Business texting setup is pending</p><p className="mt-1 text-muted-foreground">Connect an approved business number and confirm two-way texting to send and receive here. Your personal number won’t be used.</p></>}</div>}
    {query.isPending ? <p role="status" className="py-8 text-center text-sm text-muted-foreground">Loading conversations…</p> : query.isError ? <p role="alert" className="rounded-xl border p-4 text-sm">Messages couldn’t load. Use Refresh messages to try again.</p> : inbox && <div className="overflow-hidden rounded-xl border bg-card">
      {!selected ? <div>
        {inbox.threads.length === 0 ? <div className="space-y-2 p-8 text-center"><MessageSquare className="mx-auto h-7 w-7 text-muted-foreground" /><p className="font-medium">No conversations yet</p><p className="text-sm text-muted-foreground">{hubChat ? "Customers appear here when they allow a review follow-up or send a private question from the hub." : "Customers appear here when they allow a review follow-up or text your business number."}</p></div> : inbox.threads.map(item => <button key={item.id} type="button" onClick={() => choose(item.id)} className="flex min-h-20 w-full items-start justify-between gap-3 border-b p-4 text-left last:border-b-0 hover:bg-muted/50"><div className="min-w-0"><p className="text-sm font-semibold">{item.phone}{item.unread && <span className="ml-2 rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">New</span>}</p><p className="mt-1 line-clamp-2 break-words text-sm text-muted-foreground">{item.last_message || item.review?.comment || "Permission to follow up on a review"}</p></div><span className="shrink-0 text-xs text-muted-foreground">{item.review ? `${item.review.rating}/5 review` : "Question"}</span></button>)}
        {(page > 0 || inbox.hasMore) && <div className="flex justify-between gap-2 p-3"><Button variant="outline" disabled={page === 0} onClick={() => setPage(value => value - 1)}>Previous</Button><Button variant="outline" disabled={!inbox.hasMore} onClick={() => setPage(value => value + 1)}>Next</Button></div>}
      </div> : <div className="space-y-4 p-4">
        <div className="flex items-center gap-3"><Button variant="ghost" size="icon" aria-label="Back to conversations" disabled={sending} onClick={() => choose(null)}><ArrowLeft className="h-4 w-4" /></Button><p className="text-sm font-semibold">{thread?.phone || "Conversation"}</p></div>
        {thread?.review && <div className="rounded-xl bg-muted/50 p-3 text-sm"><p className="font-semibold">Customer review · {thread.review.rating}/5</p><p className="mt-1 whitespace-pre-wrap break-words text-muted-foreground">{thread.review.comment || "Rating only"}</p></div>}
        <div role="log" aria-label="Customer conversation" className="max-h-[420px] space-y-3 overflow-y-auto overscroll-contain">
          {inbox.messages.length === 0 && <p className="py-4 text-center text-sm text-muted-foreground">{readOnly ? "No messages yet." : hubChat ? "No messages yet. Start with a helpful reply about their review." : "No texts yet. Start with a helpful reply about their review."}</p>}
          {inbox.messages.map(item => <div key={item.id} className={`max-w-[92%] rounded-xl p-3 ${item.direction === "outbound" ? "ml-auto bg-primary/10" : "mr-auto bg-muted"}`}><p className="whitespace-pre-wrap break-words text-sm">{item.body}</p><p className="mt-1.5 text-xs text-muted-foreground">{new Date(item.created_at).toLocaleString(undefined, { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })} · {statusLabels[item.status] || item.status}</p>{hubChat && item.direction === "outbound" && item.notification_status && <p className="mt-1 text-xs text-muted-foreground">{({ accepted: "TapAway text alert submitted", delivered: "TapAway text alert delivered", failed: "Text alert failed; reply is available in the hub", unavailable: "Text alerts aren’t active; reply is available in the hub", suppressed: "Text alerts are opted out", not_requested: "No text alert requested", throttled: "Recent alert already sent", pending: "Text alert submitting", unconfirmed: "Text alert unconfirmed; reply is available in the hub" } as Record<string,string>)[item.notification_status]}</p>}</div>)}
        </div>
        {!thread?.contact_allowed && <p className="text-sm text-muted-foreground">{thread?.opted_out ? "This customer opted out. Replies are disabled." : "This customer hasn’t allowed a review follow-up."}</p>}
        {!readOnly && <div className="space-y-2"><label htmlFor="customer-reply" className="text-sm font-medium">Your reply</label><Textarea id="customer-reply" value={draft} onChange={event => setDraft(event.target.value)} disabled={sending || !inbox.senderReady || !thread?.contact_allowed} rows={3} placeholder="Write a helpful reply…" className="text-base" /><div className="flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{Array.from(draft.trim()).length}/600</span><Button disabled={!canSend} onClick={() => void send()}><Send className="mr-2 h-4 w-4" />{sending ? "Sending…" : hubChat ? "Send reply" : "Send text"}</Button></div><p className="text-xs text-muted-foreground">For customer service and review follow-up. Promotions require a separate opt-in.</p></div>}
      </div>}
    </div>}
  </div>;
}
