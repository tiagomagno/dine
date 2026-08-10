'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { LogOut, Search, Bell, Volume2, VolumeX, Menu, ExternalLink, Pause, Play } from 'lucide-react';
import toast from 'react-hot-toast';
import { io, Socket } from 'socket.io-client';
import { config } from '@/lib/config';
import { obterStatusHorario } from '@/lib/horario';
import { cn } from '@/lib/utils';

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

export default function Header({ userName, nomeCompleto, userRole, estabelecimentoId, onMenuClick, slug, lojaCfg, pausandoLoja, onTogglePausaLoja }: HeaderProps) {
    const router = useRouter();
    const [somAtivo, setSomAtivo] = useState(true);
    const [pedidosAguardando, setPedidosAguardando] = useState(0);
    const [busca, setBusca] = useState('');
    const socketRef = useRef<Socket | null>(null);

    useEffect(() => {
        const salvo = localStorage.getItem('somNotificacao');
        setSomAtivo(salvo !== 'false');
    }, []);

    const carregarPedidosAguardando = async () => {
        try {
            const token = localStorage.getItem('token');
            const res = await fetch(`${config.socketUrl}/api/gestor/pedidos?status=${STATUS_AGUARDANDO.join(',')}&limit=50`, {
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

        carregarPedidosAguardando();
        const poll = setInterval(carregarPedidosAguardando, 30000);

        const socket = io(config.socketUrl);
        socketRef.current = socket;
        socket.emit('join:estabelecimento', estabelecimentoId);
        socket.on('pedido:novo', () => {
            carregarPedidosAguardando();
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
    }, [estabelecimentoId]);

    const toggleSom = () => {
        const novo = !somAtivo;
        setSomAtivo(novo);
        localStorage.setItem('somNotificacao', String(novo));
        if (novo) tocarBeepNovoPedido();
        toast.success(novo ? 'Som de novos pedidos ativado' : 'Som de novos pedidos desativado');
    };

    const handleBusca = (e: React.FormEvent) => {
        e.preventDefault();
        if (!busca.trim()) return;
        router.push(`/admin/produtos?q=${encodeURIComponent(busca.trim())}`);
    };

    const handleLogout = () => {
        localStorage.removeItem('token');
        localStorage.removeItem('comandaCodigo');
        localStorage.removeItem('comandaId');
        localStorage.removeItem('formaPagamento');
        localStorage.removeItem('mesa');

        toast.success('Logout realizado com sucesso!');
        router.push('/auth/login');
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
                    {lojaCfg && (
                        <div className="hidden lg:flex items-center gap-3 shrink-0 pr-4 border-r border-gray-200">
                            <span className={cn('w-2 h-2 rounded-full shrink-0', lojaAberta ? 'bg-green-500' : 'bg-gray-300')} />
                            <div className="leading-tight">
                                <p className="text-xs font-bold text-gray-800">
                                    {pausaManual ? 'Loja pausada' : lojaAberta ? 'Loja aberta' : 'Loja fechada'}
                                </p>
                                <p className="text-[11px] text-gray-400">
                                    {pausaManual ? 'Não recebendo pedidos' : lojaAberta ? 'Recebendo pedidos' : statusHorario.texto}
                                </p>
                            </div>
                            {slug && (
                                <a
                                    href={`/loja/${slug}`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="flex items-center gap-1 text-xs font-semibold text-[#e9463c] hover:text-[#d42e24]"
                                >
                                    Ver loja
                                    <ExternalLink className="w-3 h-3" />
                                </a>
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
                    <form onSubmit={handleBusca} className="hidden md:block relative w-64 shrink-0">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            value={busca}
                            onChange={(e) => setBusca(e.target.value)}
                            placeholder="Buscar pedido, cliente…"
                            className="w-full pl-9 pr-3 py-2 bg-gray-100 rounded-lg text-sm text-gray-900 placeholder-gray-400 outline-none focus:ring-2 focus:ring-[#e9463c]/20 transition-all"
                        />
                    </form>
                </div>

                {/* Ações */}
                <div className="flex items-center gap-2 shrink-0">
                    <button
                        onClick={toggleSom}
                        title={somAtivo ? 'Desativar som de novos pedidos' : 'Ativar som de novos pedidos'}
                        className={`p-2 rounded-lg transition-colors ${somAtivo ? 'text-gray-500 hover:bg-gray-100' : 'text-gray-300 hover:bg-gray-100'}`}
                    >
                        {somAtivo ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                    </button>

                    <button
                        onClick={() => router.push('/admin/produtos')}
                        title="Pedidos aguardando atenção"
                        className="relative p-2 rounded-lg text-gray-500 hover:bg-gray-100 transition-colors"
                    >
                        <Bell className="w-5 h-5" />
                        {pedidosAguardando > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-[#e9463c] text-white text-[10px] font-bold flex items-center justify-center">
                                {pedidosAguardando > 9 ? '9+' : pedidosAguardando}
                            </span>
                        )}
                    </button>

                    <div className="w-px h-8 bg-gray-200 mx-1" />

                    {/* Info do Usuário */}
                    <div className="flex items-center gap-2.5">
                        <div className="w-9 h-9 rounded-full bg-[#e9463c]/10 text-[#e9463c] font-bold text-sm flex items-center justify-center shrink-0">
                            {iniciais(nomeCompleto || userName)}
                        </div>
                        <div className="hidden sm:block">
                            {userName && <p className="text-sm font-semibold text-gray-900 leading-tight">{userName}</p>}
                            {userRole && <p className="text-xs text-gray-500 leading-tight">{userRole}</p>}
                        </div>
                    </div>

                    <button
                        onClick={handleLogout}
                        className="flex items-center gap-2 px-3 py-2 bg-red-50 text-red-600 rounded-lg hover:bg-red-100 transition-colors font-medium text-sm"
                    >
                        <LogOut className="w-4 h-4" />
                        <span className="hidden sm:inline">Sair</span>
                    </button>
                </div>
            </div>
        </div>
    );
}
