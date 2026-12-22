import { Link } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';

export function ReturnPolicy() {
  const settings = useSiteSettings();
  const contactEmail = settings.contact_email || 'support@lima.store';
  const contactAddress = settings.contact_address || 'Berger';

  return (
    <div className="bg-white dark:bg-gray-950 min-h-screen py-10 sm:py-16">
      <div className="max-w-3xl mx-auto px-4 sm:px-6 lg:px-8 text-gray-700 dark:text-gray-300 text-base sm:text-lg leading-relaxed">
        <h1 className="text-3xl sm:text-4xl font-black text-gray-900 dark:text-white mb-6 sm:mb-8 text-center">
          Return &amp; Refund Policy
        </h1>

        <p className="mb-6">
          At {settings.logo_text || 'Lima Essential Variety Store'}, we want you to be completely satisfied with your purchase. If you are not happy with your order, we are here to help.
        </p>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Returns
        </h2>
        <p className="mb-4">
          You have 7 calendar days to return an item from the date you received it. To be eligible for a return, your item must be:
        </p>
        <ul className="list-disc pl-6 space-y-2 mb-8">
          <li>Unused and in the same condition that you received it.</li>
          <li>In the original packaging.</li>
          <li>Accompanied by your order number or proof of purchase.</li>
        </ul>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Refunds &amp; Exchanges
        </h2>
        <p className="mb-4">
          Once we receive your item at our {contactAddress} hub, we will inspect it and notify you of the return status.
        </p>
        <p className="mb-8">
          If your return is approved, we will offer an exchange or issue a refund via bank transfer to the account you provide.
        </p>

        <h2 className="text-xl sm:text-2xl font-bold text-gray-900 dark:text-white mt-10 mb-4">
          Contact Us
        </h2>
        <p className="break-words">
          If you have any questions on how to return your item, contact us via{' '}
          <Link to="/contact" className="text-primary dark:text-blue-400 font-bold hover:underline">
            Support Hub
          </Link>
          , WhatsApp, or email{' '}
          <a href={`mailto:${contactEmail}`} className="text-primary dark:text-blue-400 font-bold hover:underline break-all">
            {contactEmail}
          </a>
          .
        </p>
      </div>
    </div>
  );
}
