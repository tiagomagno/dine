'use client';

import { api } from '@/services/api';

import { MetricCard } from '@/components/ui/MetricCard';
import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
    Receipt,
    ShoppingBag,
    UtensilsCrossed,
    Coffee,
    BarChart3,
    ArrowRight,
    RefreshCw,
    Star,
} from 'lucide-react';
import toast from 'react-hot-toast';

import { nomeMesa } from '@/lib/mesa';
type Periodo = 'hoje' | 'mes' | 'ano';

const PERIODOS: { value: Periodo; label: string }[] = [
    { value: 'hoje', label: 'Hoje' },
    { value: 'mes', label: 'Este mês' },
    { value: 'ano', label: 'Este ano' },
];

function saudacao(): string {
    const hora = new Date().getHours();
    if (hora < 12) return 'Bom dia';
    if (hora < 18) return 'Boa tarde';
    return 'Boa noite';
}

interface DashboardStats {
    receitaTotal: number;
    totalPedidos: number;
    salao: number;
    paraLevar: number;
    ticketMedio: number;
    comandasAtivas: number;
    produtosEmAlta: Array<{ nome: string; pedidos: number }>;
    estoqueEsgotado: Array<{ nome: string; disponivelEm: string }>;
    avaliacoes?: {
        total: number;
        mediaAtendimento: number;
        mediaComida: number;
    };
}

interface PedidoRecente {
    id: string;
    numeroPedido: number;
    status: string;
    total: number;
    createdAt: string;
    itens: Array<{ id: string; quantidade: number }>;
    comanda: {
        codigo: string;
        nomeCliente: string;
        tipoComanda: string;
        mesaRelacao?: { numero: string } | null;
    };
}

const STATUS_LABEL: Record<string, { label: string; classes: string }> = {
    recebido: { label: 'Novo', classes: 'bg-amber-100 text-amber-700' },
    aguardando_pagamento: { label: 'Ag. pagamento', classes: 'bg-amber-100 text-amber-700' },
    pago: { label: 'Novo', classes: 'bg-amber-100 text-amber-700' },
    confirmado: { label: 'Confirmado', classes: 'bg-blue-100 text-blue-700' },
    em_preparo: { label: 'Em preparo', classes: 'bg-blue-100 text-blue-700' },
    pronto: { label: 'Pronto', classes: 'bg-green-100 text-green-700' },
    saiu_para_entrega: { label: 'Em entrega', classes: 'bg-teal-100 text-teal-700' },
    entregue: { label: 'Entregue', classes: 'bg-gray-100 text-gray-600' },
    cancelado: { label: 'Cancelado', classes: 'bg-red-100 text-red-600' },
    recusado: { label: 'Recusado', classes: 'bg-red-100 text-red-600' },
};

function tempoRelativo(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'agora mesmo';
    if (mins < 60) return `há ${mins} min`;
    const horas = Math.floor(mins / 60);
    if (horas < 24) return `há ${horas}h`;
    return new Date(iso).toLocaleDateString('pt-BR');
}

