import { Link } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function TermsOfService() {
  const settings = useSiteSettings();
  const contactEmail = settings.contact_email || 'support@lima.store';
  const storeName = settings.logo_text || 'Lima Essential Variety Store';

  return (
    <div className="bg-white dark:bg-gray-950 min-h-screen py-10 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-gray-700 dark:text-gray-300 text-base leading-relaxed space-y-8">
        <div>
          <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white mb-4 text-center">
            Terms of Service
          </h1>
          <p className="text-center text-gray-600 dark:text-gray-400">
            Please read these Terms of Service carefully before placing an order on {storeName}.
          </p>
        </div>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            1. Orders &amp; 24-Hour Payment Window
          </h2>
          <p>
            Orders placed via manual bank transfer remain in pending verification until the exact order total clears inside our business bank account. Uploaded transfer screenshots or SMS notifications alone do not constitute settled payment. Unpaid orders that are not completed within <strong>24 hours</strong> may be cancelled automatically so reserved stock can be released to other shoppers.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            2. Delivery &amp; Inspection
          </h2>
          <p>
            Delivery timelines vary by selected delivery zone and are coordinated via WhatsApp or phone call. Customers should inspect packages promptly upon arrival and report any physical damage, defect, or missing item within <strong>48 hours</strong> of delivery with unboxing video or photographic proof.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            3. Fraud Prevention &amp; Account Integrity
          </h2>
          <p>
            We reserve the right to cancel orders, withhold dispatch, and restrict accounts involved in falsified payment receipts, abusive refund claims, price tampering, or automated abuse. Verified refunds are processed exclusively back to the original paying bank account name and number.
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            4. Returns, Exchanges &amp; Acceptance
          </h2>
          <p>
            By accessing or placing an order on this website, you agree to these Terms of Service and our{' '}
            <Link to="/return-policy" className="text-primary dark:text-blue-400 font-bold hover:underline">
              Return &amp; Refund Policy
            </Link>
            .
          </p>
        </section>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            5. Contact Us
          </h2>
          <p className="break-words">
            If you have any questions about these terms, reach out via{' '}
            <Link to="/contact" className="text-primary dark:text-blue-400 font-bold hover:underline">
              Support Hub
            </Link>{' '}
            or email{' '}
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
