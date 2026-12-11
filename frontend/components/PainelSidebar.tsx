'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import {
    LayoutDashboard,
    UtensilsCrossed,
    QrCode,
    Users,
    UserCircle,
    ChefHat,
    Wine,
    Cake,
    DollarSign,
    TrendingUp,
    Settings,
    Store,
    ClipboardList,
    Truck,
    Star,
    Tag,
    PackageCheck,
    Megaphone,
    CreditCard,
    X,
    ClipboardCheck,
    ChevronRight,
    SlidersHorizontal,
    Receipt,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { ehEquipe, podeAcessar, telaInicial } from '@/lib/acesso';
import type { UserRole } from '@/types/auth';
import { featureForPath, DEFAULT_FEATURES, type FeatureKey } from '@/lib/features';

const getMenu = (isDeliveryOnly: boolean) => [
    {
        title: 'Visão geral',
        href: '/admin/dashboard',
        icon: LayoutDashboard,
    },
    {
        // Tudo que define a loja pública que o cliente vê pelo QR/link
        section: 'Minha Loja',
        // (o preview da loja fica dentro de Configurações > Identidade)
        items: [
            { title: 'Cardápio', href: '/admin/produtos', icon: UtensilsCrossed },
            { title: 'Mesas e QR Code', href: '/admin/mesas', icon: QrCode },
            { title: 'Configurações', href: '/admin/loja/configuracoes', icon: SlidersHorizontal },
        ],
    },
    {
        section: 'Vendas',
        items: isDeliveryOnly
            ? [
                { title: 'Pedidos', href: '/admin/pedidos', icon: ClipboardCheck },
                { title: 'Entregadores', href: '/admin/entregadores', icon: Truck },
            ]
            : [
                { title: 'Pedidos', href: '/admin/pedidos', icon: ClipboardCheck },
                // Fila de Espera é uma aba dentro de Reservas
                { title: 'Reservas', href: '/admin/recepcao/reservas', icon: ClipboardList },
            ],
    },
    {
        section: 'Produção',
        items: [
            { title: 'Garçom', href: '/garcom', icon: UserCircle },
            { title: 'Comandas', href: '/comandas', icon: Receipt },
            { title: 'Cozinha', href: '/cozinha', icon: ChefHat, badgeKey: 'cozinha' as const },
            { title: 'Bar', href: '/bar', icon: Wine, badgeKey: 'bar' as const },
            { title: 'Sobremesas', href: '/sobremesas', icon: Cake, badgeKey: 'sobremesas' as const },
            { title: 'Expedição', href: '/expedicao', icon: PackageCheck },
        ],
    },
    {
        section: 'Relacionamento',
        items: [
            { title: 'Clientes (CRM)', href: '/admin/clientes', icon: Users },
            { title: 'Cupons', href: '/admin/cupons', icon: Tag },
            { title: 'Campanhas', href: '/admin/campanhas', icon: Megaphone },
            { title: 'Avaliações', href: '/admin/avaliacoes', icon: Star },
        ],
    },
    {
        section: 'Gestão',
        items: [
            { title: 'Relatórios', href: '/admin/relatorios', icon: TrendingUp },
            { title: 'Estabelecimentos', href: '/admin/estabelecimentos', icon: Store },
            { title: 'Usuários', href: '/admin/usuarios', icon: Users },
            { title: 'Caixa', href: '/caixa', icon: DollarSign },
            { title: 'Pagamentos', href: '/admin/pagamentos', icon: CreditCard },
            // Dados da conta (responsável, acesso); os da loja ficam em Minha Loja
            { title: 'Minha conta', href: '/admin/configuracoes', icon: Settings },
        ],
    },
];

interface PainelSidebarProps {
    isDeliveryOnly?: boolean;
    mobileOpen?: boolean;
    onMobileClose?: () => void;
    features?: Record<FeatureKey, boolean>;
    funcao?: UserRole;
}

