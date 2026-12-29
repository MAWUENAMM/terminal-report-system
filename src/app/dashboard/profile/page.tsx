"use client";
import Link from "next/link";
import { useState } from "react";
import { BellRing, ShieldCheck } from "lucide-react";
import { browserClient } from "@/lib/supabase/client";
import { useWorkspace } from "@/components/workspace";
import { PageHeader, Field } from "@/components/ui";
import { staffAction } from "@/lib/api";
import { roleNames } from "@/lib/models";

// Compare local and international spellings without inheriting consent
// when a user starts entering a different destination.
function phoneKey(value: string) {
  return value.replace(/[\s()-]/g, "").replace(/^(?:0|\+?233)([25]\d{8})$/, "+233$1");
}

export default function Profile() {
  const { data: w, run, busy } = useWorkspace(),
    [name, setName] = useState<string | null>(null),
    [draft, setDraft] = useState<{ phone: string; enabled: boolean; source: string } | null>(null);
  const savedPhone = w.profile.phone || "";
  const source = JSON.stringify([w.profile.id, savedPhone, w.profile.sms_opt_in]);
  const current = draft?.source === source ? draft : null;
  const phone = current?.phone ?? savedPhone;
  const smsEnabled = current?.enabled ?? Boolean(w.profile.sms_opt_in);
  const changed = phoneKey(phone) !== phoneKey(savedPhone);
  function editPhone(next: string) {
    setDraft({ phone: next, enabled: phoneKey(phone) === phoneKey(next) && smsEnabled, source });
  }
  const canReceiveSMS = w.profile.role === "ADMIN" || w.profile.role === "ACCOUNTANT";
  return (
    <>
      <PageHeader
        eyebrow="Your account"
        title="My profile"
        description="Update your name and contact number. Your administrator manages your role and teaching assignments."
      />
      <form
        method="post"
        className="surface max-w-2xl space-y-5 rounded-2xl p-6"
        onSubmit={async (e) => {
          e.preventDefault();
          const saved = await run(
            () =>
              staffAction({
                action: "update_profile",
                full_name: name ?? w.profile.full_name,
                ...(changed ? { phone } : {}),
              }),
            "Profile updated.",
          );
          if (saved) {
            setName(null);
            setDraft(null);
          }
        }}
      >
        <Field label="Full name">
          <input
            className="field"
            required
            disabled={busy}
            value={name ?? w.profile.full_name}
            maxLength={150}
            onChange={(e) => setName(e.target.value)}
          />
        </Field>
        <Field label="Phone">
          <input
            className="field"
            type="tel"
            disabled={busy}
            value={phone}
            maxLength={35}
            onChange={(e) => editPhone(e.target.value)}
          />
        </Field>
        {canReceiveSMS && changed && (
          <p className="text-sm text-muted">
            Saving a different number here switches off payment alerts. Use Save SMS preferences below to opt in for the new number.
          </p>
        )}
        <p className="text-sm">
          Email: <strong>{w.profile.email}</strong>
        </p>
        <p className="text-sm">
          Role: <strong>{roleNames[w.profile.role]}</strong>
        </p>
        <div className="flex flex-wrap gap-3">
          <button disabled={busy} className="btn-primary">
            Save profile
          </button>
          <Link href="/account/password" className="btn-secondary">
            Change password
          </Link>
        </div>
      </form>
      {canReceiveSMS && (
        <section className="surface mt-5 max-w-2xl rounded-2xl border border-emerald-200 p-6">
          <div className="flex items-start gap-3">
            <div className="rounded-xl bg-emerald-50 p-3 text-emerald-800"><BellRing size={22}/></div>
            <div>
              <h2 className="text-lg font-bold">Payment SMS notifications</h2>
              <p className="mt-1 text-sm leading-6 text-muted">
                Receive an SMS when your school records a payment and an authorized
                finance staff member presses Notify. EduReport currently pays for these
                messages centrally. No SMS will be sent until the service is activated.
              </p>
            </div>
          </div>
          <form className="mt-5 space-y-4" onSubmit={async (event) => {
            event.preventDefault();
            const saved = await run(async () => {
              const { error } = await browserClient().rpc("sms_save_my_preferences", {
                p_phone: phone,
                p_opt_in: smsEnabled,
              });
              if (error) throw new Error(error.message);
            }, smsEnabled
              ? "Phone number and SMS preference saved."
              : "Payment SMS notifications switched off.");
            if (saved) setDraft(null);
          }}>
            <Field label="Your Ghana mobile number">
              <input className="field" type="tel" autoComplete="tel"
                placeholder="0241234567 or +233241234567"
                maxLength={35} value={phone} disabled={busy}
                onChange={e => editPhone(e.target.value)}/>
            </Field>
            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm">
              <input type="checkbox" className="mt-1 h-4 w-4"
                disabled={busy} checked={smsEnabled}
                onChange={e=>setDraft({phone, enabled:e.target.checked, source})}/>
              <span>
                <strong>Enable payment SMS alerts on my phone</strong>
                <span className="mt-1 block leading-5 text-muted">
                  I confirm that this number belongs to me or that I am authorized to receive
                  EduReport payment alerts on it. I can turn these alerts off at any time.
                </span>
              </span>
            </label>
            <div className="flex items-center gap-2 text-xs text-muted">
              <ShieldCheck size={15}/>
              Your number will not be shown to other schools. SMS verification is not yet enabled.
            </div>
            <button type="submit" className="btn-primary" disabled={busy}>
              Save SMS preferences
            </button>
          </form>
        </section>
      )}
    </>
  );
}
