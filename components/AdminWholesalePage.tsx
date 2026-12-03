"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  WHOLESALE_RULES,
} from "@/lib/wholesale-rules";
import { PAYMENT_DETAILS_TEXT } from "@/lib/orderMessages";
import { normalizeIndianMobileNumber } from "@/lib/indian-mobile";

type MemberStatus = "requested" | "active" | "revoked";
type MemberTab = "requests" | "active" | "expiring" | "expired-revoked";
type MemberAction = "activate" | "renew" | "revoke" | "reinstate";

interface MemberSummary {
  user_id: string;
  status: MemberStatus;
  business_name: string | null;
  city: string | null;
  phone: string | null;
  valid_until: string | null;
  fee_amount: number | string | null;
  fee_reference: string | null;
  fee_paid_at: string | null;
  created_at: string;
}

interface WholesaleMember extends MemberSummary {
  gstin: string | null;
  note: string | null;
  valid_from: string | null;
  approved_by: string | null;
  approved_at: string | null;
  admin_notes: string | null;
  updated_at: string;
}

interface Payment {
  id: number | string;
  amount: number | string;
  reference: string | null;
  paid_at: string;
  valid_until: string;
  recorded_by: string | null;
  business_name: string | null;
}

interface WholesaleOrder {
  order_no: string;
  created_at: string;
  grand_total: number | string;
}

interface MemberDetail {
  member: WholesaleMember;
  email: string | null;
  payments: Payment[];
  orders: WholesaleOrder[];
}

const TABS: { id: MemberTab; label: string }[] = [
  { id: "requests", label: "Requests" },
  { id: "active", label: "Active" },
  { id: "expiring", label: "Expiring" },
  { id: "expired-revoked", label: "Expired and Revoked" },
];
const PAGE_SIZE = 25;

function getTodayInKolkata(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return year && month && day ? `${year}-${month}-${day}` : "";
}

