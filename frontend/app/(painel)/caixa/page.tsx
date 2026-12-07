'use client';

import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Loader2, RefreshCw, Receipt, X, Banknote, QrCode, CreditCard, Search } from 'lucide-react';
import { api } from '@/services/api';

import { nomeMesa } from '@/lib/mesa';
interface ComandaCaixa {
    id: string;
    codigo: string;
    nomeCliente: string;
    createdAt: string;
    updatedAt: string;
    tipoComanda: string;
    totalCalculado: number;
    mesaRelacao?: { numero: string } | null;
    pedidos: Array<{ id: string; metodoPagamento?: string | null; itens: Array<{ quantidade: number }> }>;
}

type Situacao = 'abertas' | 'pagas';

const METODOS = [
    { id: 'dinheiro', rotulo: 'Dinheiro', Icone: Banknote },
    { id: 'pix', rotulo: 'PIX', Icone: QrCode },
    { id: 'cartao_credito', rotulo: 'Crédito', Icone: CreditCard },
    { id: 'cartao_debito', rotulo: 'Débito', Icone: CreditCard },
] as const;
const ROTULO_METODO: Record<string, string> = Object.fromEntries(METODOS.map(m => [m.id, m.rotulo]));

const brl = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v);
const aberta = (iso: string) => {
    const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
    return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
};

/**
 * Caixa em formato de lista: quem controla o dinheiro é o caixa da casa; o
 * sistema só registra a baixa (pago + forma de pagamento) de cada comanda.
 */
