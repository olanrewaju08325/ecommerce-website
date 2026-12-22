import React from 'react';
import { ShieldAlert, ArrowLeft, Home } from 'lucide-react';
import { Link, useNavigate } from 'react-router';

export function AccessDenied() {
  const navigate = useNavigate();

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 bg-[url('https://www.transparenttextures.com/patterns/cubes.png')]">
      <div className="max-w-md w-full bg-white rounded-[32px] sm:rounded-[40px] shadow-2xl p-6 sm:p-10 text-center space-y-6 sm:space-y-8 border border-red-50">
        <div className="flex justify-center">
          <div className="relative">
            <div className="w-24 h-24 bg-red-50 rounded-full flex items-center justify-center">
              <ShieldAlert className="w-12 h-12 text-red-600 animate-pulse" />
            </div>
            <div className="absolute inset-0 bg-red-500 rounded-full blur-2xl opacity-10" />
          </div>
        </div>

        <div className="space-y-2">
          <h1 className="text-3xl font-black text-gray-900 tracking-tight">Access Denied</h1>
          <p className="text-gray-500 font-medium leading-relaxed">
            You don't have the required permissions to access this administrative area. For security reasons, your attempt has been logged.
          </p>
        </div>

        <div className="flex flex-col gap-3">
          <Link 
            to="/" 
            className="w-full bg-primary text-primary-foreground font-black py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-primary/90 transition-all active:scale-95 shadow-lg"
          >
            <Home className="w-5 h-5" />
            Back to Home
          </Link>
          <button 
            onClick={() => navigate(-1)}
            className="w-full bg-white border border-gray-200 text-gray-900 font-black py-4 rounded-2xl flex items-center justify-center gap-2 hover:bg-gray-50 transition-all active:scale-95 shadow-sm"
          >
            <ArrowLeft className="w-5 h-5" />
            Previous Page
          </button>
        </div>

        <p className="text-[10px] font-black uppercase tracking-[0.2em] text-red-700">
          Error Code: SEC_403_ADMIN_ONLY
        </p>
      </div>
    </div>
  );
}
