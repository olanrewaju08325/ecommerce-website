import { Link } from 'react-router';
import { ShieldCheck, Clock, Video, Landmark, AlertCircle, PackageCheck } from 'lucide-react';
import { useSiteSettings } from '../context/SiteSettingsContext';

interface RefundScenario {
  title: string;
  situation: string;
  eligibility: string;
  method: string;
}

const REFUND_SCENARIOS: RefundScenario[] = [
  {
    title: 'Order Placed Without Completed Payment',
    situation: 'You submitted an order at checkout but did not transfer funds within 24 hours, or your transfer failed.',
    eligibility: 'No refund applies because no money settled in our bank account. Unpaid orders expire automatically after 24 hours so stock returns to other shoppers.',
    method: 'Order Cancelled · ₦0 Refund',
  },
  {
    title: 'Partial Payment or Wrong Transfer Amount',
    situation: 'The amount transferred is lower than your confirmed order total.',
    eligibility: 'Orders are held until the remaining balance clears within 24 hours, or you may request a refund of the partial amount received.',
    method: 'Returned via Bank Transfer strictly to the original sender account (less bank transfer charges if applicable)',
  },
  {
    title: 'Unverified Alert or Forged Transfer Receipt',
    situation: 'A payment screenshot was uploaded, but funds cannot be confirmed inside our bank statement.',
    eligibility: 'Orders are rejected and cancelled immediately. Dispatch only happens after settled bank confirmation.',
    method: 'Immediate Cancellation · No Goods Dispatched · ₦0 Refund',
  },
  {
    title: 'Damaged, Defective, or Wrong Item Delivered',
    situation: 'Your package arrived broken, faulty, missing an item, or different from what you ordered.',
    eligibility: 'Must be reported within 48 hours of delivery with a continuous unboxing video (showing the sealed parcel and label before opening) or clear photos.',
    method: 'Free Replacement / Exchange OR Full Bank Transfer Refund (we cover return rider pickup)',
  },
  {
    title: 'Paid Order Cancelled Before Dispatch',
    situation: 'Your bank transfer was confirmed, and you cancel before the order leaves our store.',
    eligibility: 'Eligible while order status is still Pending or Preparing Order (before Out for Delivery).',
    method: 'Full Bank Transfer Refund within 24–48 business hours',
  },
  {
    title: 'Changed Mind After Delivery',
    situation: 'The item arrived intact, but you no longer want it.',
    eligibility: 'Accepted within 7 calendar days ONLY if completely unused, unopened, unwashed, with original packaging and tamper seals intact.',
    method: 'Store Exchange OR Bank Transfer Refund minus original and return delivery fees after physical inspection',
  },
  {
    title: 'Item Out of Stock After Payment Confirmed',
    situation: 'Your payment cleared, but an item unexpectedly ran out of stock before dispatch.',
    eligibility: 'Automatically eligible without deductions.',
    method: 'Immediate Full Bank Transfer Refund within 24 hours (or item swap if you prefer)',
  },
  {
    title: 'Failed Delivery (Wrong Address or Unreachable Phone)',
    situation: 'Our rider attempted delivery, but the phone number was unreachable or the address was incorrect.',
    eligibility: 'A redelivery fee applies for a second trip, or you may cancel the verified paid order.',
    method: 'Bank Transfer Refund minus two-way dispatch costs once goods return to our store',
  },
];

