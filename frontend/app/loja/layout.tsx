import { Anton } from 'next/font/google';

// Fonte condensada dos títulos da vitrine (hero, seções, nomes de produto).
// Carregada só nas rotas /loja — o painel continua com Plus Jakarta Sans.
const display = Anton({ weight: '400', subsets: ['latin'], variable: '--font-loja-display', display: 'swap' });

export default function LojaLayout({ children }: { children: React.ReactNode }) {
    return <div className={display.variable}>{children}</div>;
}
