import {
  Phone,
  Mail,
  MapPin,
  Wrench,
  Star,
  Share2,
  Save,
  ArrowRight,
  Truck,
  Image as ImageIcon,
  LayoutTemplate,
  Sparkles,
} from 'lucide-react';
import {
  adminCardClass,
  adminInputClass,
  adminLabelClass,
  AdminView,
} from './adminShared';

interface AdminStoreSettingsPanelProps {
  settings: Record<string, string>;
  saving: boolean;
  onChange: (key: string, value: string) => void;
  onSave: (entries: Array<[string, string]>) => Promise<void>;
  onNavigate: (view: AdminView) => void;
}

export function AdminStoreSettingsPanel({
  settings,
  saving,
  onChange,
  onSave,
  onNavigate,
}: AdminStoreSettingsPanelProps) {
  const isMaintenanceOn = settings.maintenance_mode === 'true';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload: Array<[string, string]> = [
      ['contact_phone', settings.contact_phone || ''],
      ['whatsapp_number', settings.whatsapp_number || ''],
      ['contact_email', settings.contact_email || ''],
      ['contact_address', settings.contact_address || ''],
      ['maintenance_mode', isMaintenanceOn ? 'true' : 'false'],
      ['points_redemption_rate', settings.points_redemption_rate || '1'],
      ['instagram_url', settings.instagram_url || ''],
      ['facebook_url', settings.facebook_url || ''],
      ['twitter_url', settings.twitter_url || ''],
      ['tiktok_url', settings.tiktok_url || ''],
    ];
    await onSave(payload);
  };

  return (
    <form onSubmit={handleSubmit} className="max-w-4xl space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            Store Settings
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">
            Update your phone number, WhatsApp orders line, store open/closed status, and social links.
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 shadow-sm disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Save Settings'}
        </button>
      </div>

      {/* Store Visibility / Maintenance Switch */}
      <div className={`${adminCardClass} p-5 sm:p-6`}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div
              className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
                isMaintenanceOn
                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200'
                  : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200'
              }`}
            >
              <Wrench className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900 dark:text-white">
                {isMaintenanceOn ? 'Store Temporarily Paused (Maintenance Mode On)' : 'Store is Open to Shoppers'}
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5 leading-relaxed">
                Turn this on only when you need to pause public shopping temporarily. You can still access this Admin Panel anytime.
              </p>
            </div>
          </div>

          <label className="inline-flex items-center gap-3 cursor-pointer shrink-0">
            <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
              {isMaintenanceOn ? 'Paused' : 'Live'}
            </span>
            <input
              type="checkbox"
              aria-label="Toggle maintenance mode"
              className="sr-only peer"
              checked={isMaintenanceOn}
              onChange={(e) => onChange('maintenance_mode', e.target.checked ? 'true' : 'false')}
            />
            <div className="w-12 h-6 bg-emerald-600 peer-checked:bg-amber-500 rounded-full relative transition-colors after:content-[''] after:absolute after:top-0.5 after:left-0.5 after:w-5 after:h-5 after:bg-white after:rounded-full after:transition-all peer-checked:after:translate-x-6" />
          </label>
        </div>
      </div>

      {/* Contact & WhatsApp Details */}
      <div className={`${adminCardClass} p-5 sm:p-6 space-y-5`}>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Phone className="w-4 h-4 text-primary" aria-hidden="true" />
            Store Contact &amp; WhatsApp
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            These details are shown on the Contact page, Footer, and WhatsApp checkout links.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-wa" className={adminLabelClass}>
              WhatsApp Number (with country code, no +)
            </label>
            <input
              id="set-wa"
              type="text"
              value={settings.whatsapp_number || ''}
              onChange={(e) => onChange('whatsapp_number', e.target.value)}
              placeholder="2348160787438"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-phone" className={adminLabelClass}>
              Public Store Phone Number
            </label>
            <input
              id="set-phone"
              type="text"
              value={settings.contact_phone || ''}
              onChange={(e) => onChange('contact_phone', e.target.value)}
              placeholder="+234 816 078 7438"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-email" className={adminLabelClass}>
              <span className="inline-flex items-center gap-1">
                <Mail className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" /> Support Email
              </span>
            </label>
            <input
              id="set-email"
              type="email"
              value={settings.contact_email || ''}
              onChange={(e) => onChange('contact_email', e.target.value)}
              placeholder="support@lima.store"
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-address" className={adminLabelClass}>
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" /> Store Area / Address
              </span>
            </label>
            <input
              id="set-address"
              type="text"
              value={settings.contact_address || ''}
              onChange={(e) => onChange('contact_address', e.target.value)}
              placeholder="Berger"
              className={adminInputClass}
            />
          </div>
        </div>
      </div>

      {/* Loyalty Points Rule */}
      <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" aria-hidden="true" />
            Loyalty Rewards Value
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Set how much 1 customer loyalty point is worth in Naira when used at checkout.
          </p>
        </div>

        <div className="max-w-xs">
          <label htmlFor="set-points-rate" className={adminLabelClass}>
            Naira Value per 1 Loyalty Point (₦)
          </label>
          <input
            id="set-points-rate"
            type="number"
            min="0"
            step="0.5"
            value={settings.points_redemption_rate ?? '1'}
            onChange={(e) => onChange('points_redemption_rate', e.target.value)}
            className={adminInputClass}
          />
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Example: <strong>1</strong> means 100 points = ₦100 discount.
          </p>
        </div>
      </div>

      {/* Social Media Links */}
      <div className={`${adminCardClass} p-5 sm:p-6 space-y-4`}>
        <div>
          <h2 className="text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
            <Share2 className="w-4 h-4 text-primary" aria-hidden="true" />
            Social Media Links
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
            Paste full page links (e.g. https://instagram.com/yourstore). Leave as # to hide a link.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="set-ig" className={adminLabelClass}>Instagram Link</label>
            <input
              id="set-ig"
              type="text"
              value={settings.instagram_url || ''}
              onChange={(e) => onChange('instagram_url', e.target.value)}
              placeholder="https://instagram.com/..."
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-fb" className={adminLabelClass}>Facebook Link</label>
            <input
              id="set-fb"
              type="text"
              value={settings.facebook_url || ''}
              onChange={(e) => onChange('facebook_url', e.target.value)}
              placeholder="https://facebook.com/..."
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-tw" className={adminLabelClass}>Twitter / X Link</label>
            <input
              id="set-tw"
              type="text"
              value={settings.twitter_url || ''}
              onChange={(e) => onChange('twitter_url', e.target.value)}
              placeholder="https://x.com/..."
              className={adminInputClass}
            />
          </div>
          <div>
            <label htmlFor="set-tt" className={adminLabelClass}>TikTok Link</label>
            <input
              id="set-tt"
              type="text"
              value={settings.tiktok_url || ''}
              onChange={(e) => onChange('tiktok_url', e.target.value)}
              placeholder="https://tiktok.com/@..."
              className={adminInputClass}
            />
          </div>
        </div>
      </div>

      {/* Shortcuts to Other Visual & Delivery Settings */}
      <div className={`${adminCardClass} p-5 sm:p-6 space-y-3`}>
        <h2 className="text-sm font-bold text-slate-900 dark:text-white">
          Looking for other store settings?
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {[
            { view: 'shipping-payment' as AdminView, label: 'Delivery Fees & Bank Details', icon: Truck },
            { view: 'branding' as AdminView, label: 'Logo, Store Name & Theme Colors', icon: ImageIcon },
            { view: 'landing' as AdminView, label: 'Homepage Text & Highlights', icon: LayoutTemplate },
            { view: 'discounts' as AdminView, label: 'Seasonal Sale Banner & Promo Codes', icon: Sparkles },
          ].map((link) => {
            const Icon = link.icon;
            return (
              <button
                key={link.view}
                type="button"
                onClick={() => onNavigate(link.view)}
                className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/70 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-200 dark:border-slate-700 text-left transition-colors"
              >
                <span className="inline-flex items-center gap-2.5 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
                  {link.label}
                </span>
                <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="w-full sm:w-auto min-h-[48px] px-8 py-3 rounded-xl bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 shadow-sm disabled:opacity-50"
        >
          {saving ? 'Saving Settings...' : 'Save All Store Settings'}
        </button>
      </div>
    </form>
  );
}