export default function CaixaPage() {
    const [situacao, setSituacao] = useState<Situacao>('abertas');
    const [comandas, setComandas] = useState<ComandaCaixa[] | null>(null);
    const [busca, setBusca] = useState('');
    const [baixa, setBaixa] = useState<ComandaCaixa | null>(null);

    const carregar = useCallback(async () => {
        try {
            setComandas(await api.get<ComandaCaixa[]>(`/caixa/comandas${situacao === 'pagas' ? '?situacao=pagas' : ''}`));
        } catch {
            toast.error('Erro ao carregar o caixa');
            setComandas([]);
        }
    }, [situacao]);

    useEffect(() => {
        setComandas(null);
        carregar();
        const t = setInterval(carregar, 30000);
        return () => clearInterval(t);
    }, [carregar]);

    const termo = busca.trim().toLowerCase();
    const lista = (comandas ?? []).filter(c => !termo
        || c.codigo.toLowerCase().includes(termo)
        || c.nomeCliente?.toLowerCase().includes(termo)
        || c.mesaRelacao?.numero?.toLowerCase() === termo.replace(/^mesa\s*/, ''));
    const totalLista = lista.reduce((s, c) => s + Number(c.totalCalculado || 0), 0);

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Caixa</h1>
                    <p className="text-sm text-gray-500 mt-0.5">Dê baixa nas comandas pagas no estabelecimento.</p>
                </div>
                <button onClick={carregar} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-200 bg-white text-gray-700 hover:bg-gray-50 text-sm font-medium">
                    <RefreshCw className="w-4 h-4" /> Atualizar
                </button>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div role="tablist" className="flex gap-1 border-b border-gray-200">
                    {([['abertas', 'Em aberto'], ['pagas', 'Pagas hoje']] as const).map(([id, rotulo]) => (
                        <button
                            key={id}
                            role="tab"
                            aria-selected={situacao === id}
                            onClick={() => setSituacao(id)}
                            className={`px-4 py-2.5 -mb-px border-b-2 text-sm font-semibold transition-colors ${situacao === id ? 'border-[#e9463c] text-[#e9463c]' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                        >
                            {rotulo}
                        </button>
                    ))}
                </div>
                <div className="relative sm:w-72">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                    <input
                        value={busca}
                        onChange={e => setBusca(e.target.value)}
                        placeholder="Buscar comanda, cliente ou mesa"
                        autoComplete="off"
                        className="w-full pl-9 pr-3 py-2 bg-white border border-gray-200 rounded-lg text-sm text-gray-900 placeholder:text-gray-400 outline-none focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c]"
                    />
                </div>
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="hidden md:grid grid-cols-[1fr_1.3fr_0.7fr_0.6fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <span>Comanda</span><span>Cliente</span><span>{situacao === 'pagas' ? 'Forma' : 'Aberta há'}</span><span>Itens</span><span className="text-right">Total</span><span className="w-28 text-right">{situacao === 'pagas' ? 'Situação' : 'Ação'}</span>
                </div>
                {comandas === null && <p className="px-5 py-10 text-center text-sm text-gray-400">Carregando…</p>}
                {comandas !== null && lista.length === 0 && (
                    <p className="px-5 py-10 text-center text-sm text-gray-400">
                        {termo ? 'Nada encontrado.' : situacao === 'pagas' ? 'Nenhuma comanda paga hoje.' : 'Nenhuma comanda em aberto.'}
                    </p>
                )}
                <ul className="divide-y divide-gray-100">
                    {lista.map(c => {
                        const itens = c.pedidos.reduce((s, p) => s + p.itens.reduce((a, i) => a + i.quantidade, 0), 0);
                        const metodo = c.pedidos.find(p => p.metodoPagamento)?.metodoPagamento;
                        return (
                            <li key={c.id} className="grid grid-cols-2 md:grid-cols-[1fr_1.3fr_0.7fr_0.6fr_0.8fr_auto] gap-2 md:gap-4 px-5 py-4 items-center">
                                <div>
                                    <p className="text-sm font-bold text-gray-900">{c.mesaRelacao?.numero ? `${nomeMesa(c.mesaRelacao.numero)}` : 'Individual'}</p>
                                    <p className="text-xs font-mono text-gray-500">{c.codigo}</p>
                                </div>
                                <p className="text-sm text-gray-800 truncate">{c.nomeCliente || '—'}</p>
                                <p className="text-sm text-gray-600">{situacao === 'pagas' ? (metodo ? ROTULO_METODO[metodo] ?? metodo : '—') : aberta(c.createdAt)}</p>
                                <p className="text-sm text-gray-600">{itens} {itens === 1 ? 'item' : 'itens'}</p>
                                <p className="text-sm font-bold text-gray-900 md:text-right">{brl(Number(c.totalCalculado || 0))}</p>
                                <div className="md:w-28 flex md:justify-end">
                                    {situacao === 'pagas' ? (
                                        <span className="text-[11px] font-bold px-2 py-1 rounded-full bg-green-100 text-green-700">Paga</span>
                                    ) : (
                                        <button
                                            onClick={() => setBaixa(c)}
                                            disabled={!c.totalCalculado}
                                            title={!c.totalCalculado ? 'Comanda sem pedidos' : undefined}
                                            className="px-3 py-1.5 rounded-lg bg-[#e9463c] text-white text-xs font-bold hover:bg-[#d42e24] disabled:opacity-40"
                                        >
                                            Dar baixa
                                        </button>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
                {lista.length > 0 && (
                    <div className="flex items-center justify-between px-5 py-3 border-t border-gray-100 bg-gray-50 text-sm">
                        <span className="text-gray-600">{lista.length} {lista.length === 1 ? 'comanda' : 'comandas'}</span>
                        <span className="font-bold text-gray-900">{situacao === 'pagas' ? 'Recebido hoje' : 'Em aberto'}: {brl(totalLista)}</span>
                    </div>
                )}
            </div>

            {baixa && <ModalBaixa comanda={baixa} onFechar={() => setBaixa(null)} onPaga={() => { setBaixa(null); carregar(); }} />}
        </div>
    );
}

function ModalBaixa({ comanda, onFechar, onPaga }: { comanda: ComandaCaixa; onFechar: () => void; onPaga: () => void }) {
    const [metodo, setMetodo] = useState<string>('dinheiro');
    const [salvando, setSalvando] = useState(false);
    const confirmar = async () => {
        setSalvando(true);
        try {
            await api.post(`/caixa/comandas/${comanda.id}/pagar`, { metodoPagamento: metodo });
            toast.success(`Baixa registrada · ${comanda.mesaRelacao?.numero ? `${nomeMesa(comanda.mesaRelacao.numero)}` : comanda.codigo}`);
            onPaga();
        } catch (err: any) {
            toast.error(err?.message || 'Erro ao registrar o pagamento');
        } finally {
            setSalvando(false);
        }
    };
    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onFechar}>
            <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl shadow-2xl" onClick={e => e.stopPropagation()}>
                <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                    <div>
                        <h2 className="font-bold text-lg text-gray-900 flex items-center gap-2"><Receipt className="w-5 h-5 text-[#e9463c]" /> Dar baixa</h2>
                        <p className="text-sm text-gray-500">{comanda.mesaRelacao?.numero ? `${nomeMesa(comanda.mesaRelacao.numero)} · ` : ''}{comanda.nomeCliente} · {comanda.codigo}</p>
                    </div>
                    <button onClick={onFechar} aria-label="Fechar" className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"><X className="w-5 h-5 text-gray-500" /></button>
                </div>
                <div className="p-5 space-y-4">
                    <div className="flex items-baseline justify-between">
                        <span className="text-gray-600">Total da comanda</span>
                        <span className="text-2xl font-extrabold text-gray-900">{brl(Number(comanda.totalCalculado || 0))}</span>
                    </div>
                    <div>
                        <p className="text-sm font-semibold text-gray-700 mb-2">Como foi pago?</p>
                        <div className="grid grid-cols-2 gap-2">
                            {METODOS.map(({ id, rotulo, Icone }) => (
                                <button
                                    key={id}
                                    type="button"
                                    onClick={() => setMetodo(id)}
                                    aria-pressed={metodo === id}
                                    className={`flex items-center gap-2 px-3 py-3 rounded-xl border-2 text-sm font-semibold transition-colors ${metodo === id ? 'border-[#e9463c] bg-[#e9463c]/5 text-[#e9463c]' : 'border-gray-200 text-gray-700 hover:border-gray-300'}`}
                                >
                                    <Icone className="w-4 h-4" /> {rotulo}
                                </button>
                            ))}
                        </div>
                    </div>
                    <p className="text-xs text-gray-500">A comanda é fechada e os pedidos que ainda não foram liberados seguem para a produção.</p>
                    <div className="flex gap-3">
                        <button onClick={onFechar} className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50">Cancelar</button>
                        <button onClick={confirmar} disabled={salvando} className="flex-1 px-4 py-2.5 bg-[#e9463c] text-white rounded-xl font-bold hover:bg-[#d42e24] disabled:opacity-70 flex items-center justify-center gap-2">
                            {salvando && <Loader2 className="w-4 h-4 animate-spin" />} Confirmar pagamento
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
}
