'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Clock, RefreshCw, X, Printer, Phone, MapPin, CreditCard, Check, Ban } from 'lucide-react';
import toast from 'react-hot-toast';

const API_URL = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');

interface Adicional { adicional: { nome: string; preco: number } }
interface ItemPedido {
    id: string;
    quantidade: number;
    precoUnitario: number;
    subtotal: number;
    observacoes?: string;
    produto: { nome: string };
    adicionais: Adicional[];
}
interface Pedido {
    id: string;
    numeroPedido: number;
    status: string;
    total: number;
    observacoes?: string;
    createdAt: string;
    agendadoPara?: string | null;
    confirmadoAt?: string | null;
    emPreparoAt?: string | null;
    prontoAt?: string | null;
    saiuParaEntregaAt?: string | null;
    entregueAt?: string | null;
    metodoPagamento?: string | null;
    itens: ItemPedido[];
    comanda: {
        codigo: string;
        nomeCliente: string;
        telefoneCliente: string;
        tipoComanda: string;
        modalidadeEntrega: string;
        taxaEntrega: number;
        desconto: number;
        mesaRelacao?: { numero: string } | null;
        enderecoEntrega?: { logradouro: string; numero: string; bairro: string; complemento?: string; referencia?: string; cidade: string } | null;
    };
}

const COLUNAS = [
    {
        titulo: 'Novos', statuses: ['recebido', 'pago', 'aguardando_pagamento'],
        headerBg: 'bg-amber-50/50', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700',
    },
    {
        titulo: 'Confirmados', statuses: ['confirmado'],
        headerBg: 'bg-blue-50/50', dot: 'bg-blue-500', badge: 'bg-blue-100 text-blue-700',
    },
    {
        titulo: 'Em Preparo', statuses: ['em_preparo', 'pronto'],
        headerBg: 'bg-orange-50/50', dot: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700',
    },
    {
        titulo: 'Em Entrega', statuses: ['saiu_para_entrega'],
        headerBg: 'bg-teal-50/50', dot: 'bg-teal-500', badge: 'bg-teal-100 text-teal-700',
    },
] as const;

const STATUS_TODOS = COLUNAS.flatMap(c => [...c.statuses]);

const STATUS_LABEL: Record<string, string> = {
    recebido: 'Novo', pago: 'Novo', aguardando_pagamento: 'Ag. pagamento',
    confirmado: 'Confirmado', em_preparo: 'Em preparo', pronto: 'Pronto',
    saiu_para_entrega: 'Em entrega', entregue: 'Entregue', cancelado: 'Cancelado', recusado: 'Recusado',
};

const PODE_RECUSAR = ['recebido', 'pago', 'confirmado'];

function proximaAcao(pedido: Pedido): { proximoStatus: string; label: string } | null {
    switch (pedido.status) {
        case 'recebido':
        case 'pago':
            return { proximoStatus: 'confirmado', label: 'Aceitar' };
        case 'confirmado':
            return { proximoStatus: 'em_preparo', label: 'Iniciar Preparo' };
        case 'em_preparo':
            return { proximoStatus: 'pronto', label: 'Marcar Pronto' };
        case 'pronto':
            return pedido.comanda.tipoComanda === 'delivery'
                ? { proximoStatus: 'saiu_para_entrega', label: 'Saiu p/ Entrega' }
                : { proximoStatus: 'entregue', label: 'Entregar' };
        case 'saiu_para_entrega':
            return { proximoStatus: 'entregue', label: 'Entregar' };
        default:
            return null;
    }
}

function tempoDecorrido(iso: string): string {
    const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
    if (mins < 1) return 'agora';
    if (mins < 60) return `${mins}min`;
    return `${Math.floor(mins / 60)}h${mins % 60}min`;
}

