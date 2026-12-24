import React, { Suspense, lazy } from 'react';
import { createBrowserRouter } from 'react-router';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { ProtectedAdminRoute } from './components/ProtectedAdminRoute';

const Home = lazy(() => import('./pages/Home').then((m) => ({ default: m.Home })));
const Shop = lazy(() => import('./pages/Shop').then((m) => ({ default: m.Shop })));
const ProductDetails = lazy(() => import('./pages/ProductDetails').then((m) => ({ default: m.ProductDetails })));
const Cart = lazy(() => import('./pages/Cart').then((m) => ({ default: m.Cart })));
const Login = lazy(() => import('./pages/Login').then((m) => ({ default: m.Login })));
const AdminDashboard = lazy(() => import('./pages/AdminDashboard').then((m) => ({ default: m.AdminDashboard })));
const NotFound = lazy(() => import('./pages/NotFound').then((m) => ({ default: m.NotFound })));
const Categories = lazy(() => import('./pages/Categories').then((m) => ({ default: m.Categories })));
const Contact = lazy(() => import('./pages/Contact').then((m) => ({ default: m.Contact })));
const About = lazy(() => import('./pages/About').then((m) => ({ default: m.About })));
const PrivacyPolicy = lazy(() => import('./pages/PrivacyPolicy').then((m) => ({ default: m.PrivacyPolicy })));
const TermsOfService = lazy(() => import('./pages/TermsOfService').then((m) => ({ default: m.TermsOfService })));
const ReturnPolicy = lazy(() => import('./pages/ReturnPolicy').then((m) => ({ default: m.ReturnPolicy })));
const Account = lazy(() => import('./pages/Account').then((m) => ({ default: m.Account })));
const AccountOrders = lazy(() => import('./pages/AccountOrders').then((m) => ({ default: m.AccountOrders })));
const AccountSettings = lazy(() => import('./pages/AccountSettings').then((m) => ({ default: m.AccountSettings })));
const AccountWishlist = lazy(() => import('./pages/AccountWishlist').then((m) => ({ default: m.AccountWishlist })));
const AdminLogin = lazy(() => import('./pages/AdminLogin').then((m) => ({ default: m.AdminLogin })));
const Promotions = lazy(() => import('./pages/Promotions').then((m) => ({ default: m.Promotions })));
const Comparison = lazy(() => import('./pages/Comparison').then((m) => ({ default: m.Comparison })));
const TrackOrder = lazy(() => import('./pages/TrackOrder').then((m) => ({ default: m.TrackOrder })));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword').then((m) => ({ default: m.ForgotPassword })));
const ResetPassword = lazy(() => import('./pages/ResetPassword').then((m) => ({ default: m.ResetPassword })));
const AccessDenied = lazy(() => import('./pages/AccessDenied').then((m) => ({ default: m.AccessDenied })));
const Testimonials = lazy(() => import('./pages/Testimonials').then((m) => ({ default: m.Testimonials })));
const PreOrders = lazy(() => import('./pages/PreOrders').then((m) => ({ default: m.PreOrders })));

function PageLoader() {
  return (
    <div className="min-h-[50vh] flex items-center justify-center p-8">
      <div className="w-10 h-10 border-4 border-primary/20 border-t-primary rounded-full animate-spin" />
    </div>
  );
}

const withSuspense = (node: React.ReactNode) => (
  <Suspense fallback={<PageLoader />}>{node}</Suspense>
);

export const router = createBrowserRouter([
  {
    path: '/',
    Component: Layout,
    children: [
      { index: true, element: withSuspense(<Home />) },
      { path: 'shop', element: withSuspense(<Shop />) },
      { path: 'product/:id', element: withSuspense(<ProductDetails />) },
      { path: 'cart', element: withSuspense(<Cart />) },
      { path: 'login', element: withSuspense(<Login />) },
      { path: 'forgot-password', element: withSuspense(<ForgotPassword />) },
      { path: 'reset-password', element: withSuspense(<ResetPassword />) },
      { path: 'categories', element: withSuspense(<Categories />) },
      { path: 'contact', element: withSuspense(<Contact />) },
      { path: 'promotions', element: withSuspense(<Promotions />) },
      { path: 'pre-orders', element: withSuspense(<PreOrders />) },
      { path: 'compare', element: withSuspense(<Comparison />) },
      { path: 'track-order', element: withSuspense(<TrackOrder />) },
      { path: 'testimonials', element: withSuspense(<Testimonials />) },
      { path: 'about', element: withSuspense(<About />) },
      { path: 'privacy-policy', element: withSuspense(<PrivacyPolicy />) },
      { path: 'terms-of-service', element: withSuspense(<TermsOfService />) },
      { path: 'return-policy', element: withSuspense(<ReturnPolicy />) },
      { path: 'access-denied', element: withSuspense(<AccessDenied />) },
      {
        path: 'account',
        element: <ProtectedRoute>{withSuspense(<Account />)}</ProtectedRoute>,
        children: [
          { index: true, element: withSuspense(<AccountSettings />) },
          { path: 'orders', element: withSuspense(<AccountOrders />) },
          { path: 'settings', element: withSuspense(<AccountSettings />) },
          { path: 'wishlist', element: withSuspense(<AccountWishlist />) },
        ],
      },
      { path: '*', element: withSuspense(<NotFound />) },
    ],
  },
  {
    path: '/lima-admin-portal-2024',
    children: [
      { index: true, element: withSuspense(<AdminLogin />) },
      {
        path: 'dashboard',
        element: (
          <ProtectedAdminRoute>
            {withSuspense(<AdminDashboard />)}
          </ProtectedAdminRoute>
        ),
      },
    ],
  },
]);