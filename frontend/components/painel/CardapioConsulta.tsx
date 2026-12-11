'use client';

import { useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { config } from '@/lib/config';
import { formatCurrency } from '@/lib/utils';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

interface Categoria {
    id: string;
    nome: string;
    produtos: Array<{ id: string; nome: string; descricao?: string | null; preco: string | number; precoPromocional?: string | number | null; ingredientes?: string[] }>;
}

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

/** Cardápio só para consulta: o garçom indica pratos e tira dúvidas. Lista apenas o que está disponível. */
export default function CardapioConsulta() {
    const [categorias, setCategorias] = useState<Categoria[] | null>(null);
    const [erro, setErro] = useState(false);
    const [busca, setBusca] = useState('');

    useEffect(() => {
        const carregar = async () => {
            try {
                const usuario = JSON.parse(localStorage.getItem('user') || 'null');
                const id = usuario?.workspaces?.[0]?.estabelecimentoId;
                const res = await fetch(`${config.apiUrl}/cardapio?estabelecimentoId=${id}`);
                if (!res.ok) throw new Error();
                setCategorias(await res.json());
            } catch {
                setErro(true);
            }
        };
        carregar();
    }, []);

    if (erro) return <p className="text-sm text-red-600">Não foi possível carregar o cardápio.</p>;
    if (!categorias) return <LoadingSpinner size="md" label="Carregando cardápio..." />;

    const termo = normalizar(busca.trim());
    const visiveis = categorias
        .map((c) => ({
            ...c,
            produtos: c.produtos.filter((p) => !termo || normalizar(`${p.nome} ${p.descricao ?? ''} ${p.ingredientes?.join(' ') ?? ''}`).includes(termo)),
        }))
        .filter((c) => c.produtos.length > 0);

    return (
        <div className="space-y-4 max-w-2xl">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                <input
                    type="search"
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    placeholder="Buscar prato, bebida ou ingrediente"
                    aria-label="Buscar no cardápio"
                    className="w-full pl-9 pr-3 py-2.5 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 outline-none focus:ring-2 focus:ring-[#e9463c]/20"
                />
            </div>
            {visiveis.length === 0 && <p className="text-sm text-gray-400">Nada encontrado no cardápio.</p>}
            {visiveis.map((c) => (
                <section key={c.id}>
                    <h2 className="text-sm font-semibold text-gray-900 mb-2">{c.nome}</h2>
                    <ul className="bg-white rounded-xl border border-gray-100 divide-y divide-gray-100">
                        {c.produtos.map((p) => (
                            <li key={p.id} className="flex items-start justify-between gap-3 px-3 py-2.5">
                                <div className="min-w-0">
                                    <p className="text-sm font-medium text-gray-900">{p.nome}</p>
                                    {p.descricao && <p className="text-xs text-gray-500">{p.descricao}</p>}
                                    {!!p.ingredientes?.length && <p className="text-xs text-gray-400">{p.ingredientes.join(', ')}</p>}
                                </div>
                                <span className="text-sm font-semibold text-gray-900 tabular-nums shrink-0">
                                    {formatCurrency(Number(p.precoPromocional ?? p.preco))}
                                </span>
                            </li>
                        ))}
                    </ul>
                </section>
            ))}
        </div>
    );
}
