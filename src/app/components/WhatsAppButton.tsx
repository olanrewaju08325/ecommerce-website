import { WhatsAppIcon } from './WhatsAppIcon';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { sanitizeWhatsAppNumber } from '../../lib/security';

export function WhatsAppButton() {
  const settings = useSiteSettings();
  const whatsappNumber = sanitizeWhatsAppNumber(settings.whatsapp_number);
  const message = 'Hello! I have a question about your products.';
  const url = `https://wa.me/${whatsappNumber}?text=${encodeURIComponent(message)}`;

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="fixed bottom-24 md:bottom-6 right-4 md:right-6 z-40 w-12 h-12 md:w-14 md:h-14 bg-[#25D366] hover:bg-[#1EBE5D] text-white rounded-full shadow-lg hover:shadow-xl ring-2 ring-white/80 transition-all flex items-center justify-center group"
      aria-label="Contact us on WhatsApp"
    >
      <WhatsAppIcon className="w-7 h-7 md:w-8 md:h-8 group-hover:scale-110 transition-transform" />
      <span className="hidden md:block absolute right-16 bg-gray-900 text-white text-xs font-semibold px-3 py-2 rounded-lg whitespace-nowrap opacity-0 group-hover:opacity-100 group-focus-visible:opacity-100 transition-opacity pointer-events-none">
        Chat on WhatsApp
      </span>
    </a>
  );
}
