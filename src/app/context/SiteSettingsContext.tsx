import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';
import { getAccessibleForeground } from '../../lib/security';

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
}

export interface LandingFeatureItem {
  name: string;
  desc: string;
  icon: string;
}

export interface LandingTestimonialItem {
  name: string;
  role: string;
  body: string;
  rate: number;
}

export interface SiteSettings {
  logo_text: string;
  logo_url: string;
  brand_motto: string;
  hero_image_url: string;
  hero_badge: string;
  banner_headline: string;
  banner_subtext: string;
  hero_cta_primary_text: string;
  hero_cta_secondary_text: string;
  categories_eyebrow: string;
  categories_title: string;
  categories_cta_text: string;
  featured_eyebrow: string;
  featured_title: string;
  featured_subtitle: string;
  featured_cta_text: string;
  testimonials_eyebrow: string;
  testimonials_title: string;
  testimonials_json: string;
  features_json: string;
  newsletter_title: string;
  newsletter_highlight: string;
  newsletter_subtitle: string;
  newsletter_note: string;
  whatsapp_number: string;
  instagram_url: string;
  facebook_url: string;
  twitter_url: string;
  tiktok_url: string;
  primary_color: string;
  accent_color: string;
  footer_tagline: string;
  footer_copyright: string;
  shipping_fee: string;
  loyalty_enabled: string;
  points_redemption_rate: string;
  contact_phone: string;
  contact_email: string;
  contact_address: string;
  admin_email: string;
  promo_enabled: string;
  promo_badge: string;
  promo_title: string;
  promo_highlight: string;
  promo_subtitle: string;
  promo_banner_text: string;
  promo_ends_at: string;
  maintenance_mode: string;
}

export const defaultFeatures: LandingFeatureItem[] = [
  { name: 'Fast Delivery', desc: 'Quick dispatch from Berger & nationwide shipping', icon: 'Truck' },
  { name: 'Quality Checked', desc: 'Carefully sourced everyday essentials', icon: 'ShieldCheck' },
  { name: 'Easy Returns', desc: 'Simple 7-day return & exchange policy', icon: 'RefreshCw' },
  { name: 'WhatsApp Support', desc: 'Speak directly with our team anytime', icon: 'Headphones' },
];

export const defaultTestimonials: LandingTestimonialItem[] = [
  { name: 'Tunde O.', role: 'Verified Customer', body: 'Fast delivery and great packaging. My order arrived in great condition.', rate: 5 },
  { name: 'Amaka R.', role: 'Verified Customer', body: 'Quality items every time. You can tell every product is carefully selected.', rate: 5 },
  { name: 'Ibrahim K.', role: 'Verified Customer', body: 'Helpful support on WhatsApp and easy manual transfer confirmation.', rate: 5 },
];

export function parseFeaturesJson(raw?: string): LandingFeatureItem[] {
  if (!raw) return defaultFeatures;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map((f) => ({
        name: String(f?.name || 'Feature'),
        desc: String(f?.desc || ''),
        icon: String(f?.icon || 'Truck'),
      }));
    }
  } catch {
    // Fallback to defaults if malformed
  }
  return defaultFeatures;
}

export function parseTestimonialsJson(raw?: string): LandingTestimonialItem[] {
  if (!raw) return defaultTestimonials;
  try {
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.map((t) => ({
        name: String(t?.name || 'Customer'),
        role: String(t?.role || 'Verified Customer'),
        body: String(t?.body || ''),
        rate: Math.min(5, Math.max(1, Number(t?.rate || 5))),
      }));
    }
  } catch {
    // Fallback to defaults if malformed
  }
  return defaultTestimonials;
}

