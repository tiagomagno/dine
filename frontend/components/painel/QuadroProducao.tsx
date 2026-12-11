'use client';

/**
 * Quadro de produção (Bar, Cozinha, Sobremesas) — mesmo visual compacto da
 * tela Pedidos. A área aceita (já inicia o preparo) e marca pronto; quem
 * entrega é o garçom.
 */
import { useState, useEffect, useCallback, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Clock, Flame } from 'lucide-react';
import toast from 'react-hot-toast';
import { config } from '@/lib/config';
import { LoadingSpinner } from '@/components/ui/LoadingSpinner';
import DisponibilidadeItens from '@/components/painel/DisponibilidadeItens';

import { nomeMesa } from '@/lib/mesa';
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
    comanda: { codigo: string; nomeCliente: string; mesaRelacao?: { numero: string } };
    itens: PedidoItem[];
    createdAt: string;
    emPreparoAt?: string;
    prontoAt?: string;
}

interface KanbanData {
    novos: Pedido[];
    emPreparo: Pedido[];
    prontos: Pedido[];
}

interface Props {
    titulo: string;
    icone: ReactNode;
    /** Valor do filtro ?destino= da API (BAR, COZINHA, SOBREMESAS) */
    destino: string;
    /** Minutos até ficar amarelo / vermelho */
    slaAtencaoMin: number;
    slaUrgenteMin: number;
}

const ACAO_POR_STATUS: Record<string, { proximoStatus: string; label: string; cor: string }> = {
    recebido:   { proximoStatus: 'em_preparo', label: 'Aceitar e iniciar preparo', cor: 'bg-[#e9463c] hover:bg-[#d42e24]' },
    pago:       { proximoStatus: 'em_preparo', label: 'Aceitar e iniciar preparo', cor: 'bg-[#e9463c] hover:bg-[#d42e24]' },
    confirmado: { proximoStatus: 'em_preparo', label: 'Iniciar preparo',           cor: 'bg-[#e9463c] hover:bg-[#d42e24]' },
    em_preparo: { proximoStatus: 'pronto',     label: 'Marcar como pronto',        cor: 'bg-green-600 hover:bg-green-700' },
};
const PODE_RECUSAR = ['recebido', 'pago', 'confirmado'];

const MENSAGEM_STATUS: Record<string, string> = {
    em_preparo: 'Preparo iniciado',
    pronto: 'Pronto! O garçom já vê na tela dele',
    recusado: 'Pedido recusado',
};

function formatTempo(segundos: number): string {
    if (segundos < 60) return `${segundos}s`;
    const m = Math.floor(segundos / 60);
    if (m < 60) return `${m}min`;
    return `${Math.floor(m / 60)}h${m % 60}min`;
}

