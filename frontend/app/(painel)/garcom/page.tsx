'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, X, BellRing, Banknote, QrCode, ChevronRight, UtensilsCrossed } from 'lucide-react';
import toast from 'react-hot-toast';
import { config } from '@/lib/config';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';

import { nomeMesa } from '@/lib/mesa';
interface Comanda {
    id: string;
    codigo: string;
    nomeCliente: string;
    mesa?: string;
    mesaRelacao?: { numero: string };
    totalEstimado: number;
    status: string;
    pedidos: Array<{
        id: string;
        status: string;
        itens: Array<{ quantidade: number; produto: { nome: string } }>;
    }>;
    createdAt: string;
}

/** Pedido pronto no bar/cozinha esperando o garçom levar à mesa */
interface Entrega {
    id: string;
    numeroPedido: number;
    destino?: 'BAR' | 'COZINHA' | null;
    prontoAt?: string;
    createdAt: string;
    itens: Array<{ quantidade: number; observacoes?: string | null; produto: { nome: string } }>;
    comanda: { id: string; codigo: string; nomeCliente: string; mesa?: string | null; mesaRelacao?: { numero: string } | null };
}

const METODOS = [
    { id: 'dinheiro', label: 'Dinheiro', icone: Banknote },
    { id: 'pix', label: 'Pix', icone: QrCode },
    { id: 'cartao_credito', label: 'Crédito', icone: CreditCard },
    { id: 'cartao_debito', label: 'Débito', icone: CreditCard },
] as const;

function minutosDesde(iso?: string) {
    if (!iso) return 0;
    return Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
}

const moeda = (v: number) => Number(v).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });

