import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PDQ Onboarding Dashboard',
  description: 'PDQ Onboarding Request — POS Merchant Operations',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <link rel="stylesheet" href="https://unpkg.com/@tabler/icons-webfont@2.44.0/tabler-icons.min.css" />
      </head>
      <body>
        {children}
        <script src="https://cdnjs.cloudflare.com/ajax/libs/Chart.js/4.4.1/chart.umd.js" defer></script>
        <script src="https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.4.1/papaparse.min.js" defer></script>
        <script src="https://unpkg.com/xlsx/dist/xlsx.full.min.js" defer></script>
      </body>
    </html>
  );
}
