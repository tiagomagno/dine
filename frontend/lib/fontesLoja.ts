import { Anton, Bebas_Neue, Oswald, Playfair_Display, Montserrat, Poppins } from 'next/font/google';

/**
 * Fontes de título da loja pública (chaves espelhadas no backend em
 * utils/lojaVisual.ts). next/font hospeda os arquivos e só baixa a fonte
 * que a página de fato usa.
 */
const anton = Anton({ weight: '400', subsets: ['latin'], variable: '--font-loja-anton', display: 'swap' });
const bebas = Bebas_Neue({ weight: '400', subsets: ['latin'], variable: '--font-loja-bebas', display: 'swap' });
const oswald = Oswald({ weight: '700', subsets: ['latin'], variable: '--font-loja-oswald', display: 'swap' });
const playfair = Playfair_Display({ weight: '800', subsets: ['latin'], variable: '--font-loja-playfair', display: 'swap' });
const montserrat = Montserrat({ weight: '800', subsets: ['latin'], variable: '--font-loja-montserrat', display: 'swap' });
const poppins = Poppins({ weight: '800', subsets: ['latin'], variable: '--font-loja-poppins', display: 'swap' });

export type FonteTitulo = 'anton' | 'bebas' | 'oswald' | 'playfair' | 'montserrat' | 'poppins';

export const FONTES_TITULO: Array<{ id: FonteTitulo; nome: string; estilo: string; className: string }> = [
    { id: 'anton', nome: 'Anton', estilo: 'Condensada, impacto (padrão)', className: anton.className },
    { id: 'bebas', nome: 'Bebas Neue', estilo: 'Condensada, moderna', className: bebas.className },
    { id: 'oswald', nome: 'Oswald', estilo: 'Condensada, sóbria', className: oswald.className },
    { id: 'playfair', nome: 'Playfair Display', estilo: 'Serifada, elegante', className: playfair.className },
    { id: 'montserrat', nome: 'Montserrat', estilo: 'Geométrica, limpa', className: montserrat.className },
    { id: 'poppins', nome: 'Poppins', estilo: 'Arredondada, amigável', className: poppins.className },
];

/** Classes que declaram as variáveis CSS de todas as fontes (vão no layout da loja). */
export const VARIAVEIS_FONTES = [anton, bebas, oswald, playfair, montserrat, poppins].map(f => f.variable).join(' ');

/** Valor de `--font-loja-display` para a fonte escolhida. */
export function fonteDisplay(id: unknown): string {
    const chave = FONTES_TITULO.some(f => f.id === id) ? id : 'anton';
    return `var(--font-loja-${chave})`;
}
