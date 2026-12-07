'use client';

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { CreditCard, X, BellRing, Banknote, QrCode, ChevronRight, Receipt, Plus, Loader2 } from 'lucide-react';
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

interface MesaLivre { id: string; numero: string; capacidade: number; ocupados: number }

export default function ComandasPage() {
    const router = useRouter();
    const [comandas, setComandas] = useState<Comanda[]>([]);
    const [entregas, setEntregas] = useState<Entrega[]>([]);
    const [loading, setLoading] = useState(true);
    // Nova comanda aberta pela equipe (cliente sem QR)
    const [novaAberta, setNovaAberta] = useState(false);
    const [mesas, setMesas] = useState<MesaLivre[]>([]);
    const [nova, setNova] = useState({ mesaId: '', nomeCliente: '', telefoneCliente: '' });
    const [criando, setCriando] = useState(false);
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

    const abrirNova = async () => {
        setNova({ mesaId: '', nomeCliente: '', telefoneCliente: '' });
        setNovaAberta(true);
        try {
            const token = localStorage.getItem('token');
            const r = await fetch(`${config.apiUrl}/garcom/mesas`, { headers: { 'Authorization': `Bearer ${token}` } });
            if (r.ok) setMesas(await r.json());
        } catch { /* lista vazia: segue sem mesa */ }
    };

    const criarComanda = async (e: React.FormEvent) => {
        e.preventDefault();
        if (nova.nomeCliente.trim().length < 2) { toast.error('Informe o nome do cliente'); return; }
        setCriando(true);
        try {
            const token = localStorage.getItem('token');
            const r = await fetch(`${config.apiUrl}/garcom/comandas`, {
                method: 'POST',
                headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
                body: JSON.stringify({ ...nova, mesaId: nova.mesaId || undefined }),
            });
            if (r.ok) {
                const criada = await r.json();
                toast.success(`Comanda ${criada.codigo} aberta para ${nova.nomeCliente.trim()}`);
                setNovaAberta(false);
                carregar(true);
            } else {
                const erro = await r.json().catch(() => ({}));
                toast.error(erro.error?.message || erro.error || 'Não foi possível abrir a comanda');
            }
        } catch {
            toast.error('Não foi possível abrir a comanda');
        } finally {
            setCriando(false);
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
                        <Receipt className="w-6 h-6 text-[#e9463c]" />
                        Comandas
                    </h1>
                    <p className="text-gray-500 text-sm mt-0.5">Comandas em aberto: uma por pessoa. Pagamento, cancelamento e abertura pela equipe.</p>
                </div>
                <div className="flex items-center gap-3 shrink-0">
                <span className="hidden sm:inline-flex items-center gap-2 text-xs text-gray-500">
                    <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500" />
                    </span>
                    Ao vivo
                </span>
                <button
                    onClick={abrirNova}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#e9463c] hover:bg-[#d42e24] text-white text-sm font-semibold"
                >
                    <Plus className="w-4 h-4" /> Nova comanda
                </button>
                </div>
            </div>

            {/* Comandas ativas — um card por comanda/mesa */}
            <section>
                <div className="flex items-center gap-2 mb-3">
                    <h2 className="text-sm font-semibold text-gray-900">Em aberto</h2>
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
                                                <p className="text-[10px] uppercase tracking-wide text-gray-500">{mesa ? 'Mesa' : 'Sem mesa'}</p>
                                                <p className="text-lg font-bold text-gray-900 leading-tight break-words">{mesa ?? comanda.codigo}</p>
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
            {/* Nova comanda (equipe): cliente que não usa o QR */}
            {novaAberta && (
                <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
                    <div className="absolute inset-0 bg-black/50" onClick={() => !criando && setNovaAberta(false)} />
                    <form onSubmit={criarComanda} className="relative bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl">
                        <div className="px-5 py-4 border-b border-gray-100 flex items-center justify-between">
                            <h2 className="text-lg font-bold text-gray-900">Nova comanda</h2>
                            <button type="button" onClick={() => setNovaAberta(false)} disabled={criando} className="p-2 rounded-full text-gray-400 hover:bg-gray-100">
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                        <div className="p-5 space-y-4">
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Mesa</label>
                                <select
                                    value={nova.mesaId}
                                    onChange={(e) => setNova((n) => ({ ...n, mesaId: e.target.value }))}
                                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm bg-white"
                                >
                                    <option value="">Sem mesa (balcão)</option>
                                    {mesas.map((m) => {
                                        const cheia = m.capacidade > 0 && m.ocupados >= m.capacidade;
                                        return (
                                            <option key={m.id} value={m.id} disabled={cheia}>
                                                {nomeMesa(m.numero)} — {m.ocupados}/{m.capacidade} lugares{cheia ? ' (cheia)' : ''}
                                            </option>
                                        );
                                    })}
                                </select>
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">Nome do cliente</label>
                                <input
                                    autoFocus
                                    value={nova.nomeCliente}
                                    onChange={(e) => setNova((n) => ({ ...n, nomeCliente: e.target.value }))}
                                    placeholder="Ex.: Alex"
                                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
                                />
                            </div>
                            <div>
                                <label className="block text-sm font-medium text-gray-700 mb-1">
                                    Celular <span className="text-gray-400 font-normal">(opcional)</span>
                                </label>
                                <input
                                    type="tel"
                                    value={nova.telefoneCliente}
                                    onChange={(e) => setNova((n) => ({ ...n, telefoneCliente: e.target.value }))}
                                    placeholder="(11) 99999-9999"
                                    className="w-full px-3 py-2.5 border border-gray-200 rounded-lg text-sm"
                                />
                            </div>
                            <button
                                type="submit"
                                disabled={criando}
                                className="w-full py-3 rounded-xl bg-[#e9463c] text-white font-bold hover:bg-[#d42e24] disabled:opacity-50 flex items-center justify-center gap-2"
                            >
                                {criando && <Loader2 className="w-4 h-4 animate-spin" />} Abrir comanda
                            </button>
                        </div>
                    </form>
                </div>
            )}
        </div>
    );
}
