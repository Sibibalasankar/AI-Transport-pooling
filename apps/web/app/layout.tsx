import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Farmer Transport Pooling',
  description: 'Route-based agricultural transport pooling.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
