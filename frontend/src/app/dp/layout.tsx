import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { DpProvider } from '@/components/dp/dp-shell';

export const metadata: Metadata = {
  title: 'DP Maker — create and share display pictures',
  description: 'Add your photo and name to a banner and download your personalised DP in seconds.',
};

export default function DpLayout({ children }: { children: ReactNode }) {
  return <DpProvider>{children}</DpProvider>;
}