function addDays(dateString: string, days: number): string {
  const date = new Date(`${dateString}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function displayDate(value: string | null | undefined): string {
  if (!value) return "—";
  const date = /^\d{4}-\d{2}-\d{2}$/.test(value)
    ? new Date(`${value}T00:00:00Z`)
    : new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata" });
}

function displayDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : date.toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });
}

function isExpired(member: MemberSummary, today: string): boolean {
  return (
    member.status === "active" &&
    Boolean(member.valid_until) &&
    (member.valid_until as string) < today
  );
}

function isExpiring(member: MemberSummary, today: string, endDate: string): boolean {
  return (
    member.status === "active" &&
    Boolean(member.valid_until) &&
    (member.valid_until as string) >= today &&
    (member.valid_until as string) <= endDate
  );
}

function getStatusLabel(member: MemberSummary, today: string): string {
  if (member.status === "active" && isExpired(member, today)) return "Expired";
  return member.status.charAt(0).toUpperCase() + member.status.slice(1);
}

function statusClass(member: MemberSummary, today: string): string {
  if (member.status === "requested") return "bg-amber-100 text-amber-900";
  if (member.status === "revoked") return "bg-red-100 text-red-800";
  if (isExpired(member, today)) return "bg-slate-200 text-slate-700";
  return "bg-emerald-100 text-emerald-800";
}

function whatsappLink(phone: string | null, message: string): string | null {
  const normalizedPhone = normalizeIndianMobileNumber(phone);
  if (!normalizedPhone) return null;
  return `https://wa.me/91${normalizedPhone}?text=${encodeURIComponent(message)}`;
}

export default function AdminWholesalePage() {
  const [members, setMembers] = useState<MemberSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState("");
  const [activeTab, setActiveTab] = useState<MemberTab>("requests");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState("");
  const [adminNotes, setAdminNotes] = useState("");
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesMessage, setNotesMessage] = useState("");
  const [notesError, setNotesError] = useState("");
  const [action, setAction] = useState<MemberAction | null>(null);
  const [feeAmount, setFeeAmount] = useState(
    String(WHOLESALE_RULES.membershipFee)
  );
  const [paymentReference, setPaymentReference] = useState("");
  const [validFrom, setValidFrom] = useState(getTodayInKolkata);
  const [validForMonths, setValidForMonths] = useState(
    String(WHOLESALE_RULES.membershipMonths)
  );
  const [actionError, setActionError] = useState("");
  const [actionNotice, setActionNotice] = useState("");
  const [savingAction, setSavingAction] = useState(false);

  const today = getTodayInKolkata();
  const expiringEnd = today ? addDays(today, 30) : "";

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setListError("");
    try {
      const response = await fetch("/api/admin/wholesale", {
        cache: "no-store",
      });
      const result = await response.json();
      if (!response.ok || !Array.isArray(result.members)) {
        throw new Error(result.error || "Unable to load wholesale members.");
      }
      setMembers(result.members as MemberSummary[]);
    } catch (error) {
      setListError(
        error instanceof Error
          ? error.message
          : "Unable to load wholesale members."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadMemberDetail = useCallback(async (userId: string) => {
    setSelectedId(userId);
    setDetail(null);
    setDetailLoading(true);
    setDetailError("");
    setNotesMessage("");
    setNotesError("");
    try {
      const response = await fetch(
        `/api/admin/wholesale/${encodeURIComponent(userId)}`,
        { cache: "no-store" }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to load member details.");
      }
      setDetail(result as MemberDetail);
      setAdminNotes(result.member.admin_notes ?? "");
    } catch (error) {
      setDetailError(
        error instanceof Error
          ? error.message
          : "Unable to load member details."
      );
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const counts = useMemo(() => {
    const result: Record<MemberTab, number> = {
      requests: 0,
      active: 0,
      expiring: 0,
      "expired-revoked": 0,
    };
    for (const member of members) {
      if (member.status === "requested") result.requests += 1;
      if (member.status === "active" && !isExpired(member, today)) {
        result.active += 1;
      }
      if (isExpiring(member, today, expiringEnd)) result.expiring += 1;
      if (
        member.status === "revoked" ||
        isExpired(member, today)
      ) {
        result["expired-revoked"] += 1;
      }
    }
    return result;
  }, [members, today, expiringEnd]);

  const filteredMembers = useMemo(() => {
    const normalizedSearch = search.trim().toLowerCase();
    return members.filter((member) => {
      const tabMatch =
        activeTab === "requests"
          ? member.status === "requested"
          : activeTab === "active"
            ? member.status === "active" && !isExpired(member, today)
            : activeTab === "expiring"
              ? isExpiring(member, today, expiringEnd)
              : member.status === "revoked" || isExpired(member, today);
      if (!tabMatch) return false;
      if (!normalizedSearch) return true;
      return [member.business_name, member.city, member.phone]
        .some((value) => value?.toLowerCase().includes(normalizedSearch));
    });
  }, [members, activeTab, search, today, expiringEnd]);

  const pageCount = Math.max(1, Math.ceil(filteredMembers.length / PAGE_SIZE));
  const visibleMembers = filteredMembers.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE
  );

  function openAction(nextAction: MemberAction) {
    setAction(nextAction);
    setActionError("");
    setFeeAmount(String(WHOLESALE_RULES.membershipFee));
    setPaymentReference("");
    setValidFrom(getTodayInKolkata());
    setValidForMonths(String(WHOLESALE_RULES.membershipMonths));
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId || !action) return;
    setSavingAction(true);
    setActionError("");
    try {
      const body =
        action === "activate" || action === "renew"
          ? {
              action,
              fee_amount: Number(feeAmount),
              payment_reference: paymentReference.trim(),
              valid_from: validFrom,
              valid_for_months: Number(validForMonths),
            }
          : { action };
      const response = await fetch(
        `/api/admin/wholesale/${encodeURIComponent(selectedId)}/action`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to update membership.");
      }
      const successText =
        action === "activate"
          ? "Membership activated."
          : action === "renew"
            ? "Membership renewed."
            : action === "revoke"
              ? "Membership revoked."
              : "Member reinstated as requested.";
      setActionNotice(successText);
      setAction(null);
      await Promise.all([loadMembers(), loadMemberDetail(selectedId)]);
    } catch (error) {
      setActionError(
        error instanceof Error
          ? error.message
          : "Unable to update membership."
      );
    } finally {
      setSavingAction(false);
    }
  }

  async function saveAdminNotes(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedId) return;
    setSavingNotes(true);
    setNotesMessage("");
    setNotesError("");
    try {
      const response = await fetch(
        `/api/admin/wholesale/${encodeURIComponent(selectedId)}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ admin_notes: adminNotes }),
        }
      );
      const result = await response.json();
      if (!response.ok) {
        throw new Error(result.error || "Unable to save admin notes.");
      }
      setDetail((current) =>
        current
          ? {
              ...current,
              member: {
                ...current.member,
                admin_notes: result.admin_notes,
                updated_at: result.updated_at,
              },
            }
          : current
      );
      setNotesMessage("Admin notes saved.");
    } catch (error) {
      setNotesError(
        error instanceof Error ? error.message : "Unable to save admin notes."
      );
    } finally {
      setSavingNotes(false);
    }
  }

  const isFeeAction = action === "activate" || action === "renew";
  const paymentDetailsUrl = detail
    ? whatsappLink(detail.member.phone, PAYMENT_DETAILS_TEXT)
    : null;
  const welcomeUrl =
    detail?.member.status === "active" &&
    !isExpired(detail.member, today) &&
    detail.member.valid_until
    ? whatsappLink(
        detail.member.phone,
        `Welcome to wholesale access. Your access is active until ${displayDate(detail.member.valid_until)}.`
      )
    : null;
  const renewalUrl =
    detail?.member.status === "active" && detail.member.valid_until
    ? whatsappLink(
        detail.member.phone,
        `A reminder that your wholesale access ends on ${displayDate(detail.member.valid_until)}. Contact us to renew.`
      )
    : null;

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Wholesale members</h1>
          <p className="mt-1 text-slate-500">
            Review requests, manage access, payments and wholesale orders.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadMembers()}
          disabled={loading}
          className="min-h-10 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60"
        >
          Refresh
        </button>
      </header>

      {actionNotice && (
        <p className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800" role="status">
          {actionNotice}
        </p>
      )}
      {listError && (
        <p className="mb-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert">
          {listError}
        </p>
      )}

      <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label="Wholesale member status">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => {
              setActiveTab(tab.id);
              setPage(1);
            }}
            className={`min-h-10 rounded-lg border px-4 py-2 text-sm font-semibold ${
              activeTab === tab.id
                ? "border-brand bg-brand text-on-brand"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50"
            }`}
          >
            {tab.label}{" "}
            <span className="ml-1 opacity-80">({counts[tab.id]})</span>
          </button>
        ))}
      </div>

      <label className="mb-4 block max-w-lg">
        <span className="sr-only">Search wholesale members</span>
        <input
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value);
            setPage(1);
          }}
          placeholder="Search business name, city or phone"
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
        />
      </label>

      <div className="overflow-x-auto rounded-xl bg-white shadow">
        <table className="w-full min-w-[900px]">
          <thead className="bg-slate-100">
            <tr className="text-left text-sm text-slate-700">
              <th className="px-4 py-3">Business</th>
              <th className="px-4 py-3">City</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Valid until</th>
              <th className="px-4 py-3">Last fee paid</th>
              <th className="px-4 py-3">Request date</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">Loading wholesale members...</td></tr>
            ) : visibleMembers.length === 0 ? (
              <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No members match this view.</td></tr>
            ) : (
              visibleMembers.map((member) => (
                <tr key={member.user_id} className="border-t border-slate-100 hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => void loadMemberDetail(member.user_id)}
                      className="text-left font-semibold text-blue-700 hover:underline"
                    >
                      {member.business_name || "Unnamed business"}
                    </button>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{member.city || "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(member, today)}`}>
                      {getStatusLabel(member, today)}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">{displayDate(member.valid_until)}</td>
                  <td className="px-4 py-3 text-slate-700">{displayDateTime(member.fee_paid_at)}</td>
                  <td className="px-4 py-3 text-slate-700">{displayDateTime(member.created_at)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-600">
        <p>
          {filteredMembers.length === 0
            ? "0 members"
            : `${(page - 1) * PAGE_SIZE + 1}–${Math.min(
                page * PAGE_SIZE,
                filteredMembers.length
              )} of ${filteredMembers.length}`}
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={page <= 1}
            className="min-h-9 rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:cursor-not-allowed disabled:opacity-40"
          >
            Previous
          </button>
          <span>Page {page} of {pageCount}</span>
          <button
            type="button"
            onClick={() => setPage((current) => Math.min(pageCount, current + 1))}
            disabled={page >= pageCount}
            className="min-h-9 rounded-md border border-slate-300 bg-white px-3 py-1 font-medium disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next
          </button>
        </div>
      </div>

      {selectedId && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <button
            type="button"
            aria-label="Close member details"
            onClick={() => {
              setSelectedId(null);
              setDetail(null);
            }}
            className="absolute inset-0 cursor-default"
          />
          <aside className="relative z-10 h-full w-full max-w-2xl overflow-y-auto bg-slate-100 shadow-2xl">
            <div className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white px-5 py-4">
              <h2 className="text-xl font-bold text-slate-900">Member details</h2>
              <button
                type="button"
                onClick={() => {
                  setSelectedId(null);
                  setDetail(null);
                }}
                className="rounded-md px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-slate-100"
              >
                Close
              </button>
            </div>

            {detailLoading ? (
              <p className="p-6 text-sm text-slate-600">Loading member details...</p>
            ) : detailError ? (
              <p className="m-5 rounded-lg bg-red-50 p-4 text-sm text-red-800" role="alert">{detailError}</p>
            ) : detail ? (
              <div className="space-y-4 p-4 sm:p-5">
                <section className="rounded-xl bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h3 className="text-lg font-bold text-slate-900">
                        {detail.member.business_name || "Unnamed business"}
                      </h3>
                      <p className="mt-1 text-sm text-slate-600">
                        {detail.email || "No account email"}
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass(detail.member, today)}`}>
                      {getStatusLabel(detail.member, today)}
                    </span>
                  </div>
                  <dl className="mt-4 grid gap-x-4 gap-y-3 text-sm sm:grid-cols-2">
                    <DetailField label="User ID" value={detail.member.user_id} />
                    <DetailField label="Business name" value={detail.member.business_name} />
                    <DetailField label="GSTIN" value={detail.member.gstin} />
                    <DetailField label="Phone" value={detail.member.phone} />
                    <DetailField label="City" value={detail.member.city} />
                    <DetailField label="Request date" value={displayDateTime(detail.member.created_at)} />
                    <DetailField label="Fee amount" value={detail.member.fee_amount == null ? null : `₹${Number(detail.member.fee_amount).toLocaleString("en-IN")}`} />
                    <DetailField label="Fee reference" value={detail.member.fee_reference} />
                    <DetailField label="Last fee paid" value={displayDateTime(detail.member.fee_paid_at)} />
                    <DetailField label="Valid from" value={displayDate(detail.member.valid_from)} />
                    <DetailField label="Valid until" value={displayDate(detail.member.valid_until)} />
                    <DetailField label="Approved by" value={detail.member.approved_by} />
                    <DetailField label="Approved at" value={displayDateTime(detail.member.approved_at)} />
                    <DetailField label="Updated at" value={displayDateTime(detail.member.updated_at)} />
                    <div className="sm:col-span-2">
                      <dt className="font-medium text-slate-500">Member note</dt>
                      <dd className="mt-1 whitespace-pre-wrap text-slate-800">{detail.member.note || "—"}</dd>
                    </div>
                  </dl>

                  <div className="mt-5 flex flex-wrap gap-2">
                    {detail.member.status === "requested" && (
                      <button
                        type="button"
                        onClick={() => openAction("activate")}
                        className="min-h-10 rounded-lg bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800"
                      >
                        Approve / Activate
                      </button>
                    )}
                    {detail.member.status === "active" && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAction("renew")}
                          className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-dark"
                        >
                          Renew / Extend
                        </button>
                        <button
                          type="button"
                          onClick={() => openAction("revoke")}
                          className="min-h-10 rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700 hover:bg-red-50"
                        >
                          Revoke
                        </button>
                      </>
                    )}
                    {detail.member.status === "revoked" && (
                      <button
                        type="button"
                        onClick={() => openAction("reinstate")}
                        className="min-h-10 rounded-lg bg-brand px-4 py-2 text-sm font-semibold text-on-brand hover:bg-brand-dark"
                      >
                        Reinstate
                      </button>
                    )}
                    {paymentDetailsUrl && (
                      <a
                        href={paymentDetailsUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center rounded-lg border border-green-300 bg-green-50 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
                      >
                        Send payment details
                      </a>
                    )}
                    {welcomeUrl && (
                      <a
                        href={welcomeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center rounded-lg border border-green-300 bg-green-50 px-4 py-2 text-sm font-semibold text-green-800 hover:bg-green-100"
                      >
                        Welcome
                      </a>
                    )}
                    {renewalUrl && (
                      <a
                        href={renewalUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-10 items-center rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-900 hover:bg-amber-100"
                      >
                        Renewal reminder
                      </a>
                    )}
                    {detail.member.phone &&
                      !normalizeIndianMobileNumber(detail.member.phone) && (
                        <span className="self-center text-xs text-red-700">
                          Phone is not a valid Indian mobile number for WhatsApp.
                        </span>
                      )}
                  </div>
                </section>

                <section className="rounded-xl bg-white p-5 shadow-sm">
                  <h3 className="font-semibold text-slate-900">Admin notes</h3>
                  <form onSubmit={saveAdminNotes} className="mt-3">
                    <textarea
                      value={adminNotes}
                      maxLength={1000}
                      rows={4}
                      onChange={(event) => setAdminNotes(event.target.value)}
                      className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 outline-none focus:border-brand focus:ring-2 focus:ring-brand/20"
                    />
                    <div className="mt-2 flex items-center justify-between gap-3">
                      <span className="text-xs text-slate-500">{adminNotes.length}/1000</span>
                      <button
                        type="submit"
                        disabled={savingNotes}
                        className="min-h-9 rounded-lg bg-slate-800 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-700 disabled:opacity-60"
                      >
                        {savingNotes ? "Saving..." : "Save notes"}
                      </button>
                    </div>
                    {notesMessage && <p className="mt-2 text-sm text-emerald-700" role="status">{notesMessage}</p>}
                    {notesError && <p className="mt-2 text-sm text-red-700" role="alert">{notesError}</p>}
                  </form>
                </section>

                <section className="overflow-hidden rounded-xl bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h3 className="font-semibold text-slate-900">Payment history</h3>
                  </div>
                  {detail.payments.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-slate-500">No recorded payments.</p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[560px] text-sm">
                        <thead className="bg-slate-50 text-left text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Paid at</th>
                            <th className="px-4 py-3">Amount</th>
                            <th className="px-4 py-3">Reference</th>
                            <th className="px-4 py-3">Valid until</th>
                            <th className="px-4 py-3">Recorded by</th>
                          </tr>
                        </thead>
                        <tbody>
                          {detail.payments.map((payment) => (
                            <tr key={String(payment.id)} className="border-t border-slate-100">
                              <td className="px-4 py-3">{displayDateTime(payment.paid_at)}</td>
                              <td className="px-4 py-3">₹{Number(payment.amount).toLocaleString("en-IN")}</td>
                              <td className="px-4 py-3">{payment.reference || "—"}</td>
                              <td className="px-4 py-3">{displayDate(payment.valid_until)}</td>
                              <td className="px-4 py-3">{payment.recorded_by || "—"}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="overflow-hidden rounded-xl bg-white shadow-sm">
                  <div className="border-b border-slate-100 px-5 py-4">
                    <h3 className="font-semibold text-slate-900">Wholesale orders</h3>
                  </div>
                  {detail.orders.length === 0 ? (
                    <p className="px-5 py-4 text-sm text-slate-500">No wholesale orders.</p>
                  ) : (
                    <table className="w-full text-sm">
                      <thead className="bg-slate-50 text-left text-slate-500">
                        <tr>
                          <th className="px-4 py-3">Order number</th>
                          <th className="px-4 py-3">Date</th>
                          <th className="px-4 py-3 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detail.orders.map((order) => (
                          <tr key={order.order_no} className="border-t border-slate-100">
                            <td className="px-4 py-3">{order.order_no}</td>
                            <td className="px-4 py-3">{displayDateTime(order.created_at)}</td>
                            <td className="px-4 py-3 text-right">₹{Number(order.grand_total).toLocaleString("en-IN")}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </section>
              </div>
            ) : null}
          </aside>
        </div>
      )}

      {action && detail && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/50 p-4">
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="wholesale-action-title"
            className="w-full max-w-lg rounded-xl bg-white p-5 shadow-2xl sm:p-7"
          >
            <h2 id="wholesale-action-title" className="text-xl font-bold text-slate-900">
              {action === "activate"
                ? "Approve and activate membership?"
                : action === "renew"
                  ? "Renew wholesale membership?"
                  : action === "revoke"
                    ? "Revoke wholesale access?"
                    : "Reinstate this member?"}
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              {detail.member.business_name || "This member"}
              {action === "revoke"
                ? " will lose wholesale access."
                : action === "reinstate"
                  ? " will return to requested status."
                  : " will have wholesale access enabled after this action."}
            </p>
            <form onSubmit={submitAction} className="mt-5 space-y-4">
              {isFeeAction && (
                <>
                  <div>
                    <label htmlFor="wholesale-fee" className="block text-sm font-medium text-slate-700">
                      Fee amount (₹)
                    </label>
                    <input
                      id="wholesale-fee"
                      type="number"
                      min="0"
                      max="1000000"
                      step="0.01"
                      required
                      value={feeAmount}
                      onChange={(event) => setFeeAmount(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="wholesale-payment-reference" className="block text-sm font-medium text-slate-700">
                      Payment reference {Number(feeAmount) > 0 ? "(required)" : "(optional)"}
                    </label>
                    <input
                      id="wholesale-payment-reference"
                      type="text"
                      maxLength={200}
                      required={Number(feeAmount) > 0}
                      value={paymentReference}
                      onChange={(event) => setPaymentReference(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="wholesale-valid-from" className="block text-sm font-medium text-slate-700">
                      Valid from
                    </label>
                    <input
                      id="wholesale-valid-from"
                      type="date"
                      required
                      value={validFrom}
                      onChange={(event) => setValidFrom(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="wholesale-valid-months" className="block text-sm font-medium text-slate-700">
                      Valid for (months)
                    </label>
                    <input
                      id="wholesale-valid-months"
                      type="number"
                      min="1"
                      max="60"
                      step="1"
                      required
                      value={validForMonths}
                      onChange={(event) => setValidForMonths(event.target.value)}
                      className="mt-1 min-h-11 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </>
              )}
              {actionError && (
                <p className="text-sm text-red-700" role="alert">{actionError}</p>
              )}
              <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={() => setAction(null)}
                  disabled={savingAction}
                  className="min-h-10 rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingAction}
                  className={`min-h-10 rounded-lg px-4 py-2 text-sm font-semibold text-white disabled:opacity-60 ${
                    action === "revoke"
                      ? "bg-red-700 hover:bg-red-800"
                      : "bg-brand-dark hover:bg-brand"
                  }`}
                >
                  {savingAction
                    ? "Saving..."
                    : action === "activate"
                      ? "Confirm activation"
                      : action === "renew"
                        ? "Confirm renewal"
                        : action === "revoke"
                          ? "Confirm revoke"
                          : "Confirm reinstate"}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </>
  );
}

function DetailField({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="font-medium text-slate-500">{label}</dt>
      <dd className="mt-1 break-words text-slate-800">{value || "—"}</dd>
    </div>
  );
}
