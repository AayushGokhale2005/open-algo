import '@xyflow/react/dist/style.css';
import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = {
  icons: { icon: '/brand/open-algo-icon.svg', apple: '/brand/open-algo-original.png' },
  title: 'Open Algo — Your curiosity. Your algorithm.',
  description:
    'Discover worthwhile videos with a recommendation algorithm you can understand and control.',
};
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>{children}</body>
    </html>
  );
}
