import prisma from '../config/database.js';

/**
 * Chaves de feature válidas hoje. Cada uma cobre um bloco do menu do painel
 * do cliente (ver `frontend/components/PainelSidebar.tsx`). Vendas
 * (Pedidos/Cardápio/Mesas) não entra aqui — fica sempre ligada.
 */
export const FEATURE_KEYS = [
    'reservas',
    'fila_espera',
    'garcom',
    'producao',
    'relacionamento',
    'gestao',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
    reservas: 'Reservas',
    fila_espera: 'Fila de Espera',
    garcom: 'Garçom',
    producao: 'Produção (Cozinha, Bar, Sobremesas, Expedição)',
    relacionamento: 'Relacionamento (Clientes, Cupons, Campanhas, Avaliações)',
    gestao: 'Gestão (Relatórios, Estabelecimentos, Usuários, Caixa, Pagamentos)',
};

// MVP: tudo começa desativado, exceto o fluxo essencial (Pedidos, Cardápio,
// Mesas/QR Code), que não é uma feature opcional.
const DEFAULTS: Record<FeatureKey, boolean> = {
    reservas: false,
    fila_espera: false,
    garcom: false,
    producao: false,
    relacionamento: false,
    gestao: false,
};

function isFeatureKey(chave: string): chave is FeatureKey {
    return (FEATURE_KEYS as readonly string[]).includes(chave);
}

/** Estado atual de todas as features conhecidas (default aplicado quando não há registro). */
export async function getFeatureFlags(): Promise<Record<FeatureKey, boolean>> {
    const rows = await prisma.featureFlag.findMany();
    const flags = { ...DEFAULTS };
    for (const row of rows) {
        if (isFeatureKey(row.chave)) flags[row.chave] = row.habilitada;
    }
    return flags;
}

export async function isFeatureEnabled(chave: FeatureKey): Promise<boolean> {
    const row = await prisma.featureFlag.findUnique({ where: { chave } });
    return row ? row.habilitada : DEFAULTS[chave];
}

export async function setFeatureFlag(chave: string, habilitada: boolean) {
    if (!isFeatureKey(chave)) {
        throw new Error(`Feature desconhecida: ${chave}`);
    }
    return prisma.featureFlag.upsert({
        where: { chave },
        update: { habilitada },
        create: { chave, habilitada },
    });
}