export default function PedidosAdminPage() {
    const router = useRouter();
    const [pedidos, setPedidos] = useState<Pedido[]>([]);
    const [loading, setLoading] = useState(true);
    const [pedidoSelecionado, setPedidoSelecionado] = useState<Pedido | null>(null);

    const headers = useCallback(() => ({
        'Authorization': `Bearer ${localStorage.getItem('token')}`,
        'Content-Type': 'application/json',
    }), []);

    const carregarPedidos = useCallback(async () => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const res = await fetch(`${API_URL}/api/gestor/pedidos?status=${STATUS_TODOS.join(',')}&abertas=1&limit=100`, { headers: headers() });
            if (res.status === 401) { router.push('/auth/login'); return; }
            if (res.ok) setPedidos(await res.json());
        } catch { toast.error('Erro ao carregar pedidos'); }
        finally { setLoading(false); }
    }, [router, headers]);

    useEffect(() => {
        carregarPedidos();
        const poll = setInterval(carregarPedidos, 15000);
        return () => clearInterval(poll);
    }, [carregarPedidos]);

    // Mantém o drawer sincronizado com a lista após cada atualização
    useEffect(() => {
        if (!pedidoSelecionado) return;
        const atual = pedidos.find(p => p.id === pedidoSelecionado.id);
        if (atual) setPedidoSelecionado(atual);
    }, [pedidos, pedidoSelecionado?.id]);

    const atualizarStatus = async (pedidoId: string, novoStatus: string) => {
        try {
            const res = await fetch(`${API_URL}/api/cozinha/pedidos/${pedidoId}/status`, {
                method: 'PUT', headers: headers(), body: JSON.stringify({ status: novoStatus }),
            });
            if (res.ok) {
                toast.success(novoStatus === 'entregue' ? 'Pedido entregue!' : novoStatus === 'recusado' ? 'Pedido recusado' : 'Status atualizado!');
                await carregarPedidos();
                if (novoStatus === 'entregue' || novoStatus === 'recusado') setPedidoSelecionado(null);
            } else {
                const data = await res.json();
                toast.error(data.error?.message || data.error || 'Erro ao atualizar pedido');
            }
        } catch { toast.error('Erro ao atualizar pedido'); }
    };

    const recusar = (pedidoId: string) => {
        if (!confirm('Recusar este pedido?')) return;
        atualizarStatus(pedidoId, 'recusado');
    };

    // Escape fecha o drawer
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPedidoSelecionado(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    if (loading) {
        return (
            <div className="flex items-center justify-center min-h-[60vh]">
                <div className="animate-spin rounded-full h-10 w-10 border-4 border-gray-200 border-t-[#e9463c]" />
            </div>
        );
    }

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
                        <ClipboardList className="w-6 h-6 text-[#e9463c]" />
                        Pedidos
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">Visão consolidada de todos os pedidos ativos</p>
                </div>
                <button
                    onClick={carregarPedidos}
                    className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium"
                >
                    <RefreshCw className="w-4 h-4" /> Atualizar
                </button>
            </div>

            {/* Kanban — rolagem horizontal no mobile */}
            <div className="flex gap-4 overflow-x-auto pb-2 md:grid md:grid-cols-4 md:overflow-visible">
                {COLUNAS.map(coluna => {
                    const itens = pedidos.filter(p => (coluna.statuses as readonly string[]).includes(p.status));
                    return (
                        <div key={coluna.titulo} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col shrink-0 w-72 md:w-auto">
                            <div className={`flex items-center justify-between px-4 py-3 border-b border-gray-100 ${coluna.headerBg}`}>
                                <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
                                    <span className={`w-2 h-2 rounded-full ${coluna.dot}`} />
                                    {coluna.titulo}
                                </h2>
                                <span className={`${coluna.badge} px-2.5 py-0.5 rounded-full text-sm font-medium`}>{itens.length}</span>
                            </div>
                            <div className="p-3 flex-1 overflow-y-auto space-y-3 min-h-[160px] max-h-[65vh]">
                                {itens.length === 0 ? (
                                    <p className="text-center text-gray-400 py-8 text-sm">Nenhum pedido</p>
                                ) : itens.map(pedido => {
                                    const acao = proximaAcao(pedido);
                                    const nomeExibicao = pedido.comanda.mesaRelacao?.numero ? `Mesa ${pedido.comanda.mesaRelacao.numero}` : pedido.comanda.nomeCliente;
                                    const totalItens = pedido.itens.reduce((s, i) => s + i.quantidade, 0);
                                    return (
                                        <div
                                            key={pedido.id}
                                            onClick={() => setPedidoSelecionado(pedido)}
                                            className="border border-gray-100 rounded-lg p-3 hover:shadow-md hover:border-gray-200 transition-all cursor-pointer bg-gray-50/50"
                                        >
                                            <div className="flex items-center justify-between mb-1.5">
                                                <span className="font-semibold text-gray-900 text-sm">#{pedido.numeroPedido} · {nomeExibicao}</span>
                                                <span className="flex items-center gap-1 text-[11px] font-bold text-amber-600 tabular-nums">
                                                    <Clock className="w-3 h-3" /> {tempoDecorrido(pedido.createdAt)}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-gray-500 mb-2">
                                                <span>{totalItens} {totalItens === 1 ? 'item' : 'itens'} · {pedido.comanda.tipoComanda === 'delivery' ? (pedido.comanda.modalidadeEntrega === 'retirada' ? 'Retirada' : 'Entrega') : pedido.comanda.tipoComanda === 'mesa' ? 'Mesa' : 'Balcão'}</span>
                                                <span className="font-semibold text-gray-700">R$ {Number(pedido.total).toFixed(2)}</span>
                                            </div>
                                            {acao && (
                                                <button
                                                    onClick={(e) => { e.stopPropagation(); atualizarStatus(pedido.id, acao.proximoStatus); }}
                                                    className="w-full py-1.5 rounded-lg bg-[#e9463c] text-white text-xs font-bold hover:bg-[#d42e24] transition-colors"
                                                >
                                                    {acao.label}
                                                </button>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>

            {/* Drawer de detalhe */}
            {pedidoSelecionado && (
                <div className="fixed inset-0 z-50 flex justify-end">
                    <div className="absolute inset-0 bg-black/50" onClick={() => setPedidoSelecionado(null)} />
                    <div className="relative bg-white w-full max-w-md h-full overflow-y-auto shadow-2xl animate-in slide-in-from-right duration-200">
                        <div className="sticky top-0 bg-white border-b border-gray-100 p-5 flex items-center justify-between z-10">
                            <div>
                                <h2 className="text-lg font-bold text-gray-900">Pedido #{pedidoSelecionado.numeroPedido}</h2>
                                <p className="text-xs text-gray-500">
                                    {STATUS_LABEL[pedidoSelecionado.status] || pedidoSelecionado.status} · há {tempoDecorrido(pedidoSelecionado.createdAt)}
                                </p>
                            </div>
                            <button onClick={() => setPedidoSelecionado(null)} className="p-2 rounded-full text-gray-400 hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>

                        <div className="p-5 space-y-5">
                            {/* Cliente */}
                            <div>
                                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Cliente</h3>
                                <p className="font-medium text-gray-900">
                                    {pedidoSelecionado.comanda.mesaRelacao?.numero ? `Mesa ${pedidoSelecionado.comanda.mesaRelacao.numero} · ` : ''}
                                    {pedidoSelecionado.comanda.nomeCliente}
                                </p>
                                {pedidoSelecionado.comanda.telefoneCliente && (
                                    <p className="text-sm text-gray-500 flex items-center gap-1.5 mt-0.5">
                                        <Phone className="w-3.5 h-3.5" /> {pedidoSelecionado.comanda.telefoneCliente}
                                    </p>
                                )}
                            </div>

                            {/* Endereço */}
                            {pedidoSelecionado.comanda.enderecoEntrega && (
                                <div>
                                    <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Endereço de entrega</h3>
                                    <p className="text-sm text-gray-700 flex items-start gap-1.5">
                                        <MapPin className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                                        <span>
                                            {pedidoSelecionado.comanda.enderecoEntrega.logradouro}, {pedidoSelecionado.comanda.enderecoEntrega.numero}
                                            {pedidoSelecionado.comanda.enderecoEntrega.complemento ? ` — ${pedidoSelecionado.comanda.enderecoEntrega.complemento}` : ''}
                                            <br />{pedidoSelecionado.comanda.enderecoEntrega.bairro}, {pedidoSelecionado.comanda.enderecoEntrega.cidade}
                                            {pedidoSelecionado.comanda.enderecoEntrega.referencia && <><br />Ref: {pedidoSelecionado.comanda.enderecoEntrega.referencia}</>}
                                        </span>
                                    </p>
                                </div>
                            )}

                            {pedidoSelecionado.agendadoPara && (
                                <div className="bg-blue-50 border border-blue-100 rounded-lg p-3 flex items-center gap-2">
                                    <Clock className="w-4 h-4 text-blue-500 shrink-0" />
                                    <p className="text-sm font-medium text-blue-700">
                                        Agendado para {new Date(pedidoSelecionado.agendadoPara).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                                    </p>
                                </div>
                            )}

                            {pedidoSelecionado.observacoes && (
                                <div className="bg-amber-50 border border-amber-100 rounded-lg p-3">
                                    <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1">Observação do pedido</p>
                                    <p className="text-sm text-amber-800">{pedidoSelecionado.observacoes}</p>
                                </div>
                            )}

                            {/* Itens */}
                            <div>
                                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Itens</h3>
                                <div className="space-y-2">
                                    {pedidoSelecionado.itens.map(item => (
                                        <div key={item.id} className="flex justify-between items-start bg-gray-50 rounded-lg p-2.5">
                                            <div>
                                                <p className="text-sm font-medium text-gray-900">{item.quantidade}x {item.produto.nome}</p>
                                                {item.adicionais.length > 0 && (
                                                    <p className="text-xs text-gray-500">+ {item.adicionais.map(a => a.adicional.nome).join(', ')}</p>
                                                )}
                                                {item.observacoes && <p className="text-xs text-amber-600 font-medium">⚠️ {item.observacoes}</p>}
                                            </div>
                                            <span className="text-sm font-semibold text-gray-700 shrink-0 ml-2">R$ {Number(item.subtotal).toFixed(2)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Totais */}
                            <div className="border-t border-gray-100 pt-3 space-y-1 text-sm">
                                <div className="flex justify-between text-gray-500">
                                    <span>Subtotal</span>
                                    <span>R$ {pedidoSelecionado.itens.reduce((s, i) => s + Number(i.subtotal), 0).toFixed(2)}</span>
                                </div>
                                {pedidoSelecionado.comanda.taxaEntrega > 0 && (
                                    <div className="flex justify-between text-gray-500">
                                        <span>Taxa de entrega</span>
                                        <span>R$ {Number(pedidoSelecionado.comanda.taxaEntrega).toFixed(2)}</span>
                                    </div>
                                )}
                                {pedidoSelecionado.comanda.desconto > 0 && (
                                    <div className="flex justify-between text-green-600">
                                        <span>Desconto</span>
                                        <span>- R$ {Number(pedidoSelecionado.comanda.desconto).toFixed(2)}</span>
                                    </div>
                                )}
                                <div className="flex justify-between font-bold text-gray-900 text-base pt-1">
                                    <span>Total</span>
                                    <span>R$ {Number(pedidoSelecionado.total).toFixed(2)}</span>
                                </div>
                            </div>

                            {pedidoSelecionado.metodoPagamento && (
                                <div className="flex items-center gap-1.5 text-sm text-gray-600">
                                    <CreditCard className="w-4 h-4" />
                                    Pagamento: <span className="font-medium capitalize">{pedidoSelecionado.metodoPagamento.replace('_', ' ')}</span>
                                </div>
                            )}

                            {/* Timeline */}
                            <div>
                                <h3 className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Linha do tempo</h3>
                                <ul className="space-y-1.5 text-xs text-gray-500">
                                    <li>📥 Recebido: {new Date(pedidoSelecionado.createdAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>
                                    {pedidoSelecionado.confirmadoAt && <li>✅ Confirmado: {new Date(pedidoSelecionado.confirmadoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.emPreparoAt && <li>🔥 Em preparo: {new Date(pedidoSelecionado.emPreparoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.prontoAt && <li>📦 Pronto: {new Date(pedidoSelecionado.prontoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.saiuParaEntregaAt && <li>🚀 Saiu para entrega: {new Date(pedidoSelecionado.saiuParaEntregaAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                </ul>
                            </div>
                        </div>

                        {/* Ações */}
                        <div className="sticky bottom-0 bg-white border-t border-gray-100 p-5 space-y-2">
                            <div className="flex gap-2">
                                <button
                                    onClick={() => window.print()}
                                    className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 flex items-center justify-center gap-2"
                                >
                                    <Printer className="w-4 h-4" /> Imprimir
                                </button>
                                {pedidoSelecionado.comanda.telefoneCliente && (
                                    <a
                                        href={`https://wa.me/55${pedidoSelecionado.comanda.telefoneCliente.replace(/\D/g, '')}`}
                                        target="_blank" rel="noopener noreferrer"
                                        className="flex-1 py-2.5 rounded-xl border border-gray-200 text-gray-700 text-sm font-semibold hover:bg-gray-50 flex items-center justify-center gap-2"
                                    >
                                        <Phone className="w-4 h-4" /> Cliente
                                    </a>
                                )}
                            </div>
                            <div className="flex gap-2">
                                {PODE_RECUSAR.includes(pedidoSelecionado.status) && (
                                    <button
                                        onClick={() => recusar(pedidoSelecionado.id)}
                                        className="flex-1 py-2.5 rounded-xl border-2 border-red-200 text-red-600 text-sm font-bold hover:bg-red-50 flex items-center justify-center gap-2"
                                    >
                                        <Ban className="w-4 h-4" /> Recusar
                                    </button>
                                )}
                                {proximaAcao(pedidoSelecionado) && (
                                    <button
                                        onClick={() => atualizarStatus(pedidoSelecionado.id, proximaAcao(pedidoSelecionado)!.proximoStatus)}
                                        className="flex-1 py-2.5 rounded-xl bg-[#e9463c] text-white text-sm font-bold hover:bg-[#d42e24] flex items-center justify-center gap-2"
                                    >
                                        <Check className="w-4 h-4" /> {proximaAcao(pedidoSelecionado)!.label}
                                    </button>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
