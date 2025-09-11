import React from 'react';
import { useIsMobile } from '@/hooks/use-mobile';
import { MobileBottomNav } from './MobileBottomNav';
import { AppLayout } from './AppLayout';

interface MobileLayoutProps {
  children: React.ReactNode;
}

export function MobileLayout({ children }: MobileLayoutProps) {
  const isMobile = useIsMobile();

  if (isMobile) {
    return (
      <div className="min-h-screen bg-gray-50">
        {/* Main Content */}
        <div className="pb-24"> {/* Increased padding for the new professional nav */}
          {children}
        </div>
        
        {/* Professional Mobile Bottom Navigation */}
        <MobileBottomNav />
      </div>
    );
  }

  // Desktop layout
  return <AppLayout>{children}</AppLayout>;
}
