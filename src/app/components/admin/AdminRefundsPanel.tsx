import { useMemo, useState } from 'react';
import {
  RotateCcw,
  Search,
  CheckCircle2,
  XCircle,
  Clock,
  Image as ImageIcon,
  ShieldAlert,
  Copy,
  RefreshCcw,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { formatNaira, formatOrderCode } from '../../../lib/utils';
import {
  getSignedEvidenceUrl,
  type RefundRequestRecord,
  type RefundStatus,
} from '../../../lib/api';
import { adminCardClass, adminInputClass, adminLabelClass, safeFormatDate } from './adminShared';

interface AdminRefundsPanelProps {
  refundRequests: RefundRequestRecord[];
  onRefresh: () => void;
  onUpdateRefund: (
    id: string,
    updates: {
      status?: RefundStatus;
      approved_amount?: number | null;
      refund_reference?: string | null;
      admin_note?: string | null;
    }
  ) => Promise<void>;
}

const REASON_LABELS: Record<string, string> = {
  damaged: 'Damaged or Defective Item',
  wrong_item: 'Wrong Item Delivered',
  missing_item: 'Missing Item in Parcel',
  cancelled_paid: 'Cancelled Paid Order',
  change_of_mind: 'Changed Mind (Unused)',
  other: 'Other Issue',
};

function getRefundBadge(status: RefundStatus): { label: string; className: string } {
  switch (status) {
    case 'approved':
      return {
        label: 'Approved',
        className:
          'bg-blue-50 text-blue-800 border-blue-200 dark:bg-blue-950/60 dark:text-blue-200 dark:border-blue-800',
      };
    case 'refunded':
      return {
        label: 'Refund Paid / Settled',
        className:
          'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-800',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className:
          'bg-rose-50 text-rose-800 border-rose-200 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-800',
      };
    case 'under_review':
      return {
        label: 'Inspecting / Under Review',
        className:
          'bg-indigo-50 text-indigo-800 border-indigo-200 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-800',
      };
    default:
      return {
        label: 'Waiting Review',
        className:
          'bg-amber-50 text-amber-900 border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
      };
  }
}

export function AdminRefundsPanel({
  refundRequests,
  onRefresh,
  onUpdateRefund,
}: AdminRefundsPanelProps) {
  const [filter, setFilter] = useState<'all' | RefundStatus>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, { amount: string; ref: string; note: string }>
  >({});
  const [evidencePreviewUrl, setEvidencePreviewUrl] = useState<string | null>(null);
  const [loadingEvidenceId, setLoadingEvidenceId] = useState<string | null>(null);

  const counts = useMemo(
    () => ({
      all: refundRequests.length,
      pending: refundRequests.filter((r) => r.status === 'pending').length,
      under_review: refundRequests.filter((r) => r.status === 'under_review').length,
      approved: refundRequests.filter((r) => r.status === 'approved').length,
      refunded: refundRequests.filter((r) => r.status === 'refunded').length,
      rejected: refundRequests.filter((r) => r.status === 'rejected').length,
    }),
    [refundRequests]
  );

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return refundRequests.filter((r) => {
      const matchesStatus = filter === 'all' || r.status === filter;
      if (!matchesStatus) return false;
      if (!q) return true;
      return (
        formatOrderCode(r.order, r.order_id).toLowerCase().includes(q) ||
        String(r.order_id || '').toLowerCase().includes(q) ||
        String(r.order?.customer_name || '').toLowerCase().includes(q) ||
        String(r.order?.customer_phone || '').toLowerCase().includes(q) ||
        String(r.account_name || '').toLowerCase().includes(q) ||
        String(r.account_number || '').toLowerCase().includes(q) ||
        String(r.details || '').toLowerCase().includes(q)
      );
    });
  }, [refundRequests, filter, searchQuery]);

  const getDraft = (req: RefundRequestRecord) => {
    if (drafts[req.id]) return drafts[req.id];
    const defaultAmt =
      req.approved_amount != null
        ? String(req.approved_amount)
        : String(req.requested_amount ?? req.order?.total_amount ?? 0);
    return {
      amount: defaultAmt,
      ref: req.refund_reference || '',
      note: req.admin_note || '',
    };
  };

  const setDraftField = (
    req: RefundRequestRecord,
    field: 'amount' | 'ref' | 'note',
    val: string
  ) => {
    const current = getDraft(req);
    setDrafts((prev) => ({
      ...prev,
      [req.id]: { ...current, [field]: val },
    }));
  };

  const handleAction = async (req: RefundRequestRecord, nextStatus: RefundStatus) => {
    const d = getDraft(req);
    const maxCap = Number(req.order?.total_amount ?? req.requested_amount ?? 0);
    const parsedAmt = parseFloat(d.amount);

    if (nextStatus === 'approved' || nextStatus === 'refunded') {
      if (!Number.isFinite(parsedAmt) || parsedAmt < 0 || parsedAmt > maxCap) {
        toast.error(`Refund amount must be between ₦0 and ${formatNaira(maxCap)}.`);
        return;
      }
      if (nextStatus === 'refunded' && req.resolution_preference === 'refund' && !d.ref.trim()) {
        toast.error('Enter the bank transfer reference before marking Refund Paid.');
        return;
      }
    }

    setBusyId(req.id);
    try {
      await onUpdateRefund(req.id, {
        status: nextStatus,
        approved_amount: Number.isFinite(parsedAmt) ? parsedAmt : null,
        refund_reference: d.ref,
        admin_note: d.note,
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleViewEvidence = async (req: RefundRequestRecord) => {
    if (!req.evidence_url) return;
    setLoadingEvidenceId(req.id);
    try {
      const url = await getSignedEvidenceUrl(req.evidence_url);
      setEvidencePreviewUrl(url);
    } catch (err: any) {
      toast.error(err?.message || 'Could not load uploaded photo.');
    } finally {
      setLoadingEvidenceId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Evidence Lightbox */}
      {evidencePreviewUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setEvidencePreviewUrl(null)}
        >
          <div
            className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl max-w-lg w-full p-4 space-y-3 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                Customer Return / Damage Evidence
              </h3>
              <button
                type="button"
                aria-label="Close evidence preview"
                onClick={() => setEvidencePreviewUrl(null)}
                className="p-2 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
            <img
              src={evidencePreviewUrl}
              alt="Customer uploaded evidence"
              className="w-full max-h-[70vh] object-contain rounded-xl bg-slate-100 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
            />
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Refunds &amp; Returns
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Review verified paid return requests, check evidence, and record refund payouts.
          </p>
        </div>

        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 self-start"
        >
          <RefreshCcw className="w-4 h-4" aria-hidden="true" />
          Refresh
        </button>
      </div>

      {/* Fraud Safety Reminder */}
      <div className={`${adminCardClass} p-4 flex items-start gap-3 bg-amber-50/70 dark:bg-amber-950/30 border-amber-200 dark:border-amber-800`}>
        <ShieldAlert className="w-5 h-5 text-amber-700 dark:text-amber-300 shrink-0 mt-0.5" aria-hidden="true" />
        <div className="text-xs text-amber-950 dark:text-amber-100 leading-relaxed space-y-1">
          <p className="font-bold">Refund Fraud Protection Checklist</p>
          <p>
            1) Confirm the original transfer actually settled in your bank statement. 2) Inspect returned items or unboxing video before approving. 3) Send refunds strictly to the <strong>same bank account name</strong> that paid for the order.
          </p>
        </div>
      </div>

      {/* Filter & Search */}
      <div className={`${adminCardClass} p-4 space-y-3`}>
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'pending', label: 'Waiting Review' },
              { id: 'under_review', label: 'Under Review' },
              { id: 'approved', label: 'Approved' },
              { id: 'refunded', label: 'Refund Paid' },
              { id: 'rejected', label: 'Rejected' },
            ] as const
          ).map((tab) => {
            const active = filter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-colors ${
                  active
                    ? 'bg-primary text-primary-foreground border-primary'
                    : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-200 border-slate-300 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label} ({counts[tab.id]})
              </button>
            );
          })}
        </div>

        <div className="relative">
          <Search
            className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by order #, customer name, phone, or bank account..."
            aria-label="Search refund requests"
            className={`${adminInputClass} pl-10`}
          />
        </div>
      </div>

      {/* List */}
      {filtered.length === 0 ? (
        <div className={`${adminCardClass} p-12 text-center space-y-2`}>
          <RotateCcw className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
          <p className="text-base font-bold text-slate-900 dark:text-white">
            No {filter === 'all' ? '' : `${filter.replace('_', ' ')} `}refund requests
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            Requests submitted by customers from verified paid orders will appear here.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const badge = getRefundBadge(req.status);
            const draft = getDraft(req);
            const isBusy = busyId === req.id;
            const orderShort = formatOrderCode(req.order, req.order_id);
            const orderPaid = req.order?.payment_status === 'confirmed';

            return (
              <div key={req.id} className={`${adminCardClass} p-5 sm:p-6 space-y-5`}>
                {/* Top Summary */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 pb-4 border-b border-slate-200 dark:border-slate-800">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-slate-900 dark:text-white tabular-nums">
                        Order {orderShort}
                      </span>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-semibold border ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        &middot; {safeFormatDate(req.created_at, 'MMM dd, yyyy h:mm a')}
                      </span>
                    </div>
                    <p className="text-sm text-slate-700 dark:text-slate-300">
                      Customer: <strong className="text-slate-900 dark:text-white">{req.order?.customer_name || 'Customer'}</strong>
                      {req.order?.customer_phone ? ` · ${req.order.customer_phone}` : ''}
                    </p>
                    <p className="text-xs text-slate-600 dark:text-slate-400">
                      Reason: <strong className="text-slate-800 dark:text-slate-200">{REASON_LABELS[req.reason_type] || req.reason_type}</strong>
                      {' · '}Wants: <strong className="text-slate-800 dark:text-slate-200">{req.resolution_preference === 'exchange' ? 'Item Exchange' : 'Bank Refund'}</strong>
                    </p>
                  </div>

                  <div className="text-left sm:text-right shrink-0 space-y-1">
                    <div className="text-xs text-slate-500 dark:text-slate-400">Order Total</div>
                    <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                      {formatNaira(req.order?.total_amount ?? req.requested_amount ?? 0)}
                    </div>
                    <div
                      className={`text-xs font-semibold ${
                        orderPaid
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {orderPaid ? 'Original Payment Confirmed' : 'Payment NOT Confirmed'}
                    </div>
                  </div>
                </div>

                {/* Details + Bank Info */}
                <div className="grid lg:grid-cols-2 gap-4">
                  <div className="space-y-3">
                    <div>
                      <span className={adminLabelClass}>Customer Explanation</span>
                      <p className="text-sm text-slate-800 dark:text-slate-100 bg-slate-50 dark:bg-slate-950 p-3.5 rounded-xl border border-slate-200 dark:border-slate-800 whitespace-pre-wrap break-words">
                        {req.details}
                      </p>
                    </div>

                    {req.evidence_url && (
                      <button
                        type="button"
                        disabled={loadingEvidenceId === req.id}
                        onClick={() => handleViewEvidence(req)}
                        className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white text-xs font-semibold hover:bg-slate-200 dark:hover:bg-slate-700"
                      >
                        <ImageIcon className="w-4 h-4" aria-hidden="true" />
                        {loadingEvidenceId === req.id ? 'Opening Photo...' : 'View Uploaded Evidence Photo'}
                      </button>
                    )}
                  </div>

                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 space-y-2 text-xs">
                    <div className="font-bold text-slate-900 dark:text-white">
                      Refund Bank Account Provided
                    </div>
                    {req.resolution_preference === 'exchange' && !req.account_number ? (
                      <p className="text-slate-600 dark:text-slate-400">
                        Customer requested an item exchange rather than cash refund.
                      </p>
                    ) : (
                      <div className="space-y-1 text-slate-700 dark:text-slate-300">
                        <p>Bank: <strong className="text-slate-900 dark:text-white">{req.bank_name || 'Not provided'}</strong></p>
                        <p>Account Name: <strong className="text-slate-900 dark:text-white">{req.account_name || 'Not provided'}</strong></p>
                        <div className="flex items-center gap-2">
                          <span>
                            Account No: <strong className="text-slate-900 dark:text-white tabular-nums">{req.account_number || '—'}</strong>
                          </span>
                          {req.account_number && (
                            <button
                              type="button"
                              onClick={() =>
                                navigator.clipboard
                                  ?.writeText(req.account_number || '')
                                  .then(() => toast.success('Account number copied!'))
                              }
                              className="inline-flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-[11px] font-semibold"
                            >
                              <Copy className="w-3 h-3" aria-hidden="true" /> Copy
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                    {req.order?.payment_reference && (
                      <p className="pt-2 border-t border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400">
                        Original Payment Ref: <strong className="text-slate-800 dark:text-slate-200">{req.order.payment_reference}</strong>
                      </p>
                    )}
                  </div>
                </div>

                {/* Admin Decision Controls */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-4">
                  <div className="grid sm:grid-cols-3 gap-3">
                    <div>
                      <label htmlFor={`amt-${req.id}`} className={adminLabelClass}>
                        Approved Refund Amount (₦)
                      </label>
                      <input
                        id={`amt-${req.id}`}
                        type="number"
                        min="0"
                        max={Number(req.order?.total_amount ?? req.requested_amount ?? 0)}
                        step="any"
                        value={draft.amount}
                        onChange={(e) => setDraftField(req, 'amount', e.target.value)}
                        className={`${adminInputClass} tabular-nums`}
                      />
                    </div>
                    <div>
                      <label htmlFor={`ref-${req.id}`} className={adminLabelClass}>
                        Bank Refund Transfer Ref
                      </label>
                      <input
                        id={`ref-${req.id}`}
                        type="text"
                        value={draft.ref}
                        onChange={(e) => setDraftField(req, 'ref', e.target.value)}
                        placeholder="e.g. NIP-20261223-..."
                        className={adminInputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor={`note-${req.id}`} className={adminLabelClass}>
                        Response Note (Shown to Customer)
                      </label>
                      <input
                        id={`note-${req.id}`}
                        type="text"
                        value={draft.note}
                        onChange={(e) => setDraftField(req, 'note', e.target.value)}
                        placeholder="e.g. Inspected at Berger hub, payout sent"
                        className={adminInputClass}
                      />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(req, 'under_review')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-800 dark:text-slate-100 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Under Review
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(req, 'approved')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Approve
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(req, 'refunded')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      Mark Refund Paid
                    </button>

                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleAction(req, 'rejected')}
                      className="min-h-[40px] px-3.5 py-2 rounded-xl border border-rose-200 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 hover:bg-rose-600 hover:text-white text-xs font-semibold disabled:opacity-50 inline-flex items-center gap-1.5 ml-auto"
                    >
                      <XCircle className="w-3.5 h-3.5" aria-hidden="true" />
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
