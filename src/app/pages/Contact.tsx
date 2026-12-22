import { useState, useEffect } from 'react';
import { Mail, Phone, MapPin, Send, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { submitContactMessage } from '../../lib/api';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { setMetaTags } from '../../lib/seo';
import { validateNigerianPhone } from '../../lib/utils';
import { sanitizeWhatsAppNumber } from '../../lib/security';
import { WhatsAppIcon } from '../components/WhatsAppIcon';

export function Contact() {
  const settings = useSiteSettings();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    emailOrPhone: '',
    message: '',
  });

  useEffect(() => {
    setMetaTags({
      title: 'Get In Touch',
      description: 'Have questions or need support? Contact the Lima Essential team for customer care and delivery help.',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    const lastSent = localStorage.getItem('lima_last_contact_sent');
    if (lastSent) {
      const elapsed = Date.now() - parseInt(lastSent, 10);
      if (elapsed < 60_000) {
        const secsLeft = Math.ceil((60_000 - elapsed) / 1000);
        toast.error(`Please wait ${secsLeft}s before sending another message.`);
        return;
      }
    }

    const contactValue = formData.emailOrPhone.trim();
    const isEmail = contactValue.includes('@');
    if (!isEmail && !validateNigerianPhone(contactValue)) {
      toast.error('Please enter a valid Nigerian phone number or email address.');
      return;
    }

    setLoading(true);
    try {
      await submitContactMessage({
        name: `${formData.firstName} ${formData.lastName}`.trim(),
        email: isEmail ? contactValue : null,
        phone: !isEmail ? contactValue : null,
        message: formData.message.trim(),
        subject: 'Customer Support Message',
      });
      toast.success('Message sent successfully! We will get back to you shortly.');
      localStorage.setItem('lima_last_contact_sent', Date.now().toString());
      setFormData({ firstName: '', lastName: '', emailOrPhone: '', message: '' });
    } catch (err: any) {
      toast.error(err?.message || 'Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const waNumber = sanitizeWhatsAppNumber(settings.whatsapp_number);
  const contactEmail = settings.contact_email || 'support@lima.store';
  const contactPhone = settings.contact_phone || '+234 816 078 7438';
  const contactAddress = settings.contact_address || 'Berger';

  return (
    <div className="bg-gray-50 dark:bg-gray-950 min-h-screen overflow-x-clip">
      {/* Header Banner */}
      <section className="bg-slate-950 text-white py-12 sm:py-16 lg:py-20 px-4 sm:px-6 lg:px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/35 via-slate-950 to-slate-950 pointer-events-none" aria-hidden="true" />
        <div className="relative z-10 max-w-2xl mx-auto">
          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black mb-3 uppercase tracking-tight">
            Support Hub
          </h1>
          <p className="text-sm sm:text-base text-slate-200 font-medium leading-relaxed">
            Have a question about our products, payment, or delivery? Reach out to our team directly.
          </p>
        </div>
      </section>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-14 lg:py-20">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-start">
          {/* Contact Details Column */}
          <div className="lg:col-span-5 space-y-6 min-w-0">
            <div>
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-4 sm:mb-5 uppercase tracking-tight">
                Direct Access
              </h2>
              <div className="space-y-4">
                <a
                  href={`mailto:${contactEmail}`}
                  className="flex items-start gap-4 p-4 sm:p-5 bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-primary/40 shadow-sm transition-colors group min-w-0"
                >
                  <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 bg-primary/10 text-primary dark:text-blue-300 rounded-2xl flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Mail className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                      Email Support
                    </div>
                    <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white break-all">
                      {contactEmail}
                    </div>
                  </div>
                </a>

                <a
                  href={`tel:${contactPhone.replace(/[^\d+]/g, '')}`}
                  className="flex items-start gap-4 p-4 sm:p-5 bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-primary/40 shadow-sm transition-colors group min-w-0"
                >
                  <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 bg-primary/10 text-primary dark:text-blue-300 rounded-2xl flex items-center justify-center group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Phone className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                      Phone Call
                    </div>
                    <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white break-words">
                      {contactPhone}
                    </div>
                  </div>
                </a>

                <a
                  href={`https://wa.me/${waNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-start gap-4 p-4 sm:p-5 bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 hover:border-emerald-500/50 shadow-sm transition-colors group min-w-0"
                >
                  <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 bg-[#25D366] text-white rounded-2xl flex items-center justify-center shadow-sm">
                    <WhatsAppIcon className="w-6 h-6" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                      WhatsApp Chat
                    </div>
                    <div className="text-sm sm:text-base font-bold text-emerald-700 dark:text-emerald-400 break-words">
                      Chat with us directly
                    </div>
                  </div>
                </a>

                <div className="flex items-start gap-4 p-4 sm:p-5 bg-white dark:bg-gray-900 rounded-2xl sm:rounded-3xl border border-gray-200 dark:border-gray-800 shadow-sm min-w-0">
                  <div className="w-11 h-11 sm:w-12 sm:h-12 shrink-0 bg-primary/10 text-primary dark:text-blue-300 rounded-2xl flex items-center justify-center">
                    <MapPin className="w-5 h-5 sm:w-6 sm:h-6" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-[11px] font-extrabold text-gray-600 dark:text-gray-400 uppercase tracking-wider mb-0.5">
                      Store Location
                    </div>
                    <div className="text-sm sm:text-base font-bold text-gray-900 dark:text-white break-words">
                      {contactAddress}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-6 sm:p-7 bg-primary rounded-2xl sm:rounded-3xl text-primary-foreground shadow-lg">
              <Clock className="w-7 h-7 mb-3" aria-hidden="true" />
              <div className="text-lg sm:text-xl font-black mb-1.5 uppercase tracking-tight">
                Active Hours
              </div>
              <p className="text-primary-foreground/90 font-medium text-sm leading-relaxed">
                Dispatch and customer support run Monday to Saturday, 8:00 AM &mdash; 6:00 PM WAT.
              </p>
            </div>
          </div>

          {/* Contact Form Column */}
          <div className="lg:col-span-7 min-w-0">
            <div className="bg-white dark:bg-gray-900 rounded-3xl p-5 sm:p-8 lg:p-10 border border-gray-200 dark:border-gray-800 shadow-sm">
              <h2 className="text-xl sm:text-2xl font-black text-gray-900 dark:text-white mb-6 uppercase tracking-tight">
                Send a Message
              </h2>
              <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-first-name"
                      className="block text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5"
                    >
                      First Name
                    </label>
                    <input
                      id="contact-first-name"
                      type="text"
                      required
                      value={formData.firstName}
                      onChange={(e) => setFormData({ ...formData, firstName: e.target.value })}
                      className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-2xl px-4 py-3.5 focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none"
                      placeholder="First name"
                    />
                  </div>
                  <div className="min-w-0">
                    <label
                      htmlFor="contact-last-name"
                      className="block text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5"
                    >
                      Last Name
                    </label>
                    <input
                      id="contact-last-name"
                      type="text"
                      required
                      value={formData.lastName}
                      onChange={(e) => setFormData({ ...formData, lastName: e.target.value })}
                      className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-2xl px-4 py-3.5 focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none"
                      placeholder="Last name"
                    />
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="contact-email-phone"
                    className="block text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5"
                  >
                    Phone or Email
                  </label>
                  <input
                    id="contact-email-phone"
                    type="text"
                    required
                    value={formData.emailOrPhone}
                    onChange={(e) => setFormData({ ...formData, emailOrPhone: e.target.value })}
                    className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-2xl px-4 py-3.5 focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none"
                    placeholder="080... or you@example.com"
                  />
                </div>

                <div>
                  <label
                    htmlFor="contact-message"
                    className="block text-xs font-extrabold text-gray-700 dark:text-gray-300 uppercase tracking-wider mb-1.5"
                  >
                    Message
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={5}
                    value={formData.message}
                    onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                    className="w-full min-w-0 bg-gray-50 dark:bg-gray-800 text-gray-900 dark:text-white placeholder:text-gray-500 dark:placeholder:text-gray-400 border border-gray-300 dark:border-gray-700 rounded-2xl px-4 py-3.5 focus:bg-white dark:focus:bg-gray-950 focus:ring-2 focus:ring-primary/30 transition-all text-sm font-semibold outline-none resize-y"
                    placeholder="How can our team help you today?"
                  />
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-primary text-primary-foreground rounded-2xl py-4 font-black uppercase text-xs sm:text-sm tracking-wider hover:bg-primary/90 transition-all shadow-lg flex items-center justify-center gap-2.5 group disabled:opacity-50"
                >
                  {loading ? 'Sending...' : 'Send Message'}
                  {!loading && (
                    <Send className="w-4 h-4 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" aria-hidden="true" />
                  )}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
