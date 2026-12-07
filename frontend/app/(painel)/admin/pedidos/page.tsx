'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ClipboardList, Clock, X, Printer, Phone, MapPin, CreditCard } from 'lucide-react';
import toast from 'react-hot-toast';

import { nomeMesa } from '@/lib/mesa';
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
    destino?: 'BAR' | 'COZINHA' | null;
    total: number;
    observacoes?: string;
    createdAt: string;
    agendadoPara?: string | null;
    confirmadoAt?: string | null;
    emPreparoAt?: string | null;
    prontoAt?: string | null;
    saiuParaEntregaAt?: string | null;
    entregueAt?: string | null;
    recusadoAt?: string | null;
    canceladoAt?: string | null;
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

/**
 * Pedidos é um espelho da operação: quem move o pedido é o bar/cozinha
 * (aceitar → em preparo → pronto) e o garçom (entregue). Aqui só se acompanha.
 * 'confirmado' é legado (antes havia etapa de confirmação): conta como novo.
 */
const COLUNAS = [
    {
        titulo: 'Novos', statuses: ['recebido', 'pago', 'aguardando_pagamento', 'confirmado'],
        dica: 'Aguardando o bar/cozinha aceitar',
        headerBg: 'bg-amber-50/50', dot: 'bg-amber-500', badge: 'bg-amber-100 text-amber-700',
    },
    {
        titulo: 'Em preparo', statuses: ['em_preparo'],
        dica: 'Sendo preparado',
        headerBg: 'bg-orange-50/50', dot: 'bg-orange-500', badge: 'bg-orange-100 text-orange-700',
    },
    {
        titulo: 'Prontos para entregar', statuses: ['pronto'],
        dica: 'Aguardando o garçom levar',
        headerBg: 'bg-green-50/50', dot: 'bg-green-500', badge: 'bg-green-100 text-green-700',
    },
    {
        titulo: 'Em entrega', statuses: ['saiu_para_entrega'],
        dica: 'Delivery a caminho',
        headerBg: 'bg-teal-50/50', dot: 'bg-teal-500', badge: 'bg-teal-100 text-teal-700',
    },
] as const;

const STATUS_TODOS = COLUNAS.flatMap(c => [...c.statuses]);

const STATUS_LABEL: Record<string, string> = {
    recebido: 'Novo', pago: 'Novo', aguardando_pagamento: 'Ag. pagamento',
    confirmado: 'Novo', em_preparo: 'Em preparo', pronto: 'Pronto para entregar',
    saiu_para_entrega: 'Em entrega', entregue: 'Entregue', cancelado: 'Cancelado', recusado: 'Recusado',
};

const DESTINO_LABEL: Record<string, string> = { BAR: 'Bar', COZINHA: 'Cozinha' };

/** Ordem dos destinos nos itens de cada pessoa */
const ORDEM_DESTINO: Record<string, number> = { BAR: 0, COZINHA: 1, SOBREMESAS: 2 };

interface PessoaNaMesa {
    chave: string;          // código da comanda
    nome: string;
    pedidos: Pedido[];      // todos os pedidos desta pessoa nesta coluna
}
interface GrupoMesa {
    chave: string;
    titulo: string;
    pessoas: PessoaNaMesa[];
}

/**
 * Agrupa por mesa e, dentro da mesa, por pessoa (comanda). A mesa é só o
 * acesso: cada pessoa tem a sua comanda. O sistema separa o pedido por destino
 * (bar/cozinha) para a produção; aqui ele volta a ser um bloco só por pessoa.
 * Sem mesa (balcão/individual), a própria comanda é o grupo.
 */
