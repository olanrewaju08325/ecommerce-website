import { Outlet, useLocation } from 'react-router';
import { Navbar } from './Navbar';
import { Footer } from './Footer';
import { WhatsAppButton } from './WhatsAppButton';
import { FlashSaleBanner } from './FlashSaleBanner';
import { BottomTabBar } from './BottomTabBar';
import { MaintenancePage } from './MaintenancePage';
import { AnimatePresence, motion } from 'motion/react';
import { useSiteSettings } from '../context/SiteSettingsContext';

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
    <div className="flex flex-col min-h-screen bg-white dark:bg-gray-950 transition-colors duration-300">
      <FlashSaleBanner />
      <Navbar />
      <main className="flex-1 pb-20 md:pb-0">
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
      <BottomTabBar />
    </div>
  );
}