export default function PainelSidebar({ isDeliveryOnly = false, mobileOpen = false, onMobileClose, features = DEFAULT_FEATURES, funcao }: PainelSidebarProps) {
    const equipe = ehEquipe(funcao);
    const pathname = usePathname();
    const menu = getMenu(isDeliveryOnly)
        .map((block) => ('items' in block
            ? { ...block, items: (block.items ?? []).filter((item) => {
                const feature = featureForPath(item.href);
                return (!feature || features[feature]) && podeAcessar(funcao, item.href);
            }) }
            : block))
        .filter((block) => !('items' in block) || (block.items ?? []).length > 0);
    const [badges, setBadges] = useState<{ cozinha: number; bar: number; sobremesas: number }>({ cozinha: 0, bar: 0, sobremesas: 0 });
    const [colapsadas, setColapsadas] = useState<Record<string, boolean>>({});

    // Ativo = o item de caminho mais específico que casa com a URL
    // (/admin/loja/configuracoes acende "Configurações da loja", não "Visualizar loja")
    const hrefsMenu = menu.flatMap((b) => ('items' in b ? (b.items ?? []).map((i) => i.href) : []));
    const hrefAtivo = hrefsMenu
        .filter((h) => pathname === h || pathname.startsWith(`${h}/`))
        .sort((a, b) => b.length - a.length)[0];
    const isActive = (href: string) => {
        if (href === '/admin/dashboard') return pathname === href;
        return href === hrefAtivo;
    };

    useEffect(() => {
        const apiUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001').replace(/\/api\/?$/, '');
        const token = localStorage.getItem('token');
        // Contadores só para quem acessa a produção (o garçom não tem essa permissão)
        if (!token || !(podeAcessar(funcao, '/cozinha') || podeAcessar(funcao, '/bar'))) return;

        const carregarBadges = async () => {
            try {
                const [cozinhaRes, barRes, sobremesasRes] = await Promise.all([
                    fetch(`${apiUrl}/api/cozinha/pedidos?destino=COZINHA`, { headers: { Authorization: `Bearer ${token}` } }),
                    fetch(`${apiUrl}/api/cozinha/pedidos?destino=BAR`, { headers: { Authorization: `Bearer ${token}` } }),
                    fetch(`${apiUrl}/api/cozinha/pedidos?destino=SOBREMESAS`, { headers: { Authorization: `Bearer ${token}` } }),
                ]);
                const cozinha = cozinhaRes.ok ? (await cozinhaRes.json()).novos?.length ?? 0 : 0;
                const bar = barRes.ok ? (await barRes.json()).novos?.length ?? 0 : 0;
                const sobremesas = sobremesasRes.ok ? (await sobremesasRes.json()).novos?.length ?? 0 : 0;
                setBadges({ cozinha, bar, sobremesas });
            } catch { /* silencioso */ }
        };

        carregarBadges();
        const poll = setInterval(carregarBadges, 20000);
        return () => clearInterval(poll);
    }, [funcao]);

    const badgeFor = (key?: 'cozinha' | 'bar' | 'sobremesas') => (key ? badges[key] : 0);

    return (
        <>
            {/* Backdrop mobile */}
            {mobileOpen && (
                <div
                    className="fixed inset-0 bg-black/40 z-40 md:hidden"
                    onClick={onMobileClose}
                />
            )}

            <aside className={cn(
                'w-64 bg-white border-r border-gray-200 flex flex-col shrink-0 z-50',
                'fixed inset-y-0 left-0 transition-transform duration-200 md:static md:translate-x-0 md:min-h-screen',
                mobileOpen ? 'translate-x-0' : '-translate-x-full'
            )}>
                <div className="p-4 border-b border-gray-100 flex items-center justify-between">
                    <Link href={equipe ? telaInicial(funcao) : '/admin/dashboard'} className="flex items-center gap-2">
                        <Store className="w-8 h-8 text-primary-600" />
                        <span className="font-bold text-gray-900">{equipe ? 'Painel da Equipe' : 'Painel de Gestão'}</span>
                    </Link>
                    <button onClick={onMobileClose} className="md:hidden p-1.5 text-gray-400 hover:bg-gray-100 rounded-lg">
                        <X className="w-5 h-5" />
                    </button>
                </div>

                <nav className="flex-1 p-3 space-y-6 overflow-y-auto">
                    {!equipe && (
                    <Link
                            href="/admin/dashboard"
                            onClick={onMobileClose}
                            className={cn(
                                'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors',
                                isActive('/admin/dashboard')
                                    ? 'bg-primary-50 text-primary-700'
                                    : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                            )}
                        >
                            <LayoutDashboard className="w-5 h-5 shrink-0" />
                            Visão geral
                        </Link>
                    )}

                    {menu.filter((m): m is { section: string; items: Array<{ title: string; href: string; icon: typeof LayoutDashboard; badgeKey?: 'cozinha' | 'bar' | 'sobremesas' }> } => 'section' in m && !!m.section && m.items.length > 0).map((block) => {
                        const colapsada = !!colapsadas[block.section];
                        return (
                            <div key={block.section}>
                                <button
                                    type="button"
                                    onClick={() => setColapsadas((prev) => ({ ...prev, [block.section]: !prev[block.section] }))}
                                    aria-expanded={!colapsada}
                                    className="w-full flex items-center justify-between px-3 mb-2 text-xs font-semibold text-gray-400 uppercase tracking-wider hover:text-gray-600 transition-colors"
                                >
                                    {block.section}
                                    <ChevronRight className={cn('w-3.5 h-3.5 transition-transform', !colapsada && 'rotate-90')} />
                                </button>
                                {!colapsada && (
                                    <ul className="space-y-0.5">
                                        {block.items.map((item) => {
                                            const badge = badgeFor(item.badgeKey);
                                            return (
                                                <li key={item.href}>
                                                    <Link
                                                        href={item.href}
                                                        onClick={onMobileClose}
                                                        className={cn(
                                                            'flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors relative',
                                                            isActive(item.href)
                                                                ? 'bg-primary-50 text-primary-700 before:absolute before:left-0 before:top-1.5 before:bottom-1.5 before:w-0.5 before:bg-[#e9463c] before:rounded-full'
                                                                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
                                                        )}
                                                    >
                                                        <item.icon className="w-5 h-5 shrink-0" />
                                                        <span className="flex-1">{item.title}</span>
                                                        {badge > 0 && (
                                                            <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#e9463c] text-white text-[11px] font-bold flex items-center justify-center">
                                                                {badge}
                                                            </span>
                                                        )}
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                )}
                            </div>
                        );
                    })}
                </nav>

            </aside>
        </>
    );
}
