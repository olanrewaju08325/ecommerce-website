import { Link } from 'react-router';
import { Package, Smartphone, Home, Monitor, Zap, Activity, Briefcase, Laptop, Watch, Dumbbell, ShoppingBag, Lightbulb, BookOpen } from 'lucide-react';
import { useCategories, useSiteSettings } from '../context/SiteSettingsContext';

const iconMap: Record<string, any> = {
  Laptop,
  Watch,
  Home,
  Dumbbell,
  ShoppingBag,
  Lightbulb,
  BookOpen,
  Package,
  Smartphone,
  Monitor,
  Zap,
  Activity,
  Briefcase,
};

const cardColors = [
  'bg-blue-50 text-blue-700',
  'bg-emerald-50 text-emerald-700',
  'bg-orange-50 text-orange-700',
  'bg-rose-50 text-rose-700',
  'bg-indigo-50 text-indigo-700',
  'bg-amber-50 text-amber-800',
  'bg-purple-50 text-purple-700',
];

export function Categories() {
  const categories = useCategories();
  const settings = useSiteSettings();

  return (
    <div className="bg-gray-50 dark:bg-gray-950 min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-14">
          <h1 className="text-4xl font-black text-gray-900 dark:text-white mb-4">
            {settings.categories_title || 'Shop by Category'}
          </h1>
          <p className="text-gray-600 dark:text-gray-300 font-medium">
            Find exactly what you&apos;re looking for by browsing our collections.
          </p>
        </div>

        {categories.length === 0 ? (
          <div className="bg-white dark:bg-gray-900 rounded-3xl p-14 text-center border border-gray-200 dark:border-gray-800">
            <Package className="w-12 h-12 text-gray-400 mx-auto mb-4" aria-hidden="true" />
            <p className="text-gray-700 dark:text-gray-200 font-semibold mb-4">No categories added yet.</p>
            <Link to="/shop" className="inline-flex px-6 py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm hover:bg-primary/90">
              Browse All Products
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-8">
            {categories.map((category, idx) => {
              const Icon = (category.icon && iconMap[category.icon]) || ShoppingBag;
              const colorClass = cardColors[idx % cardColors.length];
              return (
                <Link
                  key={category.id}
                  to={`/shop?category=${encodeURIComponent(category.name)}`}
                  className="bg-white dark:bg-gray-900 rounded-3xl p-8 hover:shadow-lg transition-all duration-300 border border-gray-200 dark:border-gray-800 hover:border-primary/40 group"
                >
                  <div className={`w-14 h-14 rounded-2xl flex items-center justify-center mb-6 transition-transform group-hover:scale-105 ${colorClass}`}>
                    <Icon className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <h2 className="text-xl font-extrabold text-gray-900 dark:text-white mb-2">{category.name}</h2>
                  <p className="text-sm font-medium text-gray-600 dark:text-gray-300">
                    Explore {category.name.toLowerCase()} essentials &rarr;
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
