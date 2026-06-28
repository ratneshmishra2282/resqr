'use client';

import React, { useState, useEffect, Suspense } from 'react';
import AdminDashboard from '../../components/AdminDashboard';
import KitchenDashboard from '../../components/KitchenDashboard';
import GuestView from '../../components/GuestView';
import { Smartphone, ArrowUpRight } from 'lucide-react';

function AdminContent() {
  const [mounted, setMounted] = useState<boolean>(false);
  const [currentTab, setCurrentTab] = useState<'admin' | 'kitchen'>('admin');
  const [guestUrl, setGuestUrl] = useState<string>('#');

  useEffect(() => {
    setMounted(true);
    if (typeof window !== 'undefined') {
      setGuestUrl(window.location.origin);
    }
  }, []);

  if (!mounted) {
    return (
      <div className="flex items-center justify-center h-screen w-screen bg-[#F9FAFB] text-sm text-gray-500 font-semibold font-mono">
        Mounting QR Dine Interface...
      </div>
    );
  }

  return (
    <div className="flex h-screen w-full bg-[#FAFBFB] overflow-hidden text-[#111827]">
      {/* LEFT HALF: Kitchen Dashboard or Table Monitor Command Deck */}
      <div className="flex-1 flex flex-col h-full border-r border-gray-200 overflow-hidden">
        
        {/* Tab selection */}
        <div className="px-8 py-3 bg-white border-b border-gray-200 flex justify-between items-center z-10 flex-shrink-0">
          <div className="flex gap-4">
            <button
              onClick={() => setCurrentTab('admin')}
              className={`pb-2 pt-1 font-bold text-xs uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                currentTab === 'admin' 
                  ? 'border-blue-600 text-blue-600 font-sans' 
                  : 'border-transparent text-gray-400 hover:text-gray-600 font-sans'
              }`}
            >
              Table Monitor (Staff)
            </button>
            <button
              onClick={() => setCurrentTab('kitchen')}
              className={`pb-2 pt-1 font-bold text-xs uppercase tracking-wider transition-colors border-b-2 cursor-pointer ${
                currentTab === 'kitchen' 
                  ? 'border-blue-600 text-blue-600 font-sans' 
                  : 'border-transparent text-gray-400 hover:text-gray-600 font-sans'
              }`}
            >
              Kitchen Cooking Terminal
            </button>
          </div>
          <div className="flex items-center gap-2 text-[10px] bg-blue-50 border border-blue-100 px-2.5 py-1 rounded-full font-bold text-blue-700 uppercase tracking-wide">
            Staff Portal Active
          </div>
        </div>

        {/* Dynamic Display */}
        <div className="flex-1 overflow-hidden relative">
          {currentTab === 'admin' ? <AdminDashboard /> : <KitchenDashboard />}
        </div>
      </div>

      {/* RIGHT HALF: Live Dual Guest Simulator Phone Frame */}
      <div className="w-[440px] bg-[#F3F4F6] border-l border-gray-200 h-full flex flex-col justify-between p-6 overflow-hidden flex-shrink-0">
        
        <div className="flex justify-between items-center flex-shrink-0 pb-4">
          <div className="flex items-center gap-2">
            <Smartphone className="w-4 h-4 text-blue-600 animate-pulse" />
            <div>
              <h4 className="text-xs font-bold leading-none text-gray-700 uppercase tracking-wider">Device Simulator</h4>
              <p className="text-[10px] text-gray-400 mt-1 leading-none">Test scan flows and place codes directly.</p>
            </div>
          </div>
          <a
            href={guestUrl}
            target="_blank"
            rel="noreferrer"
            className="flex items-center gap-1 text-[10px] font-bold text-blue-600 hover:text-blue-800 bg-white border border-gray-200 rounded-lg px-2.5 py-1.5 transition-colors shadow-none"
          >
            Open Guest Window <ArrowUpRight className="w-3 h-3" />
          </a>
        </div>

        {/* Phone Frame Housing GuestView */}
        <div className="flex-1 rounded-[32px] border-[10px] border-gray-950 p-1 bg-white overflow-hidden shadow-2xl relative">
          <div className="absolute top-0 inset-x-0 h-4 bg-gray-950 flex justify-center items-center z-50">
            <div className="w-16 h-3 bg-gray-950 rounded-b-xl border border-gray-800 border-t-0"></div>
          </div>
          <div className="w-full h-full pt-2 rounded-[22px] overflow-hidden">
            <GuestView />
          </div>
        </div>

      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen w-screen bg-[#F9FAFB] text-sm text-gray-500 font-semibold font-mono">
        Mounting QR Dine Interface...
      </div>
    }>
      <AdminContent />
    </Suspense>
  );
}
