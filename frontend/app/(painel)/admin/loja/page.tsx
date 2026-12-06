'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import toast from 'react-hot-toast';
import { Smartphone, Monitor, RefreshCw, Copy, Settings, UtensilsCrossed, Palette } from 'lucide-react';
import { cn } from '@/lib/utils';

type Dispositivo = 'celular' | 'computador';

/**
 * Preview da loja online dentro do painel: o dono vê o cardápio como o
 * cliente vê, sem abrir comanda (a loja roda em ?preview=1).
 */
export default function PreviewLojaPage() {
    const [slug, setSlug] = useState<string | null>(null);
    const [erro, setErro] = useState(false);
    const [dispositivo, setDispositivo] = useState<Dispositivo>('celular');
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
                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex rounded-lg border border-gray-200 bg-white p-0.5">
                        {([['celular', Smartphone, 'Celular'], ['computador', Monitor, 'Computador']] as const).map(([valor, Icone, rotulo]) => (
                            <button
                                key={valor}
                                onClick={() => setDispositivo(valor)}
                                className={cn(
                                    'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors',
                                    dispositivo === valor ? 'bg-[#e9463c] text-white' : 'text-gray-600 hover:bg-gray-50'
                                )}
                            >
                                <Icone className="w-4 h-4" />
                                {rotulo}
                            </button>
                        ))}
                    </div>
                    <button
                        onClick={() => setVersao((v) => v + 1)}
                        title="Recarregar o preview"
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Atualizar
                    </button>
                    <button
                        onClick={copiarLink}
                        disabled={!slug}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-gray-200 bg-white text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                    >
                        <Copy className="w-4 h-4" />
                        Copiar link
                    </button>
                </div>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[1fr_260px] gap-5 items-start">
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

                <aside className="bg-white rounded-2xl border border-gray-100 shadow-sm p-5 space-y-3">
                    <h2 className="font-semibold text-gray-900 text-sm">Ajustar a loja</h2>
                    <Link href="/admin/produtos" className="flex items-center gap-2.5 p-3 rounded-xl hover:bg-gray-50 text-sm text-gray-700">
                        <UtensilsCrossed className="w-4 h-4 text-[#e9463c]" />
                        Cardápio: produtos, fotos e preços
                    </Link>
                    <Link href="/admin/loja/identidade" className="flex items-center gap-2.5 p-3 rounded-xl hover:bg-gray-50 text-sm text-gray-700">
                        <Palette className="w-4 h-4 text-[#e9463c]" />
                        Identidade: logo, capa, cor e banners
                    </Link>
                    <Link href="/admin/loja/configuracoes" className="flex items-center gap-2.5 p-3 rounded-xl hover:bg-gray-50 text-sm text-gray-700">
                        <Settings className="w-4 h-4 text-[#e9463c]" />
                        Horários, pedido mínimo e pagamento
                    </Link>
                    <p className="text-xs text-gray-400 pt-2 border-t border-gray-100">
                        Depois de alterar algo, volte aqui e clique em Atualizar.
                    </p>
                </aside>
            </div>
        </div>
    );
}
