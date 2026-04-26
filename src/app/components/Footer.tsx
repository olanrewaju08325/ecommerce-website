import { Link } from 'react-router';
import { Facebook, Twitter, Instagram, Mail, Music2 } from 'lucide-react';
import { useState } from 'react';
import { subscribeNewsletter } from '../../lib/api';
import { toast } from 'sonner';
import { useSiteSettings, useCategories } from '../context/SiteSettingsContext';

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

  return (
    <footer className="bg-white border-t border-gray-200 mt-20 text-sm">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-10">
          {/* Brand */}
          <div className="col-span-1">
            <Link to="/" className="inline-block mb-4">
              {settings.logo_url ? (
                <img src={settings.logo_url} alt={settings.logo_text} className="h-8 w-auto object-contain" />
              ) : (
                <div className="flex items-center gap-2">
                  <div className="w-9 h-9 bg-gradient-to-br from-primary to-accent rounded-xl flex items-center justify-center text-white font-bold">
                    {settings.logo_text.charAt(0)}
                  </div>
                  <span className="font-semibold text-gray-900 hidden sm:block">{settings.logo_text}</span>
                </div>
              )}
            </Link>
            <p className="text-gray-500 leading-relaxed max-w-sm mb-6">
              {settings.footer_tagline || 'Your one-stop shop for essential lifestyle products with premium quality. Delivered to your door in Nigeria.'}
            </p>
            <div className="flex space-x-3">
              <a href={`https://wa.me/${settings.whatsapp_number}`} target="_blank" rel="noreferrer" className="w-10 h-10 rounded-full bg-green-50 text-green-600 hover:bg-green-500 hover:text-white flex items-center justify-center transition-colors shadow-sm">
                <span className="font-bold">Wa</span>
              </a>
              <a href={settings.facebook_url} className="w-10 h-10 rounded-full bg-gray-50 text-gray-500 hover:bg-primary hover:text-white flex items-center justify-center transition-colors shadow-sm">
                <Facebook className="w-4 h-4" />
              </a>
              <a href={settings.instagram_url} className="w-10 h-10 rounded-full bg-gray-50 text-gray-500 hover:bg-primary hover:text-white flex items-center justify-center transition-colors shadow-sm">
                <Instagram className="w-4 h-4" />
              </a>
              <a href={settings.twitter_url} className="w-10 h-10 rounded-full bg-gray-50 text-gray-500 hover:bg-primary hover:text-white flex items-center justify-center transition-colors shadow-sm">
                <Twitter className="w-4 h-4" />
              </a>
              <a href={settings.tiktok_url} className="w-10 h-10 rounded-full bg-gray-50 text-gray-500 hover:bg-primary hover:text-white flex items-center justify-center transition-colors shadow-sm">
                <Music2 className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Quick Links */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-5">Quick Links</h3>
            <ul className="space-y-3">
              <li><Link to="/about" className="text-gray-500 hover:text-primary transition-colors">About Us</Link></li>
              <li><Link to="/contact" className="text-gray-500 hover:text-primary transition-colors">Contact Support</Link></li>
              <li><Link to="/login" className="text-gray-500 hover:text-primary transition-colors">My Account</Link></li>
              <li><Link to="/cart" className="text-gray-500 hover:text-primary transition-colors">Shopping Cart</Link></li>
            </ul>
          </div>

          {/* Categories */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-5">Categories</h3>
            <ul className="space-y-3">
              {categories.slice(0, 3).map((cat) => (
                <li key={cat.id}>
                  <Link to={`/shop?category=${encodeURIComponent(cat.name)}`} className="text-gray-500 hover:text-primary transition-colors">
                    {cat.name}
                  </Link>
                </li>
              ))}
              <li><Link to="/categories" className="text-gray-500 hover:text-primary transition-colors font-medium">View All &rarr;</Link></li>
            </ul>
          </div>

          {/* Newsletter */}
          <div>
            <h3 className="font-semibold text-gray-900 mb-5">Newsletter</h3>
            <p className="text-gray-500 mb-4">
              Get deals and product updates delivered right to your inbox.
            </p>
            {subscribed ? (
              <div className="bg-green-50 text-green-700 py-3 px-4 rounded-xl border border-green-100 flex items-center">
                <span className="mr-2">✓</span> You're subscribed!
              </div>
            ) : (
              <form onSubmit={handleSubscribe} className="space-y-3">
                <input
                  type="email"
                  required
                  placeholder="Enter your email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-gray-200 bg-gray-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
                />
                <button
                  type="submit"
                  className="w-full bg-primary hover:bg-primary/90 text-white font-medium py-2.5 rounded-xl transition-colors shadow-sm"
                >
                  Subscribe
                </button>
              </form>
            )}
          </div>
        </div>

        <div className="border-t border-gray-100 mt-12 pt-8 flex flex-col md:flex-row items-center justify-between gap-4">
          <p className="text-gray-400">
            &copy; {new Date().getFullYear()} {settings.footer_copyright || 'Lima Essential Variety Store. All rights reserved.'}
          </p>
          <div className="flex space-x-6">
            <Link to="/privacy-policy" className="text-gray-400 hover:text-gray-600 transition-colors">Privacy Policy</Link>
            <Link to="/terms-of-service" className="text-gray-400 hover:text-gray-600 transition-colors">Terms of Service</Link>
            <Link to="/return-policy" className="text-gray-400 hover:text-gray-600 transition-colors">Return Policy</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
