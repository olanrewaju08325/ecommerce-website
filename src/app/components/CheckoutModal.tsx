import { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { useAuth } from '../context/AuthContext';
import { useProfile } from '../context/ProfileContext';
import { createOrder } from '../../lib/api';
import { toast } from 'sonner';
import confetti from 'canvas-confetti';
import { useNavigate } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { Check, Coins, MapPin, ListChecks, CreditCard, ChevronRight, ArrowLeft } from 'lucide-react';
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
  clearCart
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

  const shippingFee = Number(settings.shipping_fee || 0);
  const redemptionRate = Number(settings.points_redemption_rate || 1);
  const pointsValue = (profile?.loyalty_points || 0) * redemptionRate;
  
  const finalTotal = total - discountAmount + shippingFee - (usePoints ? pointsValue : 0);

  useEffect(() => {
    if (profile) {
      setName(profile.full_name || user?.user_metadata?.full_name || '');
      setPhone(profile.phone || '');
      setAddress(profile.address || '');
    }
  }, [profile, user]);

  const validateStep1 = () => {
    if (!name || !phone || !address) {
      toast.error('Required fields missing for delivery.');
      return false;
    }
    if (!validateNigerianPhone(phone)) {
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

  const handleSubmit = async () => {
    if (!user) return;
    setLoading(true);

    try {
      const orderData = {
        customer_id: user.id,
        status: 'pending',
        total_amount: finalTotal,
        discount_code: discountCode,
        whatsapp_sent: true,
        points_redeemed: usePoints ? profile?.loyalty_points : 0,
        shipping_fee: shippingFee
      };

      const order = await createOrder(orderData, cartItems);

      confetti({
        particleCount: 200,
        spread: 80,
        origin: { y: 0.7 },
        colors: ['#1e3a8a', '#fb923c', '#ffffff'] // Brand colors
      });

      clearCart();
      refreshProfile();

      const itemsList = cartItems.map(item => `${item.quantity}x ${item.name}`).join('%0A');
      const message = `*LIMA EXCLUSIVE ORDER* (ID: ${order.id})%0A%0A*Customer:* ${name}%0A*Phone:* ${phone}%0A*Address:* ${address}%0A%0A*Items:*%0A${itemsList}%0A%0A*Subtotal:* ${formatNaira(total)}%0A*Shipping:* ${formatNaira(shippingFee)}%0A*Discount:* -${formatNaira(discountAmount)}%0A${usePoints ? `*Loyalty Applied:* -${formatNaira(pointsValue)}%0A` : ''}*Total Payable:* ${formatNaira(finalTotal)}%0A%0APlease confirm my exclusive order for delivery.`;

      const whatsappNumber = settings.whatsapp_number;
      window.open(`https://wa.me/${whatsappNumber}?text=${message}`, '_blank');
      
      toast.success('Order synchronized with distribution.');
      onClose();
      navigate('/account/orders');

    } catch (error) {
       console.error(error);
       toast.error('System synchronization issue. Please retry.');
    } finally {
      setLoading(false);
    }
  };

  const steps = [
    { id: 1, label: 'Delivery', icon: MapPin },
    { id: 2, label: 'Review', icon: ListChecks },
    { id: 3, label: 'Secure', icon: CreditCard },
  ];

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-md bg-white dark:bg-gray-950 rounded-[48px] overflow-hidden border border-gray-100 dark:border-gray-800 p-0 shadow-2xl">
        <DialogHeader className="p-0">
           <DialogTitle className="sr-only">Checkout Secure Tunnel</DialogTitle>
           {/* Progress Tracker */}
           <div className="bg-gray-50 dark:bg-gray-900/50 p-8 flex justify-between items-center relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-1 bg-gray-100 dark:bg-gray-800">
                 <motion.div 
                    initial={{ width: '0%' }}
                    animate={{ width: `${(step / 3) * 100}%` }}
                    className="h-full bg-primary"
                 />
              </div>
              {steps.map((s, i) => (
                <div key={s.id} className="relative z-10 flex flex-col items-center">
                   <div className={`w-12 h-12 rounded-3xl flex items-center justify-center transition-all duration-700 ${step >= s.id ? 'bg-primary text-white shadow-2xl shadow-primary/30 rotate-0' : 'bg-white dark:bg-gray-950 text-gray-300 dark:text-gray-700 border-2 border-gray-50 dark:border-gray-900 rotate-12 group-hover:rotate-0'}`}>
                      <s.icon className="w-5 h-5" />
                   </div>
                   <span className={`text-[9px] font-black uppercase tracking-[0.2em] mt-3 ${step >= s.id ? 'text-primary' : 'text-gray-300 dark:text-gray-600'}`}>{s.label}</span>
                </div>
              ))}
           </div>
        </DialogHeader>

        <div className="p-10">
          <AnimatePresence mode="wait">
            {step === 1 && (
              <motion.div
                key="step1"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="space-y-8"
              >
                <div>
                   <h3 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-2">Delivery Node</h3>
                   <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Specify destination coordinates</p>
                </div>
                <div className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-600 ml-1">Recipient Identity</label>
                    <input
                      required
                      type="text"
                      value={name}
                      onChange={e => setName(e.target.value)}
                      className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[28px] focus:bg-white dark:focus:bg-black focus:ring-8 focus:ring-primary/5 transition-all text-sm font-black outline-none text-gray-900 dark:text-white"
                      placeholder="Enter Full Name..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-600 ml-1">Secure Contact (WhatsApp)</label>
                    <input
                      required
                      type="tel"
                      value={phone}
                      onChange={e => setPhone(e.target.value)}
                      className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[28px] focus:bg-white dark:focus:bg-black focus:ring-8 focus:ring-primary/5 transition-all text-sm font-black outline-none text-gray-900 dark:text-white"
                      placeholder="080 ..."
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-600 ml-1">Final Destination</label>
                    <textarea
                      required
                      rows={3}
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      className="w-full px-6 py-5 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[28px] focus:bg-white dark:focus:bg-black focus:ring-8 focus:ring-primary/5 transition-all text-sm font-black outline-none resize-none text-gray-900 dark:text-white"
                      placeholder="Specific delivery address..."
                    />
                  </div>
                </div>
              </motion.div>
            )}

            {step === 2 && (
              <motion.div
                key="step2"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="space-y-8"
              >
                <div>
                   <h3 className="text-2xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-2">Order Audit</h3>
                   <p className="text-xs font-bold text-gray-400 uppercase tracking-widest">Review financial breakdown</p>
                </div>
                
                <div className="bg-gray-50 dark:bg-gray-900 rounded-[32px] p-8 space-y-4 border border-gray-100 dark:border-gray-800">
                  <div className="flex justify-between text-[11px] font-black text-gray-400 uppercase tracking-widest leading-none">
                    <span>Manifest Total</span>
                    <span className="text-gray-900 dark:text-white font-black">{formatNaira(total)}</span>
                  </div>
                  <div className="flex justify-between text-[11px] font-black text-gray-400 uppercase tracking-widest leading-none">
                    <span>Logistics Fee</span>
                    <span className="text-gray-900 dark:text-white font-black">{formatNaira(shippingFee)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="flex justify-between text-[11px] font-black text-rose-500 uppercase tracking-widest leading-none">
                      <span>Promo Vector Applied</span>
                      <span>-{formatNaira(discountAmount)}</span>
                    </div>
                  )}
                  {usePoints && (
                     <div className="flex justify-between text-[11px] font-black text-primary uppercase tracking-widest leading-none">
                        <span>Loyalty Credit Applied</span>
                        <span>-{formatNaira(pointsValue)}</span>
                     </div>
                  )}
                </div>

                {profile && profile.loyalty_points > 0 && (
                  <button
                    onClick={() => setUsePoints(!usePoints)}
                    className={`w-full p-6 rounded-[32px] border transition-all duration-500 flex items-center justify-between group ${usePoints ? 'bg-primary/5 border-primary shadow-2xl shadow-primary/10' : 'bg-white dark:bg-gray-950 border-gray-100 dark:border-gray-800 hover:border-primary/20'}`}
                  >
                    <div className="flex items-center gap-5">
                      <div className={`w-14 h-14 rounded-2xl flex items-center justify-center transition-colors ${usePoints ? 'bg-primary text-white' : 'bg-amber-100 dark:bg-amber-900/20 text-amber-600'}`}>
                        <Coins className={`w-6 h-6 ${usePoints ? 'animate-bounce' : ''}`} />
                      </div>
                      <div className="text-left">
                        <div className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Loyalty Balance</div>
                        <div className="text-sm font-black text-gray-900 dark:text-white">Redeem {profile.loyalty_points} Points</div>
                      </div>
                    </div>
                    <div className="text-right">
                       <div className="text-lg font-black text-primary">-{formatNaira(pointsValue)}</div>
                       <div className="text-[8px] font-black uppercase text-primary/40 tracking-widest">{usePoints ? 'Applied' : 'Tap to use'}</div>
                    </div>
                  </button>
                )}
              </motion.div>
            )}

            {step === 3 && (
              <motion.div
                key="step3"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 1.05 }}
                className="space-y-10 py-6"
              >
                <div className="text-center space-y-4">
                    <div className="inline-flex items-center justify-center w-24 h-24 bg-green-500/10 text-green-500 rounded-[40px] shadow-inner mb-2 border border-green-500/20">
                        <Check className="w-10 h-10 stroke-[4]" />
                    </div>
                    <div>
                       <h3 className="text-3xl font-black text-gray-900 dark:text-white uppercase tracking-tighter leading-none mb-2">Final Verification</h3>
                       <p className="text-xs font-bold text-gray-400 uppercase tracking-[0.2em]">Transaction is ready for transmission</p>
                    </div>
                </div>

                <div className="bg-gray-900 dark:bg-white p-10 rounded-[48px] shadow-2xl relative overflow-hidden group">
                    <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full -translate-y-1/2 translate-x-1/2 blur-2xl group-hover:bg-primary/20 transition-all duration-700" />
                    <span className="block text-[11px] font-black uppercase tracking-[0.3em] text-white/40 dark:text-gray-400 mb-3">Total Payable Asset</span>
                    <span className="text-5xl font-black text-white dark:text-gray-900 tracking-tighter leading-none">{formatNaira(finalTotal)}</span>
                    <div className="mt-8 flex items-center gap-3">
                       <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse"></span>
                       <span className="text-[10px] font-black text-white/60 dark:text-gray-400 uppercase tracking-widest">Authorized via Secure Direct Link</span>
                    </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <div className="mt-12 flex gap-5">
            {step > 1 && (
              <button
                onClick={handleBack}
                className="h-16 w-16 bg-gray-50 dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-[24px] flex items-center justify-center text-gray-900 dark:text-white transition-all hover:bg-white dark:hover:bg-black shadow-sm group active:scale-90"
              >
                <ArrowLeft className="w-6 h-6 group-hover:-translate-x-1 transition-transform" />
              </button>
            )}
            <button
              onClick={step === 3 ? handleSubmit : handleNext}
              disabled={loading}
              className="flex-1 h-16 bg-primary dark:bg-white text-white dark:text-gray-900 font-black rounded-[24px] flex items-center justify-center gap-4 transition-all hover:bg-primary/90 dark:hover:bg-primary dark:hover:text-white shadow-2xl shadow-primary/30 active:scale-95 disabled:opacity-50 group uppercase tracking-[0.3em] text-[11px]"
            >
              {loading ? (
                'Synchronizing Flow...'
              ) : step === 3 ? (
                <>Finalize Order <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" /></>
              ) : (
                <>Navigate Forward <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-transform" /></>
              )}
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
