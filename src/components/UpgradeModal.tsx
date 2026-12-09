'use client';

import React, { useEffect, useState } from 'react';
import { Check, X, Sparkles } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';

interface Plans {
  paymentsEnabled: boolean;
  currency: string;
  free: { dailyMessages: number | null };
  pro: { price: number; periodDays: number; dailyMessages: number | null; monthlyPremiumBudgetUsd: number | null };
}

interface CheckoutOrder {
  keyId: string;
  orderId: string;
  amount: number;
  currency: string;
  name: string;
  description: string;
  prefill: { email?: string; name?: string };
}

interface RazorpayResponse {
  razorpay_payment_id: string;
  razorpay_order_id: string;
  razorpay_signature: string;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => { open: () => void; on: (event: string, cb: (r: unknown) => void) => void };
  }
}

let razorpayLoader: Promise<void> | null = null;
function loadRazorpay(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  if (!razorpayLoader) {
    razorpayLoader = new Promise<void>((resolve, reject) => {
      const s = document.createElement('script');
      s.src = 'https://checkout.razorpay.com/v1/checkout.js';
      s.async = true;
      s.onload = () => resolve();
      s.onerror = () => {
        razorpayLoader = null;
        reject(new Error('Could not load the payment window'));
      };
      document.head.appendChild(s);
    });
  }
  return razorpayLoader;
}

const formatPrice = (amount: number, currency: string) =>
  new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