function agruparPorMesa(lista: Pedido[]): GrupoMesa[] {
    const grupos = new Map<string, GrupoMesa>();
    for (const p of lista) {
        const mesa = p.comanda.mesaRelacao?.numero;
        const chaveMesa = mesa ? `mesa:${mesa}` : `comanda:${p.comanda.codigo}`;
        if (!grupos.has(chaveMesa)) {
            grupos.set(chaveMesa, { chave: chaveMesa, titulo: mesa ? nomeMesa(mesa) : 'Sem mesa', pessoas: [] });
        }
        const grupo = grupos.get(chaveMesa)!;
        let pessoa = grupo.pessoas.find(x => x.chave === p.comanda.codigo);
        if (!pessoa) {
            pessoa = { chave: p.comanda.codigo, nome: p.comanda.nomeCliente || p.comanda.codigo, pedidos: [] };
            grupo.pessoas.push(pessoa);
        }
        pessoa.pedidos.push(p);
    }
    const maisAntigo = (pedidos: Pedido[]) => pedidos.map(p => p.createdAt).sort()[0];
    const resultado = Array.from(grupos.values());
    for (const g of resultado) {
        g.pessoas.sort((a, b) => maisAntigo(a.pedidos).localeCompare(maisAntigo(b.pedidos)));
    }
    // Mesa que espera há mais tempo primeiro
    return resultado.sort((a, b) => maisAntigo(a.pessoas.flatMap(x => x.pedidos)).localeCompare(maisAntigo(b.pessoas.flatMap(x => x.pedidos))));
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

    const [atualizadoEm, setAtualizadoEm] = useState<Date | null>(null);
    const [aba, setAba] = useState<'andamento' | 'entregues' | 'recusados'>('andamento');
    const [historico, setHistorico] = useState<Pedido[]>([]);
    // Histórico do dia separado: entregues × recusados/cancelados
    const entregues = historico.filter(p => p.status === 'entregue');
    const recusados = historico.filter(p => p.status === 'recusado' || p.status === 'cancelado');

    const carregarPedidos = useCallback(async (silencioso = false) => {
        try {
            const token = localStorage.getItem('token');
            if (!token) { router.push('/auth/login'); return; }
            const res = await fetch(`${API_URL}/api/gestor/pedidos?status=${STATUS_TODOS.join(',')}&abertas=1&limit=100`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (res.status === 401) { router.push('/auth/login'); return; }
            if (res.ok) { setPedidos(await res.json()); setAtualizadoEm(new Date()); }

            // Histórico do dia: entregues, recusados e cancelados desde 0h
            const inicioDia = new Date(); inicioDia.setHours(0, 0, 0, 0);
            const resHist = await fetch(`${API_URL}/api/gestor/pedidos?status=entregue,recusado,cancelado&desde=${encodeURIComponent(inicioDia.toISOString())}&limit=100`, {
                headers: { 'Authorization': `Bearer ${token}` },
            });
            if (resHist.ok) setHistorico(await resHist.json());
        } catch {
            // Atualização automática falha em silêncio (rede instável); só avisa na primeira carga
            if (!silencioso) toast.error('Erro ao carregar pedidos');
        }
        finally { setLoading(false); }
    }, [router]);

    // Atualiza sozinho: a cada 5s e ao voltar para a aba
    useEffect(() => {
        carregarPedidos();
        const poll = setInterval(() => { if (!document.hidden) carregarPedidos(true); }, 5000);
        const aoVoltar = () => { if (!document.hidden) carregarPedidos(true); };
        document.addEventListener('visibilitychange', aoVoltar);
        return () => { clearInterval(poll); document.removeEventListener('visibilitychange', aoVoltar); };
    }, [carregarPedidos]);

    // Mantém o drawer sincronizado com a lista após cada atualização
    useEffect(() => {
        if (!pedidoSelecionado) return;
        const atual = pedidos.find(p => p.id === pedidoSelecionado.id) ?? historico.find(p => p.id === pedidoSelecionado.id);
        if (atual) setPedidoSelecionado(atual);
    }, [pedidos, historico, pedidoSelecionado?.id]);

    // Escape fecha o drawer
    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setPedidoSelecionado(null); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    // "Em entrega" só aparece quando há delivery em andamento
    const colunasVisiveis = COLUNAS.filter(c => c.titulo !== 'Em entrega' || pedidos.some(p => p.status === 'saiu_para_entrega'));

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
                    <p className="text-gray-500 text-sm mt-0.5">Acompanhe os pedidos em andamento. Bar, cozinha e garçons atualizam o andamento.</p>
                </div>
                <span className="inline-flex items-center gap-2 text-xs text-gray-500" title={atualizadoEm ? `Atualizado às ${atualizadoEm.toLocaleTimeString('pt-BR')}` : undefined}>
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                    </span>
                    Ao vivo
                </span>
            </div>

            {/* Abas: em andamento × histórico do dia */}
            <div className="flex gap-1 border-b border-gray-200">
                {([['andamento', 'Em andamento', pedidos.length], ['entregues', 'Entregues hoje', entregues.length], ['recusados', 'Recusados hoje', recusados.length]] as const).map(([id, rotulo, qtd]) => (
                    <button
                        key={id}
                        onClick={() => setAba(id)}
                        className={`px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors ${aba === id ? 'border-[#e9463c] text-gray-900' : 'border-transparent text-gray-500 hover:text-gray-700'}`}
                    >
                        {rotulo} <span className="ml-1 text-xs text-gray-400 tabular-nums">{qtd}</span>
                    </button>
                ))}
            </div>

            {aba !== 'andamento' && (
                <div className="bg-white rounded-xl shadow-sm border border-gray-100 divide-y divide-gray-100">
                    {(aba === 'entregues' ? entregues : recusados).length === 0 ? (
                        <p className="text-center text-gray-400 py-10 text-sm">
                            {aba === 'entregues' ? 'Nenhum pedido entregue hoje' : 'Nenhum pedido recusado ou cancelado hoje'}
                        </p>
                    ) : (aba === 'entregues' ? entregues : recusados).map(pedido => {
                        const mesa = pedido.comanda.mesaRelacao?.numero;
                        const quando = pedido.entregueAt ?? pedido.recusadoAt ?? pedido.canceladoAt ?? pedido.createdAt;
                        return (
                            <button
                                key={pedido.id}
                                onClick={() => setPedidoSelecionado(pedido)}
                                className="w-full text-left px-4 py-3 hover:bg-gray-50 flex items-start gap-4"
                            >
                                <span className="w-14 shrink-0 text-xs text-gray-500 tabular-nums pt-0.5">
                                    {new Date(quando).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                                </span>
                                <span className="flex-1 min-w-0">
                                    <span className="block text-sm font-semibold text-gray-900">
                                        #{pedido.numeroPedido} · {mesa ? `${nomeMesa(mesa)}` : pedido.comanda.nomeCliente}
                                        {pedido.destino && <span className="ml-2 text-xs font-normal text-gray-500">{DESTINO_LABEL[pedido.destino]}</span>}
                                    </span>
                                    <span className="block text-xs text-gray-500 truncate">
                                        {pedido.itens.map(i => `${i.quantidade}x ${i.produto.nome}`).join(', ')}
                                    </span>
                                </span>
                                <span className="shrink-0 text-right">
                                    <span className={`block text-xs font-medium ${pedido.status === 'entregue' ? 'text-green-600' : 'text-red-600'}`}>
                                        {STATUS_LABEL[pedido.status] || pedido.status}
                                    </span>
                                    <span className="block text-sm font-semibold text-gray-700 tabular-nums">R$ {Number(pedido.total).toFixed(2)}</span>
                                </span>
                            </button>
                        );
                    })}
                </div>
            )}

            {/* Kanban — rolagem horizontal no mobile */}
            {aba === 'andamento' && (
            <div className={`flex gap-4 overflow-x-auto pb-2 md:grid md:overflow-visible ${colunasVisiveis.length === 4 ? 'md:grid-cols-4' : 'md:grid-cols-3'}`}>
                {colunasVisiveis.map(coluna => {
                    const itens = pedidos.filter(p => (coluna.statuses as readonly string[]).includes(p.status));
                    const grupos = agruparPorMesa(itens);
                    return (
                        <div key={coluna.titulo} className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden flex flex-col shrink-0 w-72 md:w-auto">
                            <div className={`flex items-center justify-between px-4 py-3 border-b border-gray-100 ${coluna.headerBg}`}>
                                <div>
                                    <h2 className="font-semibold text-gray-900 flex items-center gap-2 text-sm">
                                        <span className={`w-2 h-2 rounded-full ${coluna.dot}`} />
                                        {coluna.titulo}
                                    </h2>
                                    <p className="text-[11px] text-gray-500 mt-0.5 ml-4">{coluna.dica}</p>
                                </div>
                                <span className={`${coluna.badge} px-2.5 py-0.5 rounded-full text-sm font-medium`}>{grupos.length}</span>
                            </div>
                            <div className="p-3 flex-1 overflow-y-auto space-y-3 min-h-[160px] max-h-[65vh]">
                                {grupos.length === 0 ? (
                                    <p className="text-center text-gray-400 py-8 text-sm">Nenhum pedido</p>
                                ) : grupos.map(grupo => {
                                    const todos = grupo.pessoas.flatMap(x => x.pedidos);
                                    // Tempo na etapa atual, pelo pedido que espera há mais tempo
                                    const desde = todos
                                        .map(p => p.status === 'pronto' ? (p.prontoAt ?? p.createdAt)
                                            : p.status === 'em_preparo' ? (p.emPreparoAt ?? p.createdAt)
                                            : p.status === 'saiu_para_entrega' ? (p.saiuParaEntregaAt ?? p.createdAt)
                                            : p.createdAt)
                                        .sort()[0];
                                    const total = todos.reduce((s, p) => s + Number(p.total), 0);
                                    return (
                                        <div key={grupo.chave} className="border border-gray-100 rounded-lg bg-gray-50/50 overflow-hidden">
                                            {/* Cabeçalho: a mesa */}
                                            <div className="flex items-center justify-between gap-2 px-3 pt-3 pb-2">
                                                <p className="font-semibold text-gray-900 text-sm truncate">{grupo.titulo}</p>
                                                <span className="flex items-center gap-1 text-[11px] font-bold text-amber-600 tabular-nums shrink-0">
                                                    <Clock className="w-3 h-3" /> {tempoDecorrido(desde)}
                                                </span>
                                            </div>
                                            {/* Um bloco por pessoa (comanda): tudo o que ela pediu junto */}
                                            <div className="divide-y divide-gray-100 border-t border-gray-100">
                                                {grupo.pessoas.map(pessoa => {
                                                    const itens = pessoa.pedidos
                                                        .slice()
                                                        .sort((a, b) => (ORDEM_DESTINO[a.destino ?? ''] ?? 9) - (ORDEM_DESTINO[b.destino ?? ''] ?? 9))
                                                        .flatMap(p => p.itens.map(item => ({ item, destino: p.destino })));
                                                    const numeros = pessoa.pedidos.map(p => p.numeroPedido).sort((a, b) => a - b).map(n => `#${n}`).join(' ');
                                                    return (
                                                        <button
                                                            key={pessoa.chave}
                                                            type="button"
                                                            onClick={() => setPedidoSelecionado(pessoa.pedidos[0])}
                                                            className="w-full text-left px-3 py-2 hover:bg-white transition-colors"
                                                        >
                                                            <div className="flex items-center justify-between mb-1 gap-2">
                                                                <span className="text-[13px] font-semibold text-gray-900 truncate">{pessoa.nome}</span>
                                                                <span className="text-[11px] text-gray-400 tabular-nums shrink-0">{numeros}</span>
                                                            </div>
                                                            {/* Itens por extenso: o garçom confere na hora de levar */}
                                                            <ul className="space-y-0.5">
                                                                {itens.map(({ item, destino }) => (
                                                                    <li key={item.id} className="text-[13px] text-gray-800 leading-snug flex items-start gap-1.5">
                                                                        <span className="flex-1">
                                                                            <span className="font-semibold tabular-nums">{item.quantidade}x</span> {item.produto.nome}
                                                                            {item.observacoes && <span className="block text-[11px] text-amber-700">⚠️ {item.observacoes}</span>}
                                                                        </span>
                                                                        {destino && (
                                                                            <span className="text-[10px] font-semibold uppercase tracking-wide text-gray-400 shrink-0 mt-0.5">{DESTINO_LABEL[destino]}</span>
                                                                        )}
                                                                    </li>
                                                                ))}
                                                            </ul>
                                                        </button>
                                                    );
                                                })}
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-gray-500 px-3 py-2 border-t border-gray-100">
                                                <span>{grupo.pessoas.length} {grupo.pessoas.length === 1 ? 'pessoa' : 'pessoas'}</span>
                                                <span className="font-semibold text-gray-700">R$ {total.toFixed(2)}</span>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    );
                })}
            </div>
            )}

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
                                    {pedidoSelecionado.comanda.mesaRelacao?.numero ? `${nomeMesa(pedidoSelecionado.comanda.mesaRelacao.numero)} · ` : ''}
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
                                    {pedidoSelecionado.confirmadoAt && !pedidoSelecionado.emPreparoAt && <li>✅ Confirmado: {new Date(pedidoSelecionado.confirmadoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.emPreparoAt && <li>🔥 Em preparo: {new Date(pedidoSelecionado.emPreparoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.prontoAt && <li>📦 Pronto: {new Date(pedidoSelecionado.prontoAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.saiuParaEntregaAt && <li>🚀 Saiu para entrega: {new Date(pedidoSelecionado.saiuParaEntregaAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
                                    {pedidoSelecionado.entregueAt && <li>🍽️ Entregue: {new Date(pedidoSelecionado.entregueAt).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</li>}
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
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
