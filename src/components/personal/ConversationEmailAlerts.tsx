import { useEffect, useId, useRef, useState } from "react";
import { Check, ChevronRight, Mail } from "lucide-react";
import { requestProfileReview, ReviewRequestError } from "@/lib/profileReviewClient";
import type { ConversationEmailAlerts as EmailPreference, ReviewEmailAlertsConfig } from "@/lib/profileReviews";

interface Props {
  profileId: string;
  token: string;
  brandName: string;
  config: ReviewEmailAlertsConfig;
  preference: EmailPreference;
  closed: boolean;
  disabled: boolean;
  onBusy: (value: boolean) => void;
  onSaved: (value: EmailPreference) => Promise<void>;
  onExpired: () => void;
}

type EmailAction = "request_email_alerts" | "confirm_email_alerts" | "disable_email_alerts";
const fieldClass = "block min-h-11 w-full min-w-0 rounded-xl border border-gray-300 bg-white px-3 text-base text-gray-900 focus:outline-none focus:ring-2 focus:ring-emerald-700";
const primaryClass = "min-h-11 w-full rounded-xl bg-emerald-800 px-4 py-2 text-sm font-semibold text-white disabled:bg-gray-200 disabled:text-gray-600 sm:w-auto";
const linkClass = "min-h-11 px-1 text-sm font-medium text-emerald-900 underline underline-offset-4 disabled:text-gray-500";

