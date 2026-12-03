"use client";

import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import Footer from "@/components/Footer";
import SiteHeader from "@/components/SiteHeader";
import { useCart, type WholesaleMembership } from "@/context/CartContext";
import { supabase } from "@/lib/supabase";

interface WholesaleRules {
  minOrderValue: number;
  membershipFee: number;
  membershipMonths: number;
}

interface WholesaleAccessClientProps {
  rules: WholesaleRules;
  refundWording: string;
}

export default function WholesaleAccessClient({
  rules,
  refundWording,
}: WholesaleAccessClientProps) {
  const [signedIn, setSignedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [membership, setMembership] = useState<WholesaleMembership | null>(
    null
  );
  const [statusLoading, setStatusLoading] = useState(false);
  const [statusError, setStatusError] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [gstin, setGstin] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [note, setNote] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formMessage, setFormMessage] = useState("");
  const {
    wholesaleMode,
    wholesaleModeLoading,
    enableWholesaleMode,
    disableWholesaleMode,
  } = useCart();

  const loadStatus = useCallback(async () => {
    setStatusLoading(true);
    setStatusError("");
    try {
      const response = await fetch("/api/wholesale/status", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to load membership status.");
      }
      setMembership(result as WholesaleMembership);
    } catch {
      setStatusError("Unable to load your membership status. Please retry.");
    } finally {
      setStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const setUserState = (isSignedIn: boolean) => {
      if (!active) return;
      setSignedIn(isSignedIn);
      setAuthReady(true);
      if (!isSignedIn) {
        setMembership(null);
      }
    };
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUserState(Boolean(session?.user));
    });

    void supabase.auth
      .getUser()
      .then(({ data, error }) => {
        setUserState(!error && Boolean(data.user));
      })
      .catch(() => setUserState(false));

    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (signedIn) {
      void loadStatus();
    }
  }, [signedIn, loadStatus]);

  async function submitRequest(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setFormError("");
    setFormMessage("");
    try {
      const response = await fetch("/api/wholesale/request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          business_name: businessName.trim(),
          gstin: gstin.trim(),
          phone: phone.trim(),
          city: city.trim(),
          note: note.trim(),
        }),
      });
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to submit your request.");
      }
      setFormMessage(result.message || "Your request has been submitted.");
      setBusinessName("");
      setGstin("");
      setPhone("");
      setCity("");
      setNote("");
      await loadStatus();
    } catch (error) {
      setFormError(
        error instanceof Error
          ? error.message
          : "Unable to submit your request. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  const inputClassName =
    "mt-1 min-h-11 w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-ink outline-none focus:border-brand-dark focus:ring-2 focus:ring-brand/30";
  const validUntil = membership?.validUntil
    ? new Date(`${membership.validUntil}T00:00:00`).toLocaleDateString("en-IN")
    : null;
  const expired =
    membership?.status === "active" && membership.eligible === false;

  return (
    <div className="min-h-screen bg-surface text-ink">
      <SiteHeader />
      <main className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
        <header className="rounded-2xl bg-brand-dark px-5 py-8 text-brand-soft shadow-sm sm:px-8">
          <p className="text-sm font-semibold uppercase tracking-wide text-accent">
            Invite-only access
          </p>
          <h1 className="mt-2 text-3xl font-bold tracking-tight sm:text-4xl">
            Wholesale membership
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-white/85 sm:text-base">
            For retailers and resellers who buy regularly and want access to
            member pricing across the catalogue.
          </p>
        </header>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-semibold text-gray-900">
              Member benefits
            </h2>
            <ul className="mt-4 list-inside list-disc space-y-2 text-sm leading-6 text-gray-700">
              <li>Wholesale prices across the catalogue</li>
              <li>
                Minimum goods order of ₹
                {rules.minOrderValue.toLocaleString("en-IN")}
              </li>
            </ul>
            <p className="mt-5 text-sm text-gray-700">
              Membership fee:{" "}
              <span className="font-semibold">
                ₹{rules.membershipFee.toLocaleString("en-IN")}
              </span>
            </p>
            <p className="mt-1 text-sm text-gray-700">
              Validity:{" "}
              <span className="font-semibold">
                {rules.membershipMonths} months
              </span>{" "}
              from activation.
            </p>
          </section>

          <section className="rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
            <h2 className="text-xl font-semibold text-gray-900">How it works</h2>
            <ol className="mt-4 space-y-3 text-sm leading-6 text-gray-700">
              <li><span className="font-semibold text-brand-dark">1.</span> Sign in with Google.</li>
              <li><span className="font-semibold text-brand-dark">2.</span> Send your wholesale access request.</li>
              <li><span className="font-semibold text-brand-dark">3.</span> We contact you on WhatsApp with payment details.</li>
              <li><span className="font-semibold text-brand-dark">4.</span> Once payment is confirmed, we switch on your access.</li>
            </ol>
          </section>
        </div>

        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-semibold text-gray-900">
            Membership terms
          </h2>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-gray-600">
            <li>The fee is for access to wholesale prices.</li>
            <li>
              Access is valid for {rules.membershipMonths} months from
              activation.
            </li>
            <li>
              <span className="font-semibold text-gray-800">
                Refund wording (editable):
              </span>{" "}
              {refundWording}
            </li>
          </ul>
        </section>

        <section className="mt-6 rounded-2xl border border-gray-200 bg-white p-5 shadow-sm sm:p-7">
          <h2 className="text-xl font-semibold text-gray-900">
            Your membership
          </h2>
          {!authReady ? (
            <p className="mt-3 text-sm text-gray-600">Checking sign-in...</p>
          ) : !signedIn ? (
            <div className="mt-4">
              <p className="text-sm leading-6 text-gray-600">
                Sign in to submit a request and see your membership status.
              </p>
              <Link
                href="/account/login?next=%2Fwholesale"
                className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-brand px-5 py-2 font-semibold text-on-brand hover:bg-brand-dark hover:text-brand-soft"
              >
                Sign in to request access
              </Link>
            </div>
          ) : (
            <div className="mt-4">
              {statusLoading ? (
                <p className="text-sm text-gray-600">Loading membership status...</p>
              ) : statusError ? (
                <div>
                  <p className="text-sm text-red-700" role="alert">{statusError}</p>
                  <button
                    type="button"
                    onClick={() => void loadStatus()}
                    className="mt-3 min-h-10 rounded-lg border border-gray-300 px-4 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50"
                  >
                    Retry
                  </button>
                </div>
              ) : membership?.eligible ? (
                <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4">
                  <p className="font-semibold text-emerald-900">Active</p>
                  {validUntil && (
                    <p className="mt-1 text-sm text-emerald-800">
                      Valid until {validUntil}
                    </p>
                  )}
                  <button
                    type="button"
                    disabled={wholesaleModeLoading}
                    onClick={() =>
                      wholesaleMode
                        ? disableWholesaleMode()
                        : void enableWholesaleMode()
                    }
                    className="mt-3 min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-dark disabled:opacity-60"
                  >
                    {wholesaleMode
                      ? "Switch to retail prices"
                      : wholesaleModeLoading
                        ? "Loading prices..."
                        : "Turn on wholesale prices"}
                  </button>
                </div>
              ) : expired ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Expired — contact us to renew.
                </p>
              ) : membership?.status === "revoked" ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                  Revoked — contact us to renew.
                </p>
              ) : (
                <>
                  {membership?.status === "requested" && (
                    <p className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
                      Requested — we&apos;ll contact you on WhatsApp.
                    </p>
                  )}
                  {formMessage && (
                    <p className="mb-4 text-sm text-green-700" role="status">
                      {formMessage}
                    </p>
                  )}
                  <form onSubmit={submitRequest} className="space-y-4">
                    <div>
                      <label htmlFor="wholesale-business" className="block text-sm font-medium text-gray-800">
                        Business name
                      </label>
                      <input
                        id="wholesale-business"
                        type="text"
                        minLength={2}
                        maxLength={100}
                        required
                        value={businessName}
                        onChange={(event) => setBusinessName(event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label htmlFor="wholesale-gstin" className="block text-sm font-medium text-gray-800">
                        GSTIN <span className="font-normal text-gray-500">(optional)</span>
                      </label>
                      <input
                        id="wholesale-gstin"
                        type="text"
                        autoCapitalize="characters"
                        maxLength={15}
                        value={gstin}
                        onChange={(event) => setGstin(event.target.value.toUpperCase())}
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label htmlFor="wholesale-phone" className="block text-sm font-medium text-gray-800">
                        WhatsApp mobile number
                      </label>
                      <input
                        id="wholesale-phone"
                        type="tel"
                        inputMode="tel"
                        autoComplete="tel"
                        maxLength={32}
                        required
                        value={phone}
                        onChange={(event) => setPhone(event.target.value)}
                        className={inputClassName}
                      />
                      <p className="mt-1 text-xs text-gray-500">
                        Enter a 10-digit Indian mobile number.
                      </p>
                    </div>
                    <div>
                      <label htmlFor="wholesale-city" className="block text-sm font-medium text-gray-800">
                        City
                      </label>
                      <input
                        id="wholesale-city"
                        type="text"
                        maxLength={60}
                        required
                        value={city}
                        onChange={(event) => setCity(event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                    <div>
                      <label htmlFor="wholesale-note" className="block text-sm font-medium text-gray-800">
                        What do you resell?
                      </label>
                      <textarea
                        id="wholesale-note"
                        rows={3}
                        maxLength={300}
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        className={inputClassName}
                      />
                    </div>
                    {formError && (
                      <p className="text-sm text-red-700" role="alert">
                        {formError}
                      </p>
                    )}
                    <button
                      type="submit"
                      disabled={submitting}
                      className="min-h-11 rounded-lg bg-brand px-5 py-2 font-semibold text-on-brand hover:bg-brand-dark hover:text-brand-soft disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {submitting
                        ? "Sending request..."
                        : membership?.status === "requested"
                          ? "Update request"
                          : "Request wholesale access"}
                    </button>
                  </form>
                </>
              )}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </div>
  );
}
