import React from 'react';
import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { Home } from './pages/Home';
import { Shop } from './pages/Shop';
import { ProductDetails } from './pages/ProductDetails';
import { Cart } from './pages/Cart';
import { Login } from './pages/Login';
import { AdminDashboard } from './pages/AdminDashboard';
import { NotFound } from './pages/NotFound';

import { ProtectedRoute } from './components/ProtectedRoute';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';

import { Categories } from './pages/Categories';
import { Contact } from './pages/Contact';
import { About } from './pages/About';
import { PrivacyPolicy } from './pages/PrivacyPolicy';
import { TermsOfService } from './pages/TermsOfService';
import { ReturnPolicy } from './pages/ReturnPolicy';
import { Account } from './pages/Account';
import { AccountOrders } from './pages/AccountOrders';
import { AccountSettings } from './pages/AccountSettings';
import { AccountWishlist } from './pages/AccountWishlist';
import { AdminLogin } from './pages/AdminLogin';
import { Promotions } from './pages/Promotions';
import { Comparison } from './pages/Comparison';
import { TrackOrder } from './pages/TrackOrder';
import { ForgotPassword } from './pages/ForgotPassword';
import { ResetPassword } from './pages/ResetPassword';
import { AccessDenied } from './pages/AccessDenied';

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [
      { index: true, Component: Home },
      { path: 'shop', Component: Shop },
      { path: 'product/:id', Component: ProductDetails },
      { path: 'cart', Component: Cart },
      { path: 'login', Component: Login },
      { path: 'forgot-password', Component: ForgotPassword },
      { path: 'reset-password', Component: ResetPassword },
      { path: 'categories', Component: Categories },
      { path: 'contact', Component: Contact },
      { path: 'promotions', Component: Promotions },
      { path: 'compare', Component: Comparison },
      { path: 'track-order', Component: TrackOrder },
      { path: 'about', Component: About },
      { path: 'privacy-policy', Component: PrivacyPolicy },
      { path: 'terms-of-service', Component: TermsOfService },
      { path: 'return-policy', Component: ReturnPolicy },
      { path: 'access-denied', Component: AccessDenied },
      {
        path: 'account',
        element: <ProtectedRoute><Account /></ProtectedRoute>,
        children: [
          { index: true, Component: AccountSettings },
          { path: 'orders', Component: AccountOrders },
          { path: 'settings', Component: AccountSettings },
          { path: 'wishlist', Component: AccountWishlist },
        ],
      },
      { path: '*', Component: NotFound },
    ],
  },
  {
    path: '/lima-admin-portal-2024',
    children: [
      { index: true, Component: AdminLogin },
      {
        path: 'dashboard',
        element: (
          <ProtectedAdminRoute>
            <AdminDashboard />
          </ProtectedAdminRoute>
        ),
      },
    ],
  },
]);