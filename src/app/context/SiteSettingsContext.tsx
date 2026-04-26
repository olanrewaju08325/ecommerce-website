import { createContext, useContext, useEffect, useState } from 'react';
import { supabase } from '../../lib/supabase';

export interface Category {
  id: string;
  name: string;
  slug: string;
  icon: string | null;
  sort_order: number;
}

export interface SiteSettings {
  logo_text: string;
  logo_url: string;
  hero_image_url: string;
  banner_headline: string;
  banner_subtext: string;
  whatsapp_number: string;
  instagram_url: string;
  facebook_url: string;
  twitter_url: string;
  tiktok_url: string;
  primary_color: string;
  accent_color: string;
  footer_tagline: string;
  footer_copyright: string;
  // Checkout & contact fields
  shipping_fee: string;
  points_redemption_rate: string;
  contact_phone: string;
  contact_email: string;
  contact_address: string;
  admin_email: string;
}

const defaultSettings: SiteSettings = {
  logo_text: 'Lima Essential',
  logo_url: '',
  hero_image_url: '',
  banner_headline: 'Shop Essentials Delivered in Nigeria',
  banner_subtext: 'Premium quality products for your everyday needs',
  whatsapp_number: '2348160787438',
  instagram_url: '#',
  facebook_url: '#',
  twitter_url: '#',
  tiktok_url: '#',
  primary_color: '#1e3a8a',
  accent_color: '#fb923c',
  footer_tagline: 'Your one-stop shop for essential lifestyle products with premium quality.',
  footer_copyright: 'Lima Essential Variety Store. All rights reserved.',
  shipping_fee: '2000',
  points_redemption_rate: '1',
  contact_phone: '+234 816 078 7438',
  contact_email: 'support@lima.store',
  contact_address: 'Lagos, Nigeria',
  admin_email: '',
};

export interface SiteSettingsContextType {
  settings: SiteSettings;
  categories: Category[];
  loading: boolean;
  refreshSettings: () => Promise<void>;
}

export const SiteSettingsContext = createContext<SiteSettingsContextType | undefined>(undefined);

export function SiteSettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<SiteSettings>(defaultSettings);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSettingsAndCategories = async () => {
    try {
      // Fetch Settings
      const { data: settingsData, error: settingsError } = await supabase.from('site_settings').select('*');
      if (settingsError) {
        console.error('Error fetching site settings', settingsError);
      } else if (settingsData) {
        const newSettings = { ...defaultSettings };
        settingsData.forEach((row) => {
          if (row.key in newSettings) {
            (newSettings as any)[row.key] = row.value;
          }
        });
        setSettings(newSettings);
        
        // Dynamic CSS Injection
        if (newSettings.primary_color) {
          document.documentElement.style.setProperty('--primary', newSettings.primary_color);
        }
        if (newSettings.accent_color) {
          document.documentElement.style.setProperty('--accent', newSettings.accent_color);
        }
      }

      // Fetch Categories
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
