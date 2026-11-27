import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, DM_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin', 'cyrillic-ext'],
  weight: ['500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600'],
  variable: '--font-dm-sans',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin', 'cyrillic'],
  weight: ['400', '500', '600'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RepoAudit Studio — AppSec & Portfolio Readiness Console',
  description:
    'Audit GitHub repositories for security, architecture, documentation, and code quality with grounded evidence, refactor diffs, interview prep, and verifiable README generation.',
  openGraph: {
    title: 'RepoAudit Studio — AppSec & Portfolio Readiness Console',
    description:
      'Audit GitHub repositories for security, architecture, documentation, and code quality with grounded evidence, refactor diffs, interview prep, and verifiable README generation.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RepoAudit Studio — AppSec & Portfolio Readiness Console',
    description:
      'Audit GitHub repositories for security, architecture, documentation, and code quality with grounded evidence, refactor diffs, interview prep, and verifiable README generation.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen bg-[#F8FAFC] text-[#0F172A] antialiased" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
