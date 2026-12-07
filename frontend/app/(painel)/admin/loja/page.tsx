'use client';

import { useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Smartphone, Monitor, RefreshCw, Copy } from 'lucide-react';
import { cn } from '@/lib/utils';

type Dispositivo = 'celular' | 'computador';

/**
 * Preview da loja online dentro do painel: o dono vê o cardápio como o
 * cliente vê, sem abrir comanda (a loja roda em ?preview=1).
 */
export default function PreviewLojaPage() {
    const [slug, setSlug] = useState<string | null>(null);
    const [erro, setErro] = useState(false);
    const [dispositivo, setDispositivo] = useState<Dispositivo>('computador');
    const [versao, setVersao] = useState(0);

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
    }, []);

    const linkPublico = slug ? `${window.location.origin}/loja/${slug}` : '';

    const copiarLink = async () => {
        if (!linkPublico) return;
        try {
            await navigator.clipboard.writeText(linkPublico);
            toast.success('Link da loja copiado');
        } catch {
            toast.error('Não foi possível copiar o link');
        }
    };

    return (
        <div className="space-y-5">
            <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Visualizar loja</h1>
                    <p className="text-sm text-gray-500 mt-0.5">
                        É assim que o cliente vê sua loja. Aqui nenhum pedido é enviado e nenhuma comanda é aberta.
                    </p>
                </div>
                {/* Barra de ícones: dispositivo, atualizar e copiar link (dica ao passar o mouse) */}
                <div className="inline-flex items-center gap-1 rounded-xl border border-gray-200 bg-white p-1 shadow-sm self-start">
                    <BotaoIcone dica="Ver como computador" ativo={dispositivo === 'computador'} onClick={() => setDispositivo('computador')}>
                        <Monitor className="w-4 h-4" />
                    </BotaoIcone>
                    <BotaoIcone dica="Ver como celular" ativo={dispositivo === 'celular'} onClick={() => setDispositivo('celular')}>
                        <Smartphone className="w-4 h-4" />
                    </BotaoIcone>
                    <span className="w-px h-6 bg-gray-200 mx-1" />
                    <BotaoIcone dica="Atualizar o preview" onClick={() => setVersao((v) => v + 1)}>
                        <RefreshCw className="w-4 h-4" />
                    </BotaoIcone>
                    <BotaoIcone dica="Copiar link da loja" onClick={copiarLink} disabled={!slug}>
                        <Copy className="w-4 h-4" />
                    </BotaoIcone>
                </div>
            </div>

                <div className="bg-gray-100 rounded-2xl border border-gray-200 p-4 sm:p-6 flex justify-center min-h-[640px]">
                    {erro ? (
                        <p className="self-center text-sm text-gray-500">Não foi possível carregar o endereço da loja. Atualize a página.</p>
                    ) : !slug ? (
                        <div className="self-center w-8 h-8 rounded-full border-2 border-gray-300 border-t-[#e9463c] animate-spin" />
                    ) : (
                        <div
                            className={cn(
                                'bg-white overflow-hidden shadow-xl transition-all',
                                dispositivo === 'celular'
                                    ? 'w-[390px] h-[780px] rounded-[2.5rem] border-[10px] border-gray-900'
                                    : 'w-full h-[720px] rounded-xl border border-gray-200'
                            )}
                        >
                            <iframe
                                key={versao}
                                src={`/loja/${slug}?preview=1`}
                                title="Preview da loja"
                                className="w-full h-full"
                            />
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
