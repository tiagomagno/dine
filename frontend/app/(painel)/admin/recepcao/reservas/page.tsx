'use client';

import { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import toast from 'react-hot-toast';
import { CalendarClock, Users, Plus, X, Loader2, Phone, Check, Trash2, Bell, Armchair } from 'lucide-react';
import { api } from '@/services/api';
import { fetchFeatureFlags, DEFAULT_FEATURES, type FeatureKey } from '@/lib/features';

import { nomeMesa } from '@/lib/mesa';
/* ─── Tipos ───────────────────────────────────────────────────────────── */

interface Reserva {
    id: string;
    nomeCliente: string;
    telefone: string;
    quantidadePessoas: number;
    dataHora: string;
    duracaoMinutos: number;
    observacoes?: string | null;
    status: 'pendente' | 'confirmada' | 'cancelada' | 'concluida';
    mesa?: { numero: string } | null;
    criadoPor?: { nome: string } | null;
}

interface ItemFila {
    id: string;
    nomeCliente: string;
    telefone?: string | null;
    quantidadePessoas: number;
    status: 'aguardando' | 'chamado' | 'sentado' | 'cancelado';
    createdAt: string;
}

interface Mesa { id: string; numero: string; capacidade: number; ativo?: boolean }

type Aba = 'reservas' | 'fila';
type Periodo = 'proximas' | 'hoje' | 'todas';

const STATUS_RESERVA: Record<Reserva['status'], { rotulo: string; classe: string }> = {
    pendente: { rotulo: 'Pendente', classe: 'bg-amber-100 text-amber-800' },
    confirmada: { rotulo: 'Confirmada', classe: 'bg-blue-100 text-blue-800' },
    concluida: { rotulo: 'Concluída', classe: 'bg-gray-100 text-gray-600' },
    cancelada: { rotulo: 'Cancelada', classe: 'bg-red-100 text-red-700' },
};

const STATUS_FILA: Record<ItemFila['status'], { rotulo: string; classe: string }> = {
    aguardando: { rotulo: 'Aguardando', classe: 'bg-amber-100 text-amber-800' },
    chamado: { rotulo: 'Chamado', classe: 'bg-blue-100 text-blue-800' },
    sentado: { rotulo: 'Sentado', classe: 'bg-green-100 text-green-700' },
    cancelado: { rotulo: 'Cancelado', classe: 'bg-red-100 text-red-700' },
};

const CAMPO = 'w-full px-3 py-2.5 bg-white border border-gray-300 rounded-xl text-sm text-gray-900 placeholder:text-gray-400 focus:ring-2 focus:ring-[#e9463c]/20 focus:border-[#e9463c] outline-none';

const hora = (d: Date) => d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
const dia = (d: Date) => d.toLocaleDateString('pt-BR', { weekday: 'short', day: '2-digit', month: '2-digit' });
const mesmoDia = (a: Date, b: Date) => a.toDateString() === b.toDateString();

/**
 * Recepção: Reservas (listagem + modal "Nova reserva") e Fila de Espera como
 * aba, com as mesmas interações. A aba da fila só aparece com o módulo ligado.
 */
function RecepcaoConteudo() {
    const router = useRouter();
    const params = useSearchParams();
    const [aba, setAba] = useState<Aba>(params.get('aba') === 'fila' ? 'fila' : 'reservas');
    const [features, setFeatures] = useState<Record<FeatureKey, boolean>>(DEFAULT_FEATURES);
    const [modal, setModal] = useState(false);

    useEffect(() => {
        const token = localStorage.getItem('token');
        if (token) fetchFeatureFlags(token).then(setFeatures).catch(() => {});
    }, []);

    const trocarAba = (nova: Aba) => {
        setAba(nova);
        router.replace(nova === 'fila' ? '/admin/recepcao/reservas?aba=fila' : '/admin/recepcao/reservas');
    };

    const filaLigada = features.fila_espera;

    return (
        <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
                <div>
                    <h1 className="text-2xl font-bold text-gray-900">Reservas</h1>
                    <p className="text-sm text-gray-500 mt-0.5">Agendamentos de mesa e fila de espera da casa.</p>
                </div>
                <button
                    onClick={() => setModal(true)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#e9463c] text-white text-sm font-semibold hover:bg-[#d42e24] shadow-sm"
                >
                    <Plus className="w-4 h-4" />
                    {aba === 'fila' ? 'Adicionar à fila' : 'Nova reserva'}
                </button>
            </div>

            <div role="tablist" className="flex gap-1 border-b border-gray-200">
                {([
                    { id: 'reservas', rotulo: 'Reservas', Icone: CalendarClock, mostrar: true },
                    { id: 'fila', rotulo: 'Fila de espera', Icone: Users, mostrar: filaLigada },
                ] as const).filter(t => t.mostrar).map(({ id, rotulo, Icone }) => (
                    <button
                        key={id}
                        role="tab"
                        aria-selected={aba === id}
                        onClick={() => trocarAba(id)}
                        className={`flex items-center gap-2 px-4 py-3 -mb-px border-b-2 text-sm font-semibold transition-colors ${aba === id ? 'border-[#e9463c] text-[#e9463c]' : 'border-transparent text-gray-500 hover:text-gray-900'}`}
                    >
                        <Icone className="w-4 h-4" /> {rotulo}
                    </button>
                ))}
            </div>

            {aba === 'reservas' || !filaLigada
                ? <AbaReservas modalAberto={modal} fecharModal={() => setModal(false)} />
                : <AbaFila modalAberto={modal} fecharModal={() => setModal(false)} />}
        </div>
    );
}

// useSearchParams exige Suspense no build do Next 14
export default function RecepcaoPage() {
    return <Suspense fallback={null}><RecepcaoConteudo /></Suspense>;
}

/* ─── Aba Reservas ────────────────────────────────────────────────────── */

function AbaReservas({ modalAberto, fecharModal }: { modalAberto: boolean; fecharModal: () => void }) {
    const [reservas, setReservas] = useState<Reserva[] | null>(null);
    const [periodo, setPeriodo] = useState<Periodo>('proximas');

    const carregar = useCallback(async () => {
        try { setReservas(await api.get<Reserva[]>('/gestor/recepcao/reservas')); }
        catch { toast.error('Erro ao carregar reservas'); setReservas([]); }
    }, []);
    useEffect(() => { carregar(); }, [carregar]);

    const visiveis = useMemo(() => {
        const agora = new Date();
        return (reservas ?? []).filter((r) => {
            const inicio = new Date(r.dataHora);
            const fim = new Date(inicio.getTime() + r.duracaoMinutos * 60000);
            if (periodo === 'hoje') return mesmoDia(inicio, agora);
            if (periodo === 'proximas') return fim >= agora && r.status !== 'cancelada' && r.status !== 'concluida';
            return true;
        });
    }, [reservas, periodo]);

    const mudarStatus = async (id: string, status: Reserva['status']) => {
        try {
            await api.patch(`/gestor/recepcao/reservas/${id}/status`, { status });
            setReservas(prev => (prev ?? []).map(r => (r.id === id ? { ...r, status } : r)));
        } catch { toast.error('Erro ao atualizar a reserva'); }
    };
    const excluir = async (id: string) => {
        if (!confirm('Excluir esta reserva?')) return;
        try {
            await api.delete(`/gestor/recepcao/reservas/${id}`);
            setReservas(prev => (prev ?? []).filter(r => r.id !== id));
        } catch { toast.error('Erro ao excluir a reserva'); }
    };

    return (
        <>
            <div className="flex items-center gap-2">
                {([['proximas', 'Próximas'], ['hoje', 'Hoje'], ['todas', 'Todas']] as const).map(([id, rotulo]) => (
                    <button
                        key={id}
                        onClick={() => setPeriodo(id)}
                        className={`px-4 py-1.5 rounded-full text-sm font-semibold transition-colors ${periodo === id ? 'bg-gray-900 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'}`}
                    >
                        {rotulo}
                    </button>
                ))}
            </div>

            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="hidden md:grid grid-cols-[1.1fr_1.4fr_0.6fr_1fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <span>Vigência</span><span>Cliente</span><span>Mesa</span><span>Agendado por</span><span>Status</span><span className="w-40 text-right">Ações</span>
                </div>
                {reservas === null && <p className="px-5 py-10 text-center text-sm text-gray-400">Carregando…</p>}
                {reservas !== null && visiveis.length === 0 && (
                    <p className="px-5 py-10 text-center text-sm text-gray-400">Nenhuma reserva {periodo === 'hoje' ? 'para hoje' : periodo === 'proximas' ? 'por vir' : 'cadastrada'}.</p>
                )}
                <ul className="divide-y divide-gray-100">
                    {visiveis.map((r) => {
                        const inicio = new Date(r.dataHora);
                        const fim = new Date(inicio.getTime() + r.duracaoMinutos * 60000);
                        const st = STATUS_RESERVA[r.status];
                        const aberta = r.status === 'pendente' || r.status === 'confirmada';
                        return (
                            <li key={r.id} className="grid grid-cols-1 md:grid-cols-[1.1fr_1.4fr_0.6fr_1fr_0.8fr_auto] gap-2 md:gap-4 px-5 py-4 md:items-center">
                                <div>
                                    <p className="text-sm font-semibold text-gray-900 capitalize">{dia(inicio)}</p>
                                    <p className="text-xs text-gray-500">{hora(inicio)} – {hora(fim)}</p>
                                </div>
                                <div className="min-w-0">
                                    <p className="text-sm font-semibold text-gray-900 truncate">{r.nomeCliente}</p>
                                    <p className="text-xs text-gray-500 flex items-center gap-2">
                                        <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" />{r.telefone}</span>
                                        <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" />{r.quantidadePessoas}</span>
                                    </p>
                                    {r.observacoes && <p className="text-xs text-gray-400 italic truncate">{r.observacoes}</p>}
                                </div>
                                <p className="text-sm text-gray-700">{r.mesa?.numero ? `${nomeMesa(r.mesa.numero)}` : <span className="text-gray-400">—</span>}</p>
                                <p className="text-sm text-gray-700 truncate">{r.criadoPor?.nome ?? <span className="text-gray-400">—</span>}</p>
                                <span className={`justify-self-start text-[11px] font-bold px-2 py-1 rounded-full ${st.classe}`}>{st.rotulo}</span>
                                <div className="flex items-center gap-1 md:justify-end md:w-40">
                                    {r.status === 'pendente' && (
                                        <button onClick={() => mudarStatus(r.id, 'confirmada')} title="Confirmar" className="px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50">Confirmar</button>
                                    )}
                                    {aberta && (
                                        <>
                                            <button onClick={() => mudarStatus(r.id, 'concluida')} title="Cliente chegou" aria-label="Concluir" className="p-2 rounded-lg text-green-700 hover:bg-green-50"><Check className="w-4 h-4" /></button>
                                            <button onClick={() => mudarStatus(r.id, 'cancelada')} title="Cancelar" aria-label="Cancelar" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"><X className="w-4 h-4" /></button>
                                        </>
                                    )}
                                    <button onClick={() => excluir(r.id)} title="Excluir" aria-label="Excluir" className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                                </div>
                            </li>
                        );
                    })}
                </ul>
            </div>

            {modalAberto && <ModalReserva onFechar={fecharModal} onCriada={(r) => { setReservas(prev => [...(prev ?? []), r].sort((a, b) => a.dataHora.localeCompare(b.dataHora))); fecharModal(); }} />}
        </>
    );
}

function ModalReserva({ onFechar, onCriada }: { onFechar: () => void; onCriada: (r: Reserva) => void }) {
    const hoje = new Date();
    const [form, setForm] = useState({
        nomeCliente: '', telefone: '', quantidadePessoas: '2',
        data: hoje.toISOString().slice(0, 10), hora: '20:00', duracaoMinutos: '120', mesaId: '', observacoes: '',
    });
    const [mesas, setMesas] = useState<Mesa[]>([]);
    const [salvando, setSalvando] = useState(false);

    useEffect(() => {
        api.get<any>('/gestor/mesas').then(d => setMesas((Array.isArray(d) ? d : d.mesas || []).filter((m: Mesa) => m.ativo !== false))).catch(() => setMesas([]));
    }, []);

    const salvar = async (e: React.FormEvent) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const dataHora = new Date(`${form.data}T${form.hora}:00`);
            const r = await api.post<Reserva>('/gestor/recepcao/reservas', {
                nomeCliente: form.nomeCliente.trim(),
                telefone: form.telefone.trim(),
                quantidadePessoas: Number(form.quantidadePessoas),
                dataHora: dataHora.toISOString(),
                duracaoMinutos: Number(form.duracaoMinutos),
                mesaId: form.mesaId || undefined,
                observacoes: form.observacoes.trim() || undefined,
            });
            toast.success('Reserva criada');
            onCriada(r);
        } catch (err: any) {
            toast.error(err?.message || 'Erro ao criar a reserva');
        } finally {
            setSalvando(false);
        }
    };

    const pessoas = Number(form.quantidadePessoas) || 0;
    const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => setForm(p => ({ ...p, [k]: e.target.value }));

    return (
        <Modal titulo="Nova reserva" onFechar={onFechar}>
            <form onSubmit={salvar} className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <Campo rotulo="Nome do cliente"><input required value={form.nomeCliente} onChange={set('nomeCliente')} className={CAMPO} placeholder="Ex: Maria Souza" /></Campo>
                    <Campo rotulo="Telefone"><input required type="tel" value={form.telefone} onChange={set('telefone')} className={CAMPO} placeholder="(11) 99999-9999" /></Campo>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <Campo rotulo="Pessoas"><input required type="number" min={1} max={50} value={form.quantidadePessoas} onChange={set('quantidadePessoas')} className={CAMPO} /></Campo>
                    <Campo rotulo="Data"><input required type="date" value={form.data} onChange={set('data')} onClick={e => (e.currentTarget as HTMLInputElement).showPicker?.()} className={CAMPO} /></Campo>
                    <Campo rotulo="Hora"><input required type="time" value={form.hora} onChange={set('hora')} onClick={e => (e.currentTarget as HTMLInputElement).showPicker?.()} className={CAMPO} /></Campo>
                    <Campo rotulo="Duração">
                        <select value={form.duracaoMinutos} onChange={set('duracaoMinutos')} className={CAMPO}>
                            {[60, 90, 120, 180, 240].map(m => <option key={m} value={m}>{m % 60 ? `${Math.floor(m / 60)}h${m % 60}` : `${m / 60}h`}</option>)}
                        </select>
                    </Campo>
                </div>
                <Campo rotulo="Mesa (opcional)">
                    <select value={form.mesaId} onChange={set('mesaId')} className={CAMPO}>
                        <option value="">Sem mesa definida</option>
                        {mesas.map(m => (
                            <option key={m.id} value={m.id}>Mesa {m.numero} · até {m.capacidade} pessoas{pessoas > m.capacidade ? ' (pequena)' : ''}</option>
                        ))}
                    </select>
                </Campo>
                <Campo rotulo="Observações (opcional)"><textarea rows={2} value={form.observacoes} onChange={set('observacoes')} className={CAMPO} placeholder="Aniversário, cadeirinha de bebê…" /></Campo>
                <p className="text-xs text-gray-500">O sistema registra você como quem fez o agendamento.</p>
                <BotoesModal onCancelar={onFechar} salvando={salvando} rotulo="Criar reserva" />
            </form>
        </Modal>
    );
}

