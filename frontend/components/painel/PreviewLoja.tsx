'use client';

import { useEffect, useRef, useState } from 'react';
import toast from 'react-hot-toast';
import { Smartphone, Monitor, RefreshCw, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

type Dispositivo = 'celular' | 'computador';

/**
 * Preview da loja pública dentro do painel (a loja roda em ?preview=1: vai
 * direto ao cardápio, sem comanda e sem enviar pedido). Recarrega sozinho
 * quando as configurações são salvas.
 */
export function PreviewLoja() {
    const [slug, setSlug] = useState<string | null>(null);
    const [erro, setErro] = useState(false);
    const [dispositivo, setDispositivo] = useState<Dispositivo>('computador');
    const [versao, setVersao] = useState(0);
    // Modo computador: a loja é desenhada a 1280px (layout de desktop) e
    // reduzida para caber na coluna — senão a coluna estreita mostraria o
    // layout de celular.
    const LARGURA_DESKTOP = 1280;
    const ALTURA_DESKTOP = 800;
    const caixaRef = useRef<HTMLDivElement | null>(null);
    const [escala, setEscala] = useState(1);
    useEffect(() => {
        const el = caixaRef.current;
        if (!el) return;
        const medir = () => setEscala(Math.min(1, el.clientWidth / LARGURA_DESKTOP));
        medir();
        const obs = new ResizeObserver(medir);
        obs.observe(el);
        return () => obs.disconnect();
    }, [slug, dispositivo]);

    useEffect(() => {
        const token = localStorage.getItem('token');
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
        fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
            .then((r) => (r.ok ? r.json() : Promise.reject()))
            .then((data) => {
                const s = data?.workspaces?.[0]?.estabelecimento?.slug;
                if (s) setSlug(s); else setErro(true);
            })
            .catch(() => setErro(true));
        const recarregar = () => setVersao((v) => v + 1);
        window.addEventListener('dine:estabelecimento-atualizado', recarregar);
        return () => window.removeEventListener('dine:estabelecimento-atualizado', recarregar);
    }, []);

    const copiarLink = async () => {
        if (!slug) return;
        try {
            await navigator.clipboard.writeText(`${window.location.origin}/loja/${slug}`);
            toast.success('Link da loja copiado');
        } catch {
            toast.error('Não foi possível copiar o link');
        }
    };

    return (
        <div className="rounded-2xl border border-gray-200 bg-gray-100 overflow-hidden">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 border-b border-gray-200 bg-white">
                <p className="text-sm font-semibold text-gray-700">Prévia da loja <span className="font-normal text-gray-400">· salve para ver as mudanças</span></p>
                <div className="inline-flex items-center gap-1">
                    <BotaoIcone dica="Ver como computador" ativo={dispositivo === 'computador'} onClick={() => setDispositivo('computador')}>
                        <Monitor className="w-4 h-4" />
                    </BotaoIcone>
                    <BotaoIcone dica="Ver como celular" ativo={dispositivo === 'celular'} onClick={() => setDispositivo('celular')}>
                        <Smartphone className="w-4 h-4" />
                    </BotaoIcone>
                    <span className="w-px h-6 bg-gray-200 mx-1" />
                    <BotaoIcone dica="Atualizar a prévia" onClick={() => setVersao((v) => v + 1)}>
                        <RefreshCw className="w-4 h-4" />
                    </BotaoIcone>
                    <BotaoIcone dica="Copiar link da loja" onClick={copiarLink} disabled={!slug}>
                        <Copy className="w-4 h-4" />
                    </BotaoIcone>
                </div>
            </div>
            <div className="p-4 flex justify-center">
                {erro ? (
                    <p className="py-20 text-sm text-gray-500">Não foi possível carregar o endereço da loja. Atualize a página.</p>
                ) : !slug ? (
                    <div className="my-20 w-8 h-8 rounded-full border-2 border-gray-300 border-t-[#e9463c] animate-spin" />
                ) : dispositivo === 'celular' ? (
                    <div className="bg-white overflow-hidden shadow-xl w-[375px] h-[720px] rounded-[2.25rem] border-[10px] border-gray-900">
                        <iframe key={versao} src={`/loja/${slug}?preview=1`} title="Prévia da loja" className="w-full h-full" />
                    </div>
                ) : (
                    <div ref={caixaRef} className="w-full">
                        <div
                            className="bg-white overflow-hidden shadow-xl rounded-xl border border-gray-200"
                            style={{ height: ALTURA_DESKTOP * escala }}
                        >
                            <iframe
                                key={versao}
                                src={`/loja/${slug}?preview=1`}
                                title="Prévia da loja"
                                style={{ width: LARGURA_DESKTOP, height: ALTURA_DESKTOP, transform: `scale(${escala})`, transformOrigin: '0 0' }}
                            />
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}

function BotaoIcone({ dica, ativo, disabled, onClick, children }: {
    dica: string;
    ativo?: boolean;
    disabled?: boolean;
    onClick: () => void;
    children: React.ReactNode;
}) {
    return (
        <span className="relative group">
            <button
                type="button"
                onClick={onClick}
                disabled={disabled}
                aria-label={dica}
                className={cn(
                    'w-9 h-9 rounded-lg flex items-center justify-center transition-colors disabled:opacity-40',
                    ativo ? 'bg-[#e9463c] text-white' : 'text-gray-600 hover:bg-gray-100'
                )}
            >
                {children}
            </button>
            <span
                role="tooltip"
                className="pointer-events-none absolute top-full right-0 mt-2 whitespace-nowrap rounded-md bg-gray-900 px-2 py-1 text-[11px] font-medium text-white opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10"
            >
                {dica}
            </span>
        </span>
    );
}
