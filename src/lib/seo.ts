/**
 * SEO Utility for Lima Essential
 * Dynamically updates document title and meta tags for better shareability and indexing.
 */

interface SEOConfig {
  title: string;
  description: string;
  image?: string;
  type?: 'website' | 'article' | 'product';
}

export function setMetaTags({ title, description, image, type = 'website' }: SEOConfig) {
  const siteName = 'Lima Essential';
  const fullTitle = `${title} | ${siteName}`;
  
  // Update Title
  document.title = fullTitle;

  // Helper to update or create meta tags
  const updateMeta = (name: string, content: string, isProperty = false) => {
    let el = isProperty 
      ? document.querySelector(`meta[property="${name}"]`)
      : document.querySelector(`meta[name="${name}"]`);
      
    if (!el) {
      el = document.createElement('meta');
      if (isProperty) el.setAttribute('property', name);
      else el.setAttribute('name', name);
      document.head.appendChild(el);
    }
    el.setAttribute('content', content);
  };

  // Standard Meta Tags
  updateMeta('description', description);

  // Open Graph / Facebook
  updateMeta('og:site_name', siteName, true);
  updateMeta('og:title', fullTitle, true);
  updateMeta('og:description', description, true);
  updateMeta('og:type', type, true);
  if (image) updateMeta('og:image', image, true);

  // Twitter
  updateMeta('twitter:card', 'summary_large_image');
  updateMeta('twitter:title', fullTitle);
  updateMeta('twitter:description', description);
  if (image) updateMeta('twitter:image', image);
}
