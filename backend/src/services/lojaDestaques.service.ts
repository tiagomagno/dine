import prisma from '../config/database.js';

/** Selo de nota só aparece com volume mínimo (spec loja-online, AC-045 / Q-006). */
export const MINIMO_AVALIACOES = 5;
const JANELA_DIAS = 90;
const LIMITE_MAIS_PEDIDOS = 8;

/**
 * Média geral (atendimento + comida) com 1 casa decimal; `null` abaixo do
 * mínimo — nunca expõe nota calculada sobre poucas avaliações.
 */
export function resumirAvaliacoes(notas: Array<{ notaAtendimento: number; notaComida: number }>) {
    if (notas.length < MINIMO_AVALIACOES) return null;
    const soma = notas.reduce((s, n) => s + n.notaAtendimento + n.notaComida, 0);
    return { media: Math.round((soma / (notas.length * 2)) * 10) / 10, total: notas.length };
}

export const lojaDestaquesService = {
    /**
     * "Mais Pedidos" (cálculo automático — Q-005) + selo de avaliação da loja.
     * Só leitura; produtos indisponíveis ou de categoria inativa ficam de fora.
     */
    async buscar(estabelecimentoId: string) {
        const desde = new Date(Date.now() - JANELA_DIAS * 24 * 60 * 60 * 1000);

        const agrupado = await prisma.pedidoItem.groupBy({
            by: ['produtoId'],
            where: {
                pedido: {
                    comanda: { estabelecimentoId },
                    status: { notIn: ['cancelado', 'recusado'] },
                    createdAt: { gte: desde },
                },
                produto: { disponivel: true, categoria: { ativo: true } },
            },
            _sum: { quantidade: true },
            orderBy: { _sum: { quantidade: 'desc' } },
            take: LIMITE_MAIS_PEDIDOS,
        });

        const notas = await prisma.avaliacao.findMany({
            where: { estabelecimentoId },
            select: { notaAtendimento: true, notaComida: true },
        });

        return {
            maisPedidos: agrupado.map((g) => g.produtoId),
            avaliacao: resumirAvaliacoes(notas),
        };
    },
};
