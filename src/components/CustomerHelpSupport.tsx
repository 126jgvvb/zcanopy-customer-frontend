'use client';

import { useState } from 'react';
import Link from 'next/link';
import { trackEvent, AnalyticsEvents } from '@/lib/analytics';
import { BookOpen, ChevronDown, MessageCircle, Send } from 'lucide-react';
import { webApi } from '@/lib/api';

/**
 * Short answers to the questions customers ask most often. They explain how
 * the escrow countdown, bookings and payments work so a customer can resolve
 * most questions without waiting for a reply.
 */
export const HELP_ARTICLES: { id: string; title: string; body: string }[] = [
  {
    id: 'countdown',
    title: 'What the countdown on a booking is',
    body: 'When you pay for a booking, your money is held by ZCanopy in escrow instead of going straight to the broker. The countdown shows how long that hold lasts — 72 hours by default, and you can change it under My Bookings. If the countdown runs out before you approve the broker, the held money is returned to you automatically.',
  },
  {
    id: 'release',
    title: 'Releasing the money to the broker',
    body: 'Open My Bookings, find the booking and press "Stop countdown & release funds". That stops the countdown and releases the money to the broker, and it cannot be undone. Only do that once you have received the property and are happy with it. If you are not going to the property, leave the countdown running so the money comes back to you instead.',
  },
  {
    id: 'booking',
    title: 'How booking a property works',
    body: 'Find a property, send a booking request with your phone number and pay the booking charge. The booking then appears under My Bookings with its status, the amount held and the countdown. You can also look up a booking you made elsewhere using its booking code.',
  },
  {
    id: 'payment',
    title: 'Payments and refunds',
    body: 'The booking charge is taken from your mobile money account or card. A default countdown starts as soon as you pay. If you do not approve the release before it ends, the system automatically reverses the full amount to the mobile money number you paid from — no need to contact ZCanopy. Do not approve if the receiver commits fraud or the property is not as shown.',
  },
  {
    id: 'account',
    title: 'Updating my details and notifications',
    body: 'Your phone number is what we use for booking confirmations and one-time codes, so keep it up to date under My Profile. You get a notification for every booking, payment and message the team sends you.',
  },
  {
    id: 'support',
    title: 'Getting help from the team',
    body: 'Use the form on this page to reach the ZCanopy team and we will reply to the email address on your account. You can also read your message thread under My Messages.',
  },
];

// Split the guides into two independent columns. Each column is its own
// vertical stack, so expanding a guide only pushes the items below it and
// never leaves a gap beside a neighbouring card.
const HELP_COLUMNS = [HELP_ARTICLES.slice(0, 3), HELP_ARTICLES.slice(3)];

const inputClass =
  'w-full rounded-xl border border-[var(--zcanopy-border)] bg-white px-4 py-3 text-sm shadow-sm outline-none transition focus:border-[var(--zcanopy-primary)] focus:ring-2 focus:ring-[var(--zcanopy-primary)]/30 dark:bg-[var(--zcanopy-surface)]';

