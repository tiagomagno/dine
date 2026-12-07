// Espelho de `backend/src/services/featureFlag.service.ts` — manter os dois
// em sincronia. O núcleo do MVP (Pedidos, Cardápio, Mesas/QR, Garçom,
// Cozinha/Bar/Sobremesas, Caixa, Usuários, Relatórios, Configurações) não
// é feature: fica sempre ligado.
export type FeatureKey =
    | 'reservas'
    | 'fila_espera'
    | 'delivery'
    | 'relacionamento'
    | 'omnichannel'
    | 'pagamentos_online'
    | 'multi_loja';

export const FEATURE_LABELS: Record<FeatureKey, string> = {
    reservas: 'Reservas',
    fila_espera: 'Fila de Espera',
    delivery: 'Delivery (Entregadores, Expedição, Áreas de Entrega)',
    relacionamento: 'Relacionamento (Clientes, Cupons, Campanhas, Avaliações, Automações)',
    omnichannel: 'Canais Externos (iFood e outros)',
    pagamentos_online: 'Pagamentos Online (gateway, PIX/cartão pelo app do cliente)',
    multi_loja: 'Multi-loja (vários estabelecimentos por conta)',
};

// Mesmos defaults do backend. Serve de fallback enquanto o fetch de
// /api/features não volta (ou falha).
export const DEFAULT_FEATURES: Record<FeatureKey, boolean> = {
    reservas: true,
    fila_espera: true,
    delivery: false,
    relacionamento: false,
    omnichannel: false,
    pagamentos_online: false,
    multi_loja: false,
};

/**
 * Rotas do painel que pertencem a uma feature opcional. As demais ficam
 * sempre acessíveis.
 */
const FEATURE_BY_PATH_PREFIX: Array<{ prefix: string; feature: FeatureKey }> = [
    { prefix: '/admin/recepcao/reservas', feature: 'reservas' },
    { prefix: '/admin/recepcao/fila', feature: 'fila_espera' },
    { prefix: '/admin/entregadores', feature: 'delivery' },
    { prefix: '/admin/areas-entrega', feature: 'delivery' },
    { prefix: '/expedicao', feature: 'delivery' },
    { prefix: '/admin/clientes', feature: 'relacionamento' },
    { prefix: '/admin/cupons', feature: 'relacionamento' },
    { prefix: '/admin/campanhas', feature: 'relacionamento' },
    { prefix: '/admin/avaliacoes', feature: 'relacionamento' },
    { prefix: '/admin/automacoes', feature: 'relacionamento' },
    { prefix: '/admin/canais', feature: 'omnichannel' },
    { prefix: '/admin/pagamentos', feature: 'pagamentos_online' },
    { prefix: '/admin/estabelecimentos', feature: 'multi_loja' },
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

/** Flags sem login, para a loja pública (QR Code da mesa). */
export async function fetchFeatureFlagsPublicas(): Promise<Record<FeatureKey, boolean>> {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';
    const baseUrl = apiUrl.replace(/\/api\/?$/, '');
    try {
        const res = await fetch(`${baseUrl}/api/features/publico`);
        if (!res.ok) return DEFAULT_FEATURES;
        return { ...DEFAULT_FEATURES, ...(await res.json()) };
    } catch {
        return DEFAULT_FEATURES;
    }
}
