'use client';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import { config } from "@/lib/config";

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChefHat, Clock, RefreshCw, Flame } from 'lucide-react';
import toast from 'react-hot-toast';

// SLA da cozinha em segundos
const SLA_ATENCAO = 10 * 60;  // 10min → amarelo
const SLA_URGENTE = 15 * 60;  // 15min → vermelho

interface PedidoItem {
    id: string;
    quantidade: number;
    produto: { nome: string };
    observacoes?: string;
}

interface Pedido {
    id: string;
    numeroPedido: number;
    status: string;
    comanda: {
        codigo: string;
        nomeCliente: string;
        mesaRelacao?: { numero: string };
    };
    itens: PedidoItem[];
    createdAt: string;
    emPreparoAt?: string;
}

interface KanbanData {
    novos: Pedido[];
    emPreparo: Pedido[];
    prontos: Pedido[];
}

function formatTempo(segundos: number): string {
    if (segundos < 60) return `${segundos}s`;
    const m = Math.floor(segundos / 60);
    const s = segundos % 60;
    return s > 0 ? `${m}min ${s}s` : `${m}min`;
}

function getSlaInfo(segundos: number) {
    if (segundos >= SLA_URGENTE) return {
        cor: 'border-red-500',
        bg: 'bg-red-50',
        badgeBg: 'bg-red-100',
        badgeText: 'text-red-700',
        timerBg: 'bg-red-100',
        timerText: 'text-red-700',
        progresso: Math.min(segundos / SLA_URGENTE, 2),
        barCor: 'bg-red-500',
        urgente: true,
    };
    if (segundos >= SLA_ATENCAO) return {
        cor: 'border-amber-400',
        bg: 'bg-amber-50',
        badgeBg: 'bg-amber-100',
        badgeText: 'text-amber-700',
        timerBg: 'bg-amber-100',
        timerText: 'text-amber-700',
        progresso: segundos / SLA_URGENTE,
        barCor: 'bg-amber-400',
        urgente: false,
    };
    return {
        cor: 'border-green-500',
        bg: 'bg-white',
        badgeBg: 'bg-green-100',
        badgeText: 'text-green-700',
        timerBg: 'bg-gray-100',
        timerText: 'text-gray-700',
        progresso: segundos / SLA_URGENTE,
        barCor: 'bg-green-500',
        urgente: false,
    };
}

