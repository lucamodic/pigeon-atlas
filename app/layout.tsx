import type { Metadata, Viewport } from 'next';
import 'leaflet/dist/leaflet.css';
import 'leaflet.markercluster/dist/MarkerCluster.css';
import './globals.css';
import Pwa from '@/components/Pwa';
export const metadata: Metadata = { title: 'Pigeon Atlas', description: 'Archivo privado de avistamientos de palomas.', manifest: '/manifest.webmanifest', icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-180.png' }, appleWebApp: { capable: true, title: 'Pigeon Atlas', statusBarStyle: 'default' }, robots: { index: false, follow: false } };
export const viewport: Viewport = { themeColor: '#172e29', width: 'device-width', initialScale: 1, viewportFit: 'cover' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="es-AR"><body>{children}<Pwa /></body></html>;
}
