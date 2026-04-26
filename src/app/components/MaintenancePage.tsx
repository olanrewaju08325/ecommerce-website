import React from 'react';
import { Hammer, Instagram, Facebook, Twitter, MessageSquare } from 'lucide-react';

export function MaintenancePage() {
  return (
    <div className="min-h-screen bg-white dark:bg-gray-950 flex items-center justify-center p-6 overflow-hidden relative">
      {/* Background Decorative Elements */}
      <div className="absolute top-[-10%] right-[-10%] w-[40%] aspect-square bg-primary/5 rounded-full blur-3xl opacity-50" />
      <div className="absolute bottom-[-10%] left-[-10%] w-[30%] aspect-square bg-accent/5 rounded-full blur-3xl opacity-50" />

      <div className="max-w-2xl w-full text-center space-y-12 relative z-10">
        <div className="flex justify-center">
          <div className="relative">
            <div className="w-24 h-24 bg-gray-900 dark:bg-white rounded-[32px] flex items-center justify-center p-6 shadow-2xl relative z-10">
              <Hammer className="w-full h-full text-white dark:text-gray-900 animate-bounce" />
            </div>
            <div className="absolute inset-0 bg-primary rounded-[32px] blur-xl opacity-20 animate-pulse" />
          </div>
        </div>

        <div className="space-y-4">
          <h1 className="text-4xl md:text-6xl font-black text-gray-900 dark:text-white tracking-tight leading-tight">
            We're building something <span className="text-primary">extraordinary</span>.
          </h1>
          <p className="text-lg md:text-xl text-gray-500 dark:text-gray-400 font-medium max-w-lg mx-auto">
            Lima Essential is currently under scheduled maintenance to bring you a better shopping experience. We'll be back shortly!
          </p>
        </div>

        <div className="flex flex-col md:flex-row items-center justify-center gap-6">
          <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800 px-8 py-4 rounded-3xl">
            <span className="block text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-600 mb-1">Status</span>
            <span className="text-gray-900 dark:text-white font-black text-lg">Coming Back Soon</span>
          </div>
          <div className="bg-gray-50 dark:bg-gray-900/50 border border-gray-100 dark:border-gray-800 px-8 py-4 rounded-3xl">
            <span className="block text-[10px] font-black uppercase tracking-widest text-gray-400 dark:text-gray-600 mb-1">ETA</span>
            <span className="text-gray-900 dark:text-white font-black text-lg">~ 2 Hours</span>
          </div>
        </div>

        <div className="pt-8 flex flex-col items-center space-y-6">
            <p className="text-[10px] font-black uppercase tracking-[0.3em] text-gray-400 dark:text-gray-600">Follow for updates</p>
            <div className="flex gap-4">
            {[Instagram, Facebook, Twitter, MessageSquare].map((Icon, i) => (
                <button key={i} className="w-12 h-12 bg-white dark:bg-gray-900 border border-gray-100 dark:border-gray-800 rounded-2xl flex items-center justify-center text-gray-400 hover:text-primary hover:border-primary transition-all shadow-sm">
                <Icon className="w-5 h-5" />
                </button>
            ))}
            </div>
        </div>

        <div className="pt-12 text-sm font-bold text-gray-400 dark:text-gray-600">
          &copy; {new Date().getFullYear()} Lima Essential Variety Store — Premium Quality Guaranteed.
        </div>
      </div>
    </div>
  );
}
