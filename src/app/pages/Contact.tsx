import { useState } from 'react';
import { Mail, Phone, MapPin, Send, Clock } from 'lucide-react';
import { toast } from 'sonner';
import { submitContactMessage } from '../../lib/api';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { useEffect } from 'react';
import { setMetaTags } from '../../lib/seo';
import { validateNigerianPhone } from '../../lib/utils';

export function Contact() {
  const settings = useSiteSettings();
  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    emailOrPhone: '',
    message: ''
  });

  useEffect(() => {
    setMetaTags({
      title: 'Get In Touch',
      description: 'Have questions or need support? Contact the Lima Essential team for personalized customer care.',
    });
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Flow 15: Rate limiting
    const lastSent = localStorage.getItem('lima_last_contact_sent');
    if (lastSent) {
      const elapsed = Date.now() - parseInt(lastSent, 10);
      if (elapsed < 60_000) {
        const secsLeft = Math.ceil((60_000 - elapsed) / 1000);
        toast.error(`Please wait ${secsLeft}s before sending another message.`);
        return;
      }
    }

    // Flow 19: Nigerian Phone Validation
    const isEmail = formData.emailOrPhone.includes('@');
    if (!isEmail && !validateNigerianPhone(formData.emailOrPhone)) {
      toast.error('Please enter a valid Nigerian phone number or email address');
      return;
    }

    setLoading(true);
    try {
      await submitContactMessage({
        name: `${formData.firstName} ${formData.lastName}`.trim(),
        email: isEmail ? formData.emailOrPhone : null,
        phone: !isEmail ? formData.emailOrPhone : null,
        message: formData.message,
        subject: 'Support Transmission'
      });
      toast.success('Message sent successfully! We will get back to you shortly.');
      localStorage.setItem('lima_last_contact_sent', Date.now().toString());
      setFormData({ firstName: '', lastName: '', emailOrPhone: '', message: '' });
    } catch {
      toast.error('Failed to send message. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-white min-h-screen">
      <div className="bg-gray-900 text-white py-20 px-4 sm:px-6 lg:px-8 text-center relative overflow-hidden">
        <div className="absolute inset-0 bg-primary/20 backdrop-blur-3xl animate-pulse"></div>
        <div className="relative z-10">
          <h1 className="text-4xl lg:text-5xl font-black mb-4 uppercase tracking-tighter">Support Hub</h1>
          <p className="text-gray-400 max-w-2xl mx-auto font-medium">Have a question about our products or your order? Our local Nigerian team is ready to help through our multi-channel mainframe.</p>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20">
        <div className="grid lg:grid-cols-3 gap-12 lg:gap-16">
          <div className="lg:col-span-1 space-y-8">
            <div>
              <h2 className="text-2xl font-black text-gray-900 mb-6 uppercase tracking-tight">Direct Access</h2>
              <div className="space-y-6">
                <div className="flex items-start gap-5 p-6 bg-gray-50 rounded-3xl border border-gray-100 hover:border-primary/20 transition-colors group">
                  <div className="w-12 h-12 bg-white text-gray-800 rounded-2xl flex items-center justify-center shadow-lg shadow-gray-200 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                    <Mail className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-1">E-mail Dispatch</div>
                    <div className="font-bold text-gray-900">{settings.contact_email}</div>
                  </div>
                </div>

                <div className="flex items-start gap-5 p-6 bg-gray-50 rounded-3xl border border-gray-100 hover:border-primary/20 transition-colors group">
                  <div className="w-12 h-12 bg-white text-gray-800 rounded-2xl flex items-center justify-center shadow-lg shadow-gray-200 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                    <Phone className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-1">Voice & WhatsApp</div>
                    <div className="font-bold text-gray-900">{settings.contact_phone}</div>
                  </div>
                </div>

                <div className="flex items-start gap-5 p-6 bg-gray-50 rounded-3xl border border-gray-100 hover:border-primary/20 transition-colors group">
                  <div className="w-12 h-12 bg-white text-gray-800 rounded-2xl flex items-center justify-center shadow-lg shadow-gray-200 group-hover:bg-primary group-hover:text-primary-foreground transition-all">
                    <MapPin className="w-6 h-6" />
                  </div>
                  <div>
                    <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-1">Central Office</div>
                    <div className="font-bold text-gray-900">{settings.contact_address}</div>
                  </div>
                </div>
              </div>
            </div>

            <div className="p-8 bg-primary rounded-[32px] text-primary-foreground">
              <Clock className="w-8 h-8 mb-4" />
              <div className="text-xl font-black mb-2 uppercase tracking-tight">Active Hours</div>
              <p className="text-primary-foreground/90 font-medium text-sm leading-relaxed">Our dispatch and support engines run from Monday to Saturday, 8:00 AM — 6:00 PM WAT.</p>
            </div>
          </div>

          <div className="lg:col-span-2">
            <div className="bg-white rounded-[40px] p-8 lg:p-12 border border-gray-100 shadow-2xl shadow-gray-50">
              <h2 className="text-2xl font-black text-gray-900 mb-8 uppercase tracking-tight">Send a Transmission</h2>
              <form onSubmit={handleSubmit} className="space-y-8">
                <div className="grid sm:grid-cols-2 gap-8">
                  <div>
                    <label className="block text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2">First Name</label>
                    <input type="text" required value={formData.firstName} onChange={e => setFormData({...formData, firstName: e.target.value})} className="w-full bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl px-5 py-4 focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all font-bold outline-none" placeholder="John" />
                  </div>
                  <div>
                    <label className="block text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2">Last Name</label>
                    <input type="text" required value={formData.lastName} onChange={e => setFormData({...formData, lastName: e.target.value})} className="w-full bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl px-5 py-4 focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all font-bold outline-none" placeholder="Doe" />
                  </div>
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2">Phone or Email</label>
                  <input type="text" required value={formData.emailOrPhone} onChange={e => setFormData({...formData, emailOrPhone: e.target.value})} className="w-full bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl px-5 py-4 focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all font-bold outline-none" placeholder="080... or user@example.com" />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2">Message</label>
                  <textarea required value={formData.message} onChange={e => setFormData({...formData, message: e.target.value})} className="w-full bg-gray-50 text-gray-900 placeholder:text-gray-500 border border-gray-200 rounded-2xl px-5 py-4 focus:bg-white focus:ring-2 focus:ring-primary/30 transition-all font-bold outline-none resize-none" rows={6} placeholder="How can our team help you today?" />
                </div>

                <button type="submit" disabled={loading} className="w-full bg-primary text-primary-foreground rounded-[24px] py-5 font-black uppercase tracking-widest hover:bg-primary/90 transition-all shadow-xl flex items-center justify-center gap-3 group disabled:opacity-50">
                  {loading ? 'Sending...' : 'Send Message'}
                  {!loading && <Send className="w-5 h-5 group-hover:translate-x-1 group-hover:-translate-y-1 transition-transform" />}
                </button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