export default function CustomerHelpSupport({
  token,
  onMessageSent,
}: {
  token: string | null;
  onMessageSent?: () => void;
}) {
  const [openArticles, setOpenArticles] = useState<string[]>(['countdown']);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [unsubscribeBusy, setUnsubscribeBusy] = useState(false);
  const [unsubscribed, setUnsubscribed] = useState(false);
  const [confirmingUnsubscribe, setConfirmingUnsubscribe] = useState(false);

  const toggleArticle = (id: string) => {
    setOpenArticles((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;

    if (!subject.trim() || !body.trim()) {
      setFeedback({ ok: false, text: 'Please add a subject and a message before sending.' });
      return;
    }

    setBusy(true);
    setFeedback(null);
    try {
      const res = await webApi.customer.sendMessage(token, {
        subject: subject.trim(),
        body: body.trim(),
      });
      if (res?.success) {
        trackEvent(AnalyticsEvents.ContactAdminSent, { source: 'help_section' });
        setFeedback({ ok: true, text: res.message || 'Your message has been sent to the ZCanopy team.' });
        setSubject('');
        setBody('');
        onMessageSent?.();
      } else {
        setFeedback({ ok: false, text: res?.message || 'We could not send your message. Please try again.' });
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'We could not send your message. Please try again.',
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUnsubscribe = async () => {
    if (!token) return;
    setUnsubscribeBusy(true);
    try {
      const res = await webApi.customer.unsubscribe(token);
      if (res?.success) {
        setUnsubscribed(true);
        setConfirmingUnsubscribe(false);
      } else {
        setFeedback({ ok: false, text: res?.message || 'We could not unsubscribe you just now.' });
      }
    } catch (err) {
      setFeedback({
        ok: false,
        text: err instanceof Error ? err.message : 'We could not unsubscribe you just now.',
      });
    } finally {
      setUnsubscribeBusy(false);
    }
  };

  return (
    <section className="rounded-2xl border border-[var(--zcanopy-border)] bg-[var(--zcanopy-surface)] p-4 shadow-[var(--zcanopy-shadow)] md:p-6">
      <div>
        <span className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[var(--zcanopy-primary)]">
          <BookOpen className="h-4 w-4" aria-hidden="true" />
          Help &amp; support
        </span>
        <h2 className="mt-1 font-display text-2xl text-[var(--zcanopy-card-brown)]">
          Guides, answers and a direct line to us.
        </h2>
        <p className="mt-2 max-w-2xl text-sm text-[var(--zcanopy-muted)]">
          Read the short guides below, or send the team a message and we will reply to the email on your account.
        </p>
      </div>

      {/* Help guides — two independent vertical flex columns so an open guide
          only pushes items below it, never leaving a gap beside the neighbour. */}
      <div className="mt-6 flex flex-col gap-6 md:flex-row md:items-start">
        {HELP_COLUMNS.map((column, columnIndex) => (
          <div key={columnIndex} className="flex-1 flex flex-col gap-3 min-w-0">
            {column.map((article) => {
              const expanded = openArticles.includes(article.id);
              return (
                <div
                  key={article.id}
                  className="overflow-hidden rounded-xl border border-[var(--zcanopy-border)] bg-[var(--zcanopy-surface)]"
                >
                  <button
                    type="button"
                    onClick={() => {
                      trackEvent(AnalyticsEvents.HelpGuideOpened, { article: article.id });
                      toggleArticle(article.id);
                    }}
                    aria-expanded={expanded}
                    className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
                  >
                    <span className="text-sm font-semibold text-[var(--zcanopy-card-brown)]">{article.title}</span>
                    <ChevronDown
                      className={`h-4 w-4 shrink-0 transition-transform duration-200 ${expanded ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--zcanopy-muted)' }}
                      aria-hidden="true"
                    />
                  </button>
                  <div
                    aria-hidden={!expanded}
                    className={`grid transition-all duration-300 ease-out ${
                      expanded ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
                    }`}
                  >
                    <div className="overflow-hidden">
                      <p className="border-t border-[var(--zcanopy-border)] px-4 py-3 text-sm leading-relaxed text-[var(--zcanopy-muted)]">
                        {article.body}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-3 lg:items-start">
        {/* Message the admin */}
        <form onSubmit={handleSend} className="rounded-xl border border-[var(--zcanopy-border)] p-4 lg:col-span-2">
          <p className="text-sm font-semibold text-[var(--zcanopy-card-brown)]">Send a message to the ZCanopy team</p>
          <p className="mt-1 text-xs text-[var(--zcanopy-muted)]">
            Tell us what you need and we will reply to the email address on your account. Your message is also kept under My Messages.
          </p>

          <label
            htmlFor="help-message-subject"
            className="mt-4 block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--zcanopy-muted)]"
          >
            Subject
          </label>
          <input
            id="help-message-subject"
            type="text"
            maxLength={120}
            placeholder="e.g. Question about my booking countdown"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            className={`mt-1.5 ${inputClass}`}
          />

          <label
            htmlFor="help-message-body"
            className="mt-4 block text-xs font-semibold uppercase tracking-[0.12em] text-[var(--zcanopy-muted)]"
          >
            Message
          </label>
          <textarea
            id="help-message-body"
            rows={4}
            maxLength={2000}
            placeholder="Tell us what happened and what you would like us to do."
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className={`mt-1.5 min-h-[110px] resize-y ${inputClass}`}
          />

          <div className="mt-4 flex flex-wrap items-center gap-4">
            <button
              type="submit"
              disabled={busy}
              className="btn-primary inline-flex items-center gap-2 px-5 py-2.5 text-sm disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              {busy ? 'Sending…' : 'Send message'}
            </button>
            <Link
              href="/customer?view=messages"
              className="inline-flex items-center gap-2 rounded-full border border-[var(--zcanopy-border)] bg-[var(--zcanopy-surface)] px-4 py-2.5 text-sm font-medium text-[var(--zcanopy-card-brown)] shadow-sm transition-colors hover:border-[var(--zcanopy-accent-gold)] hover:text-[var(--zcanopy-primary)]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Read my messages
            </Link>
          </div>

          {feedback ? (
            <p
              aria-live="polite"
              className="mt-3 text-xs font-medium"
              style={{ color: feedback.ok ? 'var(--zcanopy-primary)' : '#dc2626' }}
            >
              {feedback.text}
            </p>
          ) : null}
        </form>

        {/* Email updates */}
        <div className="rounded-xl border border-[var(--zcanopy-border)] p-4">
          <p className="text-sm font-semibold text-[var(--zcanopy-card-brown)]">Email updates</p>
          <p className="mt-1 text-xs leading-relaxed text-[var(--zcanopy-muted)]">
            ZCanopy emails you about bookings, payments and account updates. Turning them off stops those
            emails — your bookings, payments and messages remain fully accessible on this page, and you can
            ask the team to turn emails back on at any time.
          </p>

          {unsubscribed ? (
            <p className="mt-4 rounded-xl border border-[var(--zcanopy-border)] bg-[var(--zcanopy-accent-gold)]/10 px-3 py-2.5 text-xs font-medium text-[var(--zcanopy-primary)]">
              You have stopped email updates. Your bookings, payments and messages are still available here. Contact
              the team any time to turn emails back on.
            </p>
          ) : confirmingUnsubscribe ? (
            <div className="mt-4 rounded-xl border border-[var(--zcanopy-border)] bg-[var(--zcanopy-accent-gold)]/5 p-3">
              <p className="text-xs font-semibold text-[var(--zcanopy-card-brown)]">Stop email updates?</p>
              <p className="mt-1 text-xs leading-relaxed text-[var(--zcanopy-muted)]">
                You will no longer receive booking, payment or account emails. Your account stays open and
                all bookings, payments and messages remain accessible here. You can ask the team to turn them
                back on at any time.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleUnsubscribe}
                  disabled={unsubscribeBusy}
                  className="rounded-full bg-[var(--zcanopy-primary)] px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-[var(--zcanopy-primary-alt)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {unsubscribeBusy ? 'Stopping…' : 'Yes, stop emails'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmingUnsubscribe(false)}
                  disabled={unsubscribeBusy}
                  className="rounded-full border border-[var(--zcanopy-border)] px-4 py-2 text-xs font-semibold text-[var(--zcanopy-card-brown)] transition-colors hover:border-[var(--zcanopy-accent-gold)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Keep emails on
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmingUnsubscribe(true)}
              className="mt-4 w-full rounded-xl border border-[var(--zcanopy-border)] px-4 py-2.5 text-xs font-semibold text-[var(--zcanopy-card-brown)] transition hover:border-[var(--zcanopy-primary)]"
            >
              Turn off email updates
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
