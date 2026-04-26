import { RouterProvider } from 'react-router';
import { Toaster } from 'sonner';
import { CartProvider } from './context/CartContext';
import { AuthProvider } from './context/AuthContext';
import { WishlistProvider } from './context/WishlistContext';
import { router } from './routes';
import { SiteSettingsProvider } from './context/SiteSettingsContext';
import { ProfileProvider } from './context/ProfileContext';
import { ThemeProvider } from './context/ThemeContext';
import { NotificationProvider } from './context/NotificationContext';

export default function App() {
  return (
    <ThemeProvider>
      <SiteSettingsProvider>
        <AuthProvider>
          <ProfileProvider>
            <NotificationProvider>
              <WishlistProvider>
                <CartProvider>
                  <RouterProvider router={router} />
                  <Toaster position="top-right" richColors />
                </CartProvider>
              </WishlistProvider>
            </NotificationProvider>
          </ProfileProvider>
        </AuthProvider>
      </SiteSettingsProvider>
    </ThemeProvider>
  );
}