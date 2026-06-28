import './globals.css'
import React from 'react'

export const metadata = {
  title: 'QR Dine - Minimalist Ordering System',
  description: 'Clean, minimalist QR-based table ordering and live kitchen dashboard.',
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-[#F9FAFB] text-[#111827] antialiased">
        {children}
      </body>
    </html>
  )
}
