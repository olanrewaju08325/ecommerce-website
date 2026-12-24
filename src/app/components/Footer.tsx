import { Link } from 'react-router';
import { Facebook, Twitter, Instagram, Mail, Music2 } from 'lucide-react';
import { useState } from 'react';
import { subscribeNewsletter } from '../../lib/api';
import { toast } from 'sonner';
import { useSiteSettings, useCategories } from '../context/SiteSettingsContext';
import { safeHref, safeImageSrc, sanitizeWhatsAppNumber } from '../../lib/security';
import { PWAInstallButton } from './PWAInstallButton';
import { WhatsAppIcon } from './WhatsAppIcon';

export function Footer() {
  const settings = useSiteSettings();
  const categories = useCategories();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (email.trim()) {
      try {
        await subscribeNewsletter(email);
        setSubscribed(true);
        toast.success("You're subscribed!");
      } catch {
        toast.error('Failed to subscribe. Please try again.');
      }
    }
  };

  const logoSrc = safeImageSrc(settings.logo_url, '/lima-logo.jpg');
  const waNumber = sanitizeWhatsAppNumber(settings.whatsapp_number);
  const socialLinks = [
    { href: safeHref(settings.facebook_url), label: 'Facebook', Icon: Facebook },
    { href: safeHref(settings.instagram_url), label: 'Instagram', Icon: Instagram },
    { href: safeHref(settings.twitter_url), label: 'Twitter / X', Icon: Twitter },
    { href: safeHref(settings.tiktok_url), label: 'TikTok', Icon: Music2 },
  ].filter((s) => s.href !== '#');

  return (
    <footer className="bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800 mt-20 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="col-span-1">
            <Link to="/" className="inline-flex items-center gap-2.5 mb-4">
              {logoSrc ? (
                <img src={logoSrc} alt={settings.logo_text} className="h-12 w-12 rounded-xl object-contain bg-white border border-gray-100 p-0.5 shadow-sm" />
              ) : (
                <div className="w-10 h-10 bg-primary rounded-xl flex items-center justify-center text-primary-foreground font-black">
                  {settings.logo_text.charAt(0)}
                </div>
              )}
              <div>
                <span className="font-extrabold text-gray-900 dark:text-white block leading-tight">{settings.logo_text}</span>
                {settings.brand_motto && (
                  <span className="text-xs font-medium text-gray-600 dark:text-gray-400">{settings.brand_motto}</span>
                )}
              </div>
            </Link>
            <p className="text-gray-600 dark:text-gray-300 leading-relaxed max-w-sm mb-6">
              {settings.footer_tagline || 'Your one-stop shop for essential lifestyle products with quality you can trust.'}
            </p>
            <div className="flex space-x-3">
              <a
                href={`https://wa.me/${waNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Chat with us on WhatsApp"
                className="w-10 h-10 rounded-full bg-[#25D366] text-white hover:bg-[#1EBE5D] flex items-center justify-center transition-colors shadow-sm"
              >
                <WhatsAppIcon className="w-5 h-5" />
              </a>
              {socialLinks.map(({ href, label, Icon }) => (
                <a
                  key={label}
                  href={href}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={`Follow us on ${label}`}
                  className="w-10 h-10 rounded-full bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 hover:bg-primary hover:text-primary-foreground flex items-center justify-center transition-colors shadow-sm"
                >
                  <Icon className="w-4 h-4" aria-hidden="true" />
                </a>
              ))}
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">Quick Links</h3>
            <ul className="space-y-3">
              <li><Link to="/pre-orders" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors font-semibold">Pre-Orders</Link></li>
              <li><Link to="/about" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">Contact Support</Link></li>
              <li><Link to="/track-order" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">Track Order</Link></li>
              <li><Link to="/login" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">My Account</Link></li>
              <li><Link to="/cart" className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">Shopping Cart</Link></li>
              <li><PWAInstallButton variant="footer" /></li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">Categories</h3>
            <ul className="space-y-3">
              {categories.slice(0, 4).map((cat) => (
                <li key={cat.id}>
                  <Link to={`/shop?category=${encodeURIComponent(cat.name)}`} className="text-gray-600 dark:text-gray-300 hover:text-primary dark:hover:text-blue-400 transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li><Link to="/categories" className="text-primary dark:text-blue-400 hover:underline transition-colors font-semibold">View All &rarr;</Link></li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="font-bold text-gray-900 dark:text-white mb-5">Newsletter</h3>
            <p className="text-gray-600 dark:text-gray-300 mb-4">
              {settings.newsletter_subtitle || 'Get deals and product updates delivered right to your inbox.'}
            </p>
            {subscribed ? (
              <div className="bg-green-50 text-green-800 py-3 px-4 rounded-xl border border-green-200 flex items-center font-medium">
                <Mail className="w-4 h-4 mr-2" aria-hidden="true" /> You&apos;re subscribed!
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-3">
                <input
                  type="email"
                  required
                  aria-label="Email address for newsletter"
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-300 dark:border-gray-700 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 focus:bg-white dark:focus:bg-gray-900 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary transition-all"
                />
                <button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-primary-foreground font-semibold py-2.5 rounded-xl transition-colors shadow-sm"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="border-t border-gray-200 dark:border-gray-800 mt-12 pt-8 flex flex-col md:flex-row items-center justify-between gap-4 text-center md:text-left">
          <p className="text-gray-600 dark:text-gray-400">
            &copy; {new Date().getFullYear()} {settings.footer_copyright || 'Lima Essential Variety Store. All rights reserved.'}
          </p>
          <div className="flex flex-wrap justify-center gap-x-6 gap-y-2">
            <Link to="/privacy-policy" className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">Privacy Policy</Link>
            <Link to="/terms-of-service" className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">Terms of Service</Link>
            <Link to="/return-policy" className="text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white transition-colors">Return Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
