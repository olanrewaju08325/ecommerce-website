import { useState, useEffect } from 'react';
import {
  Plus,
  Trash2,
  Save,
  Sparkles,
  Star,
  LayoutTemplate,
  MessageSquareQuote,
  Truck,
  Mail,
} from 'lucide-react';
import {
  parseFeaturesJson,
  parseTestimonialsJson,
  type LandingFeatureItem,
  type LandingTestimonialItem,
} from '../context/SiteSettingsContext';

interface AdminLandingEditorProps {
  settings: Record<string, string>;
  onChange: (key: string, value: string) => void;
  onSaveBulk: (updates: Array<[string, string]>) => Promise<void>;
  saving?: boolean;
}

const FEATURE_ICON_OPTIONS = [
  'Truck',
  'ShieldCheck',
  'RefreshCw',
  'Headphones',
  'CreditCard',
  'Award',
  'Sparkles',
  'Package',
];

export function AdminLandingEditor({
  settings,
  onChange,
  onSaveBulk,
  saving = false,
}: AdminLandingEditorProps) {
  const [features, setFeatures] = useState<LandingFeatureItem[]>(() =>
    parseFeaturesJson(settings.features_json)
  );
  const [testimonials, setTestimonials] = useState<LandingTestimonialItem[]>(() =>
    parseTestimonialsJson(settings.testimonials_json)
  );

  useEffect(() => {
    setFeatures(parseFeaturesJson(settings.features_json));
  }, [settings.features_json]);

  useEffect(() => {
    setTestimonials(parseTestimonialsJson(settings.testimonials_json));
  }, [settings.testimonials_json]);

  const updateFeature = (index: number, patch: Partial<LandingFeatureItem>) => {
    setFeatures((prev) => prev.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  };

  const addFeature = () => {
    setFeatures((prev) => [
      ...prev,
      { name: 'New Benefit', desc: 'Short description shown on the landing page', icon: 'Sparkles' },
    ]);
  };

  const removeFeature = (index: number) => {
    setFeatures((prev) => prev.filter((_, i) => i !== index));
  };

  const updateTestimonial = (index: number, patch: Partial<LandingTestimonialItem>) => {
    setTestimonials((prev) => prev.map((t, i) => (i === index ? { ...t, ...patch } : t)));
  };

  const addTestimonial = () => {
    setTestimonials((prev) => [
      ...prev,
      { name: 'Happy Customer', role: 'Verified Customer', body: 'Write customer review here...', rate: 5 },
    ]);
  };

  const removeTestimonial = (index: number) => {
    setTestimonials((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    const keys: Array<[string, string]> = [
      ['hero_badge', settings.hero_badge || ''],
      ['banner_headline', settings.banner_headline || ''],
      ['banner_subtext', settings.banner_subtext || ''],
      ['hero_cta_primary_text', settings.hero_cta_primary_text || 'Shop Now'],
      ['hero_cta_secondary_text', settings.hero_cta_secondary_text || 'Featured Items'],
      ['categories_eyebrow', settings.categories_eyebrow || 'Browse Catalog'],
      ['categories_title', settings.categories_title || 'Shop by Category'],
      ['categories_cta_text', settings.categories_cta_text || 'View All Categories'],
      ['featured_eyebrow', settings.featured_eyebrow || 'Popular Picks'],
      ['featured_title', settings.featured_title || 'Featured Products'],
      ['featured_subtitle', settings.featured_subtitle || ''],
      ['featured_cta_text', settings.featured_cta_text || 'Browse All Products'],
      ['testimonials_eyebrow', settings.testimonials_eyebrow || 'Customer Reviews'],
      ['testimonials_title', settings.testimonials_title || 'Customer Feedback'],
      ['newsletter_title', settings.newsletter_title || 'Join the'],
      ['newsletter_highlight', settings.newsletter_highlight || 'Inner Circle'],
      ['newsletter_subtitle', settings.newsletter_subtitle || ''],
      ['newsletter_note', settings.newsletter_note || ''],
      ['features_json', JSON.stringify(features)],
      ['testimonials_json', JSON.stringify(testimonials)],
    ];
    await onSaveBulk(keys);
  };

  const inputClass =
    'w-full px-4 py-2.5 bg-white dark:bg-gray-900 border border-gray-300 dark:border-gray-700 rounded-xl text-sm font-medium text-gray-900 dark:text-white placeholder:text-gray-500 focus:outline-none focus:ring-2 focus:ring-primary/30 focus:border-primary';
  const labelClass = 'block text-xs font-extrabold uppercase tracking-wider text-gray-700 dark:text-gray-300 mb-1.5';

  return (
    <form onSubmit={handleSaveAll} className="space-y-8 pb-10">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 shadow-sm">
        <div>
          <h3 className="text-xl font-black text-gray-900 dark:text-white flex items-center gap-2">
            <LayoutTemplate className="w-5 h-5 text-primary" aria-hidden="true" />
            Landing Page Editor
          </h3>
          <p className="text-sm text-gray-600 dark:text-gray-300 mt-1">
            Edit headlines, buttons, trust cards, customer feedback, and newsletter text shown on your storefront.
          </p>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center justify-center gap-2 px-6 py-3 bg-primary text-primary-foreground rounded-2xl font-extrabold text-xs uppercase tracking-wider hover:bg-primary/90 shadow-md disabled:opacity-50 shrink-0"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Save Landing Page'}
        </button>
      </div>

      {/* Hero Section */}
      <section className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-4">
        <h4 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-primary" aria-hidden="true" /> Hero Banner
        </h4>
        <div className="grid md:grid-cols-2 gap-4">
          <div className="md:col-span-2">
            <label className={labelClass}>Small Badge Text</label>
            <input
              type="text"
              value={settings.hero_badge || ''}
              onChange={(e) => onChange('hero_badge', e.target.value)}
              placeholder="Trusted Everyday Store · Berger & Beyond"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Main Headline</label>
            <input
              type="text"
              value={settings.banner_headline || ''}
              onChange={(e) => onChange('banner_headline', e.target.value)}
              placeholder="Quality Essentials Delivered To You"
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Subtitle</label>
            <textarea
              rows={2}
              value={settings.banner_subtext || ''}
              onChange={(e) => onChange('banner_subtext', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Primary Button Text</label>
            <input
              type="text"
              value={settings.hero_cta_primary_text || ''}
              onChange={(e) => onChange('hero_cta_primary_text', e.target.value)}
              placeholder="Shop Now"
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Secondary Button Text</label>
            <input
              type="text"
              value={settings.hero_cta_secondary_text || ''}
              onChange={(e) => onChange('hero_cta_secondary_text', e.target.value)}
              placeholder="Featured Items"
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Feature / Trust Cards */}
      <section className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
            <Truck className="w-4 h-4 text-primary" aria-hidden="true" /> Store Highlights / Trust Cards
          </h4>
          <button
            type="button"
            onClick={addFeature}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground border border-primary/25 rounded-xl text-xs font-extrabold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add Card
          </button>
        </div>

        <div className="grid md:grid-cols-2 gap-4">
          {features.map((f, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-gray-600 dark:text-gray-300">
                  Card #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeFeature(idx)}
                  aria-label={`Remove highlight card ${idx + 1}`}
                  className="p-1.5 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Title</label>
                  <input
                    type="text"
                    value={f.name}
                    onChange={(e) => updateFeature(idx, { name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Icon</label>
                  <select
                    value={f.icon}
                    onChange={(e) => updateFeature(idx, { icon: e.target.value })}
                    className={inputClass}
                  >
                    {FEATURE_ICON_OPTIONS.map((icon) => (
                      <option key={icon} value={icon}>
                        {icon}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className={labelClass}>Description</label>
                <input
                  type="text"
                  value={f.desc}
                  onChange={(e) => updateFeature(idx, { desc: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Section Headings */}
      <section className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-5">
        <h4 className="text-base font-black text-gray-900 dark:text-white">
          Categories &amp; Featured Products Headings
        </h4>
        <div className="grid md:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Categories Label</label>
            <input
              type="text"
              value={settings.categories_eyebrow || ''}
              onChange={(e) => onChange('categories_eyebrow', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Categories Title</label>
            <input
              type="text"
              value={settings.categories_title || ''}
              onChange={(e) => onChange('categories_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Categories Link Text</label>
            <input
              type="text"
              value={settings.categories_cta_text || ''}
              onChange={(e) => onChange('categories_cta_text', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Featured Label</label>
            <input
              type="text"
              value={settings.featured_eyebrow || ''}
              onChange={(e) => onChange('featured_eyebrow', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Featured Title</label>
            <input
              type="text"
              value={settings.featured_title || ''}
              onChange={(e) => onChange('featured_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Featured Button Text</label>
            <input
              type="text"
              value={settings.featured_cta_text || ''}
              onChange={(e) => onChange('featured_cta_text', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-3">
            <label className={labelClass}>Featured Subtitle</label>
            <input
              type="text"
              value={settings.featured_subtitle || ''}
              onChange={(e) => onChange('featured_subtitle', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      {/* Customer Feedback / Testimonials */}
      <section className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h4 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
            <MessageSquareQuote className="w-4 h-4 text-primary" aria-hidden="true" /> Customer Feedback / Testimonials
          </h4>
          <button
            type="button"
            onClick={addTestimonial}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground border border-primary/25 rounded-xl text-xs font-extrabold transition-colors"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" /> Add Review
          </button>
        </div>

        <p className="text-xs text-gray-600 dark:text-gray-300 bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 rounded-xl px-3.5 py-2.5 leading-relaxed">
          These starter quotes appear on the Home Page by default. Once you click <strong>Feature on Home</strong> on real customer reviews inside <strong>Reviews &amp; Testimonials</strong>, those real reviews automatically show instead.
        </p>

        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Section Label</label>
            <input
              type="text"
              value={settings.testimonials_eyebrow || ''}
              onChange={(e) => onChange('testimonials_eyebrow', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Section Title</label>
            <input
              type="text"
              value={settings.testimonials_title || ''}
              onChange={(e) => onChange('testimonials_title', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>

        <div className="space-y-4">
          {testimonials.map((t, idx) => (
            <div
              key={idx}
              className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-800/60 border border-gray-200 dark:border-gray-700 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-black text-gray-600 dark:text-gray-300">
                  Review #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => removeTestimonial(idx)}
                  aria-label={`Remove customer review ${idx + 1}`}
                  className="p-1.5 text-red-700 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/60 rounded-lg transition-colors"
                >
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelClass}>Customer Name</label>
                  <input
                    type="text"
                    value={t.name}
                    onChange={(e) => updateTestimonial(idx, { name: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Role / Tag</label>
                  <input
                    type="text"
                    value={t.role}
                    onChange={(e) => updateTestimonial(idx, { role: e.target.value })}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className={labelClass}>Star Rating</label>
                  <div className="flex items-center gap-1 pt-2">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <button
                        key={star}
                        type="button"
                        aria-label={`Rate ${star} stars`}
                        onClick={() => updateTestimonial(idx, { rate: star })}
                        className="p-1"
                      >
                        <Star
                          className={`w-5 h-5 ${
                            star <= t.rate ? 'text-amber-500 fill-amber-400' : 'text-gray-300 dark:text-gray-600'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <label className={labelClass}>Review Message</label>
                <textarea
                  rows={2}
                  value={t.body}
                  onChange={(e) => updateTestimonial(idx, { body: e.target.value })}
                  className={inputClass}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Newsletter Section */}
      <section className="bg-white dark:bg-gray-900 p-6 rounded-2xl border border-gray-200 dark:border-gray-800 space-y-4">
        <h4 className="text-base font-black text-gray-900 dark:text-white flex items-center gap-2">
          <Mail className="w-4 h-4 text-primary" aria-hidden="true" /> Newsletter Banner
        </h4>
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Heading Start</label>
            <input
              type="text"
              value={settings.newsletter_title || ''}
              onChange={(e) => onChange('newsletter_title', e.target.value)}
              className={inputClass}
            />
          </div>
          <div>
            <label className={labelClass}>Highlighted Word</label>
            <input
              type="text"
              value={settings.newsletter_highlight || ''}
              onChange={(e) => onChange('newsletter_highlight', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Subtitle</label>
            <input
              type="text"
              value={settings.newsletter_subtitle || ''}
              onChange={(e) => onChange('newsletter_subtitle', e.target.value)}
              className={inputClass}
            />
          </div>
          <div className="md:col-span-2">
            <label className={labelClass}>Privacy Note</label>
            <input
              type="text"
              value={settings.newsletter_note || ''}
              onChange={(e) => onChange('newsletter_note', e.target.value)}
              className={inputClass}
            />
          </div>
        </div>
      </section>

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 px-8 py-4 bg-primary text-primary-foreground rounded-2xl font-extrabold text-xs uppercase tracking-wider hover:bg-primary/90 shadow-lg disabled:opacity-50"
        >
          <Save className="w-4 h-4" aria-hidden="true" />
          {saving ? 'Saving...' : 'Save All Landing Page Changes'}
        </button>
      </div>
    </form>
  );
}
