'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, Search, Bell, Volume2, VolumeX, Menu, Eye, Pause, Play, ChevronDown, UserCog } from 'lucide-react';
import toast from 'react-hot-toast';
import { io, Socket } from 'socket.io-client';
import { config } from '@/lib/config';
import { obterStatusHorario } from '@/lib/horario';
import { cn } from '@/lib/utils';
import { useAuth } from '@/contexts/AuthContext';
import { avisarChamado, avisarPronto, prepararAviso } from '@/lib/aviso';
import { nomeMesa } from '@/lib/mesa';

interface HeaderProps {
    userName?: string;
    nomeCompleto?: string;
    userRole?: string;
    estabelecimentoId?: string;
    onMenuClick?: () => void;
    slug?: string;
    lojaCfg?: Record<string, unknown> | null;
    pausandoLoja?: boolean;
    onTogglePausaLoja?: () => void;
    /** Equipe (não gestor): esconde controles da loja, busca, pedidos e perfil */
    equipe?: boolean;
    /** Garçom: aviso (som e vibração) só quando um pedido do salão fica pronto */
    garcom?: boolean;
}

const STATUS_AGUARDANDO = ['recebido', 'pago', 'aguardando_pagamento', 'confirmado'];

/** Beep de duas notas gerado via Web Audio API — sem depender de um arquivo de áudio */
function tocarBeepNovoPedido() {
    try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        const ctx = new Ctx();
        const tocarNota = (freq: number, inicio: number, duracao: number) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = 'sine';
            osc.frequency.value = freq;
            gain.gain.setValueAtTime(0, ctx.currentTime + inicio);
            gain.gain.linearRampToValueAtTime(0.2, ctx.currentTime + inicio + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + inicio + duracao);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(ctx.currentTime + inicio);
            osc.stop(ctx.currentTime + inicio + duracao);
        };
        tocarNota(880, 0, 0.15);
        tocarNota(1175, 0.15, 0.2);
    } catch { /* Web Audio indisponível — ignora silenciosamente */ }
}

function iniciais(nome?: string): string {
    if (!nome) return '?';
    const partes = nome.trim().split(/\s+/).filter(Boolean);
    if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
    return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}

