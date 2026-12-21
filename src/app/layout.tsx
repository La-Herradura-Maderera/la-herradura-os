import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'La Herradura OS',
  description: 'Panel operativo y Copiloto IA de La Herradura Maderera',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="es">
      <body className="antialiased">{children}</body>
    </html>
  );
}
