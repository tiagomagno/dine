export type FeatureKey =
    | 'reservas'
    | 'fila_espera'
    | 'garcom'
    | 'producao'
    | 'relacionamento'
    | 'gestao';

export const FEATURE_LABELS: Record<FeatureKey, string> = {
    reservas: 'Reservas',
    fila_espera: 'Fila de Espera',
    garcom: 'Garçom',
    producao: 'Produção (Cozinha, Bar, Sobremesas, Expedição)',
    relacionamento: 'Relacionamento (Clientes, Cupons, Campanhas, Avaliações)',
    gestao: 'Gestão (Relatórios, Estabelecimentos, Usuários, Caixa, Pagamentos)',
};

// Mesma convenção de default do backend (`featureFlag.service.ts`): tudo
// desligado até o superadmin ligar em /superadmin/configuracoes. Serve de
// fallback enquanto o fetch de /api/features não volta (ou falha).
export const DEFAULT_FEATURES: Record<FeatureKey, boolean> = {
    reservas: false,
    fila_espera: false,
    garcom: false,
    producao: false,
    relacionamento: false,
    gestao: false,
};

/**
 * Rotas do painel do cliente que pertencem a uma feature opcional.
 * Pedidos, Cardápio Online, Mesas e QR Code e Configurações não entram
 * aqui — ficam sempre acessíveis.
 */
const FEATURE_BY_PATH_PREFIX: Array<{ prefix: string; feature: FeatureKey }> = [
    { prefix: '/admin/recepcao/reservas', feature: 'reservas' },
    { prefix: '/admin/recepcao/fila', feature: 'fila_espera' },
    { prefix: '/garcom', feature: 'garcom' },
    { prefix: '/cozinha', feature: 'producao' },
    { prefix: '/bar', feature: 'producao' },
    { prefix: '/sobremesas', feature: 'producao' },
    { prefix: '/expedicao', feature: 'producao' },
    { prefix: '/admin/clientes', feature: 'relacionamento' },
    { prefix: '/admin/cupons', feature: 'relacionamento' },
    { prefix: '/admin/campanhas', feature: 'relacionamento' },
    { prefix: '/admin/avaliacoes', feature: 'relacionamento' },
    { prefix: '/admin/relatorios', feature: 'gestao' },
    { prefix: '/admin/estabelecimentos', feature: 'gestao' },
    { prefix: '/admin/usuarios', feature: 'gestao' },
    { prefix: '/caixa', feature: 'gestao' },
    { prefix: '/admin/pagamentos', feature: 'gestao' },
];

/** Feature que controla `pathname`, ou `null` se a rota é sempre liberada. */
export function featureForPath(pathname: string): FeatureKey | null {
    const match = FEATURE_BY_PATH_PREFIX.find((r) => pathname.startsWith(r.prefix));
    return match ? match.feature : null;
}

export async function fetchFeatureFlags(token: string): Promise<Record<FeatureKey, boolean>> {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const baseUrl = apiUrl.replace(/\/api\/?$/, '');
    const res = await fetch(`${baseUrl}/api/features`, {
        headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) return DEFAULT_FEATURES;
    return res.json();
}