const defaultSettings: SiteSettings = {
  logo_text: 'Lima Essential',
  logo_url: '/lima-logo.jpg',
  brand_motto: 'Quality Essentials, Delivered With Care',
  hero_image_url: '',
  hero_badge: 'Trusted Everyday Store · Berger & Beyond',
  banner_headline: 'Shop Essentials Delivered in Nigeria',
  banner_subtext: 'Premium quality products for your everyday needs',
  hero_cta_primary_text: 'Shop Now',
  hero_cta_secondary_text: 'Featured Items',
  categories_eyebrow: 'Browse Catalog',
  categories_title: 'Shop by Category',
  categories_cta_text: 'View All Categories',
  featured_eyebrow: 'Popular Picks',
  featured_title: 'Featured Products',
  featured_subtitle: 'Hand-picked essentials ready for quick delivery or pickup.',
  featured_cta_text: 'Browse All Products',
  testimonials_eyebrow: 'Customer Reviews',
  testimonials_title: 'Customer Feedback',
  testimonials_json: JSON.stringify(defaultTestimonials),
  features_json: JSON.stringify(defaultFeatures),
  newsletter_title: 'Join the',
  newsletter_highlight: 'Inner Circle',
  newsletter_subtitle: 'Get seasonal deals, new arrivals, and exclusive store updates.',
  newsletter_note: 'No spam — unsubscribe anytime.',
  whatsapp_number: '2348160787438',
  instagram_url: '#',
  facebook_url: '#',
  twitter_url: '#',
  tiktok_url: '#',
  primary_color: '#1e3a8a',
  accent_color: '#c2410c',
  footer_tagline: 'Your one-stop shop for essential lifestyle products with premium quality.',
  footer_copyright: 'Lima Essential Variety Store. All rights reserved.',
  shipping_fee: '1000',
  loyalty_enabled: 'false',
  points_redemption_rate: '1',
  contact_phone: '+234 816 078 7438',
  contact_email: 'support@lima.store',
  contact_address: 'Berger',
  admin_email: '',
  promo_enabled: 'false',
  promo_badge: 'New Year Sale',
  promo_title: 'NEW YEAR',
  promo_highlight: 'MEGA SALE',
  promo_subtitle: 'Fresh deals on everyday essentials. Limited-time seasonal offers!',
  promo_banner_text: 'New Year Sale is live — shop seasonal deals now!',
  promo_ends_at: '',
  maintenance_mode: 'false',
};

export interface SiteSettingsContextType {
  settings: SiteSettings;
  categories: Category[];
  loading: boolean;
  refreshSettings: () => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

function isSafeHexColor(value: string): boolean {
  return /^#[0-9a-fA-F]{3,6}$/.test((value || '').trim());
}

export function SiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSettingsAndCategories = async () => {
    try {
      const { data: settingsData, error: settingsError } = await supabase.from('site_settings').select('*');
      if (settingsError) {
        console.error('Error fetching site settings', settingsError);
      } else if (settingsData) {
        const newSettings = { ...defaultSettings };
        settingsData.forEach((row) => {
          if (row.key in newSettings && row.value !== null && row.value !== undefined) {
            // Keep default brand logo only if value wasn't explicitly set to a custom URL
            if (row.key === 'logo_url' && String(row.value).trim() === '') return;
            (newSettings as any)[row.key] = row.value;
          }
        });
        setSettings(newSettings);

        // Dynamic CSS Injection with automatic WCAG-safe foreground pairing
        const primary = isSafeHexColor(newSettings.primary_color) ? newSettings.primary_color : '#1e3a8a';
        const accent = isSafeHexColor(newSettings.accent_color) ? newSettings.accent_color : '#c2410c';
        document.documentElement.style.setProperty('--primary', primary);
        document.documentElement.style.setProperty('--primary-foreground', getAccessibleForeground(primary));
        document.documentElement.style.setProperty('--ring', primary);
        document.documentElement.style.setProperty('--accent', accent);
        document.documentElement.style.setProperty('--accent-foreground', getAccessibleForeground(accent));
      }

      const { data: categoriesData, error: categoriesError } = await supabase
        .from('categories')
        .select('*')
        .order('sort_order', { ascending: true });

      if (categoriesError) {
        console.error('Error fetching categories', categoriesError);
      } else if (categoriesData) {
        setCategories(categoriesData);
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchSettingsAndCategories();

    const channel = supabase
      .channel('site-settings-realtime')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'site_settings' }, () => {
        fetchSettingsAndCategories();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'categories' }, () => {
        fetchSettingsAndCategories();
      })
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, []);

  return (
    <SiteSettingsContext.Provider value={{ 
      settings, 
      categories, 
      loading, 
      refreshSettings: fetchSettingsAndCategories 
    }}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings() {
  const context = useContext(SiteSettingsContext);
  if (context === undefined) {
    throw new Error('useSiteSettings must be used within a SiteSettingsProvider');
  }
  return context.settings;
}

export function useCategories() {
  const context = useContext(SiteSettingsContext);
  if (context === undefined) {
    throw new Error('useCategories must be used within a SiteSettingsProvider');
  }
  return context.categories;
}

export function useSiteSettingsContext() {
  const context = useContext(SiteSettingsContext);
  if (context === undefined) {
    throw new Error('useSiteSettingsContext must be used within a SiteSettingsProvider');
  }
  return context;
}