export default function AdminDashboardPage() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [evolucao, setEvolucao] = useState<Array<{ data: string; receita: number }>>([]);
    const [pedidosRecentes, setPedidosRecentes] = useState<PedidoRecente[]>([]);
    const [loading, setLoading] = useState(true);
    const [nomeGestor, setNomeGestor] = useState('');
    const [periodo, setPeriodo] = useState<Periodo>('hoje');
    const [verAvaliacoes, setVerAvaliacoes] = useState(false);

    useEffect(() => {
        carregarDashboard(periodo);
        const interval = setInterval(() => carregarDashboard(periodo, true), 60000);
        return () => clearInterval(interval);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [periodo]);

    // Atualização automática (a cada 60s) falhando não deve encher a tela de
    // alertas: avisa só quando o usuário pediu (carga inicial/botão) ou na
    // primeira falha seguida.
    const falhouAntesRef = useRef(false);

    const carregarDashboard = async (periodoAtual: Periodo, automatico = false) => {
        try {
            const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
            const token = localStorage.getItem('token');

            const [statsData, analyticsData, pedidosData, meRes] = await Promise.all([
                api.get<DashboardStats>(`/gestor/dashboard?periodo=${periodoAtual}`),
                api.get<{ evolucaoDiaria: Array<{ data: string; receita: number }> }>('/gestor/analytics'),
                api.get<PedidoRecente[]>('/gestor/pedidos?limit=6'),
                fetch(`${apiUrl}/api/auth/me`, { headers: { Authorization: `Bearer ${token}` } }),
            ]);

            setStats(statsData);
            setEvolucao(analyticsData.evolucaoDiaria || []);
            setPedidosRecentes(pedidosData);

            if (meRes.ok) {
                const me = await meRes.json();
                if (me?.nome) setNomeGestor(me.nome.split(' ')[0]);
            }
            falhouAntesRef.current = false;
        } catch (error) {
            console.error('Erro ao carregar dashboard:', error);
            if (!automatico || !falhouAntesRef.current) {
                toast.error('Não foi possível atualizar o dashboard. Tente novamente em instantes.', { id: 'erro-dashboard' });
            }
            falhouAntesRef.current = true;
        } finally {
            setLoading(false);
        }
    };

    const maxReceita = Math.max(...evolucao.map(e => e.receita), 1);
    const totalSemana = evolucao.reduce((s, e) => s + e.receita, 0);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div className="flex items-center gap-5 min-w-0">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">{saudacao()}{nomeGestor ? `, ${nomeGestor}` : ''}.</h1>
                        <p className="text-gray-500 text-sm mt-0.5">
                            {new Date().toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'short', year: 'numeric' })}
                        </p>
                    </div>
                    {/* Avaliação dos clientes: ao lado do título, com divisor vertical */}
                    <span className="hidden sm:block w-px self-stretch bg-gray-200" />
                    <div className="hidden sm:block leading-tight">
                        <p className="text-xs font-medium text-gray-500">Avaliação dos clientes</p>
                        {stats?.avaliacoes && stats.avaliacoes.total > 0 ? (
                            <div className="flex items-center gap-2 mt-0.5">
                                <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                <span className="text-lg font-bold text-gray-900">
                                    {((stats.avaliacoes.mediaAtendimento + stats.avaliacoes.mediaComida) / 2).toFixed(1).replace('.', ',')}
                                </span>
                                <span className="text-xs text-gray-500">({stats.avaliacoes.total})</span>
                                <button onClick={() => setVerAvaliacoes(true)} className="text-xs font-semibold text-[#e9463c] hover:underline">
                                    Ver todas
                                </button>
                            </div>
                        ) : (
                            <p className="text-sm text-gray-400 mt-0.5">Ainda sem avaliações</p>
                        )}
                    </div>
                </div>
                <button
                    onClick={() => carregarDashboard(periodo)}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium"
                >
                    <RefreshCw className="w-4 h-4" />
                    Atualizar
                </button>
            </div>

            {/* Filtro de período do faturamento */}
            <div className="flex items-center gap-2">
                {PERIODOS.map((p) => (
                    <button
                        key={p.value}
                        onClick={() => setPeriodo(p.value)}
                        className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${periodo === p.value
                            ? 'bg-[#e9463c] text-white'
                            : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                            }`}
                    >
                        {p.label}
                    </button>
                ))}
            </div>

            {/* KPIs */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <MetricCard
                    title="Receita Total"
                    value={loading ? 0 : (stats?.receitaTotal ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    icon="bar_chart"
                    subtitle={PERIODOS.find((p) => p.value === periodo)?.label}
                    color="orange"
                    loading={loading}
                />
                <MetricCard
                    title="Comandas Ativas"
                    value={loading ? 0 : (stats?.comandasAtivas ?? 0)}
                    icon="receipt_long"
                    subtitle="Em tempo real"
                    color="blue"
                    loading={loading}
                />
                <MetricCard
                    title="Total de Pedidos"
                    value={loading ? 0 : (stats?.totalPedidos ?? 0)}
                    icon="shopping_bag"
                    subtitle={PERIODOS.find((p) => p.value === periodo)?.label}
                    color="green"
                    loading={loading}
                />
                <MetricCard
                    title="Ticket Médio"
                    value={loading ? 0 : (stats?.ticketMedio ?? 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    icon="receipt"
                    subtitle={PERIODOS.find((p) => p.value === periodo)?.label}
                    color="purple"
                    loading={loading}
                />
            </div>

            {/* Gráficos - linha única */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between mb-1">
                        <h3 className="font-semibold text-gray-900">Faturamento — últimos 7 dias</h3>
                    </div>
                    <p className="text-xs text-gray-400 mb-4">Total: R$ {totalSemana.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}</p>
                    {loading ? (
                        <div className="h-48 bg-gray-50 rounded-lg animate-pulse" />
                    ) : totalSemana === 0 ? (
                        <div className="h-48 bg-gray-50 rounded-lg flex items-center justify-center text-gray-400 text-sm">
                            Sem vendas nos últimos 7 dias
                        </div>
                    ) : (
                        <div className="h-48 flex items-end justify-between gap-2">
                            {evolucao.map((dia, i) => {
                                const altura = Math.max((dia.receita / maxReceita) * 100, 3);
                                const ehHoje = i === evolucao.length - 1;
                                return (
                                    <div key={dia.data} className="flex-1 flex flex-col items-center gap-1.5 group">
                                        <span className="text-[10px] text-gray-400 opacity-0 group-hover:opacity-100 transition-opacity tabular-nums">
                                            R$ {dia.receita.toFixed(0)}
                                        </span>
                                        <div className="w-full h-36 flex items-end">
                                            <div
                                                className={`w-full rounded-t-md transition-all ${ehHoje ? 'bg-[#e9463c]' : 'bg-orange-200'}`}
                                                style={{ height: `${altura}%` }}
                                            />
                                        </div>
                                        <span className={`text-[10px] font-medium ${ehHoje ? 'text-[#e9463c]' : 'text-gray-400'}`}>{dia.data}</span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>

                {/* Pedidos recentes */}
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between mb-4">
                        <div>
                            <h3 className="font-semibold text-gray-900">Pedidos recentes</h3>
                            <p className="text-[10px] text-green-600 font-semibold uppercase tracking-wide flex items-center gap-1 mt-0.5">
                                <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Tempo real
                            </p>
                        </div>
                    </div>
                    {loading ? (
                        <div className="space-y-3">
                            {[1, 2, 3].map(i => <div key={i} className="h-12 bg-gray-50 rounded-lg animate-pulse" />)}
                        </div>
                    ) : pedidosRecentes.length === 0 ? (
                        <p className="text-sm text-gray-400 text-center py-8">Nenhum pedido ainda</p>
                    ) : (
                        <ul className="space-y-1 max-h-48 overflow-y-auto">
                            {pedidosRecentes.map(pedido => {
                                const st = STATUS_LABEL[pedido.status] || { label: pedido.status, classes: 'bg-gray-100 text-gray-600' };
                                const totalItens = pedido.itens.reduce((s, i) => s + i.quantidade, 0);
                                const nomeExibicao = pedido.comanda.mesaRelacao?.numero
                                    ? `${nomeMesa(pedido.comanda.mesaRelacao.numero)}`
                                    : pedido.comanda.nomeCliente;
                                return (
                                    <li key={pedido.id} className="flex items-center justify-between py-2.5 border-b border-gray-50 last:border-0">
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <span className="font-medium text-gray-900 text-sm">#{pedido.numeroPedido} · {nomeExibicao}</span>
                                                <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded-full shrink-0 ${st.classes}`}>{st.label}</span>
                                            </div>
                                            <p className="text-xs text-gray-400">{totalItens} {totalItens === 1 ? 'item' : 'itens'} · {tempoRelativo(pedido.createdAt)}</p>
                                        </div>
                                        <span className="text-sm font-semibold text-gray-900 shrink-0 ml-3">R$ {Number(pedido.total).toFixed(2)}</span>
                                    </li>
                                );
                            })}
                        </ul>
                    )}
                </div>
            </div>

            {/* Produtos em Alta + Estoque Esgotado */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-gray-900">Produtos em Alta</h3>
                        <Link
                            href="/admin/produtos"
                            className="text-[#e9463c] hover:text-[#d42e24] text-sm font-medium inline-flex items-center gap-1"
                        >
                            Ver todos
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="space-y-3">{[1, 2, 3].map(i => <div key={i} className="h-10 bg-gray-50 rounded-lg animate-pulse" />)}</div>
                    ) : stats?.produtosEmAlta.length ? (
                        <ul className="space-y-3">
                            {stats.produtosEmAlta.map((item, i) => (
                                <li key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-gray-200 flex items-center justify-center">
                                            <UtensilsCrossed className="w-5 h-5 text-gray-500" />
                                        </div>
                                        <span className="font-medium text-gray-900">{item.nome}</span>
                                    </div>
                                    <span className="text-gray-500 text-sm">Pedidos: {item.pedidos}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-gray-400 text-center py-8">Nenhum pedido hoje ainda</p>
                    )}
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-5">
                    <div className="flex items-center justify-between mb-4">
                        <h3 className="font-semibold text-gray-900">Estoque Esgotado</h3>
                        <Link
                            href="/admin/produtos"
                            className="text-[#e9463c] hover:text-[#d42e24] text-sm font-medium inline-flex items-center gap-1"
                        >
                            Ver todos
                            <ArrowRight className="w-4 h-4" />
                        </Link>
                    </div>
                    {loading ? (
                        <div className="space-y-3">{[1, 2].map(i => <div key={i} className="h-10 bg-gray-50 rounded-lg animate-pulse" />)}</div>
                    ) : stats?.estoqueEsgotado.length ? (
                        <ul className="space-y-3">
                            {stats.estoqueEsgotado.map((item, i) => (
                                <li key={i} className="flex items-center justify-between py-2 border-b border-gray-50 last:border-0">
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-full bg-gray-100 flex items-center justify-center">
                                            <Coffee className="w-5 h-5 text-gray-400" />
                                        </div>
                                        <span className="font-medium text-gray-700">{item.nome}</span>
                                    </div>
                                    <span className="text-gray-500 text-sm">{item.disponivelEm}</span>
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="text-sm text-gray-400 text-center py-8">Nenhum produto esgotado</p>
                    )}
                </div>
            </div>
            {verAvaliacoes && <ModalAvaliacoes onFechar={() => setVerAvaliacoes(false)} />}
        </div>
    );
}

interface AvaliacaoResumo {
    id: string;
    notaAtendimento: number;
    notaComida: number;
    comentario?: string | null;
    createdAt: string;
    comanda?: { codigo: string; mesaRelacao?: { numero: string } | null } | null;
}

/** Todas as avaliações (modal da Visão geral). */
function ModalAvaliacoes({ onFechar }: { onFechar: () => void }) {
    const [lista, setLista] = useState<AvaliacaoResumo[] | null>(null);
    useEffect(() => {
        api.get<AvaliacaoResumo[]>('/gestor/dashboard/avaliacoes').then(setLista).catch(() => setLista([]));
    }, []);
    const estrelas = (n: number) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));
    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4" onClick={onFechar}>
            <div className="bg-white rounded-2xl w-full max-w-lg max-h-[80vh] flex flex-col shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-bold text-lg text-gray-900">Avaliações dos clientes</h2>
                    <button onClick={onFechar} aria-label="Fechar" className="p-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-500">✕</button>
                </div>
                <div className="overflow-y-auto p-5 space-y-3">
                    {lista === null && <p className="text-sm text-gray-400 text-center py-6">Carregando…</p>}
                    {lista?.length === 0 && <p className="text-sm text-gray-400 text-center py-6">Nenhuma avaliação ainda.</p>}
                    {lista?.map(a => (
                        <div key={a.id} className="rounded-xl border border-gray-100 p-3">
                            <div className="flex items-center justify-between text-xs text-gray-500">
                                <span>{a.comanda?.mesaRelacao?.numero ? `${nomeMesa(a.comanda.mesaRelacao.numero)}` : `Comanda ${a.comanda?.codigo ?? ''}`}</span>
                                <span>{new Date(a.createdAt).toLocaleDateString('pt-BR')}</span>
                            </div>
                            <div className="mt-1.5 grid grid-cols-2 gap-2 text-sm">
                                <span className="text-gray-600">Atendimento <span className="text-yellow-500">{estrelas(a.notaAtendimento)}</span></span>
                                <span className="text-gray-600">Comida <span className="text-yellow-500">{estrelas(a.notaComida)}</span></span>
                            </div>
                            {a.comentario && <p className="mt-2 text-sm text-gray-700 italic">&quot;{a.comentario}&quot;</p>}
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
}