export default function Header({ userName, nomeCompleto, userRole, estabelecimentoId, onMenuClick, slug, lojaCfg, pausandoLoja, onTogglePausaLoja, equipe = false, garcom = false }: HeaderProps) {
    const router = useRouter();
    const { logout } = useAuth();
    const [somAtivo, setSomAtivo] = useState(true);
    const [pedidosAguardando, setPedidosAguardando] = useState(0);
    const [busca, setBusca] = useState('');
    const [menuAberto, setMenuAberto] = useState(false);
    const menuRef = useRef<HTMLDivElement | null>(null);
    const socketRef = useRef<Socket | null>(null);

    // Fecha o menu do usuário ao clicar fora ou apertar Esc
    useEffect(() => {
        if (!menuAberto) return;
        const fecharClique = (e: MouseEvent) => {
            if (menuRef.current && !menuRef.current.contains(e.target as Node)) setMenuAberto(false);
        };
        const fecharEsc = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuAberto(false); };
        document.addEventListener('mousedown', fecharClique);
        document.addEventListener('keydown', fecharEsc);
        return () => {
            document.removeEventListener('mousedown', fecharClique);
            document.removeEventListener('keydown', fecharEsc);
        };
    }, [menuAberto]);

    useEffect(() => {
        const salvo = localStorage.getItem('somNotificacao');
        setSomAtivo(salvo !== 'false');
    }, []);

    useEffect(() => (garcom ? prepararAviso() : undefined), [garcom]);

    const carregarPedidosAguardando = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${config.socketUrl}/api/gestor/pedidos?status=${STATUS_AGUARDANDO.join(',')}&abertas=1&limit=50`, {
                headers: { Authorization: `Bearer ${token}` },
            });
            if (res.ok) {
                const data = await res.json();
                setPedidosAguardando(Array.isArray(data) ? data.length : 0);
            }
        } catch { /* silencioso — não é crítico */ }
    };

    useEffect(() => {
        if (!estabelecimentoId) return;

        // A lista de pedidos é só do gestor; a equipe fica apenas com o som
        const atualizarSino = () => { if (!equipe) carregarPedidosAguardando(); };
        atualizarSino();
        const poll = setInterval(atualizarSino, 30000);

        // A sala da loja exige o token de login (o servidor confere a equipe)
        const socket = io(config.socketUrl, { auth: { token: localStorage.getItem('token') } });
        socketRef.current = socket;
        // Reentra na sala após reconexão (o servidor esquece as salas ao cair)
        socket.on('connect', () => socket.emit('join:estabelecimento', estabelecimentoId));
        // Garçom: só interessa o que ficou pronto; pedido novo é da produção
        socket.on('pedido:atualizado', (pedido) => {
            if (!garcom || pedido?.status !== 'pronto' || pedido.comanda?.tipoComanda === 'delivery') return;
            avisarPronto({ som: localStorage.getItem('somNotificacao') !== 'false' });
            const mesa = nomeMesa(pedido.comanda?.mesaRelacao?.numero ?? pedido.comanda?.mesa) || 'Sem mesa';
            toast.success(`Pronto: ${mesa} · ${pedido.comanda?.nomeCliente ?? ''}`, { duration: 8000 });
            // A tela do garçom recarrega na hora, sem esperar o próximo ciclo
            window.dispatchEvent(new Event('dine:pedido-pronto'));
        });
        socket.on('garcom:chamado', (chamado) => {
            if (!garcom) return;
            avisarChamado({ som: localStorage.getItem('somNotificacao') !== 'false' });
            const motivo = chamado?.tipo === 'conta' ? 'pediu a conta' : 'está chamando';
            toast(`🔔 ${nomeMesa(chamado?.mesa) || 'Sem mesa'} · ${chamado?.nomeCliente ?? ''} ${motivo}`, { duration: 8000 });
            window.dispatchEvent(new Event('dine:chamado'));
        });
        // Outro garçom assumiu: a lista dos demais se atualiza
        socket.on('garcom:atendido', () => window.dispatchEvent(new Event('dine:chamado')));
        socket.on('pedido:novo', () => {
            if (garcom) return;
            atualizarSino();
            if (localStorage.getItem('somNotificacao') !== 'false') {
                tocarBeepNovoPedido();
            }
            toast('🔔 Novo pedido recebido!');
        });

        return () => {
            clearInterval(poll);
            socket.emit('leave:estabelecimento', estabelecimentoId);
            socket.disconnect();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [estabelecimentoId, equipe, garcom]);

    const toggleSom = () => {
        const novo = !somAtivo;
        setSomAtivo(novo);
        localStorage.setItem('somNotificacao', String(novo));
        if (novo) {
            if (garcom) avisarPronto();
            else tocarBeepNovoPedido();
        }
        const aviso = garcom ? 'Som de pedido pronto' : 'Som de novos pedidos';
        toast.success(`${aviso} ${novo ? 'ativado' : 'desativado'}`);
    };

    const handleBusca = (e: React.FormEvent) => {
        e.preventDefault();
        if (!busca.trim()) return;
        router.push(`/admin/produtos?q=${encodeURIComponent(busca.trim())}`);
    };

    const handleLogout = () => {
        localStorage.removeItem('comandaCodigo');
        localStorage.removeItem('comandaId');
        localStorage.removeItem('formaPagamento');
        localStorage.removeItem('mesa');

        toast.success('Logout realizado com sucesso!');
        // Encerra a sessão e volta à tela de entrada da função (equipe ou gestor)
        logout();
    };

    const statusHorario = obterStatusHorario(lojaCfg ?? null);
    const pausaManual = lojaCfg?.pausaManual === true;
    const lojaAberta = !pausaManual && statusHorario.aberto;

    return (
        <div className="bg-white shadow-sm border-b border-gray-200 px-6 py-3">
            <div className="flex items-center justify-between gap-4">
                {/* Hambúrguer (mobile) + data em destaque + busca */}
                <div className="flex items-center gap-3 md:gap-6 min-w-0">
                    <button
                        onClick={onMenuClick}
                        className="md:hidden p-2 -ml-2 text-gray-500 hover:bg-gray-100 rounded-lg shrink-0"
                        aria-label="Abrir menu"
                    >
                        <Menu className="w-5 h-5" />
                    </button>
                    {lojaCfg && !equipe && (
                        <div className="hidden md:flex items-center gap-3 shrink-0 pr-4 border-r border-gray-200">
                            <span className={cn('w-2 h-2 rounded-full shrink-0', lojaAberta ? 'bg-green-500' : 'bg-gray-300')} />
                            <div className="leading-tight hidden lg:block">
                                <p className="text-xs font-bold text-gray-800">
                                    {pausaManual ? 'Loja pausada' : lojaAberta ? 'Loja aberta' : 'Loja fechada'}
                                </p>
                                <p className="text-[11px] text-gray-400">
                                    {pausaManual ? 'Não recebendo pedidos' : lojaAberta ? 'Recebendo pedidos' : statusHorario.texto}
                                </p>
                            </div>
                            {slug && (
                                <button
                                    onClick={() => router.push('/admin/loja/configuracoes')}
                                    title="Ver como o cliente vê sua loja"
                                    className="flex items-center gap-1 text-xs font-semibold text-[#e9463c] hover:text-[#d42e24] whitespace-nowrap"
                                >
                                    Ver loja
                                    <Eye className="w-3.5 h-3.5" />
                                </button>
                            )}
                            {onTogglePausaLoja && (
                                <button
                                    onClick={onTogglePausaLoja}
                                    disabled={pausandoLoja}
                                    className={cn(
                                        'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors disabled:opacity-50',
                                        pausaManual ? 'bg-green-600 text-white hover:bg-green-700' : 'bg-red-50 text-red-600 hover:bg-red-100'
                                    )}
                                >
                                    {pausaManual ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
                                    {pausaManual ? 'Retomar' : 'Pausar'}
                                </button>
                            )}
                        </div>
                    )}
                    {!equipe && (
                        <form onSubmit={handleBusca} className="hidden md:block relative w-40 lg:w-64 shrink-0">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <input
                                type="text"
                                value={busca}
                                onChange={(e) => setBusca(e.target.value)}
                                placeholder="Buscar pedido, cliente…"
                                className="w-full pl-9 pr-3 py-2 bg-gray-100 rounded-lg text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#e9463c]/20 transition-all"
                            />
                        </form>
                    )}
                </div>

                {/* Ações */}
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        onClick={toggleSom}
                        title={`${somAtivo ? 'Desativar' : 'Ativar'} som de ${garcom ? 'pedido pronto' : 'novos pedidos'}`}
                        className={`p-2 rounded-lg transition-colors ${somAtivo ? 'text-gray-500 hover:bg-gray-100' : 'text-gray-300 hover:bg-gray-100'}`}
                    >
                        {somAtivo ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </button>

                    {!equipe && (
                        <button
                            onClick={() => router.push('/admin/pedidos')}
                            title={pedidosAguardando > 0 ? `${pedidosAguardando} pedido(s) aguardando atenção` : 'Nenhum pedido aguardando'}
                            className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                        >
                            <Bell className="w-5 h-5" />
                            {pedidosAguardando > 0 && (
                                <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e9463c] text-white text-[10px] font-bold flex items-center justify-center">
                                    {pedidosAguardando > 9 ? '9+' : pedidosAguardando}
                                </span>
                            )}
                        </button>
                    )}

                    <div className="w-px h-8 bg-gray-200 mx-1" />

                    {/* Menu do usuário: perfil e sair */}
                    <div className="relative" ref={menuRef}>
                        <button
                            onClick={() => setMenuAberto(v => !v)}
                            aria-haspopup="menu"
                            aria-expanded={menuAberto}
                            className="flex items-center gap-2.5 pl-1 pr-2 py-1 rounded-lg hover:bg-gray-100 transition-colors"
                        >
                            <div className="w-9 h-9 rounded-full bg-[#e9463c]/10 text-[#e9463c] font-bold text-sm flex items-center justify-center shrink-0">
                                {iniciais(nomeCompleto || userName)}
                            </div>
                            <div className="hidden sm:block text-left">
                                {userName && <p className="text-sm font-semibold text-gray-900 leading-tight">{userName}</p>}
                                {userRole && <p className="text-xs text-gray-500 leading-tight">{userRole}</p>}
                            </div>
                            <ChevronDown className={cn('w-4 h-4 text-gray-400 transition-transform', menuAberto && 'rotate-180')} />
                        </button>

                        {menuAberto && (
                            <div role="menu" className="absolute right-0 mt-2 w-52 bg-white rounded-xl border border-gray-100 shadow-lg py-1.5 z-50">
                                {!equipe && (
                                    <button
                                        role="menuitem"
                                        onClick={() => { setMenuAberto(false); router.push('/admin/configuracoes'); }}
                                        className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                                    >
                                        <UserCog className="w-4 h-4 text-gray-400" />
                                        Perfil
                                    </button>
                                )}
                                {/* Em telas pequenas os controles da loja saem do topo e ficam aqui */}
                                {lojaCfg && !equipe && (
                                    <div className="md:hidden">
                                        <div className="my-1 h-px bg-gray-100" />
                                        <p className="px-4 pt-1.5 pb-1 text-[11px] font-semibold text-gray-400">
                                            {pausaManual ? 'Loja pausada' : lojaAberta ? 'Loja aberta' : 'Loja fechada'}
                                        </p>
                                        {slug && (
                                            <button
                                                role="menuitem"
                                                onClick={() => { setMenuAberto(false); router.push('/admin/loja/configuracoes'); }}
                                                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50"
                                            >
                                                <Eye className="w-4 h-4 text-gray-400" />
                                                Ver loja
                                            </button>
                                        )}
                                        {onTogglePausaLoja && (
                                            <button
                                                role="menuitem"
                                                onClick={() => { setMenuAberto(false); onTogglePausaLoja(); }}
                                                disabled={pausandoLoja}
                                                className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                                            >
                                                {pausaManual ? <Play className="w-4 h-4 text-gray-400" /> : <Pause className="w-4 h-4 text-gray-400" />}
                                                {pausaManual ? 'Retomar pedidos' : 'Pausar pedidos'}
                                            </button>
                                        )}
                                    </div>
                                )}
                                <div className="my-1 h-px bg-gray-100" />
                                <button
                                    role="menuitem"
                                    onClick={handleLogout}
                                    className="w-full flex items-center gap-2.5 px-4 py-2.5 text-sm text-red-600 hover:bg-red-50"
                                >
                                    <LogOut className="w-4 h-4" />
                                    Sair
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
}
