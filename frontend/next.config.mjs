// ESM: @serwist/next só é publicado como módulo ES (require() quebra no Node < 22.12)
import withSerwistInit from '@serwist/next';

const withSerwist = withSerwistInit({
    swSrc: 'app/sw.ts',
    swDest: 'public/sw.js',
    disable: process.env.NODE_ENV === 'development',
});

/** @type {import('next').NextConfig} */
const nextConfig = {
    reactStrictMode: true,
    images: {
        domains: ['localhost'],
        remotePatterns: [
            // Desenvolvimento local
            {
                protocol: 'http',
                hostname: 'localhost',
                port: '3001',
                pathname: '/uploads/**',
            },
            // Produção — ajuste o hostname para o domínio real da API
            {
                protocol: 'https',
                hostname: '*.seu-dominio.com',
                pathname: '/uploads/**',
            },
        ],
    },
    env: {
        NEXT_PUBLIC_API_URL: process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001',
        NEXT_PUBLIC_WS_URL: process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:3001',
    },
    async headers() {
        return [
            // Clickjacking: nenhuma página pode ser embutida em outro site...
            {
                source: '/((?!loja/).*)',
                headers: [{ key: 'X-Frame-Options', value: 'DENY' }],
            },
            // ...exceto a loja, que o próprio painel embute no preview
            // (/admin/loja). SAMEORIGIN: só o próprio domínio do Dine.
            {
                source: '/loja/:path*',
                headers: [{ key: 'X-Frame-Options', value: 'SAMEORIGIN' }],
            },
            {
                source: '/(.*)',
                headers: [
                    { key: 'X-Content-Type-Options', value: 'nosniff' },
                    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
                    { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' }
                ],
            },
        ];
    },
};

export default withSerwist(nextConfig);
