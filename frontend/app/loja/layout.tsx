import { VARIAVEIS_FONTES } from '@/lib/fontesLoja';

// Declara as fontes de título da loja (a escolhida em Configurações da loja
// vira --font-loja-display no contêiner da página). O painel continua com
// Plus Jakarta Sans.
export default function LojaLayout({ children }: { children: React.ReactNode }) {
    return <div className={VARIAVEIS_FONTES}>{children}</div>;
}
