/**
 * Chamados de garçom em aberto (inclusive pedidos de conta), um por comanda.
 *
 * Ficam só na memória do servidor: duram minutos e não pedem tabela nova. Um
 * reinício (deploy) apaga os pendentes, e com mais de uma instância da API isto
 * precisaria ir para o Redis ou para o banco.
 */
export const FORMAS_PAGAMENTO = ['pix', 'credito', 'debito', 'dinheiro'] as const;
export type FormaPagamento = (typeof FORMAS_PAGAMENTO)[number];

export interface Chamado {
    /** 'conta' é um chamado com motivo: o garçom já vai com a conta */
    tipo: 'garcom' | 'conta';
    formaPagamento?: FormaPagamento;
    comandaId: string;
    nomeCliente: string;
    mesa: string | null;
    criadoEm: string;
}

/** Chamado esquecido some sozinho */
const VALIDADE_MS = 2 * 60 * 60 * 1000;

const porLoja = new Map<string, Map<string, Chamado>>();

function abertos(estabelecimentoId: string): Map<string, Chamado> {
    const loja = porLoja.get(estabelecimentoId) ?? new Map<string, Chamado>();
    porLoja.set(estabelecimentoId, loja);
    for (const [id, chamado] of loja) {
        if (Date.now() - Date.parse(chamado.criadoEm) > VALIDADE_MS) loja.delete(id);
    }
    return loja;
}

/**
 * Repetir o chamado não gera outro alerta: mantém o primeiro (e o tempo de
 * espera). Pedir a conta depois de chamar muda o motivo e avisa de novo.
 */
export function registrarChamado(estabelecimentoId: string, dados: Omit<Chamado, 'criadoEm'>) {
    const loja = abertos(estabelecimentoId);
    const existente = loja.get(dados.comandaId);
    if (existente && !(dados.tipo === 'conta' && existente.tipo === 'garcom')) {
        // Trocou a forma de pagamento: atualiza sem alertar outra vez
        if (dados.tipo === 'conta') existente.formaPagamento = dados.formaPagamento;
        return { chamado: existente, novo: false };
    }

    const chamado = { ...dados, criadoEm: existente?.criadoEm ?? new Date().toISOString() };
    loja.set(dados.comandaId, chamado);
    return { chamado, novo: true };
}

/** Quem está esperando há mais tempo vem primeiro */
export function listarChamados(estabelecimentoId: string): Chamado[] {
    return [...abertos(estabelecimentoId).values()].sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
}

export function atenderChamado(estabelecimentoId: string, comandaId: string): boolean {
    return abertos(estabelecimentoId).delete(comandaId);
}

export function buscarChamado(estabelecimentoId: string, comandaId: string): Chamado | undefined {
    return abertos(estabelecimentoId).get(comandaId);
}
