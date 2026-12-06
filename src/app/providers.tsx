'use client';

import React from 'react';
import { MotionConfig } from 'framer-motion';
import { AuctionProvider } from '@/store/AuctionContext';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      <AuctionProvider>{children}</AuctionProvider>
    </MotionConfig>
  );
}
