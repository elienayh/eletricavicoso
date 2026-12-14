import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: '/',
    name: 'Elétrica Viçoso · Motores e Manutenção',
    short_name: 'Elétrica EV',
    description:
      'Rebobinagem de motores elétricos, manutenção preventiva e corretiva, bombas, painéis elétricos e gestão da oficina em Espera Feliz – MG.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#0B1120',
    theme_color: '#0F172A',
    icons: [
      {
        src: '/icon-192.png',
        sizes: '192x192',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
      {
        src: '/icon-maskable-512.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'maskable',
      },
    ],
  }
}
