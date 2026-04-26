import { Link } from 'react-router';
import { Package, Smartphone, Home, Monitor, Zap, Activity, Briefcase } from 'lucide-react';

const categories = [
  { name: 'Electronics', description: 'Latest gadgets and tech essentials', icon: Monitor, color: 'bg-blue-50 text-blue-600' },
  { name: 'Wearables', description: 'Smartwatches and fitness trackers', icon: Smartphone, color: 'bg-emerald-50 text-emerald-600' },
  { name: 'Home & Kitchen', description: 'Appliances for a modern home', icon: Home, color: 'bg-orange-50 text-orange-600' },
  { name: 'Sports', description: 'Athletic wear and outdoor gear', icon: Activity, color: 'bg-red-50 text-red-600' },
  { name: 'Accessories', description: 'Cables, chargers, and more', icon: Zap, color: 'bg-indigo-50 text-indigo-600' },
  { name: 'Home & Office', description: 'Workspace supplies and decor', icon: Briefcase, color: 'bg-amber-50 text-amber-600' },
  { name: 'Stationery', description: 'Notes, pens, and paper', icon: Package, color: 'bg-purple-50 text-purple-600' },
];

export function Categories() {
  return (
    <div className="bg-gray-50 min-h-screen py-16">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="text-center max-w-2xl mx-auto mb-16">
          <h1 className="text-4xl font-bold text-gray-900 mb-4">Shop by Category</h1>
          <p className="text-gray-600">Find exactly what you're looking for by browsing our specialized collections.</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {categories.map((category) => {
            const Icon = category.icon;
            return (
              <Link
                key={category.name}
                to={`/shop?category=${encodeURIComponent(category.name)}`}
                className="bg-white rounded-2xl p-8 hover:shadow-lg transition-all duration-300 border border-gray-100 hover:border-gray-200 group"
              >
                <div className={`w-14 h-14 rounded-xl flex items-center justify-center mb-6 transition-transform group-hover:scale-110 ${category.color}`}>
                  <Icon className="w-7 h-7" />
                </div>
                <h3 className="text-xl font-bold text-gray-900 mb-2">{category.name}</h3>
                <p className="text-gray-500">{category.description}</p>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
