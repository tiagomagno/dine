'use client';

/**
 * Esgotar ou repor um item direto do quadro de produção: quem vê que acabou é
 * a cozinha ou o bar. A loja do cliente atualiza na hora.
 */
import { useState, useEffect } from 'react';
import { X, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { config } from '@/lib/config';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { cn } from '@/lib/utils';

interface Item {
    id: string;
    nome: string;
    disponivel: boolean;
    categoria: { nome: string };
}

const normalizar = (t: string) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

export default function DisponibilidadeItens({ destino, onFechar }: { destino: string; onFechar: () => void }) {
    const [itens, setItens] = useState<Item[] | null>(null);
    const [busca, setBusca] = useState('');
    const [salvando, setSalvando] = useState<string | null>(null);

    useEffect(() => {
        const fecharEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') onFechar(); };
        document.addEventListener('keydown', fecharEsc);
        return () => document.removeEventListener('keydown', fecharEsc);
    }, [onFechar]);

    useEffect(() => {
        const carregar = async () => {
            try {
                const res = await fetch(`${config.apiUrl}/cozinha/produtos?destino=${destino}`, {
                    headers: { Authorization: `Bearer ${localStorage.getItem('token')}` },
                });
                if (!res.ok) throw new Error();
                setItens(await res.json());
            } catch {
                toast.error('Erro ao carregar os itens');
                setItens([]);
            }
        };
        carregar();
    }, [destino]);

    const alternar = async (item: Item) => {
        setSalvando(item.id);
        try {
            const res = await fetch(`${config.apiUrl}/cozinha/produtos/${item.id}/disponibilidade`, {
                method: 'PUT',
                headers: { Authorization: `Bearer ${localStorage.getItem('token')}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ disponivel: !item.disponivel }),
            });
            if (!res.ok) throw new Error();
            setItens((lista) => lista?.map((i) => (i.id === item.id ? { ...i, disponivel: !item.disponivel } : i)) ?? null);
            toast.success(item.disponivel ? `${item.nome}: esgotado` : `${item.nome}: disponível de novo`);
        } catch {
            toast.error('Não foi possível alterar o item');
        } finally {
            setSalvando(null);
        }
    };

    const filtrados = (itens ?? []).filter((i) => normalizar(i.nome).includes(normalizar(busca)));
    // Esgotados no topo: é o que precisa ser lembrado de repor
    const ordenados = [...filtrados].sort((a, b) => Number(a.disponivel) - Number(b.disponivel));
    const esgotados = (itens ?? []).filter((i) => !i.disponivel).length;

    return (
        <div className="fixed inset-0 z-50 bg-gray-900/60 flex items-end sm:items-center justify-center sm:p-6" onClick={onFechar}>
            <div
                role="dialog"
                aria-modal="true"
                aria-label="Itens esgotados"
                onClick={(e) => e.stopPropagation()}
                className="bg-white w-full sm:max-w-md max-h-[85vh] rounded-t-2xl sm:rounded-2xl shadow-xl flex flex-col"
            >
                <div className="flex items-center justify-between gap-3 px-4 py-3 border-b border-gray-100">
                    <div>
                        <h2 className="font-bold text-gray-900">Itens esgotados</h2>
                        <p className="text-xs text-gray-500">{esgotados === 0 ? 'Nenhum esgotado' : `${esgotados} fora do cardápio`}</p>
                    </div>
                    <button onClick={onFechar} aria-label="Fechar" className="p-2 -mr-2 rounded-lg text-gray-500 hover:bg-gray-100">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <div className="px-4 py-3">
                    <div className="relative">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Buscar item"
                            aria-label="Buscar item"
                            className="w-full pl-9 pr-3 py-2 rounded-lg border border-gray-200 text-sm"
                        />
                    </div>
                </div>

                {itens === null ? (
                    <div className="py-10 flex justify-center"><LoadingSpinner size="md" label="Carregando..." /></div>
                ) : ordenados.length === 0 ? (
                    <p className="py-10 text-center text-sm text-gray-400">Nenhum item encontrado</p>
                ) : (
                    <ul className="overflow-y-auto px-4 pb-4 divide-y divide-gray-100">
                        {ordenados.map((item) => (
                            <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                                <div className="min-w-0">
                                    <p className={cn('text-sm font-semibold truncate', item.disponivel ? 'text-gray-900' : 'text-gray-400 line-through')}>{item.nome}</p>
                                    <p className="text-[11px] text-gray-500">{item.categoria.nome}</p>
                                </div>
                                <button
                                    onClick={() => alternar(item)}
                                    disabled={salvando === item.id}
                                    className={cn(
                                        'shrink-0 w-24 py-2 rounded-lg text-xs font-bold disabled:opacity-60',
                                        item.disponivel ? 'border border-red-200 text-red-600 hover:bg-red-50' : 'bg-green-600 text-white hover:bg-green-700'
                                    )}
                                >
                                    {salvando === item.id ? 'Salvando…' : item.disponivel ? 'Esgotar' : 'Repor'}
                                </button>
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </div>
    );
}
