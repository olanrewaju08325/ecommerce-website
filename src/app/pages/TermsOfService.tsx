import { Link } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function TermsOfService() {
  const settings = useSiteSettings();
  const contactEmail = settings.contact_email || 'support@lima.store';
  const storeName = settings.logo_text || 'Lima Essential Variety Store';

  return (
    <div className="bg-white dark:bg-gray-950 min-h-screen py-10 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-gray-700 dark:text-gray-300 text-base sm:text-lg leading-relaxed">
        <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white mb-6 sm:mb-8 text-center">
          Terms of Service
        </h1>

        <p className="mb-6">
          Please read these Terms of Service carefully before using the {storeName} website.
        </p>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Orders, Payment &amp; Delivery
        </h2>
        <p className="mb-8">
          Orders are confirmed once payment transfer is verified (or approved for cash on delivery where available). Delivery timelines vary by selected delivery zone and will be confirmed via WhatsApp or phone call.
        </p>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Acceptance of Terms
        </h2>
        <p className="mb-8">
          By accessing or placing an order on this website, you agree to be bound by these Terms of Service and our{' '}
          <Link to="/return-policy" className="text-primary dark:text-blue-400 font-bold hover:underline">
            Return &amp; Refund Policy
          </Link>
          .
        </p>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Contact Us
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
      </div>
    </div>
  );
}