export default function GarcomPage() {
    const router = useRouter();
    const [comandas, setComandas] = useState<Comanda[]>([]);
    const [entregas, setEntregas] = useState<Entrega[]>([]);
    const [loading, setLoading] = useState(true);
    const [entregando, setEntregando] = useState<string | null>(null);
    const [pagando, setPagando] = useState<Comanda | null>(null);
    const [metodo, setMetodo] = useState<string>('');
    const [salvandoPagamento, setSalvandoPagamento] = useState(false);

    const carregar = useCallback(async (silencioso = false) => {
        const token = localStorage.getItem('token');
        if (!token) { router.push('/auth/login'); return; }
        const headers = { 'Authorization': `Bearer ${token}` };
        try {
            const [resComandas, resEntregas] = await Promise.all([
                fetch(`${config.apiUrl}/garcom/comandas?status=ativa`, { headers }),
                fetch(`${config.apiUrl}/garcom/entregas`, { headers }),
            ]);
            if (resComandas.status === 401) { toast.error('Sessão expirada'); router.push('/auth/login'); return; }
            if (resComandas.ok) setComandas(await resComandas.json());
            if (resEntregas.ok) setEntregas(await resEntregas.json());
        } catch {
            if (!silencioso) toast.error('Erro ao carregar comandas');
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
        return () => { clearInterval(poll); document.removeEventListener('visibilitychange', aoVoltar); };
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

    // Cancela comanda sem consumo (pedidos todos recusados ou nenhum)
    const cancelarComanda = async (comanda: Comanda) => {
        if (!confirm(`Cancelar a comanda de ${comanda.nomeCliente}? Ela não tem consumo.`)) return;
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${config.apiUrl}/garcom/comandas/${comanda.id}/cancelar`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
                toast.success('Comanda cancelada');
                carregar(true);
            } else {
                const erro = await response.json().catch(() => ({}));
                toast.error(erro.error?.message || erro.error || 'Não foi possível cancelar a comanda');
            }
        } catch {
            toast.error('Não foi possível cancelar a comanda');
        }
    };

    const confirmarPagamento = async () => {
        if (!pagando || !metodo) return;
        setSalvandoPagamento(true);
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${config.apiUrl}/garcom/comandas/${pagando.id}/pagar`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ metodoPagamento: metodo }),
            });
            if (response.ok) {
                toast.success(`Pagamento de ${pagando.nomeCliente} registrado`);
                setPagando(null);
                setMetodo('');
                carregar(true);
            } else {
                const erro = await response.json().catch(() => ({}));
                toast.error(erro.error?.message || erro.error || 'Erro ao registrar pagamento');
            }
        } catch {
            toast.error('Erro ao registrar pagamento');
        } finally {
            setSalvandoPagamento(false);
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

    // Comandas com pedido pronto esperando entrega ganham destaque
    const prontosPorComanda = entregas.reduce<Record<string, number>>((acc, e) => {
        acc[e.comanda.id] = (acc[e.comanda.id] ?? 0) + 1;
        return acc;
    }, {});

    // Ordena por número da mesa (sem mesa vai para o fim)
    const comandasOrdenadas = [...comandas].sort((a, b) => {
        const ma = Number(a.mesaRelacao?.numero ?? a.mesa ?? Infinity);
        const mb = Number(b.mesaRelacao?.numero ?? b.mesa ?? Infinity);
        return ma - mb;
    });

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between gap-3">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <UtensilsCrossed className="w-6 h-6 text-[#e9463c]" />
                        Garçom
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">Pedidos para levar às mesas e comandas em aberto.</p>
                </div>
                <span className="inline-flex items-center gap-2 text-xs text-gray-500 shrink-0">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                    </span>
                    Ao vivo
                </span>
            </div>

            {/* Prontos para entregar — vêm do bar/cozinha quando marcam "pronto" */}
            <section>
                <div className="flex items-center gap-2 mb-3">
                    <BellRing className="w-4 h-4 text-green-600" />
                    <h2 className="text-sm font-semibold text-gray-900">Prontos para entregar</h2>
                    <span className="bg-green-100 text-green-700 px-2 py-0.5 rounded-full text-xs font-semibold">{entregasPorPessoa.length}</span>
                </div>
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

            {/* Comandas ativas — um card por comanda/mesa */}
            <section>
                <div className="flex items-center gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-gray-900">Comandas ativas</h2>
                    <span className="bg-gray-100 text-gray-700 px-2 py-0.5 rounded-full text-xs font-semibold">{comandas.length}</span>
                </div>
                {comandas.length === 0 ? (
                    <p className="text-sm text-gray-400 bg-white rounded-xl border border-gray-100 px-4 py-5 text-center">Nenhuma comanda aberta</p>
                ) : (
                    <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-4">
                        {comandasOrdenadas.map((comanda) => {
                            const mesa = comanda.mesaRelacao?.numero ?? comanda.mesa;
                            const pedidosValidos = comanda.pedidos.filter(p => !['cancelado', 'recusado'].includes(p.status));
                            const totalItens = pedidosValidos.reduce((s, p) => s + p.itens.reduce((t, i) => t + i.quantidade, 0), 0);
                            const prontos = prontosPorComanda[comanda.id] ?? 0;
                            return (
                                <div key={comanda.id} className={`bg-white rounded-xl shadow-sm border p-3 flex flex-col ${prontos ? 'border-green-300' : 'border-gray-100'}`}>
                                    <button
                                        onClick={() => router.push(`/garcom/comanda/${comanda.id}`)}
                                        className="text-left flex-1"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div>
                                                <p className="text-[10px] uppercase tracking-wide text-gray-500">{mesa ? 'Mesa' : 'Comanda'}</p>
                                                <p className="text-xl font-bold text-gray-900 leading-tight">{mesa ?? comanda.codigo}</p>
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-gray-300 mt-1 shrink-0" />
                                        </div>
                                        <p className="text-sm font-medium text-gray-800 truncate mt-1">{comanda.nomeCliente}</p>
                                        <p className="text-[11px] text-gray-400 font-mono">{comanda.codigo}</p>
                                        <p className="text-lg font-bold text-gray-900 mt-2 tabular-nums">{moeda(comanda.totalEstimado)}</p>
                                        <p className="text-xs text-gray-500">
                                            {totalItens} {totalItens === 1 ? 'item' : 'itens'} · {pedidosValidos.length} {pedidosValidos.length === 1 ? 'pedido' : 'pedidos'}
                                        </p>
                                        {prontos > 0 && (
                                            <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-green-700 bg-green-50 rounded-full px-2 py-0.5">
                                                <BellRing className="w-3 h-3" /> {prontos} para entregar
                                            </p>
                                        )}
                                    </button>
                                    {pedidosValidos.length === 0 ? (
                                        // Sem consumo (pedidos recusados ou nenhum): cancela em vez de cobrar
                                        <button
                                            onClick={() => cancelarComanda(comanda)}
                                            className="mt-3 w-full py-2 rounded-lg border border-red-200 text-red-600 text-xs font-semibold hover:bg-red-50 flex items-center justify-center gap-1.5"
                                        >
                                            <X className="w-3.5 h-3.5" /> Cancelar comanda
                                        </button>
                                    ) : (
                                    <button
                                        onClick={() => { setPagando(comanda); setMetodo(''); }}
                                        className="mt-3 w-full py-2 rounded-lg border border-gray-200 text-gray-700 text-xs font-semibold hover:bg-gray-50 active:bg-gray-100 flex items-center justify-center gap-1.5"
                                    >
                                        <CreditCard className="w-3.5 h-3.5" /> <span className="sm:hidden">Pagamento</span><span className="hidden sm:inline">Registrar pagamento</span>
                                    </button>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                )}
            </section>

            {/* Registrar pagamento — mesmo fluxo do Caixa */}
            {pagando && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-black/50" onClick={() => !salvandoPagamento && setPagando(null)} />
                    <div className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-900">Registrar pagamento</h2>
                            <button onClick={() => setPagando(null)} disabled={salvandoPagamento} className="p-2 rounded-full text-gray-400 hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div className="flex items-center justify-between rounded-xl bg-gray-50 p-4">
                                <div>
                                    <p className="text-sm font-semibold text-gray-900">
                                        {(pagando.mesaRelacao?.numero ?? pagando.mesa) ? `${nomeMesa(pagando.mesaRelacao?.numero ?? pagando.mesa)} · ` : ''}{pagando.nomeCliente}
                                    </p>
                                    <p className="text-xs text-gray-500 font-mono">{pagando.codigo}</p>
                                </div>
                                <p className="text-xl font-bold text-gray-900 tabular-nums">{moeda(pagando.totalEstimado)}</p>
                            </div>
                            <div>
                                <p className="text-sm font-medium text-gray-700 mb-2">Forma de pagamento</p>
                                <div className="grid grid-cols-2 gap-2">
                                    {METODOS.map(({ id, label, icone: Icone }) => (
                                        <button
                                            key={id}
                                            onClick={() => setMetodo(id)}
                                            className={`py-3 rounded-xl border-2 text-sm font-semibold flex items-center justify-center gap-2 transition-colors ${metodo === id ? 'border-[#e9463c] bg-red-50 text-[#e9463c]' : 'border-gray-200 text-gray-700 hover:border-gray-300'}`}
                                        >
                                            <Icone className="w-4 h-4" /> {label}
                                        </button>
                                    ))}
                                </div>
                            </div>
                            <button
                                onClick={confirmarPagamento}
                                disabled={!metodo || salvandoPagamento}
                                className="w-full py-3 rounded-xl bg-[#e9463c] text-white font-bold hover:bg-[#d42e24] disabled:opacity-50"
                            >
                                {salvandoPagamento ? 'Registrando…' : `Confirmar ${moeda(pagando.totalEstimado)}`}
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
