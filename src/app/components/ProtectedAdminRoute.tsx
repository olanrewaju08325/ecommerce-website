import React, { useEffect } from 'react';
import { Navigate, Outlet } from 'react-router';
import { useAuth } from '../context/AuthContext';

export const ProtectedAdminRoute: React.FC<{ children?: React.ReactNode }> = ({ children }) => {
  const { user, loading, isAdmin, signOut } = useAuth();

  useEffect(() => {
    if (!loading && user && !isAdmin) {
      // If a non-admin tries to access, log them out protectively
      signOut();
    }
  }, [loading, user, isAdmin, signOut]);

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center bg-white text-gray-900 font-semibold">Loading Admin...</div>;
  }

  if (!user) {
    return <Navigate to="/lima-admin-portal-2024" replace />;
  }

  if (!isAdmin) {
    return <Navigate to="/access-denied" replace />;
  }

  return <>{children ? children : <Outlet />}</>;
};
