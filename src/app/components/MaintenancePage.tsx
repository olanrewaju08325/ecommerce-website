import { Hammer, Instagram, Facebook, Twitter, Lock } from 'lucide-react';
import { Link } from 'react-router';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { WhatsAppIcon } from './WhatsAppIcon';
import { safeHref, sanitizeWhatsAppNumber } from '../../lib/security';

export function MaintenancePage() {
  const settings = useSiteSettings();
  const whatsappUrl = `https://wa.me/${sanitizeWhatsAppNumber(settings.whatsapp_number)}`;
  const socialLinks = [
    { href: safeHref(settings.instagram_url, ''), label: 'Instagram', Icon: Instagram },
    { href: safeHref(settings.facebook_url, ''), label: 'Facebook', Icon: Facebook },
    { href: safeHref(settings.twitter_url, ''), label: 'Twitter', Icon: Twitter },
  ].filter((item) => Boolean(item.href));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-gray-950 flex items-center justify-center px-4 py-10">
      <div className="max-w-xl w-full bg-white dark:bg-gray-900 border border-slate-200 dark:border-gray-800 rounded-2xl shadow-sm p-6 sm:p-10 text-center space-y-6">
        <div className="flex justify-center">
          <div className="w-16 h-16 bg-slate-900 dark:bg-white rounded-2xl flex items-center justify-center shadow-sm">
            <Hammer className="w-8 h-8 text-white dark:text-slate-900" aria-hidden="true" />
          </div>
        </div>

        <div className="space-y-3">
          <span className="inline-block px-3 py-1 rounded-full bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-800 text-xs font-bold uppercase tracking-wider">
            Scheduled Maintenance
          </span>
          <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight leading-tight">
            We are updating {settings.logo_text || 'our store'}
          </h1>
          <p className="text-sm sm:text-base text-slate-600 dark:text-gray-300 max-w-md mx-auto leading-relaxed">
            Our online store is temporarily paused while we update stock and improve your shopping experience. Thank you for your patience.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#25D366] hover:bg-[#1EBE5D] text-white text-sm font-bold transition-colors shadow-sm"
          >
            <WhatsAppIcon className="w-5 h-5" />
            Order / Chat on WhatsApp
          </a>
          <Link
            to="/lima-admin-portal-2024"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-slate-100 dark:bg-gray-800 hover:bg-slate-200 dark:hover:bg-gray-700 text-slate-800 dark:text-gray-200 text-sm font-bold transition-colors"
          >
            <Lock className="w-4 h-4" aria-hidden="true" />
            Store Owner Login
          </Link>
        </div>

        {socialLinks.length > 0 && (
          <div className="pt-2 flex flex-col items-center gap-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-gray-400">
              Follow for updates
            </p>
            <div className="flex gap-3">
              {socialLinks.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href!}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={label}
                  className="w-11 h-11 bg-slate-50 dark:bg-gray-800 border border-slate-200 dark:border-gray-700 rounded-xl flex items-center justify-center text-slate-700 dark:text-gray-200 hover:text-primary hover:border-primary transition-colors"
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>
        )}

        <div className="pt-4 border-t border-slate-200 dark:border-gray-800 text-xs font-medium text-slate-500 dark:text-gray-400">
          {settings.footer_copyright || `© ${new Date().getFullYear()} Lima Essential Variety Store`}
        </div>
      </div>
    </div>
  );
}
