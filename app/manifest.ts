import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return { id: '/', name: 'Pigeon Atlas — Archivo de palomas', short_name: 'Pigeon Atlas', description: 'Tu archivo privado de avistamientos urbanos.', start_url: '/', scope: '/', display: 'standalone', background_color: '#e9ece4', theme_color: '#172e29', lang: 'es-AR', icons: [{ src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' }, { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }, { src: '/icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }] };
}