export default function ConversationEmailAlerts({ profileId, token, brandName, config, preference, closed, disabled, onBusy, onSaved, onExpired }: Props) {
  const id = useId();
  const [enterAddress, setEnterAddress] = useState(false);
  const [address, setAddress] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState("");
  const [working, setWorking] = useState<EmailAction | null>(null);
  const [resendAt, setResendAt] = useState(0);
  const sending = useRef(false);
  const attempt = useRef<{ address: string; requestId: string } | null>(null);
  const pending = preference.status === "pending";
  const active = preference.status === "on";
  const challengeId = preference.status === "off" ? undefined : preference.challengeId;
  const canRequest = config.available && !closed;
  const showAddress = enterAddress && canRequest && !active;

  useEffect(() => { setCode(""); setEnterAddress(false); }, [challengeId]);
  useEffect(() => {
    if (!resendAt) return;
    const timeout = window.setTimeout(() => setResendAt(0), Math.max(0, resendAt - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [resendAt]);

  async function act(action: EmailAction) {
    if (disabled || sending.current) return;
    const email = address.trim();
    let payload: Record<string, unknown>;
    if (action === "request_email_alerts") {
      if (!canRequest || !email || resendAt > Date.now()) return;
      if (attempt.current?.address !== email) attempt.current = { address: email, requestId: crypto.randomUUID() };
      payload = { email, consent: true, emailConsentVersion: config.consentVersion, requestId: attempt.current.requestId };
    } else if (action === "confirm_email_alerts") {
      if (!pending || !challengeId || !/^\d{6}$/.test(code)) return;
      payload = { challengeId, code };
    } else {
      if (!challengeId) return;
      payload = { requestId: challengeId };
    }
    sending.current = true;
    setWorking(action);
    onBusy(true);
    setError("");
    try {
      const result = await requestProfileReview<{ success: boolean; emailAlerts?: EmailPreference }>({ action, profileId, token, ...payload });
      const next = result.emailAlerts;
      if (!result.success || !next || !["off", "pending", "on"].includes(next.status) ||
          (next.status !== "off" && (!next.maskedEmail || !next.challengeId))) {
        throw new Error("We couldn’t confirm that change. Please try again.");
      }
      attempt.current = null;
      if (action === "request_email_alerts" && next.status === "off") {
        throw new Error("The previous code request has ended. Request a new code to continue.");
      }
      setEnterAddress(false);
      setCode("");
      if (action === "request_email_alerts" && next.status === "pending") setResendAt(Date.now() + 60_000);
      if (next.status !== "pending") { setAddress(""); setResendAt(0); }
      await onSaved(next);
    } catch (problem) {
      if (action === "request_email_alerts" && problem instanceof ReviewRequestError &&
          (problem.code === "EMAIL_ALERTS_UNAVAILABLE" || problem.code === "RATE_LIMITED")) {
        // A refused send may have retired its challenge. A fresh request needs a fresh ID.
        attempt.current = null;
      }
      if (problem instanceof ReviewRequestError && problem.code === "SESSION_EXPIRED") onExpired();
      else setError(problem instanceof Error ? problem.message : "Please try again.");
    } finally {
      sending.current = false;
      setWorking(null);
      onBusy(false);
    }
  }

  function openAddress() { setError(""); setEnterAddress(true); }
  const heading = active ? "Email alerts are on" : pending ? "Confirm your email" : "Email me when they reply";
  const icon = <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-900" aria-hidden="true">
    {active ? <Check className="h-4 w-4" /> : <Mail className="h-4 w-4" />}
  </span>;
  return <section aria-label="Email reply alerts" aria-busy={working !== null} className="min-w-0 rounded-xl border border-emerald-100 bg-emerald-50/60 px-3 py-2">
    {preference.status === "off" && !showAddress ? <>
      <button type="button" disabled={disabled || !canRequest} aria-expanded={false} onClick={openAddress}
        className="flex min-h-11 w-full items-center gap-3 text-left text-sm font-semibold text-emerald-950 disabled:text-gray-600">
        {icon}<span className="flex-1">{heading}</span><ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
      </button>
      {!canRequest && <p className="pb-1 text-xs text-gray-600">{closed ? "Send a new message to reopen this conversation." : "Email alerts are temporarily unavailable."}</p>}
    </> : <>
      <div className="flex min-h-11 items-center gap-3">
        {icon}<h3 className="text-sm font-semibold text-emerald-950">{heading}</h3>
      </div>
      {showAddress ? <form className="mt-2 space-y-2" onSubmit={event => { event.preventDefault(); void act("request_email_alerts"); }}>
        <label htmlFor={id + "-email"} className="block text-sm font-medium">Email address</label>
        <input id={id + "-email"} className={fieldClass} type="email" autoComplete="email" maxLength={254} required autoFocus
          disabled={disabled} value={address} onChange={event => { setAddress(event.target.value); setError(""); }} />
        <p className="text-xs leading-relaxed text-gray-600">Confirm your address to get an email when {brandName} replies here. You can turn these alerts off anytime.</p>
        <div className="flex flex-wrap items-center gap-x-3">
          <button type="submit" className={primaryClass} disabled={disabled || !address.trim() || resendAt > Date.now()}>{working === "request_email_alerts" ? "Sending…" : "Send confirmation code"}</button>
          <button type="button" className={linkClass} disabled={disabled} onClick={() => { setEnterAddress(false); setError(""); }}>Cancel</button>
        </div>
      </form> : preference.status === "pending" ? <form className="mt-1 space-y-2" onSubmit={event => { event.preventDefault(); void act("confirm_email_alerts"); }}>
        <p role="status" className="break-words text-xs leading-relaxed text-gray-700">Check {preference.maskedEmail} for the six-digit code. It expires in 10 minutes.</p>
        <label htmlFor={id + "-code"} className="block text-sm font-medium">Email confirmation code</label>
        <input id={id + "-code"} type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required
          className={fieldClass + " tracking-widest"} value={code} disabled={disabled}
          onChange={event => { setCode(event.target.value.replace(/\D/g, "")); setError(""); }} />
        <button type="submit" className={primaryClass} disabled={disabled || closed || code.length !== 6}>{working === "confirm_email_alerts" ? "Confirming…" : "Confirm email"}</button>
        <div className="flex flex-wrap items-center gap-x-4">
          <button type="button" className={linkClass} disabled={disabled || !canRequest || resendAt > Date.now()} onClick={() => {
            if (address.trim()) void act("request_email_alerts"); else openAddress();
          }}>Resend code</button>
          <button type="button" className={linkClass} disabled={disabled} onClick={() => void act("disable_email_alerts")}>Cancel email alerts</button>
        </div>
      </form> : preference.status === "on" ? <div className="mt-1">
        <p role="status" className="break-words text-xs leading-relaxed text-gray-700">{config.available ? <>New reply alerts go to {preference.maskedEmail}.</> : <>Delivery is temporarily unavailable. Your preference for {preference.maskedEmail} is saved.</>}</p>
        <button type="button" className={linkClass} disabled={disabled} onClick={() => void act("disable_email_alerts")}>Turn off email alerts</button>
      </div> : null}
    </>}
    {error && <p role="alert" className="mt-2 break-words text-sm text-red-700">{error}</p>}
  </section>;
}
