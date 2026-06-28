'use client';

import React, { Suspense } from 'react';
import GuestView from '../components/GuestView';

export default function Page() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center h-screen w-screen bg-[#F9FAFB] text-sm text-gray-500 font-semibold font-mono">
        Mounting Dine Interface...
      </div>
    }>
      <GuestView />
    </Suspense>
  );
}