export function ReturnPolicy() {
  const settings = useSiteSettings();
  const contactEmail = settings.contact_email || 'support@lima.store';
  const contactAddress = settings.contact_address || 'Berger';
  const storeName = settings.logo_text || 'Lima Essential Variety Store';

  return (
    <div className="bg-white dark:bg-gray-950 min-h-screen py-10 sm:py-16">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 text-gray-700 dark:text-gray-300 leading-relaxed space-y-12">
        {/* Header */}
        <header className="text-center space-y-4">
          <p className="text-xs font-bold uppercase tracking-widest text-primary dark:text-blue-400">
            Clear Buyer &amp; Store Protection
          </p>
          <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white tracking-tight">
            Return, Cancellation &amp; Refund Policy
          </h1>
          <p className="text-base sm:text-lg text-gray-600 dark:text-gray-300 max-w-2xl mx-auto">
            At {storeName}, every refund and replacement follows clear, fair rules designed to protect genuine shoppers while keeping our store safe from payment fraud.
          </p>
          <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
            <Link
              to="/account/orders"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-primary text-primary-foreground rounded-xl font-bold text-sm hover:bg-primary/90 transition-colors"
            >
              Request Return in My Orders
            </Link>
            <Link
              to="/track-order"
              className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-gray-100 dark:bg-gray-900 border border-gray-200 dark:border-gray-800 text-gray-900 dark:text-white rounded-xl font-bold text-sm hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
            >
              Track Existing Order
            </Link>
          </div>
        </header>

        {/* Key Summary Strip */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/60 space-y-2">
            <Clock className="w-5 h-5 text-primary dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">48-Hour Damage Window</h2>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              Report broken, defective, or missing items within 48 hours of delivery with unboxing proof.
            </p>
          </div>
          <div className="p-5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/60 space-y-2">
            <Landmark className="w-5 h-5 text-primary dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">Same-Account Refunds Only</h2>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              Verified refunds return strictly to the original paying bank account name—never to third parties.
            </p>
          </div>
          <div className="p-5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/60 space-y-2">
            <PackageCheck className="w-5 h-5 text-primary dark:text-blue-400" aria-hidden="true" />
            <h2 className="text-sm font-bold text-gray-900 dark:text-white">7-Day Unused Returns</h2>
            <p className="text-xs text-gray-600 dark:text-gray-300">
              Eligible change-of-mind returns must be unopened, unused, and inspected at our {contactAddress} hub.
            </p>
          </div>
        </section>

        {/* Scenario Table / Cards */}
        <section className="space-y-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
              Refund Methods by Scenario
            </h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-1">
              Check how each situation is handled and how refunds or replacements are processed.
            </p>
          </div>

          {/* Mobile Stacked View */}
          <div className="md:hidden space-y-3">
            {REFUND_SCENARIOS.map((item) => (
              <article
                key={item.title}
                className="p-5 rounded-2xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 space-y-2.5"
              >
                <h3 className="text-base font-bold text-gray-900 dark:text-white">{item.title}</h3>
                <p className="text-xs text-gray-600 dark:text-gray-300">{item.situation}</p>
                <div className="pt-2 border-t border-gray-100 dark:border-gray-800 space-y-1.5 text-xs">
                  <p className="text-gray-700 dark:text-gray-200">
                    <span className="font-bold text-gray-900 dark:text-white">Policy: </span>
                    {item.eligibility}
                  </p>
                  <p className="font-semibold text-primary dark:text-blue-400">
                    Refund Method: {item.method}
                  </p>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Table View */}
          <div className="hidden md:block rounded-2xl border border-gray-200 dark:border-gray-800 overflow-hidden bg-white dark:bg-gray-900">
            <table className="w-full text-left border-collapse">
              <thead className="bg-gray-50 dark:bg-gray-800/70 border-b border-gray-200 dark:border-gray-800">
                <tr>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-700 dark:text-gray-200">Scenario</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-700 dark:text-gray-200">Eligibility &amp; Condition</th>
                  <th className="px-5 py-3.5 text-xs font-bold text-gray-700 dark:text-gray-200">Refund / Resolution Method</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-800 text-sm">
                {REFUND_SCENARIOS.map((item) => (
                  <tr key={item.title} className="align-top">
                    <td className="px-5 py-4 w-1/3">
                      <div className="font-bold text-gray-900 dark:text-white">{item.title}</div>
                      <div className="text-xs text-gray-600 dark:text-gray-400 mt-1">{item.situation}</div>
                    </td>
                    <td className="px-5 py-4 text-xs text-gray-700 dark:text-gray-200 leading-relaxed w-1/3">
                      {item.eligibility}
                    </td>
                    <td className="px-5 py-4 text-xs font-semibold text-primary dark:text-blue-400 leading-relaxed w-1/3">
                      {item.method}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Security & Proof Requirements */}
        <section className="p-6 sm:p-8 rounded-2xl border border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-900/50 space-y-5">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-primary dark:text-blue-400 shrink-0" aria-hidden="true" />
            <h2 className="text-xl font-black text-gray-900 dark:text-white">
              Verification &amp; Fraud Protection Rules
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 gap-5 text-sm">
            <div className="space-y-1.5">
              <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Video className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" aria-hidden="true" />
                Unboxing Proof for Damage Claims
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                For broken, defective, or missing-item claims, please record a clear, unedited unboxing video showing the unopened parcel label before cutting the seal, and upload photos in My Orders within 48 hours of delivery.
              </p>
            </div>

            <div className="space-y-1.5">
              <h3 className="font-bold text-gray-900 dark:text-white flex items-center gap-2">
                <Landmark className="w-4 h-4 text-primary dark:text-blue-400 shrink-0" aria-hidden="true" />
                Confirmed Payment Requirement
              </h3>
              <p className="text-xs text-gray-600 dark:text-gray-300 leading-relaxed">
                Refund requests can only be submitted for orders whose bank payment has been verified and confirmed in our bank statement. One active refund or replacement request is allowed per order.
              </p>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-200 dark:border-gray-800 space-y-2">
            <h3 className="text-sm font-bold text-gray-900 dark:text-white flex items-center gap-2">
              <AlertCircle className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              Items Not Eligible for Change-of-Mind Returns
            </h3>
            <ul className="list-disc pl-5 space-y-1 text-xs text-gray-600 dark:text-gray-300">
              <li>Opened personal care, beauty, hygiene, or innerwear items once the safety seal is broken.</li>
              <li>Items damaged through customer misuse, liquid spills after delivery, or power surges.</li>
              <li>Products returned without original packaging, accessories, manuals, or proof of purchase.</li>
              <li>Flash-sale or final-clearance items (unless delivered damaged or defective).</li>
            </ul>
          </div>
        </section>

        {/* How to Request + Contact */}
        <section className="space-y-4">
          <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
            How to Request a Return or Refund
          </h2>
          <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700 dark:text-gray-300">
            <li>
              Sign in and open{' '}
              <Link to="/account/orders" className="text-primary dark:text-blue-400 font-bold hover:underline">
                My Orders
              </Link>
              , expand your verified paid order, and select <strong>Request Return / Refund</strong>.
            </li>
            <li>
              Select the reason, upload clear damage/item evidence if applicable, and provide the bank account matching your original transfer.
            </li>
            <li>
              Once approved, drop off or arrange pickup to our {contactAddress} hub for physical inspection. Approved bank refunds are paid within <strong>24–48 business hours</strong> after inspection.
            </li>
          </ol>

          <p className="text-sm pt-2 break-words">
            Need urgent help? Reach us through{' '}
            <Link to="/contact" className="text-primary dark:text-blue-400 font-bold hover:underline">
              Support Hub
            </Link>
            , WhatsApp, or email{' '}
            <a href={`mailto:${contactEmail}`} className="text-primary dark:text-blue-400 font-bold hover:underline break-all">
              {contactEmail}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