interface UpgradeModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const UpgradeModal: React.FC<UpgradeModalProps> = ({ isOpen, onClose }) => {
  const { user, openAuthModal, refreshUser } = useAuth();
  const [plans, setPlans] = useState<Plans | null>(null);
  const [status, setStatus] = useState<'idle' | 'starting' | 'verifying' | 'done'>('idle');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch('/api/billing/plans', { cache: 'no-store' });
        if (res.ok && !cancelled) setPlans(await res.json());
      } catch {}
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && status !== 'verifying' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, status]);

  if (!isOpen) return null;

  const isPro = user?.plan === 'pro' && (!user.planExpiresAt || new Date(user.planExpiresAt) > new Date());
  const proUntil = user?.planExpiresAt ? new Date(user.planExpiresAt).toLocaleDateString() : null;

  const verify = async (r: RazorpayResponse) => {
    setStatus('verifying');
    try {
      const res = await fetch('/api/billing/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Payment could not be verified');
      await refreshUser();
      setStatus('done');
    } catch (err) {
      // The webhook still activates Pro if the payment went through; tell the user what to expect
      setError(`${(err as Error).message}. If money was deducted, Pro will activate within a few minutes.`);
      setStatus('idle');
    }
  };

  const startCheckout = async () => {
    setError('');
    if (!user) {
      onClose();
      openAuthModal('register');
      return;
    }
    setStatus('starting');
    try {
      const res = await fetch('/api/billing/checkout', { method: 'POST' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || 'Could not start the payment');
      const order = data as CheckoutOrder;
      await loadRazorpay();
      const rzp = new window.Razorpay!({
        key: order.keyId,
        order_id: order.orderId,
        amount: order.amount,
        currency: order.currency,
        name: order.name,
        description: order.description,
        prefill: order.prefill,
        theme: { color: '#ea580c' },
        handler: (r: RazorpayResponse) => void verify(r),
        modal: { ondismiss: () => setStatus('idle') },
      });
      rzp.on('payment.failed', () => setError('Payment failed. No money was taken — please try again.'));
      rzp.open();
    } catch (err) {
      setError((err as Error).message);
      setStatus('idle');
    }
  };

  const freeLimit = plans?.free.dailyMessages;
  const proDaily = plans?.pro.dailyMessages;
  const price = plans ? formatPrice(plans.pro.price, plans.currency) : '…';
  const period = plans?.pro.periodDays === 30 ? 'month' : `${plans?.pro.periodDays ?? 30} days`;

  const feature = (text: string, strong = false) => (
    <li className="flex items-start gap-2">
      <Check className={`w-4 h-4 mt-0.5 shrink-0 ${strong ? 'text-orange-600 dark:text-orange-400' : 'text-gray-400'}`} />
      <span>{text}</span>
    </li>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md"
      onClick={() => status !== 'verifying' && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="upgrade-title"
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white dark:bg-[#18181b] border border-zinc-200 dark:border-zinc-800 rounded-2xl shadow-2xl p-6 sm:p-8 text-zinc-900 dark:text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          disabled={status === 'verifying'}
          aria-label="Close"
          className="absolute top-4 right-4 p-2 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 rounded-lg"
        >
          <X className="w-4 h-4" />
        </button>

        {status === 'done' ? (
          <div className="text-center py-8">
            <div className="mx-auto w-12 h-12 rounded-full bg-orange-500/10 text-orange-600 flex items-center justify-center mb-4">
              <Sparkles className="w-6 h-6" />
            </div>
            <h2 className="text-2xl font-semibold">You&apos;re on Pro</h2>
            <p className="mt-2 text-sm text-zinc-500 dark:text-zinc-400">
              Thanks for upgrading! Pro features are active now{proUntil ? ` until ${proUntil}` : ''}.
            </p>
            <button onClick={onClose} className="mt-6 px-5 py-2.5 rounded-xl bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 text-sm font-medium">
              Start chatting
            </button>
          </div>
        ) : (
          <>
            <h2 id="upgrade-title" className="text-2xl font-semibold tracking-tight text-center">
              Upgrade your plan
            </h2>
            <p className="mt-1.5 text-sm text-center text-zinc-500 dark:text-zinc-400">
              More messages and our most capable models for hard questions.
            </p>

            {!plans ? (
              <div className="mt-6 grid sm:grid-cols-2 gap-4 animate-pulse" aria-busy="true" aria-label="Loading plans">
                {[0, 1].map((i) => (
                  <div key={i} className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 space-y-4">
                    <div className="h-5 w-16 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="h-8 w-28 rounded bg-zinc-200 dark:bg-zinc-800" />
                    <div className="space-y-2.5 pt-2">
                      <div className="h-3.5 w-full rounded bg-zinc-200 dark:bg-zinc-800" />
                      <div className="h-3.5 w-5/6 rounded bg-zinc-200 dark:bg-zinc-800" />
                      <div className="h-3.5 w-3/4 rounded bg-zinc-200 dark:bg-zinc-800" />
                    </div>
                    <div className="h-10 w-full rounded-xl bg-zinc-200 dark:bg-zinc-800 mt-4" />
                  </div>
                ))}
              </div>
            ) : (
            <div className="mt-6 grid sm:grid-cols-2 gap-4">
              {/* Free */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 p-5 flex flex-col">
                <div className="text-lg font-semibold">Free</div>
                <div className="mt-1 text-3xl font-semibold">
                  {formatPrice(0, plans?.currency ?? 'INR')}
                  <span className="text-sm font-normal text-zinc-500"> /{period}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-zinc-600 dark:text-zinc-300 flex-1">
                  {feature(freeLimit ? `${freeLimit} messages a day` : 'Daily message limit')}
                  {feature('Fast, capable everyday models')}
                  {feature('Chat history across your devices')}
                </ul>
                <div className="mt-6 py-2.5 text-center text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 text-zinc-500">
                  {user && !isPro ? 'Your current plan' : 'Free forever'}
                </div>
              </div>

              {/* Pro */}
              <div className="rounded-2xl border-2 border-orange-500 p-5 flex flex-col relative">
                <span className="absolute -top-3 left-5 px-2 py-0.5 rounded-full bg-orange-500 text-white text-[11px] font-semibold">
                  Recommended
                </span>
                <div className="text-lg font-semibold">Pro</div>
                <div className="mt-1 text-3xl font-semibold">
                  {price}
                  <span className="text-sm font-normal text-zinc-500"> /{period}</span>
                </div>
                <ul className="mt-5 space-y-2.5 text-sm text-zinc-700 dark:text-zinc-200 flex-1">
                  {feature(proDaily ? `${proDaily} messages a day` : 'Unlimited messages', true)}
                  {feature('Top models (Claude Sonnet, GPT-6) for complex questions', true)}
                  {feature(
                    plans?.pro.monthlyPremiumBudgetUsd
                      ? 'Generous monthly premium allowance, then fast standard models'
                      : 'Premium models whenever a question needs them',
                    true,
                  )}
                  {feature('Everything in Free', true)}
                </ul>
                {isPro ? (
                  <div className="mt-6 py-2.5 text-center text-sm rounded-xl bg-orange-500/10 text-orange-700 dark:text-orange-300 font-medium">
                    Current plan{proUntil ? ` · until ${proUntil}` : ''}
                  </div>
                ) : (
                  <button
                    onClick={startCheckout}
                    disabled={status !== 'idle' || plans?.paymentsEnabled === false}
                    className="mt-6 py-2.5 rounded-xl bg-orange-600 hover:bg-orange-700 text-white text-sm font-semibold disabled:opacity-50 transition-colors"
                  >
                    {status === 'starting'
                      ? 'Opening payment…'
                      : status === 'verifying'
                        ? 'Confirming payment…'
                        : !user
                          ? 'Sign up to upgrade'
                          : `Upgrade to Pro`}
                  </button>
                )}
                {isPro && (
                  <button
                    onClick={startCheckout}
                    disabled={status !== 'idle' || plans?.paymentsEnabled === false}
                    className="mt-2 text-xs text-orange-600 dark:text-orange-400 hover:underline disabled:opacity-50"
                  >
                    Add another {period} ({price})
                  </button>
                )}
              </div>
            </div>
            )}

            {plans?.paymentsEnabled === false && (
              <p className="mt-4 text-center text-xs text-zinc-500">Payments aren&apos;t enabled yet. Please check back soon.</p>
            )}
            {error && (
              <div role="alert" className="mt-4 p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-red-600 dark:text-red-400 text-xs">
                {error}
              </div>
            )}
            <p className="mt-4 text-center text-[11px] text-zinc-400">
              Secure payment by Razorpay (UPI, cards, netbanking). Pro lasts {plans?.pro.periodDays ?? 30} days per payment and does
              not auto-renew.
            </p>
          </>
        )}
      </div>
    </div>
  );
};