export default function CozinhaPage() {
    const router = useRouter();
    const [pedidos, setPedidos] = useState<KanbanData>({ novos: [], emPreparo: [], prontos: [] });
    const [loading, setLoading] = useState(true);
    const [now, setNow] = useState(() => new Date());

    // Tick por segundo para o timer ao vivo
    useEffect(() => {
        const tick = setInterval(() => setNow(new Date()), 1000);
        return () => clearInterval(tick);
    }, []);

    const carregarPedidos = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }

            const response = await fetch(`${config.apiUrl}/cozinha/pedidos?destino=COZINHA`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });

            if (response.ok) {
                const data: KanbanData = await response.json();
                setPedidos(data);
            } else if (response.status === 401) {
                toast.error('Sessão expirada. Faça login novamente.');
                router.push('/auth/login');
            }
        } catch {
            toast.error('Erro ao carregar pedidos');
        } finally {
            setLoading(false);
        }
    }, [router]);

    useEffect(() => {
        carregarPedidos();
        const interval = setInterval(carregarPedidos, 10000);
        return () => clearInterval(interval);
    }, [carregarPedidos]);

    const MENSAGEM_STATUS: Record<string, string> = {
        confirmado: 'Pedido aceito!',
        em_preparo: 'Preparo iniciado!',
        pronto: 'Pedido pronto!',
        entregue: 'Pedido entregue!',
        recusado: 'Pedido recusado',
    };

    const atualizarStatus = async (pedidoId: string, novoStatus: string) => {
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${config.apiUrl}/cozinha/pedidos/${pedidoId}/status`, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: novoStatus }),
            });
            if (response.ok) {
                toast.success(MENSAGEM_STATUS[novoStatus] || 'Pedido atualizado!');
                carregarPedidos();
            } else {
                const data = await response.json();
                toast.error(data.error || 'Erro ao atualizar pedido');
            }
        } catch {
            toast.error('Erro ao atualizar pedido');
        }
    };

    const getSegundosDecorridos = (dataInicio: string) =>
        Math.floor((now.getTime() - new Date(dataInicio).getTime()) / 1000);

    // Tempo médio real dos pedidos em preparo
    const tempoMedioSegundos = (() => {
        const emPreparo = pedidos.emPreparo.filter(p => p.emPreparoAt);
        if (emPreparo.length === 0) return null;
        const total = emPreparo.reduce((sum, p) => sum + getSegundosDecorridos(p.emPreparoAt!), 0);
        return Math.floor(total / emPreparo.length);
    })();

    const ACAO_POR_STATUS: Record<string, { proximoStatus: string; label: string; cor: string }> = {
        recebido:   { proximoStatus: 'confirmado', label: '✅ Aceitar Pedido',      cor: 'bg-blue-500 hover:bg-blue-600' },
        pago:       { proximoStatus: 'confirmado', label: '✅ Aceitar Pedido',      cor: 'bg-blue-500 hover:bg-blue-600' },
        confirmado: { proximoStatus: 'em_preparo', label: '🔥 Iniciar Preparo',     cor: 'bg-yellow-500 hover:bg-yellow-600' },
        em_preparo: { proximoStatus: 'pronto',      label: '✅ Marcar como Pronto', cor: 'bg-green-500 hover:bg-green-600' },
    };
    const PODE_RECUSAR = ['recebido', 'pago', 'confirmado'];

    const PedidoCard = ({ pedido }: { pedido: Pedido }) => {
        const acao = ACAO_POR_STATUS[pedido.status];
        const referencia = pedido.emPreparoAt || pedido.createdAt;
        const segundos = getSegundosDecorridos(referencia);
        const sla = getSlaInfo(segundos);
        const pct = Math.min(sla.progresso * 100, 100);

        return (
            <div className={`rounded-xl shadow-lg p-5 mb-4 border-l-[6px] transition-all hover:shadow-xl ${sla.cor} ${sla.bg}`}>
                {/* Header */}
                <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                        <span className="font-bold text-xl text-gray-900">
                            {pedido.comanda.mesaRelacao?.numero
                                ? `Mesa ${pedido.comanda.mesaRelacao.numero}`
                                : `#${pedido.comanda.codigo.slice(0, 6)}`}
                        </span>
                        {sla.urgente && (
                            <div className="flex items-center gap-1 bg-red-100 px-2 py-1 rounded-full">
                                <Flame className="w-4 h-4 text-red-600 animate-pulse" />
                                <span className="text-xs font-bold text-red-700">URGENTE</span>
                            </div>
                        )}
                    </div>
                    <div className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg ${sla.timerBg}`}>
                        <Clock className={`w-4 h-4 ${sla.timerText}`} />
                        <span className={`text-base font-bold tabular-nums ${sla.timerText}`}>
                            {formatTempo(segundos)}
                        </span>
                    </div>
                </div>

                {/* Barra de progresso SLA */}
                <div className="w-full bg-gray-200 rounded-full h-1.5 mb-3 overflow-hidden">
                    <div
                        className={`h-1.5 rounded-full transition-all duration-1000 ${sla.barCor} ${sla.urgente ? 'animate-pulse' : ''}`}
                        style={{ width: `${pct}%` }}
                    />
                </div>

                {/* Itens */}
                <div className="space-y-2 mb-4">
                    {pedido.itens.map((item) => (
                        <div key={item.id} className="bg-gray-50 rounded-lg p-3">
                            <div className="flex items-center gap-3">
                                <span className="bg-blue-600 text-white px-3 py-1 rounded-full text-base font-bold min-w-[46px] text-center">
                                    {item.quantidade}x
                                </span>
                                <span className="font-semibold text-base text-gray-900">{item.produto.nome}</span>
                            </div>
                            {item.observacoes && (
                                <div className="mt-2 ml-14 bg-yellow-100 border-l-4 border-yellow-500 p-2 rounded">
                                    <p className="text-sm font-semibold text-yellow-900">⚠️ {item.observacoes}</p>
                                </div>
                            )}
                        </div>
                    ))}
                </div>

                {/* Ação */}
                <div className="flex gap-2">
                    {acao && (
                        <button
                            onClick={() => atualizarStatus(pedido.id, acao.proximoStatus)}
                            className={`flex-1 py-3 px-6 rounded-xl font-bold text-base text-white transition-all active:scale-95 shadow-md hover:shadow-lg ${acao.cor}`}
                        >
                            {acao.label}
                        </button>
                    )}
                    {pedido.status === 'pronto' && (
                        <button
                            onClick={() => atualizarStatus(pedido.id, 'entregue')}
                            className="flex-1 py-3 px-6 rounded-xl font-bold text-base text-white transition-all active:scale-95 shadow-md hover:shadow-lg bg-blue-500 hover:bg-blue-600"
                        >
                            📦 Entregar
                        </button>
                    )}
                    {PODE_RECUSAR.includes(pedido.status) && (
                        <button
                            onClick={() => { if (confirm('Recusar este pedido?')) atualizarStatus(pedido.id, 'recusado'); }}
                            className="py-3 px-4 rounded-xl font-bold text-sm text-red-600 border-2 border-red-200 hover:bg-red-50 transition-all active:scale-95"
                        >
                            Recusar
                        </button>
                    )}
                </div>
            </div>
        );
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="text-center">
                    <LoadingSpinner size="lg" />
                    <p className="text-gray-600">Carregando pedidos...</p>
                </div>
            </div>
        );
    }

    const total = pedidos.novos.length + pedidos.emPreparo.length + pedidos.prontos.length;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <ChefHat className="w-7 h-7 text-orange-500" />
                        Painel da Cozinha
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">
                        Dine · {new Date().toLocaleDateString('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' })}
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                    {pedidos.novos.some(p => getSegundosDecorridos(p.createdAt) > SLA_URGENTE) && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-50 text-red-700 text-sm font-medium animate-pulse">
                            <Flame className="w-4 h-4" /> Modo Rush
                        </span>
                    )}
                    {tempoMedioSegundos !== null && (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium tabular-nums">
                            <Clock className="w-4 h-4" />
                            Média: {formatTempo(tempoMedioSegundos)}
                        </span>
                    )}
                    <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-gray-100 text-gray-700 text-sm font-medium">
                        {total} pedido{total !== 1 ? 's' : ''}
                    </span>
                    <button
                        onClick={carregarPedidos}
                        className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Atualizar
                    </button>
                </div>
            </div>

            {/* Legenda SLA */}
            <div className="flex items-center gap-4 text-xs text-gray-500">
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-green-500 inline-block" /> Até 10min</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-amber-400 inline-block" /> 10–15min</span>
                <span className="flex items-center gap-1"><span className="w-2.5 h-2.5 rounded-full bg-red-500 inline-block" /> Acima de 15min</span>
            </div>

            {/* Kanban */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-red-50/50">
                        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-red-500" /> Aguardando
                        </h2>
                        <span className="bg-red-100 text-red-700 px-2.5 py-0.5 rounded-full text-sm font-medium">{pedidos.novos.length}</span>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto space-y-4 min-h-[200px]">
                        {pedidos.novos.length === 0
                            ? <p className="text-center text-gray-400 py-8 text-sm">Nenhum pedido aguardando</p>
                            : pedidos.novos.map(p => <PedidoCard key={p.id} pedido={p} />)
                        }
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-amber-50/50">
                        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-amber-500" /> Em Preparo
                        </h2>
                        <span className="bg-amber-100 text-amber-800 px-2.5 py-0.5 rounded-full text-sm font-medium">{pedidos.emPreparo.length}</span>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto space-y-4 min-h-[200px]">
                        {pedidos.emPreparo.length === 0
                            ? <p className="text-center text-gray-400 py-8 text-sm">Nenhum pedido em preparo</p>
                            : pedidos.emPreparo.map(p => <PedidoCard key={p.id} pedido={p} />)
                        }
                    </div>
                </div>

                <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-green-50/50">
                        <h2 className="font-semibold text-gray-900 flex items-center gap-2">
                            <span className="w-2 h-2 rounded-full bg-green-500" /> Pronto
                        </h2>
                        <span className="bg-green-100 text-green-700 px-2.5 py-0.5 rounded-full text-sm font-medium">{pedidos.prontos.length}</span>
                    </div>
                    <div className="p-4 flex-1 overflow-y-auto space-y-4 min-h-[200px]">
                        {pedidos.prontos.length === 0
                            ? <p className="text-center text-gray-400 py-8 text-sm">Nenhum pedido pronto</p>
                            : pedidos.prontos.map(p => <PedidoCard key={p.id} pedido={p} />)
                        }
                    </div>
                </div>
            </div>
        </div>
    );
}
