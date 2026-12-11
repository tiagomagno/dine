/**
 * Cabeçalho da tela de abrir comanda: quem escaneou o QR precisa reconhecer a
 * casa (capa, logo, nome, se está aberta, onde fica) antes de dar o nome.
 */
import { MapPin } from 'lucide-react';
import type { LinkRede } from '@/lib/redesSociais';

interface Props {
    nome: string;
    logoUrl: string;
    iniciais: string;
    capaUrl: string;
    capaPosicaoY?: number;
    /** Frase da casa (Configurações da loja > texto do banner) */
    apresentacao?: string;
    aberto: boolean;
    textoStatus: string;
    endereco?: string;
    redes?: LinkRede[];
}

export function PerfilCasa({ nome, logoUrl, iniciais, capaUrl, capaPosicaoY = 50, apresentacao, aberto, textoStatus, endereco, redes = [] }: Props) {
    return (
        <header className="w-full">
            <div className="h-36 sm:h-52 w-full bg-gradient-to-br from-[var(--brand)] to-[var(--brand-2,var(--brand))] overflow-hidden">
                {capaUrl && (
                    <img src={capaUrl} alt="" className="w-full h-full object-cover" style={{ objectPosition: `50% ${capaPosicaoY}%` }} />
                )}
            </div>

            <div className="relative -mt-12 px-6 flex flex-col items-center text-center">
                <span className="w-24 h-24 rounded-2xl overflow-hidden bg-white dark:bg-neutral-900 ring-4 ring-gray-50 dark:ring-[#0e0e0e] shadow-lg flex items-center justify-center">
                    {logoUrl
                        ? <img src={logoUrl} alt={`Logo ${nome}`} className="w-full h-full object-contain p-2" />
                        : <span className="font-loja text-3xl text-[var(--destaque-claro)] dark:text-[var(--destaque-escuro)]">{iniciais}</span>}
                </span>

                <h1 className="font-loja uppercase text-3xl sm:text-4xl leading-none text-gray-900 dark:text-white mt-3 break-words max-w-md">{nome}</h1>
                {apresentacao && <p className="text-sm text-gray-600 dark:text-neutral-400 mt-2 max-w-md">{apresentacao}</p>}

                <p className={`mt-2 text-xs font-semibold flex items-center gap-1.5 ${aberto ? 'text-green-600 dark:text-green-400' : 'text-red-500'}`}>
                    <span className={`w-2 h-2 rounded-full ${aberto ? 'bg-green-500' : 'bg-red-500'}`} />
                    {textoStatus}
                </p>

                {endereco && (
                    <p className="mt-1 text-xs text-gray-500 dark:text-neutral-500 flex items-start justify-center gap-1 max-w-md">
                        <MapPin className="w-3.5 h-3.5 shrink-0 mt-px" />
                        {endereco}
                    </p>
                )}

                {redes.length > 0 && (
                    <ul className="mt-2 flex gap-4">
                        {redes.map((r) => (
                            <li key={r.rede}>
                                <a href={r.url} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold underline text-gray-600 dark:text-neutral-300">
                                    {r.rotulo}
                                </a>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </header>
    );
}
