'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import { config } from '@/lib/config';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

import { nomeMesa } from '@/lib/mesa';
import { cn } from '@/lib/utils';
import CardapioConsulta from '@/components/painel/CardapioConsulta';
/** Pedido pronto no bar/cozinha esperando o garçom levar à mesa */
interface Entrega {
    id: string;
    numeroPedido: number;
    status: string;
    destino?: 'BAR' | 'COZINHA' | null;
    prontoAt?: string;
    createdAt: string;
    itens: Array<{ quantidade: number; observacoes?: string | null; produto: { nome: string } }>;
    comanda: { id: string; codigo: string; nomeCliente: string; mesa?: string | null; mesaRelacao?: { numero: string } | null };
}

function minutosDesde(iso?: string) {
    if (!iso) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

const ROTULO_PAGAMENTO: Record<string, string> = { pix: 'Pix', credito: 'Crédito', debito: 'Débito', dinheiro: 'Dinheiro' };

interface Chamado {
    tipo: 'garcom' | 'conta';
    formaPagamento?: string;
    comandaId: string;
    nomeCliente: string;
    mesa: string | null;
    criadoEm: string;
}

type Aba = 'prontos' | 'andamento' | 'cardapio';

export default function GarcomPage() {
    const router = useRouter();
    const [entregas, setEntregas] = useState<Entrega[]>([]);
    const [andamento, setAndamento] = useState<Entrega[]>([]);
    const [aba, setAba] = useState<Aba>('prontos');
    const [chamados, setChamados] = useState<Chamado[]>([]);
    const [loading, setLoading] = useState(true);
    const [entregando, setEntregando] = useState<string | null>(null);

    const carregar = useCallback(async (silencioso = false) => {
        const token = localStorage.getItem('token');
        if (!token) { router.push('/auth/login'); return; }
        const headers = { 'Authorization': `Bearer ${token}` };
        try {
            const [resEntregas, resAndamento, resChamados] = await Promise.all([
                fetch(`${config.apiUrl}/garcom/entregas`, { headers }),
                fetch(`${config.apiUrl}/garcom/andamento`, { headers }),
                fetch(`${config.apiUrl}/garcom/chamados`, { headers }),
            ]);
            if (resEntregas.status === 401) { toast.error('Sessão expirada'); router.push('/auth/login'); return; }
            if (resEntregas.ok) setEntregas(await resEntregas.json());
            if (resAndamento.ok) setAndamento(await resAndamento.json());
            if (resChamados.ok) setChamados(await resChamados.json());
        } catch {
            if (!silencioso) toast.error('Erro ao carregar pedidos');
        } finally {
            setLoading(false);
        }
    }, [router]);

    // Atualiza sozinho: a cada 8s e ao voltar para a aba
    useEffect(() => {
        carregar();
        const poll = setInterval(() => { if (!document.hidden) carregar(true); }, 8000);
        const aoVoltar = () => { if (!document.hidden) carregar(true); };
        document.addEventListener('visibilitychange', aoVoltar);
        const aoFicarPronto = () => { carregar(true); };
        window.addEventListener('dine:pedido-pronto', aoFicarPronto);
        window.addEventListener('dine:chamado', aoFicarPronto);
        return () => {
            clearInterval(poll);
            document.removeEventListener('visibilitychange', aoVoltar);
            window.removeEventListener('dine:pedido-pronto', aoFicarPronto);
            window.removeEventListener('dine:chamado', aoFicarPronto);
        };
    }, [carregar]);

    // Marca como entregues todos os pedidos prontos de uma pessoa
    const marcarTodosEntregues = async (ids: string[], chave: string) => {
        setEntregando(chave);
        try {
            const token = localStorage.getItem('token');
            const resultados = await Promise.all(ids.map((id) => fetch(`${config.apiUrl}/garcom/pedidos/${id}/entregue`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            })));
            if (resultados.every((r) => r.ok)) {
                toast.success(ids.length > 1 ? 'Pedidos entregues' : 'Pedido entregue');
            } else {
                toast.error('Alguns pedidos não foram marcados como entregues');
            }
        } catch {
            toast.error('Não foi possível marcar como entregue');
        } finally {
            setEntregando(null);
            carregar(true);
        }
    };

    const atenderChamado = async (comandaId: string) => {
        try {
            const res = await fetch(`${config.apiUrl}/garcom/chamados/${comandaId}/atender`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` },
            });
            if (!res.ok) throw new Error();
            setChamados((lista) => lista.filter((c) => c.comandaId !== comandaId));
        } catch {
            toast.error('Não foi possível marcar o chamado');
        }
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <LoadingSpinner size="lg" label="Carregando..." />
            </div>
        );
    }

    // Prontos agrupados por pessoa (comanda): o garçom leva tudo de uma vez
    const entregasPorPessoa = Object.values(entregas.reduce<Record<string, { chave: string; nome: string; mesa: string; pedidos: Entrega[] }>>((acc, e) => {
        const chave = e.comanda.id;
        if (!acc[chave]) acc[chave] = { chave, nome: e.comanda.nomeCliente, mesa: nomeMesa(e.comanda.mesaRelacao?.numero ?? e.comanda.mesa), pedidos: [] };
        acc[chave].pedidos.push(e);
        return acc;
    }, {}));

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <UtensilsCrossed className="w-6 h-6 text-[#e9463c]" />
                        Garçom
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">O que levar agora, o que ainda está sendo feito e o cardápio.</p>
                </div>
                <span className="inline-flex items-center gap-2 text-xs text-gray-500 shrink-0">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                    </span>
                    Ao vivo
                </span>
            </div>

            {/* Chamados ficam acima das abas: aparecem em qualquer uma */}
            {chamados.length > 0 && (
                <ul aria-label="Mesas chamando" className="space-y-2">
                    {chamados.map((c) => (
                        <li key={c.comandaId} className="flex items-center justify-between gap-3 bg-amber-50 border border-amber-300 rounded-xl px-3 py-2.5">
                            <div className="min-w-0">
                                <p className="text-[11px] uppercase tracking-wide text-amber-700">🔔 {c.tipo === 'conta' ? `Conta · ${ROTULO_PAGAMENTO[c.formaPagamento ?? ''] ?? ''}` : 'Chamando'} · {minutosDesde(c.criadoEm)} min</p>
                                <p className="text-sm font-bold text-gray-900 break-words">{nomeMesa(c.mesa) || 'Sem mesa'} · {c.nomeCliente}</p>
                            </div>
                            {c.tipo === 'conta' && (
                                <Link href={`/garcom/comanda/${c.comandaId}`} className="ml-auto shrink-0 text-xs font-bold text-amber-800 underline">
                                    Ver conta
                                </Link>
                            )}
                            <button onClick={() => atenderChamado(c.comandaId)} className="shrink-0 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold">
                                Atendi
                            </button>
                        </li>
                    ))}
                </ul>
            )}

            <div role="tablist" className="flex gap-1 border-b border-gray-200">
                {([
                    ['prontos', 'Prontos', entregasPorPessoa.length],
                    ['andamento', 'Em andamento', andamento.length],
                    ['cardapio', 'Cardápio', null],
                ] as const).map(([id, rotulo, total]) => (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={aba === id}
                        onClick={() => setAba(id)}
                        className={cn(
                            'px-2 sm:px-3 py-2.5 text-sm font-semibold border-b-2 -mb-px flex items-center gap-1.5 whitespace-nowrap',
                            aba === id ? 'border-[#e9463c] text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'
                        )}
                    >
                        {rotulo}
                        {total !== null && total > 0 && (
                            <span className={cn('px-1.5 rounded-full text-xs', id === 'prontos' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-600')}>{total}</span>
                        )}
                    </button>
                ))}
            </div>

            {/* Prontos para entregar — vêm do bar/cozinha quando marcam "pronto" */}
            {aba === 'prontos' && (
                <section>
                    {entregas.length === 0 ? (
                        <p className="text-sm text-gray-400 bg-white rounded-xl border border-gray-100 px-4 py-5 text-center">Nada para entregar agora</p>
                    ) : (
                        <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                            {entregasPorPessoa.map((g) => {
                                const espera = Math.max(...g.pedidos.map((e) => minutosDesde(e.prontoAt ?? e.createdAt)));
                                return (
                                    <div key={g.chave} className="bg-white rounded-xl shadow-sm border border-gray-100 border-l-4 border-l-green-500 p-3 flex flex-col">
                                        {/* Mesa e pessoa em linha própria: nome longo não invade os itens */}
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="min-w-0">
                                                <p className="text-[11px] uppercase tracking-wide text-gray-500 truncate">{g.mesa || 'Sem mesa'}</p>
                                                <p className="text-base font-bold text-gray-900 leading-tight break-words">{g.nome}</p>
                                            </div>
                                            <span className={`text-[11px] font-bold tabular-nums shrink-0 ${espera >= 5 ? 'text-red-600' : 'text-gray-500'}`}>{espera} min</span>
                                        </div>
                                        <ul className="mt-2 space-y-0.5 flex-1">
                                            {g.pedidos.flatMap((e) => e.itens.map((i, idx) => (
                                                <li key={`${e.id}-${idx}`} className="text-[13px] text-gray-700 leading-snug flex items-start gap-1.5">
                                                    <span className="flex-1">
                                                        <span className="font-semibold">{i.quantidade}x</span> {i.produto.nome}
                                                        {i.observacoes && <span className="block text-[11px] text-amber-700">⚠️ {i.observacoes}</span>}
                                                    </span>
                                                    {e.destino && <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 shrink-0 mt-0.5">{e.destino === 'BAR' ? 'Bar' : 'Cozinha'}</span>}
                                                </li>
                                            )))}
                                        </ul>
                                        <button
                                            onClick={() => marcarTodosEntregues(g.pedidos.map((e) => e.id), g.chave)}
                                            disabled={entregando === g.chave}
                                            className="mt-3 w-full py-2 rounded-lg bg-green-600 text-white text-xs font-bold active:bg-green-700 hover:bg-green-700 disabled:opacity-60"
                                        >
                                            {entregando === g.chave ? 'Salvando…' : 'Entregue'}
                                        </button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </section>
            )}

            {aba === 'andamento' && (
                andamento.length === 0 ? (
                    <p className="text-sm text-gray-400 bg-white rounded-xl border border-gray-100 px-4 py-5 text-center">Nada sendo preparado agora</p>
                ) : (
                    <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                        {andamento.map((p) => (
                            <li key={p.id} className={cn('bg-white rounded-xl shadow-sm border border-gray-100 border-l-4 p-3', p.status === 'em_preparo' ? 'border-l-amber-400' : 'border-l-gray-300')}>
                                <div className="flex items-start justify-between gap-2">
                                    <div className="min-w-0">
                                        <p className="text-[11px] uppercase tracking-wide text-gray-500 truncate">{nomeMesa(p.comanda.mesaRelacao?.numero ?? p.comanda.mesa) || 'Sem mesa'}</p>
                                        <p className="text-base font-bold text-gray-900 leading-tight break-words">{p.comanda.nomeCliente}</p>
                                    </div>
                                    <span className="text-[11px] font-bold tabular-nums text-gray-500 shrink-0">{minutosDesde(p.createdAt)} min</span>
                                </div>
                                <ul className="mt-2 space-y-0.5">
                                    {p.itens.map((i, idx) => (
                                        <li key={idx} className="text-[13px] text-gray-700 leading-snug">
                                            <span className="font-semibold">{i.quantidade}x</span> {i.produto.nome}
                                            {i.observacoes && <span className="block text-[11px] text-amber-700">⚠️ {i.observacoes}</span>}
                                        </li>
                                    ))}
                                </ul>
                                <p className="mt-2 text-xs font-semibold text-gray-600">
                                    {p.status === 'em_preparo' ? 'Em preparo' : 'Aguardando aceite'}
                                    {p.destino && ` · ${p.destino === 'BAR' ? 'Bar' : 'Cozinha'}`}
                                </p>
                            </li>
                        ))}
                    </ul>
                )
            )}

            {aba === 'cardapio' && <CardapioConsulta />}

        </div>
    );
}
