import { Outlet, useLocation } from 'react-router';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { WhatsAppButton } from './WhatsAppButton';
import { FlashSaleBanner } from './FlashSaleBanner';
import { BottomTabBar } from './BottomTabBar';
import { MaintenancePage } from './MaintenancePage';
import { AnimatePresence, motion } from 'motion/react';
import { useSiteSettings } from '../context/SiteSettingsContext';
import { PWAInstallButton } from './PWAInstallButton';
import { OfflineIndicator } from './OfflineIndicator';

export function Layout() {
  const location = useLocation();
  const settings = useSiteSettings();
  const isAdminPage = location.pathname.startsWith('/admin') || location.pathname.startsWith('/lima-admin');
  const isLoginPage = location.pathname === '/login';

  // Maintenance mode (Admin bypasses it)
  if ((settings as any).maintenance_mode === 'true' && !isAdminPage && !isLoginPage) {
    return <MaintenancePage />;
  }

  if (isAdminPage || isLoginPage) {
    return <Outlet />;
  }

  return (
    <div className="flex flex-col min-h-screen bg-white dark:bg-gray-950 transition-colors duration-300 overflow-x-clip">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[1000] focus:px-4 focus:py-2.5 focus:rounded-xl focus:bg-primary focus:text-primary-foreground focus:font-bold focus:shadow-lg"
      >
        Skip to main content
      </a>
      <FlashSaleBanner />
      <Navbar />
      <main id="main-content" tabIndex={-1} className="flex-1 pb-24 md:pb-0 min-w-0 outline-none">
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.22, ease: [0.25, 0.1, 0.25, 1] }}
          >
            <Outlet />
          </motion.div>
        </AnimatePresence>
      </main>
      <Footer />
      <WhatsAppButton />
      <PWAInstallButton variant="banner" />
      <OfflineIndicator />
      <BottomTabBar />
    </div>
  );
}