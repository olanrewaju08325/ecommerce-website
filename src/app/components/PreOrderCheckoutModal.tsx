import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  fetchShippingZones,
  fetchPaymentMethods,
  uploadPaymentReceipt,
  completePreorderCheckout,
  cancelPreorderClaim,
  buildWhatsAppOrderUrl,
  type ShippingZone,
  type PaymentMethod,
  type PreorderClaimRecord,
} from '../../lib/api';
import { validateImageUpload, safeImageSrc } from '../../lib/security';
import { formatNaira, validateNigerianPhone, formatOrderCode } from '../../lib/utils';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { useNavigate } from 'react-router';
import {
  Check,
  Copy,
  Clock,
  Landmark,
  Truck,
  Upload,
  Trash2,
  Image as ImageIcon,
  Calendar,
} from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';

interface PreOrderCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  claim: PreorderClaimRecord | null;
  product: {
    id: string;
    name: string;
    image_url?: string;
    preorder_release_date?: string | null;
  } | null;
  onCompleted: (info: { orderId: string; claimId: string; total: number }) => void;
  onCancelled: (claimId: string) => void;
}

function formatMsRemaining(ms: number) {
  if (ms <= 0) return '00:00';
  const totalSec = Math.floor(ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatTapClock(iso?: string | null) {
  if (!iso) return 'Recorded';
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return 'Recorded';
  const hh = String(dt.getHours()).padStart(2, '0');
  const mm = String(dt.getMinutes()).padStart(2, '0');
  const ss = String(dt.getSeconds()).padStart(2, '0');
  const sss = String(dt.getMilliseconds()).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${sss}`;
}

function formatReleaseDate(dateStr?: string | null) {
  if (!dateStr) return 'On release day';
  const dt = new Date(`${dateStr.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(dt.getTime())) return dateStr;
  return dt.toLocaleDateString('en-NG', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function PreOrderCheckoutModal({
  isOpen,
  onClose,
  claim,
  product,
  onCompleted,
  onCancelled,
}: PreOrderCheckoutModalProps) {
  const { user } = useAuth();
  const { profile } = useProfile();
  const settings = useSiteSettings();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState('');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState('');
  const [paymentReference, setPaymentReference] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [releasing, setReleasing] = useState(false);
  const [msLeft, setMsLeft] = useState<number>(0);

  const [completedInfo, setCompletedInfo] = useState<{
    orderId: string;
    trackingNumber: string;
    total: number;
    whatsappUrl: string;
    hasReceipt: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCompletedInfo(null);
    setPaymentReference('');
    setReceiptFile(null);
    setReceiptPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return '';
    });

    fetchShippingZones(true).then((list) => {
      setZones(list);
      if (list.length > 0) {
        const def = list.find((z) => z.is_default) || list[0];
        setSelectedZoneId((prev) => (list.some((z) => z.id === prev) ? prev : def.id));
      }
    });

    fetchPaymentMethods(true).then((list) => {
      setPaymentMethods(list);
      if (list.length > 0) {
        const def = list.find((m) => m.is_default) || list[0];
        setSelectedPaymentId((prev) => (list.some((m) => m.id === prev) ? prev : def.id));
      }
    });
  }, [isOpen, claim?.id]);

  useEffect(() => {
    if (profile) {
      setName(profile.full_name || user?.user_metadata?.full_name || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
    }
  }, [profile, user]);

  useEffect(() => {
    if (!isOpen || !claim?.expires_at || completedInfo) return;
    const updateTimer = () => {
      const diff = new Date(claim.expires_at).getTime() - Date.now();
      setMsLeft(Math.max(0, diff));
    };
    updateTimer();
    const interval = setInterval(updateTimer, 1000);
    return () => clearInterval(interval);
  }, [isOpen, claim?.expires_at, completedInfo]);

  if (!claim || !product) return null;

  const selectedZone = zones.find((z) => z.id === selectedZoneId) || null;
  const selectedPayment = paymentMethods.find((m) => m.id === selectedPaymentId) || null;

  const itemsSubtotal = Number(claim.unit_price || 0) * Number(claim.quantity || 1);
  const shippingFee = selectedZone ? Number(selectedZone.fee) : Number(settings.shipping_fee || 0);
  const shippingLocation = selectedZone ? selectedZone.name : 'Berger';
  const paymentMethodName = selectedPayment ? selectedPayment.name : 'Manual Bank Transfer';
  const finalTotal = Math.max(0, itemsSubtotal + shippingFee);
  const holdExpired = !completedInfo && msLeft <= 0 && Boolean(claim.expires_at);

  const copyText = (value: string, label: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => toast.success(`${label} copied`))
      .catch(() => toast.info(value));
  };

  const handleReceiptChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const check = validateImageUpload(file, { receiptOnly: true, maxBytes: 5 * 1024 * 1024 });
    if (!check.ok) {
      toast.error(check.error || 'Please choose a JPG, PNG, or WebP screenshot under 5 MB.');
      e.target.value = '';
      return;
    }
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(file);
    setReceiptPreview(URL.createObjectURL(file));
  };

  const clearReceipt = () => {
    if (receiptPreview) URL.revokeObjectURL(receiptPreview);
    setReceiptFile(null);
    setReceiptPreview('');
  };

  const handleReleaseSpot = async () => {
    setReleasing(true);
    try {
      await cancelPreorderClaim(claim.id);
      toast.success('Your pre-order hold was released back to the drop.');
      onCancelled(claim.id);
      onClose();
    } catch (err: any) {
      toast.error(err?.message || 'Could not release hold.');
    } finally {
      setReleasing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (holdExpired) {
      toast.error('Your 30-minute hold expired before payment details were submitted.');
      return;
    }
    if (!name.trim() || !phone.trim() || !address.trim()) {
      toast.error('Please enter your name, phone number, and delivery address.');
      return;
    }
    if (!validateNigerianPhone(phone.trim())) {
      toast.error('Please enter a valid Nigerian phone number (e.g. 08012345678).');
      return;
    }

    setSubmitting(true);
    try {
      let receiptPath: string | null = null;
      if (receiptFile && selectedPayment?.type !== 'cash_on_delivery') {
        receiptPath = await uploadPaymentReceipt(receiptFile, user.id);
      }

      const res = await completePreorderCheckout({
        claimId: claim.id,
        customerName: name.trim(),
        customerPhone: phone.trim(),
        deliveryAddress: address.trim(),
        shippingZoneId: selectedZone?.id || null,
        shippingLocation,
        shippingFee,
        paymentMethod: paymentMethodName,
        paymentReference: paymentReference.trim() || null,
        paymentReceiptUrl: receiptPath,
      });

      const trackingNumber = formatOrderCode(res.tracking_number, res.order_id);
      const serverTotal = Number(res.total_amount ?? finalTotal);
      const serverShipping = Number(res.shipping_fee ?? shippingFee);
      const serverLocation = res.shipping_location || shippingLocation;

      const whatsappUrl = buildWhatsAppOrderUrl(
        settings.whatsapp_number,
        {
          id: res.order_id,
          trackingNumber,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          shippingLocation: serverLocation,
          deliveryAddress: address.trim(),
          paymentMethod: paymentMethodName,
          paymentReference: paymentReference.trim() || undefined,
          subtotal: itemsSubtotal,
          shippingFee: serverShipping,
          totalAmount: serverTotal,
        },
        [
          {
            name: `${product.name} (Pre-Order Spot #${claim.claim_rank})`,
            quantity: claim.quantity,
            unitPrice: claim.unit_price,
          },
        ]
      );

      confetti({
        particleCount: 140,
        spread: 70,
        origin: { y: 0.7 },
      });

      setCompletedInfo({
        orderId: res.order_id,
        trackingNumber,
        total: serverTotal,
        whatsappUrl,
        hasReceipt: Boolean(receiptPath),
      });
      onCompleted({ orderId: res.order_id, claimId: claim.id, total: serverTotal });
      toast.success('Pre-order secured! Send confirmation on WhatsApp if needed.');
    } catch (err: any) {
      toast.error(err?.message || 'Could not save pre-order checkout. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-lg bg-white dark:bg-slate-950 rounded-3xl overflow-y-auto max-h-[92vh] border border-slate-200 dark:border-slate-800 p-0 shadow-2xl">
        <DialogHeader className="p-0">
          <DialogTitle className="sr-only">Complete Pre-Order Checkout</DialogTitle>
        </DialogHeader>

        <div className="p-5 sm:p-7 space-y-5">
          {completedInfo ? (
            <div className="text-center space-y-5 py-2">
              <div className="inline-flex items-center justify-center w-14 h-14 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded-2xl border border-emerald-300 dark:border-emerald-800">
                <Check className="w-8 h-8 stroke-[2.5]" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Pre-Order Submitted
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-300 mt-1 tabular-nums">
                  Spot #{claim.claim_rank} locked at {formatTapClock(claim.claimed_at)} · Total {formatNaira(completedInfo.total)}
                </p>
              </div>

              <div className="bg-slate-950 text-white rounded-2xl p-4 text-left space-y-3 border border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
                      Order &amp; Tracking Number
                    </div>
                    <div className="text-2xl font-black tracking-wider tabular-nums">
                      {completedInfo.trackingNumber}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      copyText(completedInfo.trackingNumber, 'Order & tracking number')
                    }
                    className="px-3.5 py-2 bg-white text-slate-950 hover:bg-blue-100 rounded-xl text-xs font-bold flex items-center gap-1.5 shrink-0 whitespace-nowrap"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    Copy
                  </button>
                </div>
                <p className="text-xs text-slate-300 border-t border-slate-800 pt-2.5 flex items-center gap-2">
                  <Calendar className="w-4 h-4 shrink-0 text-amber-400" aria-hidden="true" />
                  Ships / Releases from {formatReleaseDate(product.preorder_release_date)}
                </p>
              </div>

              {completedInfo.hasReceipt && (
                <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl p-3 text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-center justify-center gap-2">
                  <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Payment receipt attached for team verification.
                </div>
              )}

              <div className="space-y-2.5">
                <a
                  href={completedInfo.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full min-h-[46px] py-3 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-bold text-sm flex items-center justify-center gap-2 shadow-sm transition-colors"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                  Send Confirmation on WhatsApp
                </a>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/track-order?id=${encodeURIComponent(completedInfo.trackingNumber)}`);
                    }}
                    className="min-h-[44px] py-2.5 bg-primary text-primary-foreground rounded-2xl font-semibold text-xs hover:bg-primary/90"
                  >
                    Track Pre-Order
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/account/orders');
                    }}
                    className="min-h-[44px] py-2.5 border border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200 rounded-2xl font-semibold text-xs hover:bg-slate-50 dark:hover:bg-slate-900"
                  >
                    My Orders
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Winner Header */}
              <div className="bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800 rounded-2xl p-4 space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-300">
                      You Got Spot #{claim.claim_rank}
                    </div>
                    <p className="text-xs text-emerald-900 dark:text-emerald-200 mt-0.5 tabular-nums">
                      Tap verified at {formatTapClock(claim.claimed_at)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 flex items-center justify-end gap-1">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      Hold timer
                    </div>
                    <div className="text-base font-black text-emerald-950 dark:text-white tabular-nums">
                      {holdExpired ? 'Expired' : formatMsRemaining(msLeft)}
                    </div>
                  </div>
                </div>
                <p className="text-xs text-emerald-900/90 dark:text-emerald-200/90 leading-relaxed">
                  Finish delivery details and payment confirmation before the timer ends so your reserved spot is kept.
                </p>
              </div>

              {/* Reserved Product Strip */}
              <div className="flex items-center gap-3.5 p-3 rounded-2xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
                <img
                  src={safeImageSrc(product.image_url, '/lima-logo.jpg')}
                  alt={product.name}
                  className="w-14 h-14 rounded-xl object-cover bg-white border border-slate-200 dark:border-slate-700 shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <h3 className="font-bold text-sm text-slate-900 dark:text-white truncate">
                    {product.name}
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300 tabular-nums mt-0.5">
                    {claim.quantity} unit{claim.quantity > 1 ? 's' : ''} · {formatNaira(itemsSubtotal)}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                    Release date: {formatReleaseDate(product.preorder_release_date)}
                  </p>
                </div>
              </div>

              {holdExpired ? (
                <div className="p-4 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800 text-xs text-rose-900 dark:text-rose-200 space-y-2">
                  <p className="font-bold">Hold timer expired</p>
                  <p>
                    Because checkout was not submitted within 30 minutes, this spot can return to the drop pool. Close this window and tap again if stock is still left.
                  </p>
                </div>
              ) : (
                <>
                  {/* Delivery Inputs */}
                  <div className="space-y-3.5">
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label htmlFor="po-name" className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                          Full Name
                        </label>
                        <input
                          id="po-name"
                          type="text"
                          required
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          placeholder="Your full name"
                          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                      <div>
                        <label htmlFor="po-phone" className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                          Phone (WhatsApp)
                        </label>
                        <input
                          id="po-phone"
                          type="tel"
                          required
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          placeholder="080..."
                          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                        />
                      </div>
                    </div>

                    <div>
                      <label htmlFor="po-zone" className="text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1 flex items-center gap-1.5">
                        <Truck className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                        Delivery Location
                      </label>
                      {zones.length > 0 ? (
                        <select
                          id="po-zone"
                          value={selectedZoneId}
                          onChange={(e) => setSelectedZoneId(e.target.value)}
                          className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30"
                        >
                          {zones.map((z) => (
                            <option key={z.id} value={z.id}>
                              {z.name} — {formatNaira(z.fee)}
                              {z.estimated_days ? ` (${z.estimated_days})` : ''}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <div className="px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-800 dark:text-slate-200">
                          Berger — {formatNaira(shippingFee)}
                        </div>
                      )}
                    </div>

                    <div>
                      <label htmlFor="po-addr" className="text-xs font-semibold text-slate-700 dark:text-slate-200 block mb-1">
                        Delivery Address / Landmark
                      </label>
                      <textarea
                        id="po-addr"
                        rows={2}
                        required
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        placeholder="House number, street, bus stop or landmark..."
                        className="w-full px-3.5 py-2.5 bg-slate-50 dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-xl text-sm text-slate-900 dark:text-white outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                      />
                    </div>
                  </div>

                  {/* Payment Options */}
                  <div className="space-y-2.5">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200 block">
                      Payment Method
                    </span>
                    {paymentMethods.map((method) => {
                      const active = method.id === selectedPaymentId;
                      return (
                        <button
                          key={method.id}
                          type="button"
                          onClick={() => setSelectedPaymentId(method.id)}
                          className={`w-full text-left p-3.5 rounded-xl border transition-colors flex items-center justify-between ${
                            active
                              ? 'border-primary bg-primary/5 dark:bg-primary/10'
                              : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                            <Landmark className={`w-4 h-4 ${active ? 'text-primary' : 'text-slate-400'}`} aria-hidden="true" />
                            {method.name}
                          </span>
                          <span className={`w-4 h-4 rounded-full border-2 ${active ? 'border-primary bg-primary' : 'border-slate-300 dark:border-slate-600'}`} />
                        </button>
                      );
                    })}

                    {selectedPayment && (
                      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 space-y-3">
                        {selectedPayment.type === 'bank_transfer' && selectedPayment.account_number && (
                          <div className="space-y-1.5 text-xs">
                            <div className="flex justify-between">
                              <span className="text-amber-900/80 dark:text-amber-300">Bank:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{selectedPayment.bank_name}</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-amber-900/80 dark:text-amber-300">Account Name:</span>
                              <span className="font-bold text-slate-900 dark:text-white">{selectedPayment.account_name}</span>
                            </div>
                            <div className="flex items-center justify-between bg-white dark:bg-slate-900 rounded-xl px-3 py-2 border border-amber-200 dark:border-amber-800">
                              <span className="font-black text-base tracking-wider text-slate-900 dark:text-white tabular-nums">
                                {selectedPayment.account_number}
                              </span>
                              <button
                                type="button"
                                onClick={() => copyText(selectedPayment.account_number || '', 'Account number')}
                                className="px-3 py-1 bg-primary text-primary-foreground rounded-lg text-xs font-bold flex items-center gap-1 whitespace-nowrap"
                              >
                                <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                                Copy
                              </button>
                            </div>
                          </div>
                        )}
                        {selectedPayment.instructions && (
                          <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                            {selectedPayment.instructions}
                          </p>
                        )}
                        {selectedPayment.type !== 'cash_on_delivery' && (
                          <div className="space-y-2.5">
                            <input
                              type="text"
                              aria-label="Sender name or transfer reference"
                              value={paymentReference}
                              onChange={(e) => setPaymentReference(e.target.value)}
                              placeholder="Optional: Sender name or transfer reference"
                              className="w-full px-3.5 py-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-xl text-xs text-slate-900 dark:text-white outline-none"
                            />
                            {receiptPreview ? (
                              <div className="flex items-center gap-3 bg-white dark:bg-slate-900 p-2 rounded-xl border border-amber-200 dark:border-amber-800">
                                <img
                                  src={receiptPreview}
                                  alt="Transfer receipt preview"
                                  className="w-11 h-11 rounded-lg object-cover border border-slate-200"
                                />
                                <span className="text-xs font-medium text-slate-800 dark:text-slate-200 truncate flex-1">
                                  {receiptFile?.name}
                                </span>
                                <button
                                  type="button"
                                  onClick={clearReceipt}
                                  aria-label="Remove receipt screenshot"
                                  className="p-1.5 text-rose-600 hover:bg-rose-50 rounded-lg"
                                >
                                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                                </button>
                              </div>
                            ) : (
                              <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-white dark:bg-slate-900 border border-amber-300 dark:border-amber-700 rounded-xl text-xs font-semibold text-slate-900 dark:text-white cursor-pointer hover:bg-amber-100/60">
                                <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                Upload Transfer Receipt (Optional)
                                <input
                                  type="file"
                                  accept="image/jpeg,image/png,image/webp"
                                  onChange={handleReceiptChange}
                                  className="sr-only"
                                />
                              </label>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Summary */}
                  <div className="rounded-2xl bg-slate-100 dark:bg-slate-900 p-4 space-y-1.5 text-xs border border-slate-200 dark:border-slate-800 tabular-nums">
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Pre-Order Item ({claim.quantity}x)</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{formatNaira(itemsSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>Delivery ({shippingLocation})</span>
                      <span className="font-semibold text-slate-900 dark:text-white">{formatNaira(shippingFee)}</span>
                    </div>
                    <div className="flex justify-between text-sm font-bold text-slate-900 dark:text-white pt-1.5 border-t border-slate-200 dark:border-slate-800">
                      <span>Total Payable</span>
                      <span className="text-primary dark:text-blue-400">{formatNaira(finalTotal)}</span>
                    </div>
                  </div>
                </>
              )}

              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <button
                  type="button"
                  disabled={releasing || submitting}
                  onClick={handleReleaseSpot}
                  className="min-h-[46px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50"
                >
                  {releasing ? 'Releasing...' : 'Release Spot'}
                </button>
                {!holdExpired && (
                  <button
                    type="submit"
                    disabled={submitting}
                    className="flex-1 min-h-[46px] px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold hover:bg-primary/90 disabled:opacity-50 whitespace-nowrap"
                  >
                    {submitting ? 'Confirming Pre-Order...' : 'Confirm Pre-Order'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