export function QuadroProducao({ titulo, icone, destino, slaAtencaoMin, slaUrgenteMin }: Props) {
    const router = useRouter();
    const [pedidos, setPedidos] = useState<KanbanData>({ novos: [], emPreparo: [], prontos: [] });
    const [loading, setLoading] = useState(true);
    const [salvando, setSalvando] = useState<string | null>(null);
    const [now, setNow] = useState(() => Date.now());
    const [itensAbertos, setItensAbertos] = useState(false);
    const fecharItens = useCallback(() => setItensAbertos(false), []);

    const slaAtencao = slaAtencaoMin * 60;
    const slaUrgente = slaUrgenteMin * 60;

    // Relógio para os timers
    useEffect(() => {
        const tick = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(tick);
    }, []);

    const carregarPedidos = useCallback(async (silencioso = false) => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const response = await fetch(`${config.apiUrl}/cozinha/pedidos?destino=${destino}`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (response.ok) {
                setPedidos(await response.json());
            } else if (response.status === 401) {
                toast.error('Sessão expirada. Faça login novamente.');
                router.push('/auth/login');
            }
        } catch {
            if (!silencioso) toast.error('Erro ao carregar pedidos');
        } finally {
            setLoading(false);
        }
    }, [router, destino]);

    // Atualiza sozinho: a cada 5s e ao voltar para a aba
    useEffect(() => {
        carregarPedidos();
        const poll = setInterval(() => { if (!document.hidden) carregarPedidos(true); }, 5000);
        const aoVoltar = () => { if (!document.hidden) carregarPedidos(true); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => { clearInterval(poll); document.removeEventListener('visibilitychange', aoVoltar); };
    }, [carregarPedidos]);

    const atualizarStatus = async (pedidoId: string, novoStatus: string) => {
        setSalvando(pedidoId);
        try {
            const token = localStorage.getItem('token');
            const response = await fetch(`${config.apiUrl}/cozinha/pedidos/${pedidoId}/status`, {
                method: 'PUT',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: novoStatus }),
            });
            if (response.ok) {
                toast.success(MENSAGEM_STATUS[novoStatus] || 'Pedido atualizado');
                await carregarPedidos(true);
            } else {
                const data = await response.json().catch(() => ({}));
                toast.error(data.error?.message || data.error || 'Erro ao atualizar pedido');
            }
        } catch {
            toast.error('Erro ao atualizar pedido');
        } finally {
            setSalvando(null);
        }
    };

    const segundosDesde = (iso: string) => Math.max(0, Math.floor((now - new Date(iso).getTime()) / 1000));

    const tempoMedio = (() => {
        const lista = pedidos.emPreparo.filter(p => p.emPreparoAt);
        if (lista.length === 0) return null;
        return Math.floor(lista.reduce((s, p) => s + segundosDesde(p.emPreparoAt!), 0) / lista.length);
    })();

    const PedidoCard = ({ pedido }: { pedido: Pedido }) => {
        const acao = ACAO_POR_STATUS[pedido.status];
        const pronto = pedido.status === 'pronto';
        // Tempo na etapa atual
        const desde = pronto ? (pedido.prontoAt ?? pedido.createdAt) : (pedido.emPreparoAt ?? pedido.createdAt);
        const segundos = segundosDesde(desde);
        const urgente = !pronto && segundos >= slaUrgente;
        const atencao = !pronto && !urgente && segundos >= slaAtencao;
        const corTempo = urgente ? 'text-red-600' : atencao ? 'text-amber-600' : 'text-gray-500';
        const borda = urgente ? 'border-l-red-500' : atencao ? 'border-l-amber-400' : pronto ? 'border-l-green-500' : 'border-l-gray-200';
        // Mesa + quem pediu (cada pessoa da mesa tem a sua comanda)
        const mesa = pedido.comanda.mesaRelacao?.numero ? nomeMesa(pedido.comanda.mesaRelacao.numero) : '';
        const nome = [mesa, pedido.comanda.nomeCliente].filter(Boolean).join(' · ');

        return (
            <div className={`border border-gray-100 border-l-4 ${borda} rounded-lg p-3 bg-gray-50/50`}>
                <div className="flex items-center justify-between mb-1.5">
                    <span className="font-semibold text-gray-900 text-sm truncate">#{pedido.numeroPedido} · {nome}</span>
                    <span className={`flex items-center gap-1 text-[11px] font-bold tabular-nums shrink-0 ${corTempo}`}>
                        {urgente ? <Flame className="w-3 h-3 animate-pulse" /> : <Clock className="w-3 h-3" />}
                        {formatTempo(segundos)}
                    </span>
                </div>

                <ul className="space-y-0.5 mb-2.5">
                    {pedido.itens.map(item => (
                        <li key={item.id} className="text-sm text-gray-800 leading-snug">
                            <span className="font-bold tabular-nums">{item.quantidade}x</span> {item.produto.nome}
                            {item.observacoes && (
                                <span className="block text-xs font-medium text-amber-700 bg-amber-50 rounded px-1.5 py-0.5 mt-0.5">⚠️ {item.observacoes}</span>
                            )}
                        </li>
                    ))}
                </ul>

                {pronto ? (
                    <p className="text-center text-xs font-semibold text-green-700 bg-green-50 rounded-lg py-1.5">Aguardando garçom</p>
                ) : (
                    <div className="flex gap-1.5">
                        {acao && (
                            <button
                                onClick={() => atualizarStatus(pedido.id, acao.proximoStatus)}
                                disabled={salvando === pedido.id}
                                className={`flex-1 py-2 rounded-lg text-white text-xs font-bold transition-colors active:scale-[0.98] disabled:opacity-60 ${acao.cor}`}
                            >
                                {salvando === pedido.id ? 'Salvando…' : acao.label}
                            </button>
                        )}
                        {PODE_RECUSAR.includes(pedido.status) && (
                            <button
                                onClick={() => { if (confirm('Recusar este pedido?')) atualizarStatus(pedido.id, 'recusado'); }}
                                disabled={salvando === pedido.id}
                                className="px-3 py-2 rounded-lg text-xs font-semibold text-red-600 border border-red-200 hover:bg-red-50 disabled:opacity-60"
                            >
                                Recusar
                            </button>
                        )}
                    </div>
                )}
            </div>
        );
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <LoadingSpinner size="lg" label="Carregando pedidos..." />
            </div>
        );
    }

    const colunas = [
        { titulo: 'Novos', dica: 'Aceite para começar', lista: pedidos.novos, headerBg: 'bg-amber-50/50', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700', vazio: 'Nenhum pedido novo' },
        { titulo: 'Em preparo', dica: 'Marque pronto ao terminar', lista: pedidos.emPreparo, headerBg: 'bg-orange-50/50', dot: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700', vazio: 'Nada em preparo' },
        { titulo: 'Prontos', dica: 'O garçom leva à mesa', lista: pedidos.prontos, headerBg: 'bg-green-50/50', dot: 'bg-green-500', badge: 'bg-green-100 text-green-700', vazio: 'Nenhum pedido pronto' },
    ];
    const rush = pedidos.novos.some(p => segundosDesde(p.createdAt) > slaUrgente);

    return (
        <div className="space-y-6">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        {icone}
                        {titulo}
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">
                        Amarelo a partir de {slaAtencaoMin} min, vermelho a partir de {slaUrgenteMin} min.
                    </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-xs text-gray-500">
                    {rush && (
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-red-50 text-red-700 font-semibold animate-pulse">
                            <Flame className="w-3.5 h-3.5" /> Modo rush
                        </span>
                    )}
                    {tempoMedio !== null && (
                        <span className="inline-flex items-center gap-1 tabular-nums">
                            <Clock className="w-3.5 h-3.5" /> Preparo médio {formatTempo(tempoMedio)}
                        </span>
                    )}
                    <span className="inline-flex items-center gap-2">
                        <span className="relative flex h-2 w-2">
                            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                            <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                        </span>
                        Ao vivo
                    </span>
                    <button
                        onClick={() => setItensAbertos(true)}
                        className="px-3 py-2 rounded-lg border border-gray-200 bg-white text-xs font-bold text-gray-700 hover:bg-gray-50"
                    >
                        Esgotar item
                    </button>
                </div>
            </div>

            {itensAbertos && <DisponibilidadeItens destino={destino} onFechar={fecharItens} />}

            <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-3 md:overflow-visible">
                {colunas.map(coluna => (
                    <div key={coluna.titulo} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col shrink-0 w-72 md:w-auto">
                        <div className={`flex items-center justify-between px-4 py-3 border-b border-gray-100 ${coluna.headerBg}`}>
                            <div>
                                <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
                                    <span className={`w-2 h-2 rounded-full ${coluna.dot}`} />
                                    {coluna.titulo}
                                </h2>
                                <p className="text-[11px] text-gray-500 mt-0.5 ml-4">{coluna.dica}</p>
                            </div>
                            <span className={`${coluna.badge} px-2.5 py-0.5 rounded-full text-sm font-medium`}>{coluna.lista.length}</span>
                        </div>
                        <div className="p-3 flex-1 overflow-y-auto space-y-3 min-h-[160px] max-h-[70vh]">
                            {coluna.lista.length === 0
                                ? <p className="text-center text-gray-400 py-8 text-sm">{coluna.vazio}</p>
                                : coluna.lista.map(p => <PedidoCard key={p.id} pedido={p} />)}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
