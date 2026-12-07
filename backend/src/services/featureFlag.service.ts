import prisma from '../config/database.js';

/**
 * Módulos opcionais da plataforma, ligados/desligados globalmente pelo
 * superadmin em /superadmin/configuracoes.
 *
 * O núcleo do MVP NÃO entra aqui e fica sempre ligado: Pedidos, Cardápio,
 * Mesas/QR Code, Garçom, Produção (Cozinha/Bar/Sobremesas), Caixa,
 * Usuários, Relatórios e Configurações.
 *
 * Os blocos abaixo cobrem o que cresceu além do MVP. Para o lançamento,
 * só Reservas e Fila de Espera vêm ligados; o resto fica desligado até
 * ser religado pelo superadmin (o código continua no repositório).
 */
export const FEATURE_KEYS = [
    'reservas',
    'fila_espera',
    'delivery',
    'relacionamento',
    'omnichannel',
    'pagamentos_online',
    'multi_loja',
] as const;

export type FeatureKey = (typeof FEATURE_KEYS)[number];

export const FEATURE_LABELS: Record<FeatureKey, string> = {
    reservas: 'Reservas',
    fila_espera: 'Fila de Espera',
    delivery: 'Delivery (Entregadores, Expedição, Áreas de Entrega)',
    relacionamento: 'Relacionamento (Clientes, Cupons, Campanhas, Avaliações, Automações)',
    omnichannel: 'Canais Externos (iFood e outros)',
    pagamentos_online: 'Pagamentos Online (gateway, PIX/cartão pelo app do cliente)',
    multi_loja: 'Multi-loja (vários estabelecimentos por conta)',
};

// Lançamento: pagamento da conta é feito na casa (caixa), sem pagamento
// online pelo cliente; delivery e módulos de marketing ficam para depois.
const DEFAULTS: Record<FeatureKey, boolean> = {
    reservas: true,
    fila_espera: true,
    delivery: false,
    relacionamento: false,
    omnichannel: false,
    pagamentos_online: false,
    multi_loja: false,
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
