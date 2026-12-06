import type { Metadata } from 'next';
import '@fontsource/inter/400.css';
import '@fontsource/inter/500.css';
import '@fontsource/inter/600.css';
import '@fontsource/inter/700.css';
import '@fontsource/jetbrains-mono/500.css';
import '@fontsource/jetbrains-mono/700.css';
import '@fontsource/jetbrains-mono/800.css';
import '@fontsource/oswald/600.css';
import '@fontsource/oswald/700.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './globals.css';
import { Providers } from './providers';

export const metadata: Metadata = {
  title: 'IPL Auction War Room — Live 2027 & All-Stars Draft Simulator',
  description:
    'Broadcast-grade interactive IPL auction simulator with smart AI bots, Web Speech commentary, Web Audio SFX, Playing XI pitch visualizer, and deterministic rules engine.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#060B19] font-sans text-slate-100 antialiased selection:bg-amber-500/30 selection:text-amber-200">
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
