import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import {
  fetchOrders,
  cancelOwnOrder,
  buildWhatsAppOrderUrl,
  getSignedReceiptUrl,
  fetchMyRefundRequests,
  submitRefundRequest,
  uploadReturnEvidence,
  fetchMyPreorderClaims,
  type RefundReasonType,
  type RefundRequestRecord,
  type RefundResolutionType,
  type PreorderClaimRecord,
} from '../../lib/api';
import { formatNaira, formatOrderCode } from '../../lib/utils';
import { validateImageUpload } from '../../lib/security';
import {
  Package,
  ChevronDown,
  ChevronUp,
  Clock,
  Truck,
  CheckCircle,
  ExternalLink,
  Zap,
  X,
  ShoppingCart,
  AlertTriangle,
  Image as ImageIcon,
  Copy,
  RotateCcw,
  Upload,
  Trash2,
} from 'lucide-react';
import { WhatsAppIcon } from '../components/WhatsAppIcon';
import { format } from 'date-fns';
import { Link, useNavigate } from 'react-router';
import { toast } from 'sonner';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function AccountOrders() {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const settings = useSiteSettings();
  const navigate = useNavigate();
  const [orders, setOrders] = useState<any[]>([]);
  const [refundRequests, setRefundRequests] = useState<RefundRequestRecord[]>([]);
  const [preorderClaims, setPreorderClaims] = useState<PreorderClaimRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [expandedOrders, setExpandedOrders] = useState<string[]>([]);
  const [cancelConfirm, setCancelConfirm] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState(false);
  const [receiptPreviewUrl, setReceiptPreviewUrl] = useState<string | null>(null);
  const [loadingReceiptId, setLoadingReceiptId] = useState<string | null>(null);

  // Return / Refund modal state
  const [refundTargetOrder, setRefundTargetOrder] = useState<any | null>(null);
  const [reasonType, setReasonType] = useState<RefundReasonType>('damaged');
  const [resolutionPreference, setResolutionPreference] = useState<RefundResolutionType>('refund');
  const [details, setDetails] = useState('');
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [evidenceFile, setEvidenceFile] = useState<File | null>(null);
  const [evidencePreview, setEvidencePreview] = useState('');
  const [submittingRefund, setSubmittingRefund] = useState(false);

  const loadOrderData = async () => {
    if (!user) return;
    try {
      const [ordList, refList, claimList] = await Promise.all([
        fetchOrders(user.id),
        fetchMyRefundRequests(user.id),
        fetchMyPreorderClaims(user.id).catch(() => []),
      ]);
      setOrders(ordList || []);
      setRefundRequests(refList || []);
      setPreorderClaims(claimList || []);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadOrderData();
    }
  }, [user]);

  const toggleOrder = (id: string) => {
    setExpandedOrders((prev) =>
      prev.includes(id) ? prev.filter((oid) => oid !== id) : [...prev, id]
    );
  };

  const handleCancelOrder = async (orderId: string) => {
    setCancelling(true);
    try {
      await cancelOwnOrder(orderId);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status: 'cancelled' } : o)));
      toast.success('Order cancelled and reserved stock released.');
    } catch (err: any) {
      toast.error(err?.message || 'Failed to cancel order. Please try again.');
    } finally {
      setCancelling(false);
      setCancelConfirm(null);
    }
  };

  const openRefundModal = (order: any) => {
    setRefundTargetOrder(order);
    setReasonType(order.status === 'cancelled' ? 'cancelled_paid' : 'damaged');
    setResolutionPreference('refund');
    setDetails('');
    setBankName('');
    setAccountNumber('');
    setAccountName(order.customer_name || '');
    if (evidencePreview) URL.revokeObjectURL(evidencePreview);
    setEvidenceFile(null);
    setEvidencePreview('');
  };

  const closeRefundModal = () => {
    if (evidencePreview) URL.revokeObjectURL(evidencePreview);
    setEvidenceFile(null);
    setEvidencePreview('');
    setRefundTargetOrder(null);
  };

  const handleEvidenceChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageUpload(file, { receiptOnly: true, maxBytes: 5 * 1024 * 1024 });
    if (!check.ok) {
      toast.error(check.error || 'Please choose a JPG, PNG, or WebP photo under 5 MB.');
      e.target.value = '';
      return;
    }
    if (evidencePreview) URL.revokeObjectURL(evidencePreview);
    setEvidenceFile(file);
    setEvidencePreview(URL.createObjectURL(file));
  };

  const handleRefundSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !refundTargetOrder) return;
    if (details.trim().length < 10) {
      toast.error('Please describe the issue (at least 10 characters).');
      return;
    }
    if (resolutionPreference === 'refund') {
      if (!bankName.trim() || !/^\d{10}$/.test(accountNumber.trim()) || !accountName.trim()) {
        toast.error('Enter your bank name, 10-digit account number, and matching account name.');
        return;
      }
    }

    setSubmittingRefund(true);
    try {
      let evidencePath: string | null = null;
      if (evidenceFile) {
        evidencePath = await uploadReturnEvidence(evidenceFile, user.id);
      }

      const created = await submitRefundRequest({
        orderId: refundTargetOrder.id,
        reasonType,
        resolutionPreference,
        details: details.trim(),
        evidenceUrl: evidencePath,
        bankName,
        accountNumber,
        accountName,
      });

      setRefundRequests((prev) => [created, ...prev]);
      toast.success('Return/refund request submitted! Our team will review it shortly.');
      closeRefundModal();
    } catch (err: any) {
      toast.error(err?.message || 'Could not submit refund request.');
    } finally {
      setSubmittingRefund(false);
    }
  };

  const handleRepurchase = (order: any) => {
    if (order.is_preorder) {
      navigate('/pre-orders');
      return;
    }
    if (!order.order_items?.length) return;
    let count = 0;
    order.order_items.forEach((item: any) => {
      if (item.product && !item.product.is_preorder) {
        addToCart({ ...item.product, price: item.unit_price }, item.quantity);
        count++;
      }
    });
    if (count === 0) {
      navigate('/pre-orders');
      return;
    }
    toast.success(`${count} item${count !== 1 ? 's' : ''} added to cart!`);
    navigate('/cart');
  };

  const getStatusConfig = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending': return { color: 'bg-amber-100 text-amber-800', icon: Clock };
      case 'processing': return { color: 'bg-blue-100 text-blue-800', icon: Package };
      case 'shipped': return { color: 'bg-indigo-100 text-indigo-800', icon: Truck };
      case 'delivered': return { color: 'bg-green-100 text-green-800', icon: CheckCircle };
      case 'cancelled': return { color: 'bg-red-100 text-red-700', icon: X };
      default: return { color: 'bg-gray-100 text-gray-800', icon: Clock };
    }
  };

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-48 bg-gray-100 rounded-lg" />
        {[...Array(3)].map((_, i) => (
          <div key={i} className="h-40 bg-gray-50 rounded-2xl" />
        ))}
      </div>
    );
  }

  const openReceipt = async (orderId: string, path: string) => {
    setLoadingReceiptId(orderId);
    try {
      const url = await getSignedReceiptUrl(path);
      setReceiptPreviewUrl(url);
    } catch {
      toast.error('Could not load receipt image.');
    } finally {
      setLoadingReceiptId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* Receipt Preview Modal */}
      {receiptPreviewUrl && (
        <div
          className="fixed inset-0 bg-black/70 z-[70] flex items-center justify-center p-4"
          onClick={() => setReceiptPreviewUrl(null)}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-3xl p-4 max-w-lg w-full shadow-2xl space-y-3"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-black text-gray-900 dark:text-white">Uploaded Payment Receipt</h3>
              <button
                type="button"
                aria-label="Close receipt preview"
                onClick={() => setReceiptPreviewUrl(null)}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-700 dark:text-gray-200"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <img
              src={receiptPreviewUrl}
              alt="Payment receipt"
              className="w-full max-h-[70vh] object-contain rounded-2xl bg-gray-100 border border-gray-200"
            />
          </div>
        </div>
      )}

      {/* Cancel Confirmation Dialog */}
      {cancelConfirm && (
        <div className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-7 max-w-sm w-full shadow-2xl border border-gray-200 dark:border-gray-800">
            <div className="w-12 h-12 bg-red-100 rounded-2xl flex items-center justify-center mb-4">
              <AlertTriangle className="w-6 h-6 text-red-600" aria-hidden="true" />
            </div>
            <h3 className="text-lg font-black text-gray-900 dark:text-white mb-2">Cancel this order?</h3>
            <p className="text-sm text-gray-600 dark:text-gray-300 font-medium mb-6">
              This action cannot be undone. Reserved items will be returned to stock.
            </p>
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => setCancelConfirm(null)}
                className="flex-1 px-4 py-3 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-2xl font-bold hover:bg-gray-50 dark:hover:bg-gray-800 transition-all"
              >
                Keep Order
              </button>
              <button
                type="button"
                onClick={() => handleCancelOrder(cancelConfirm)}
                disabled={cancelling}
                className="flex-1 px-4 py-3 bg-red-600 text-white rounded-2xl font-bold hover:bg-red-700 transition-all disabled:opacity-50"
              >
                {cancelling ? 'Cancelling...' : 'Yes, Cancel'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Request Return / Refund Modal */}
      {refundTargetOrder && (
        <div
          className="fixed inset-0 bg-black/60 z-[70] flex items-center justify-center p-4 overflow-y-auto"
          onClick={closeRefundModal}
        >
          <div
            className="bg-white dark:bg-gray-900 rounded-3xl p-6 sm:p-7 max-w-lg w-full shadow-2xl border border-gray-200 dark:border-gray-800 space-y-5 my-auto max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-gray-900 dark:text-white">
                  Request Return or Refund
                </h3>
                <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5 tabular-nums">
                  Order {formatOrderCode(refundTargetOrder)} &middot; Max Refundable: {formatNaira(refundTargetOrder.total_amount)}
                </p>
              </div>
              <button
                type="button"
                aria-label="Close refund form"
                onClick={closeRefundModal}
                className="p-2 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs text-amber-950 dark:text-amber-100 leading-relaxed">
              Damage claims must be submitted within <strong>48 hours of delivery</strong>. Our team may request your unboxing video on WhatsApp before approving.
            </div>

            <form onSubmit={handleRefundSubmit} className="space-y-4">
              <div>
                <label htmlFor="ref-reason" className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1.5">
                  Reason for Request
                </label>
                <select
                  id="ref-reason"
                  value={reasonType}
                  onChange={(e) => setReasonType(e.target.value as RefundReasonType)}
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white"
                >
                  <option value="damaged">Damaged or Defective Item Delivered</option>
                  <option value="wrong_item">Wrong Item Delivered</option>
                  <option value="missing_item">Missing Item from Parcel</option>
                  <option value="cancelled_paid">Cancelled Paid Order Before Dispatch</option>
                  <option value="change_of_mind">Changed Mind (Unused &amp; Seal Intact)</option>
                </select>
              </div>

              <div>
                <span className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1.5">
                  Preferred Resolution
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {[
                    { id: 'refund' as RefundResolutionType, label: 'Bank Refund' },
                    { id: 'exchange' as RefundResolutionType, label: 'Item Replacement' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setResolutionPreference(opt.id)}
                      className={`min-h-[42px] px-3 py-2 rounded-xl text-xs font-bold border transition-colors ${
                        resolutionPreference === opt.id
                          ? 'bg-primary text-primary-foreground border-primary'
                          : 'bg-gray-50 dark:bg-gray-800 text-gray-800 dark:text-gray-200 border-gray-300 dark:border-gray-700'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label htmlFor="ref-details" className="block text-xs font-bold text-gray-700 dark:text-gray-200 mb-1.5">
                  Explain What Happened
                </label>
                <textarea
                  id="ref-details"
                  required
                  rows={3}
                  maxLength={900}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the damaged/wrong item or cancellation reason clearly..."
                  className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white resize-none"
                />
              </div>

              {/* Photo Evidence Upload */}
              <div className="p-3.5 rounded-xl border border-dashed border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-950 space-y-2">
                <div className="text-xs font-bold text-gray-800 dark:text-gray-200 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                  Upload Item / Damage Photo (Recommended)
                </div>
                {evidencePreview ? (
                  <div className="flex items-center gap-3">
                    <img
                      src={evidencePreview}
                      alt="Evidence preview"
                      className="w-12 h-12 rounded-lg object-cover border border-gray-300"
                    />
                    <span className="text-xs font-medium text-gray-700 dark:text-gray-200 truncate flex-1">
                      {evidenceFile?.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        URL.revokeObjectURL(evidencePreview);
                        setEvidencePreview('');
                        setEvidenceFile(null);
                      }}
                      aria-label="Remove uploaded photo"
                      className="p-1.5 text-red-600 hover:bg-red-50 rounded-lg"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                ) : (
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg text-xs font-bold text-gray-800 dark:text-gray-100 cursor-pointer hover:bg-gray-100">
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    Choose Photo (JPG/PNG/WebP, max 5 MB)
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleEvidenceChange}
                      className="sr-only"
                    />
                  </label>
                )}
              </div>

              {resolutionPreference === 'refund' && (
                <div className="space-y-3 pt-2 border-t border-gray-200 dark:border-gray-800">
                  <p className="text-xs font-semibold text-gray-700 dark:text-gray-300">
                    Bank Details for Refund <span className="text-rose-600 dark:text-rose-400">(must match original sender name)</span>
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={bankName}
                      onChange={(e) => setBankName(e.target.value)}
                      placeholder="Bank Name (e.g. GTBank, OPay)"
                      aria-label="Refund bank name"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white"
                    />
                    <input
                      type="text"
                      required
                      inputMode="numeric"
                      maxLength={10}
                      value={accountNumber}
                      onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, '').slice(0, 10))}
                      placeholder="10-digit Account Number"
                      aria-label="Refund 10-digit account number"
                      className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white tabular-nums"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={accountName}
                    onChange={(e) => setAccountName(e.target.value)}
                    placeholder="Account Holder Full Name"
                    aria-label="Refund account holder name"
                    className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-950 border border-gray-300 dark:border-gray-700 rounded-xl text-sm text-gray-900 dark:text-white"
                  />
                </div>
              )}

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeRefundModal}
                  className="flex-1 min-h-[44px] px-4 py-2.5 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 rounded-xl font-bold text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingRefund}
                  className="flex-1 min-h-[44px] px-4 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:bg-primary/90 disabled:opacity-50"
                >
                  {submittingRefund ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div>
        <h2 className="text-3xl font-black text-gray-900 dark:text-white tracking-tight leading-none mb-2">Order History</h2>
        <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
          Track purchases, manage pending orders, or request a return on paid orders
        </p>
      </div>

      {orders.length === 0 ? (
        <div className="text-center py-24 bg-gray-50 dark:bg-gray-900 rounded-[40px] border-2 border-dashed border-gray-200 dark:border-gray-800">
          <div className="w-20 h-20 bg-white dark:bg-gray-800 rounded-3xl flex items-center justify-center mx-auto mb-6 shadow-sm">
            <Package className="w-10 h-10 text-gray-400" aria-hidden="true" />
          </div>
          <h3 className="text-xl font-bold text-gray-900 dark:text-white mb-2">No orders found</h3>
          <p className="text-gray-600 dark:text-gray-300 font-medium mb-8">You haven&apos;t placed any orders yet.</p>
          <Link to="/shop" className="inline-block px-8 py-4 bg-primary text-primary-foreground rounded-2xl font-bold hover:bg-primary/90 transition-all">
            Start Shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-6">
          {orders.map((order) => {
            const isExpanded = expandedOrders.includes(order.id);
            const statusCfg = getStatusConfig(order.status);
            const StatusIcon = statusCfg.icon;
            const isPending = order.status?.toLowerCase() === 'pending';
            const isPaid = order.payment_status === 'confirmed';
            const refundReq = refundRequests.find((r) => r.order_id === order.id);
            const preorderClaim = preorderClaims.find((c) => c.order_id === order.id);
            const needsPreorderCheckout = Boolean(preorderClaim && preorderClaim.status === 'reserved' && isPending);

            return (
              <div
                key={order.id}
                className={`group border transition-all duration-300 overflow-hidden ${isExpanded ? 'bg-white dark:bg-gray-900 border-primary/20 shadow-2xl shadow-primary/5 rounded-[32px]' : 'bg-white dark:bg-gray-900 border-gray-100 dark:border-gray-800 hover:border-gray-200 rounded-2xl hover:shadow-lg'}`}
              >
                {/* Header Strip */}
                <div
                  onClick={() => toggleOrder(order.id)}
                  className="p-4 sm:p-6 cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className={`w-11 h-11 sm:w-12 sm:h-12 shrink-0 rounded-2xl flex items-center justify-center transition-colors ${isExpanded ? 'bg-primary text-primary-foreground' : 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 group-hover:bg-gray-200 dark:group-hover:bg-gray-700'}`}>
                      <Package className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-0.5">
                        <span className="truncate tabular-nums">Order {formatOrderCode(order)}</span>
                        <button
                          type="button"
                          aria-label={`Copy tracking number ${formatOrderCode(order)}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            const code = formatOrderCode(order);
                            navigator.clipboard?.writeText(code).then(() => toast.success(`Copied ${code}`));
                          }}
                          className="p-1 rounded hover:bg-gray-100 dark:hover:bg-gray-800 text-gray-600 dark:text-gray-300 hover:text-primary shrink-0"
                        >
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <div className="font-bold text-gray-900 dark:text-white text-sm sm:text-base">
                        {order.created_at && !Number.isNaN(new Date(order.created_at).getTime())
                          ? format(new Date(order.created_at), 'MMM dd, yyyy')
                          : 'Recent Order'}
                        {order.is_preorder && (
                          <span className="ml-2 text-xs font-semibold text-amber-700 dark:text-amber-300">
                            · Pre-Order{preorderClaim?.claim_rank ? ` Spot #${preorderClaim.claim_rank}` : ''}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 sm:gap-6 w-full sm:w-auto">
                    <div className="hidden lg:flex items-center -space-x-3">
                      {order.order_items?.slice(0, 3).map((item: any, i: number) => (
                        <div key={item.id} className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-900 bg-gray-50 overflow-hidden shadow-sm" style={{ zIndex: 3 - i }}>
                          <img src={item.product?.image_url} alt="" className="w-full h-full object-cover" />
                        </div>
                      ))}
                      {order.order_items?.length > 3 && (
                        <div className="w-10 h-10 rounded-full border-2 border-white dark:border-gray-900 bg-gray-100 dark:bg-gray-800 flex items-center justify-center text-[10px] font-bold text-gray-700 dark:text-gray-200 z-0">
                          +{order.order_items.length - 3}
                        </div>
                      )}
                    </div>

                    <div className="flex sm:flex-col items-center sm:items-end gap-2 sm:gap-0">
                      <div className="font-black text-gray-900 dark:text-white text-sm sm:text-base tabular-nums">{formatNaira(order.total_amount)}</div>
                      <div className={`flex items-center px-3 py-1 rounded-md text-[10px] font-black uppercase tracking-tight sm:mt-1 ${statusCfg.color}`}>
                        <StatusIcon className="w-3 h-3 mr-1" aria-hidden="true" />
                        {order.status}
                      </div>
                    </div>

                    <div className="text-gray-500 dark:text-gray-400 shrink-0">
                      {isExpanded ? <ChevronUp className="w-5 h-5" aria-hidden="true" /> : <ChevronDown className="w-5 h-5" aria-hidden="true" />}
                    </div>
                  </div>
                </div>

                {/* Details Section */}
                {isExpanded && (
                  <div className="px-4 sm:px-6 pb-5 sm:pb-6">
                    <div className="h-px bg-gray-100 dark:bg-gray-800 mb-5" />

                    <div className="grid lg:grid-cols-3 gap-8 mb-6">
                      <div className="lg:col-span-2 space-y-4 min-w-0">
                        <h4 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 mb-3">Order Items</h4>
                        {order.order_items?.map((item: any) => (
                          <div key={item.id} className="flex items-center gap-3 sm:gap-4 group/item min-w-0">
                            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-gray-50 dark:bg-gray-800 overflow-hidden border border-gray-200 dark:border-gray-700 shrink-0">
                              <img src={item.product?.image_url} alt="" className="w-full h-full object-cover transition-transform group-hover/item:scale-110" />
                            </div>
                            <div className="flex-1 min-w-0">
                              <h5 className="font-bold text-gray-900 dark:text-white text-sm sm:text-base truncate">
                                {item.product?.name || item.product_name || 'Item'}
                              </h5>
                              <div className="text-xs text-gray-600 dark:text-gray-400 font-medium tabular-nums">
                                {item.quantity} unit{item.quantity > 1 ? 's' : ''} × {formatNaira(item.unit_price)}
                              </div>
                            </div>
                            <div className="text-sm font-black text-gray-900 dark:text-white shrink-0 tabular-nums">
                              {formatNaira(item.unit_price * item.quantity)}
                            </div>
                          </div>
                        ))}

                        {(order.customer_name || order.customer_phone || order.delivery_address || order.shipping_location) && (
                          <div className="mt-5 p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 space-y-1.5 text-xs sm:text-sm">
                            <div className="text-[11px] font-black uppercase tracking-wider text-gray-600 dark:text-gray-400 mb-1">
                              Delivery Details
                            </div>
                            {order.customer_name && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Recipient: <span className="font-bold text-gray-900 dark:text-white">{order.customer_name}</span>
                              </div>
                            )}
                            {order.customer_phone && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Phone: <span className="font-bold text-gray-900 dark:text-white">{order.customer_phone}</span>
                              </div>
                            )}
                            {order.shipping_location && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Zone: <span className="font-bold text-gray-900 dark:text-white">{order.shipping_location}</span>
                              </div>
                            )}
                            {order.delivery_address && (
                              <div className="text-gray-800 dark:text-gray-200 font-semibold break-words">
                                Address: <span className="font-bold text-gray-900 dark:text-white">{order.delivery_address}</span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="bg-gray-50 dark:bg-gray-800/50 rounded-2xl p-5 sm:p-6 border border-gray-200 dark:border-gray-700">
                        <h4 className="text-xs font-black uppercase tracking-widest text-gray-600 dark:text-gray-400 mb-4">Payment Summary</h4>
                        <div className="space-y-3">
                          <div className="flex justify-between text-sm font-medium text-gray-500 dark:text-gray-300 tabular-nums">
                            <span>Order Subtotal</span>
                            <span>{formatNaira(order.total_amount - (order.shipping_fee || 0))}</span>
                          </div>
                          <div className="flex justify-between text-sm font-medium text-gray-500 dark:text-gray-300 tabular-nums">
                            <span>Shipping{order.shipping_location ? ` (${order.shipping_location})` : ''}</span>
                            <span>{formatNaira(order.shipping_fee || 0)}</span>
                          </div>
                          {order.payment_method && (
                            <div className="flex justify-between text-xs font-semibold text-gray-500 dark:text-gray-300">
                              <span>Payment</span>
                              <span className="text-gray-800 dark:text-gray-100">{order.payment_method}</span>
                            </div>
                          )}
                          {order.payment_status && (
                            <div className="flex justify-between text-xs font-semibold text-gray-600 dark:text-gray-300">
                              <span>Payment Status</span>
                              <span className={isPaid ? 'text-green-700 dark:text-green-400 font-bold' : 'text-amber-800 dark:text-amber-300 font-bold'}>
                                {isPaid ? 'Confirmed' : 'Pending Verification'}
                              </span>
                            </div>
                          )}
                          {order.payment_receipt_url && (
                            <div className="flex items-center justify-between text-xs font-semibold text-gray-600 dark:text-gray-300 pt-1">
                              <span>Transfer Receipt</span>
                              <button
                                type="button"
                                disabled={loadingReceiptId === order.id}
                                onClick={() => openReceipt(order.id, order.payment_receipt_url)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 bg-primary text-primary-foreground rounded-lg font-bold hover:bg-primary/90 disabled:opacity-50"
                              >
                                <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                {loadingReceiptId === order.id ? 'Loading...' : 'View Receipt'}
                              </button>
                            </div>
                          )}
                          {order.discount_code && (
                            <div className="flex justify-between text-sm font-bold text-rose-500">
                              <span>Voucher ({order.discount_code})</span>
                              <Zap className="w-3.5 h-3.5 inline ml-1 fill-rose-500" />
                            </div>
                          )}
                          <div className="h-px bg-gray-200 dark:bg-gray-700 my-2" />
                          <div className="flex justify-between items-center">
                            <span className="font-black text-gray-900 dark:text-white">Order Total</span>
                            <span className="text-xl font-black text-primary dark:text-blue-400 tabular-nums">{formatNaira(order.total_amount)}</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Refund Request Status Banner (if already submitted) */}
                    {refundReq && (
                      <div className="mb-5 p-4 rounded-2xl bg-blue-50 dark:bg-blue-950/30 border border-blue-200 dark:border-blue-800 text-xs space-y-1">
                        <div className="font-bold text-blue-950 dark:text-blue-100 flex flex-wrap items-center gap-2">
                          <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
                          <span>
                            Return / Refund Status: <strong className="uppercase">{refundReq.status.replace('_', ' ')}</strong>
                          </span>
                          {refundReq.approved_amount != null && (
                            <span className="tabular-nums">&middot; Approved: {formatNaira(refundReq.approved_amount)}</span>
                          )}
                        </div>
                        {refundReq.refund_reference && (
                          <p className="text-blue-900 dark:text-blue-200">
                            Transfer Ref: <strong>{refundReq.refund_reference}</strong>
                          </p>
                        )}
                        {refundReq.admin_note && (
                          <p className="text-blue-900 dark:text-blue-200">
                            Store Note: {refundReq.admin_note}
                          </p>
                        )}
                      </div>
                    )}

                    {/* Unpaid notice */}
                    {!isPaid && !isPending && (
                      <p className="mb-4 text-xs text-gray-600 dark:text-gray-400">
                        Refund requests apply only after payment transfer has been verified and confirmed.
                      </p>
                    )}

                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between pt-6 border-t border-gray-100 dark:border-gray-800 gap-4">
                      <Link
                        to={`/track-order?id=${encodeURIComponent(formatOrderCode(order))}`}
                        className="inline-flex items-center text-xs font-bold text-primary dark:text-blue-400 hover:underline"
                      >
                        View Public Tracking Page
                        <ExternalLink className="w-3 h-3 ml-1" aria-hidden="true" />
                      </Link>
                      <div className="flex flex-wrap gap-3">
                        {needsPreorderCheckout && (
                          <Link
                            to="/pre-orders"
                            className="px-5 py-2 bg-amber-600 text-white rounded-xl text-xs font-bold hover:bg-amber-700 transition-all inline-flex items-center gap-1.5"
                          >
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            Finish Pre-Order Checkout
                          </Link>
                        )}
                        {isPending && !needsPreorderCheckout && (
                          <a
                            href={buildWhatsAppOrderUrl(
                              settings.whatsapp_number,
                              {
                                id: order.id,
                                trackingNumber: order.tracking_number,
                                customerName: order.customer_name,
                                customerPhone: order.customer_phone,
                                shippingLocation: order.shipping_location,
                                deliveryAddress: order.delivery_address,
                                paymentMethod: order.payment_method,
                                paymentReference: order.payment_reference,
                                shippingFee: order.shipping_fee,
                                totalAmount: order.total_amount,
                              },
                              (order.order_items || []).map((it: any) => ({
                                name: it.product?.name || it.product_name || 'Item',
                                quantity: it.quantity,
                                unitPrice: it.unit_price,
                              }))
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-5 py-2 bg-emerald-600 text-white rounded-xl text-xs font-bold hover:bg-emerald-700 transition-all flex items-center gap-1.5"
                          >
                            <WhatsAppIcon className="w-4 h-4" />
                            Confirm on WhatsApp
                          </a>
                        )}
                        {isPending && (
                          <button
                            type="button"
                            onClick={() => setCancelConfirm(order.id)}
                            className="px-5 py-2 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 rounded-xl text-xs font-bold hover:bg-red-50 dark:hover:bg-red-950/40 transition-all"
                          >
                            Cancel Order
                          </button>
                        )}
                        {isPaid && !refundReq && (
                          <button
                            type="button"
                            onClick={() => openRefundModal(order)}
                            className="px-5 py-2 border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-200 rounded-xl text-xs font-bold hover:bg-amber-100 dark:hover:bg-amber-900/50 transition-all inline-flex items-center gap-1.5"
                          >
                            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                            Request Return / Refund
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleRepurchase(order)}
                          className="px-6 py-2 bg-primary text-primary-foreground rounded-xl text-xs font-bold hover:bg-primary/90 transition-all flex items-center gap-2 shadow-sm"
                        >
                          <ShoppingCart className="w-3.5 h-3.5" aria-hidden="true" />
                          {order.is_preorder ? 'View Pre-Orders' : 'Repurchase Items'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