/* ─── Aba Fila de espera ──────────────────────────────────────────────── */

function AbaFila({ modalAberto, fecharModal }: { modalAberto: boolean; fecharModal: () => void }) {
    const [fila, setFila] = useState<ItemFila[] | null>(null);
    const [, forcar] = useState(0);

    const carregar = useCallback(async () => {
        try { setFila(await api.get<ItemFila[]>('/gestor/recepcao/fila')); }
        catch { toast.error('Erro ao carregar a fila'); setFila([]); }
    }, []);
    useEffect(() => {
        carregar();
        const t = setInterval(() => forcar(x => x + 1), 30000); // atualiza o "esperando há"
        return () => clearInterval(t);
    }, [carregar]);

    const ativos = (fila ?? []).filter(f => f.status === 'aguardando' || f.status === 'chamado');
    const encerrados = (fila ?? []).filter(f => f.status === 'sentado' || f.status === 'cancelado');

    const mudarStatus = async (id: string, status: ItemFila['status']) => {
        try {
            await api.patch(`/gestor/recepcao/fila/${id}/status`, { status });
            setFila(prev => (prev ?? []).map(f => (f.id === id ? { ...f, status } : f)));
        } catch { toast.error('Erro ao atualizar a fila'); }
    };
    const remover = async (id: string) => {
        if (!confirm('Remover da fila?')) return;
        try {
            await api.delete(`/gestor/recepcao/fila/${id}`);
            setFila(prev => (prev ?? []).filter(f => f.id !== id));
        } catch { toast.error('Erro ao remover da fila'); }
    };

    const espera = (iso: string) => {
        const min = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 60000));
        return min < 60 ? `${min} min` : `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
    };

    const linha = (f: ItemFila, posicao?: number) => {
        const st = STATUS_FILA[f.status];
        return (
            <li key={f.id} className="grid grid-cols-1 md:grid-cols-[0.4fr_1.6fr_0.8fr_0.8fr_auto] gap-2 md:gap-4 px-5 py-4 md:items-center">
                <span className="text-lg font-bold text-gray-900">{posicao ? `${posicao}º` : '—'}</span>
                <div className="min-w-0">
                    <p className="text-sm font-semibold text-gray-900 truncate">{f.nomeCliente}</p>
                    <p className="text-xs text-gray-500 flex items-center gap-2">
                        {f.telefone && <span className="inline-flex items-center gap-1"><Phone className="w-3 h-3" />{f.telefone}</span>}
                        <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" />{f.quantidadePessoas}</span>
                    </p>
                </div>
                <p className="text-sm text-gray-700">{espera(f.createdAt)}</p>
                <span className={`justify-self-start text-[11px] font-bold px-2 py-1 rounded-full ${st.classe}`}>{st.rotulo}</span>
                <div className="flex items-center gap-1 md:justify-end md:w-40">
                    {f.status === 'aguardando' && (
                        <button onClick={() => mudarStatus(f.id, 'chamado')} title="Chamar" className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50"><Bell className="w-3.5 h-3.5" />Chamar</button>
                    )}
                    {(f.status === 'aguardando' || f.status === 'chamado') && (
                        <>
                            <button onClick={() => mudarStatus(f.id, 'sentado')} title="Sentou" aria-label="Sentou" className="p-2 rounded-lg text-green-700 hover:bg-green-50"><Armchair className="w-4 h-4" /></button>
                            <button onClick={() => mudarStatus(f.id, 'cancelado')} title="Desistiu" aria-label="Desistiu" className="p-2 rounded-lg text-gray-500 hover:bg-gray-100"><X className="w-4 h-4" /></button>
                        </>
                    )}
                    <button onClick={() => remover(f.id)} title="Remover" aria-label="Remover" className="p-2 rounded-lg text-gray-400 hover:text-red-600 hover:bg-red-50"><Trash2 className="w-4 h-4" /></button>
                </div>
            </li>
        );
    };

    return (
        <>
            <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden">
                <div className="hidden md:grid grid-cols-[0.4fr_1.6fr_0.8fr_0.8fr_auto] gap-4 px-5 py-3 border-b border-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-500">
                    <span>Posição</span><span>Cliente</span><span>Esperando há</span><span>Status</span><span className="w-40 text-right">Ações</span>
                </div>
                {fila === null && <p className="px-5 py-10 text-center text-sm text-gray-400">Carregando…</p>}
                {fila !== null && ativos.length === 0 && <p className="px-5 py-10 text-center text-sm text-gray-400">Ninguém na fila agora.</p>}
                <ul className="divide-y divide-gray-100">{ativos.map((f, i) => linha(f, i + 1))}</ul>
            </div>

            {encerrados.length > 0 && (
                <div className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden opacity-80">
                    <p className="px-5 py-3 border-b border-gray-100 text-xs font-semibold uppercase tracking-wide text-gray-500">Atendidos e desistências</p>
                    <ul className="divide-y divide-gray-100">{encerrados.map(f => linha(f))}</ul>
                </div>
            )}

            {modalAberto && <ModalFila onFechar={fecharModal} onAdicionado={(f) => { setFila(prev => [...(prev ?? []), f]); fecharModal(); }} />}
        </>
    );
}

function ModalFila({ onFechar, onAdicionado }: { onFechar: () => void; onAdicionado: (f: ItemFila) => void }) {
    const [form, setForm] = useState({ nomeCliente: '', telefone: '', quantidadePessoas: '2' });
    const [salvando, setSalvando] = useState(false);
    const salvar = async (e: React.FormEvent) => {
        e.preventDefault();
        setSalvando(true);
        try {
            const f = await api.post<ItemFila>('/gestor/recepcao/fila', {
                nomeCliente: form.nomeCliente.trim(),
                telefone: form.telefone.trim() || undefined,
                quantidadePessoas: Number(form.quantidadePessoas),
            });
            toast.success('Adicionado à fila');
            onAdicionado(f);
        } catch (err: any) {
            toast.error(err?.message || 'Erro ao adicionar à fila');
        } finally {
            setSalvando(false);
        }
    };
    return (
        <Modal titulo="Adicionar à fila" onFechar={onFechar}>
            <form onSubmit={salvar} className="space-y-4">
                <Campo rotulo="Nome do cliente"><input required value={form.nomeCliente} onChange={e => setForm(p => ({ ...p, nomeCliente: e.target.value }))} className={CAMPO} placeholder="Ex: João" /></Campo>
                <div className="grid grid-cols-2 gap-3">
                    <Campo rotulo="Telefone (opcional)"><input type="tel" value={form.telefone} onChange={e => setForm(p => ({ ...p, telefone: e.target.value }))} className={CAMPO} placeholder="(11) 99999-9999" /></Campo>
                    <Campo rotulo="Pessoas"><input required type="number" min={1} max={50} value={form.quantidadePessoas} onChange={e => setForm(p => ({ ...p, quantidadePessoas: e.target.value }))} className={CAMPO} /></Campo>
                </div>
                <BotoesModal onCancelar={onFechar} salvando={salvando} rotulo="Adicionar" />
            </form>
        </Modal>
    );
}

/* ─── Peças comuns ────────────────────────────────────────────────────── */

function Modal({ titulo, onFechar, children }: { titulo: string; onFechar: () => void; children: React.ReactNode }) {
    return (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-end sm:items-center justify-center p-0 sm:p-4" onClick={onFechar}>
            <div className="bg-white w-full sm:max-w-lg rounded-t-2xl sm:rounded-2xl shadow-2xl max-h-[92vh] overflow-y-auto" onClick={e => e.stopPropagation()}>
                <div className="p-5 border-b border-gray-100 flex items-center justify-between">
                    <h2 className="font-bold text-lg text-gray-900">{titulo}</h2>
                    <button type="button" onClick={onFechar} aria-label="Fechar" className="p-2 rounded-full bg-gray-100 hover:bg-gray-200"><X className="w-5 h-5 text-gray-500" /></button>
                </div>
                <div className="p-5">{children}</div>
            </div>
        </div>
    );
}

function Campo({ rotulo, children }: { rotulo: string; children: React.ReactNode }) {
    return (
        <label className="block">
            <span className="block text-sm font-semibold text-gray-700 mb-1.5">{rotulo}</span>
            {children}
        </label>
    );
}

function BotoesModal({ onCancelar, salvando, rotulo }: { onCancelar: () => void; salvando: boolean; rotulo: string }) {
    return (
        <div className="flex gap-3 pt-2">
            <button type="button" onClick={onCancelar} className="flex-1 px-4 py-2.5 border border-gray-200 text-gray-700 rounded-xl font-semibold hover:bg-gray-50">Cancelar</button>
            <button type="submit" disabled={salvando} className="flex-1 px-4 py-2.5 bg-[#e9463c] text-white rounded-xl font-bold hover:bg-[#d42e24] disabled:opacity-70 flex items-center justify-center gap-2">
                {salvando && <Loader2 className="w-4 h-4 animate-spin" />} {rotulo}
            </button>
        </div>
    );
}
