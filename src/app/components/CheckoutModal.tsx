import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import {
  createOrder,
  fetchShippingZones,
  fetchPaymentMethods,
  buildWhatsAppOrderUrl,
  uploadPaymentReceipt,
  type ShippingZone,
  type PaymentMethod,
} from '../../lib/api';
import { validateImageUpload } from '../../lib/security';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { useNavigate } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';
import {
  Check,
  Coins,
  MapPin,
  ListChecks,
  CreditCard,
  ChevronRight,
  ArrowLeft,
  Copy,
  Landmark,
  Truck,
  Upload,
  Trash2,
  Image as ImageIcon,
} from 'lucide-react';
import { WhatsAppIcon } from './WhatsAppIcon';
import { formatNaira, validateNigerianPhone } from '../../lib/utils';
import { motion, AnimatePresence } from 'motion/react';

interface CheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  cartItems: any[];
  total: number;
  discountCode: string | null;
  discountAmount: number;
  clearCart: () => void;
}

type CheckoutStep = 1 | 2 | 3;

export function CheckoutModal({
  isOpen,
  onClose,
  cartItems,
  total,
  discountCode,
  discountAmount,
  clearCart,
}: CheckoutModalProps) {
  const { user } = useAuth();
  const { profile, refreshProfile } = useProfile();
  const settings = useSiteSettings();
  const navigate = useNavigate();

  const [step, setStep] = useState<CheckoutStep>(1);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [usePoints, setUsePoints] = useState(false);
  const [loading, setLoading] = useState(false);

  const [zones, setZones] = useState<ShippingZone[]>([]);
  const [selectedZoneId, setSelectedZoneId] = useState<string>('');
  const [paymentMethods, setPaymentMethods] = useState<PaymentMethod[]>([]);
  const [selectedPaymentId, setSelectedPaymentId] = useState<string>('');
  const [paymentReference, setPaymentReference] = useState('');
  const [receiptFile, setReceiptFile] = useState<File | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<string>('');
  const [completedOrder, setCompletedOrder] = useState<{
    id: string;
    total: number;
    whatsappUrl: string;
    hasReceipt: boolean;
  } | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setCompletedOrder(null);
    setStep(1);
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
  }, [isOpen]);

  useEffect(() => {
    if (profile) {
      setName(profile.full_name || user?.user_metadata?.full_name || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
    }
  }, [profile, user]);

  const selectedZone = zones.find((z) => z.id === selectedZoneId) || null;
  const selectedPayment = paymentMethods.find((m) => m.id === selectedPaymentId) || null;

  const shippingFee = selectedZone ? Number(selectedZone.fee) : Number(settings.shipping_fee || 0);
  const shippingLocation = selectedZone ? selectedZone.name : 'Berger';
  const paymentMethodName = selectedPayment ? selectedPayment.name : 'Manual Bank Transfer';

  const loyaltyEnabled = settings.loyalty_enabled === 'true';
  const redemptionRate = Number(settings.points_redemption_rate || 1);
  const pointsValue = loyaltyEnabled ? (profile?.loyalty_points || 0) * redemptionRate : 0;
  const effectiveUsePoints = loyaltyEnabled && usePoints;
  const finalTotal = Math.max(0, total - discountAmount + shippingFee - (effectiveUsePoints ? pointsValue : 0));

  const copyText = (value: string, label: string) => {
    navigator.clipboard
      ?.writeText(value)
      .then(() => toast.success(`${label} copied!`))
      .catch(() => toast.info(value));
  };

  const validateStep1 = () => {
    if (!name.trim() || !phone.trim() || !address.trim()) {
      toast.error('Please fill in your name, phone number, and delivery address.');
      return false;
    }
    if (!validateNigerianPhone(phone.trim())) {
      toast.error('Please enter a valid Nigerian phone number (e.g. 08012345678 or +2348012345678).');
      return false;
    }
    return true;
  };

  const handleNext = () => {
    if (step === 1 && validateStep1()) setStep(2);
    else if (step === 2) setStep(3);
  };

  const handleBack = () => {
    if (step > 1) setStep((step - 1) as CheckoutStep);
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

  const handleSubmit = async () => {
    if (!user) return;
    setLoading(true);

    try {
      let receiptPath: string | null = null;
      if (receiptFile && selectedPayment?.type !== 'cash_on_delivery') {
        receiptPath = await uploadPaymentReceipt(receiptFile, user.id);
      }

      const orderData = {
        customer_id: user.id,
        status: 'pending',
        total_amount: finalTotal,
        discount_code: discountCode,
        whatsapp_sent: true,
        points_redeemed: effectiveUsePoints ? profile?.loyalty_points || 0 : 0,
        shipping_fee: shippingFee,
        shipping_zone_id: selectedZone?.id || null,
        shipping_location: shippingLocation,
        payment_method: paymentMethodName,
        payment_reference: paymentReference.trim() || null,
        payment_receipt_url: receiptPath,
        customer_name: name.trim(),
        customer_phone: phone.trim(),
        delivery_address: address.trim(),
      };

      const order = await createOrder(orderData, cartItems);
      const serverTotal = typeof order.total_amount === 'number' ? order.total_amount : finalTotal;
      const serverShipping = typeof order.shipping_fee === 'number' ? order.shipping_fee : shippingFee;
      const serverLocation = order.shipping_location || shippingLocation;

      const whatsappUrl = buildWhatsAppOrderUrl(
        settings.whatsapp_number,
        {
          id: order.id,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          shippingLocation: serverLocation,
          deliveryAddress: address.trim(),
          paymentMethod: paymentMethodName,
          paymentReference: paymentReference.trim() || undefined,
          subtotal: total,
          shippingFee: serverShipping,
          discountAmount,
          pointsValue: effectiveUsePoints ? pointsValue : 0,
          totalAmount: serverTotal,
        },
        cartItems.map((item) => ({
          name: item.name,
          quantity: item.quantity,
          unitPrice: item.price,
        }))
      );

      confetti({
        particleCount: 160,
        spread: 75,
        origin: { y: 0.7 },
        colors: ['#1e3a8a', '#c2410c', '#ffffff'],
      });

      clearCart();
      refreshProfile();
      setCompletedOrder({ id: order.id, total: serverTotal, whatsappUrl, hasReceipt: Boolean(receiptPath) });
      toast.success('Order placed! Save your order number below.');
    } catch (error: any) {
      console.error(error);
      toast.error(error?.message || 'Could not place order. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { id: 1, label: 'Delivery', icon: MapPin },
    { id: 2, label: 'Payment', icon: ListChecks },
    { id: 3, label: 'Confirm', icon: CreditCard },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="w-[calc(100%-1.5rem)] sm:max-w-lg bg-white dark:bg-gray-950 rounded-3xl sm:rounded-[40px] overflow-y-auto max-h-[90vh] border border-gray-100 dark:border-gray-800 p-0 shadow-2xl">
        <DialogHeader className="p-0">
          <DialogTitle className="sr-only">Checkout</DialogTitle>
          {!completedOrder && (
            <div className="bg-gray-50 dark:bg-gray-900/50 p-5 sm:p-7 flex justify-between items-center relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gray-100 dark:bg-gray-800">
                <motion.div
                  initial={{ width: '0%' }}
                  animate={{ width: `${(step / 3) * 100}%` }}
                  className="h-full bg-primary"
                />
              </div>
              {steps.map((s) => (
                <div key={s.id} className="relative z-10 flex flex-col items-center">
                  <div
                    className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all duration-300 ${
                      step >= s.id
                        ? 'bg-primary text-primary-foreground shadow-lg shadow-primary/25'
                        : 'bg-white dark:bg-gray-900 text-gray-500 dark:text-gray-400 border border-gray-300 dark:border-gray-700'
                    }`}
                  >
                    <s.icon className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <span
                    className={`text-[10px] font-extrabold uppercase tracking-wider mt-2 ${
                      step >= s.id ? 'text-primary dark:text-blue-400' : 'text-gray-600 dark:text-gray-400'
                    }`}
                  >
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </DialogHeader>

        <div className="p-5 sm:p-8">
          {completedOrder ? (
            <div className="text-center space-y-5 py-3">
              <div className="inline-flex items-center justify-center w-16 h-16 bg-green-100 text-green-800 rounded-2xl border border-green-300">
                <Check className="w-9 h-9 stroke-[3]" aria-hidden="true" />
              </div>
              <div>
                <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight mb-1">
                  Order Placed!
                </h3>
                <p className="text-sm text-gray-600 dark:text-gray-300 font-medium">
                  Total Payable: <strong className="text-gray-900 dark:text-white">{formatNaira(completedOrder.total)}</strong>
                </p>
              </div>

              {/* Prominent Copyable Order Number Box */}
              <div className="bg-slate-950 text-white rounded-2xl p-4 text-left space-y-3 border border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-widest text-slate-300">Order Number</div>
                    <div className="text-2xl font-black tracking-wider text-white">
                      #{completedOrder.id.slice(0, 8).toUpperCase()}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(`#${completedOrder.id.slice(0, 8).toUpperCase()}`, 'Order number')}
                    className="px-3.5 py-2 bg-white text-slate-950 hover:bg-blue-100 rounded-xl text-xs font-extrabold flex items-center gap-1.5 shrink-0"
                  >
                    <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy
                  </button>
                </div>
                <div className="pt-2.5 border-t border-slate-800 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-slate-300">Full Tracking ID</div>
                    <div className="text-xs font-mono text-slate-100 truncate">{completedOrder.id}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => copyText(completedOrder.id, 'Tracking ID')}
                    className="px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white rounded-lg text-[11px] font-bold flex items-center gap-1 shrink-0"
                  >
                    <Copy className="w-3 h-3" aria-hidden="true" /> Copy ID
                  </button>
                </div>
              </div>

              {completedOrder.hasReceipt && (
                <div className="bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 rounded-2xl p-3 text-xs font-semibold text-blue-900 dark:text-blue-200 flex items-center justify-center gap-2">
                  <ImageIcon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Payment receipt screenshot attached securely.
                </div>
              )}

              <div className="bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-800 rounded-2xl p-3.5 text-left text-xs text-emerald-900 dark:text-emerald-200 leading-relaxed">
                Keep your Order Number above to track your delivery anytime. Tap below to send your pre-written confirmation to us on WhatsApp.
              </div>
              <div className="space-y-2.5">
                <a
                  href={completedOrder.whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-2xl font-black uppercase text-xs tracking-wider flex items-center justify-center gap-2 shadow-lg transition-all"
                >
                  <WhatsAppIcon className="w-5 h-5" />
                  Send Order on WhatsApp
                </a>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate(`/track-order?id=${completedOrder.id}`);
                    }}
                    className="py-3 bg-primary text-primary-foreground rounded-2xl font-bold text-xs hover:bg-primary/90 transition-all"
                  >
                    Track Order
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      navigate('/account/orders');
                    }}
                    className="py-3 border border-gray-300 dark:border-gray-700 text-gray-800 dark:text-gray-200 rounded-2xl font-bold text-xs hover:bg-gray-50 dark:hover:bg-gray-900 transition-all"
                  >
                    My Orders
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <AnimatePresence mode="wait">
                {step === 1 && (
                  <motion.div
                    key="step1"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    className="space-y-5"
                  >
                    <div>
                      <h3 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
                        Delivery Details
                      </h3>
                      <p className="text-xs text-gray-500 font-medium">
                        Choose your location and enter where we should deliver.
                      </p>
                    </div>

                    <div className="space-y-4">
                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                          Full Name
                        </label>
                        <input
                          required
                          type="text"
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          className="w-full px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl focus:bg-white dark:focus:bg-black focus:ring-4 focus:ring-primary/10 transition-all text-sm font-semibold outline-none text-gray-900 dark:text-white"
                          placeholder="Enter your full name"
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                          Phone Number (WhatsApp)
                        </label>
                        <input
                          required
                          type="tel"
                          value={phone}
                          onChange={(e) => setPhone(e.target.value)}
                          className="w-full px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl focus:bg-white dark:focus:bg-black focus:ring-4 focus:ring-primary/10 transition-all text-sm font-semibold outline-none text-gray-900 dark:text-white"
                          placeholder="080..."
                        />
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5 flex items-center gap-1.5">
                          <Truck className="w-3.5 h-3.5 text-primary" />
                          Delivery Location
                        </label>
                        {zones.length > 0 ? (
                          <select
                            value={selectedZoneId}
                            onChange={(e) => setSelectedZoneId(e.target.value)}
                            className="w-full px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl focus:bg-white dark:focus:bg-black focus:ring-4 focus:ring-primary/10 transition-all text-sm font-semibold outline-none text-gray-900 dark:text-white"
                          >
                            {zones.map((z) => (
                              <option key={z.id} value={z.id}>
                                {z.name} — {formatNaira(z.fee)}{z.estimated_days ? ` (${z.estimated_days})` : ''}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl text-sm font-semibold text-gray-700 dark:text-gray-300">
                            Berger — {formatNaira(shippingFee)}
                          </div>
                        )}
                        {selectedZone && (
                          <p className="mt-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-400">
                            Delivery fee: {formatNaira(selectedZone.fee)}
                            {selectedZone.estimated_days ? ` • Est. ${selectedZone.estimated_days}` : ''}
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block mb-1.5">
                          Street Address / Landmark
                        </label>
                        <textarea
                          required
                          rows={2}
                          value={address}
                          onChange={(e) => setAddress(e.target.value)}
                          className="w-full px-4 py-3.5 bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl focus:bg-white dark:focus:bg-black focus:ring-4 focus:ring-primary/10 transition-all text-sm font-semibold outline-none resize-none text-gray-900 dark:text-white"
                          placeholder="House number, street, landmark..."
                        />
                      </div>
                    </div>
                  </motion.div>
                )}

                {step === 2 && (
                  <motion.div
                    key="step2"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    className="space-y-5"
                  >
                    <div>
                      <h3 className="text-xl font-black text-gray-900 dark:text-white tracking-tight">
                        Review & Payment Method
                      </h3>
                      <p className="text-xs text-gray-500 font-medium">
                        No online card gateway — pay manually via transfer or selected option.
                      </p>
                    </div>

                    <div className="bg-gray-50 dark:bg-gray-900 rounded-2xl p-4 space-y-2.5 border border-gray-100 dark:border-gray-800 text-xs">
                      <div className="flex justify-between text-gray-500 font-semibold">
                        <span>Items Subtotal</span>
                        <span className="text-gray-900 dark:text-white font-bold">{formatNaira(total)}</span>
                      </div>
                      <div className="flex justify-between text-gray-500 font-semibold">
                        <span>Shipping ({shippingLocation})</span>
                        <span className="text-gray-900 dark:text-white font-bold">{formatNaira(shippingFee)}</span>
                      </div>
                      {discountAmount > 0 && (
                        <div className="flex justify-between text-rose-500 font-bold">
                          <span>Discount</span>
                          <span>-{formatNaira(discountAmount)}</span>
                        </div>
                      )}
                      {effectiveUsePoints && (
                        <div className="flex justify-between text-primary font-bold">
                          <span>Loyalty Points</span>
                          <span>-{formatNaira(pointsValue)}</span>
                        </div>
                      )}
                      <div className="h-px bg-gray-200 dark:bg-gray-800 my-1" />
                      <div className="flex justify-between text-sm font-black text-gray-900 dark:text-white">
                        <span>Total Payable</span>
                        <span className="text-primary">{formatNaira(finalTotal)}</span>
                      </div>
                    </div>

                    {/* Payment Method Selection */}
                    <div className="space-y-2.5">
                      <label className="text-[10px] font-black uppercase tracking-widest text-gray-500 block">
                        Select Payment Method
                      </label>
                      {paymentMethods.map((method) => {
                        const isSelected = method.id === selectedPaymentId;
                        return (
                          <button
                            key={method.id}
                            type="button"
                            onClick={() => setSelectedPaymentId(method.id)}
                            className={`w-full text-left p-4 rounded-2xl border transition-all ${
                              isSelected
                                ? 'border-primary bg-primary/5 ring-2 ring-primary/15'
                                : 'border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 hover:border-primary/40'
                            }`}
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex items-center gap-2.5">
                                <Landmark className={`w-4 h-4 ${isSelected ? 'text-primary' : 'text-gray-400'}`} />
                                <span className="font-bold text-sm text-gray-900 dark:text-white">{method.name}</span>
                              </div>
                              <div className={`w-4 h-4 rounded-full border-2 ${isSelected ? 'border-primary bg-primary' : 'border-gray-300'}`} />
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {/* Manual Bank Account Details Card */}
                    {selectedPayment && (
                      <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 space-y-3">
                        {selectedPayment.type === 'bank_transfer' && (selectedPayment.account_number || selectedPayment.bank_name) && (
                          <div className="space-y-2 text-xs">
                            {selectedPayment.bank_name && (
                              <div className="flex justify-between items-center">
                                <span className="text-amber-800/80 dark:text-amber-300 font-semibold">Bank:</span>
                                <span className="font-black text-gray-900 dark:text-white">{selectedPayment.bank_name}</span>
                              </div>
                            )}
                            {selectedPayment.account_name && (
                              <div className="flex justify-between items-center">
                                <span className="text-amber-800/80 dark:text-amber-300 font-semibold">Account Name:</span>
                                <span className="font-black text-gray-900 dark:text-white">{selectedPayment.account_name}</span>
                              </div>
                            )}
                            {selectedPayment.account_number && (
                              <div className="flex justify-between items-center bg-white dark:bg-gray-900 rounded-xl px-3 py-2 border border-amber-200/70 dark:border-amber-800">
                                <div>
                                  <span className="block text-[9px] uppercase font-bold text-gray-400">Account Number</span>
                                  <span className="font-black text-base tracking-wider text-gray-900 dark:text-white">
                                    {selectedPayment.account_number}
                                  </span>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => copyText(selectedPayment.account_number || '', 'Account number')}
                                  className="px-3 py-1.5 bg-primary text-primary-foreground rounded-lg text-xs font-bold flex items-center gap-1"
                                >
                                  <Copy className="w-3.5 h-3.5" aria-hidden="true" /> Copy
                                </button>
                              </div>
                            )}
                          </div>
                        )}
                        {selectedPayment.instructions && (
                          <p className="text-xs text-amber-950 dark:text-amber-200 leading-relaxed">
                            {selectedPayment.instructions}
                          </p>
                        )}
                        {selectedPayment.type !== 'cash_on_delivery' && (
                          <div className="space-y-3">
                            <input
                              type="text"
                              aria-label="Transfer reference or sender name"
                              value={paymentReference}
                              onChange={(e) => setPaymentReference(e.target.value)}
                              placeholder="Optional: Sender name or transfer reference"
                              className="w-full px-3.5 py-2.5 bg-white dark:bg-gray-900 border border-amber-300 dark:border-amber-700 rounded-xl text-xs font-semibold outline-none focus:ring-2 focus:ring-primary/30 text-gray-900 dark:text-white placeholder:text-gray-500"
                            />

                            {/* Transfer Receipt Screenshot Upload */}
                            <div className="bg-white dark:bg-gray-900 rounded-xl border border-dashed border-amber-400 dark:border-amber-700 p-3">
                              <div className="text-[11px] font-extrabold text-gray-900 dark:text-white mb-1 flex items-center gap-1.5">
                                <Upload className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
                                Upload Payment Receipt Screenshot (Optional)
                              </div>
                              <p className="text-[11px] text-gray-600 dark:text-gray-300 mb-2">
                                JPG, PNG, or WebP up to 5 MB. Stored privately for verification.
                              </p>
                              {receiptPreview ? (
                                <div className="flex items-center gap-3 bg-gray-50 dark:bg-gray-800 p-2 rounded-lg border border-gray-200 dark:border-gray-700">
                                  <img
                                    src={receiptPreview}
                                    alt="Payment receipt preview"
                                    className="w-12 h-12 rounded-lg object-cover border border-gray-300"
                                  />
                                  <div className="flex-1 min-w-0">
                                    <div className="text-xs font-bold text-gray-900 dark:text-white truncate">{receiptFile?.name}</div>
                                    <div className="text-[11px] text-green-700 dark:text-green-400 font-semibold">Ready to upload</div>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={clearReceipt}
                                    aria-label="Remove receipt screenshot"
                                    className="p-2 text-red-700 hover:bg-red-50 rounded-lg"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                </div>
                              ) : (
                                <label className="inline-flex items-center gap-1.5 px-3 py-2 bg-primary text-primary-foreground hover:bg-primary/90 rounded-lg text-xs font-bold cursor-pointer">
                                  <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                                  Choose Screenshot
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    onChange={handleReceiptChange}
                                    className="sr-only"
                                  />
                                </label>
                              )}
                            </div>
                          </div>
                        )}
                      </div>
                    )}

                    {loyaltyEnabled && profile && profile.loyalty_points > 0 && (
                      <button
                        type="button"
                        onClick={() => setUsePoints(!usePoints)}
                        className={`w-full p-4 rounded-2xl border transition-all flex items-center justify-between ${
                          usePoints ? 'bg-primary/5 border-primary' : 'bg-white dark:bg-gray-950 border-gray-200 dark:border-gray-800'
                        }`}
                      >
                        <div className="flex items-center gap-3">
                          <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${usePoints ? 'bg-primary text-primary-foreground' : 'bg-amber-100 text-amber-700'}`}>
                            <Coins className="w-5 h-5" />
                          </div>
                          <div className="text-left">
                            <div className="text-[10px] font-black text-gray-400 uppercase">Loyalty Points</div>
                            <div className="text-xs font-bold text-gray-900 dark:text-white">Use {profile.loyalty_points} pts</div>
                          </div>
                        </div>
                        <span className="text-sm font-black text-primary">-{formatNaira(pointsValue)}</span>
                      </button>
                    )}
                  </motion.div>
                )}

                {step === 3 && (
                  <motion.div
                    key="step3"
                    initial={{ opacity: 0, x: -12 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 12 }}
                    className="space-y-6 py-2"
                  >
                    <div className="text-center space-y-2">
                      <div className="inline-flex items-center justify-center w-16 h-16 bg-green-500/10 text-green-600 rounded-2xl border border-green-500/20">
                        <Check className="w-8 h-8 stroke-[3]" />
                      </div>
                      <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tight">
                        Ready to Place Order
                      </h3>
                      <p className="text-xs text-gray-500 font-medium">
                        Your order will be saved to our dashboard and WhatsApp will open with your pre-written summary.
                      </p>
                    </div>

                    <div className="bg-gray-900 dark:bg-white p-6 rounded-3xl shadow-xl space-y-3">
                      <span className="block text-[10px] font-black uppercase tracking-[0.25em] text-white/50 dark:text-gray-500">
                        Total Payable
                      </span>
                      <span className="block text-3xl sm:text-4xl font-black text-white dark:text-gray-900 tracking-tight">
                        {formatNaira(finalTotal)}
                      </span>
                      <div className="pt-2 border-t border-white/10 dark:border-gray-200 text-xs text-white/80 dark:text-gray-700 space-y-1 break-words">
                        <div>Recipient: <strong className="text-white dark:text-gray-900">{name}</strong></div>
                        <div>Phone: <strong className="text-white dark:text-gray-900">{phone}</strong></div>
                        <div>Location: <strong className="text-white dark:text-gray-900">{shippingLocation}{selectedZone?.estimated_days ? ` (${selectedZone.estimated_days})` : ''}</strong></div>
                        <div>Address: <strong className="text-white dark:text-gray-900">{address}</strong></div>
                        <div>Payment: <strong className="text-white dark:text-gray-900">{paymentMethodName}</strong></div>
                        {paymentReference && (
                          <div>Ref: <strong className="text-white dark:text-gray-900">{paymentReference}</strong></div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="mt-8 flex gap-3">
                {step > 1 && (
                  <button
                    type="button"
                    aria-label="Go back to previous step"
                    onClick={handleBack}
                    className="h-14 w-14 bg-gray-100 dark:bg-gray-800 rounded-2xl flex items-center justify-center text-gray-900 dark:text-white border border-gray-300 dark:border-gray-700 hover:bg-gray-200 dark:hover:bg-gray-700 transition-all shrink-0"
                  >
                    <ArrowLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={step === 3 ? handleSubmit : handleNext}
                  disabled={loading}
                  className="flex-1 h-14 bg-primary text-primary-foreground font-black rounded-2xl flex items-center justify-center gap-2 transition-all hover:bg-primary/90 shadow-lg active:scale-95 disabled:opacity-50 uppercase tracking-wider text-xs"
                >
                  {loading ? (
                    'Placing Order...'
                  ) : step === 3 ? (
                    <>Place Order <ChevronRight className="w-4 h-4" aria-hidden="true" /></>
                  ) : (
                    <>Continue <ChevronRight className="w-4 h-4" aria-hidden="true" /></>
                  )}
                </button>
              </div>
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
