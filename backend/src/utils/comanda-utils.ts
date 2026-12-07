import prisma from '../config/database.js';
import { Prisma } from '@prisma/client';
type Decimal = Prisma.Decimal;

/**
 * Gera um código único para comanda
 * Verifica colisão e tenta novamente se necessário
 */
export async function gerarCodigoComanda(tentativas = 10): Promise<string> {
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
    
    for (let i = 0; i < tentativas; i++) {
        let codigo = '';
        for (let j = 0; j < 6; j++) {
            codigo += chars.charAt(Math.floor(Math.random() * chars.length));
        }

        // Verificar se código já existe
        const existe = await prisma.comanda.findUnique({
            where: { codigo },
            select: { id: true },
        });

        if (!existe) {
            return codigo;
        }
    }

    throw new Error('Não foi possível gerar código único para comanda');
}

/**
 * Calcula o total de uma comanda baseado nos pedidos
 */
export function calcularTotalComanda(pedidos: Array<{ total: number | string | Decimal }>): number {
    return pedidos.reduce((acc, pedido) => {
        return acc + Number(pedido.total);
    }, 0);
}

/**
 * Recalcula e grava `totalEstimado` da comanda: pedidos válidos (não
 * cancelados/recusados) + taxa de entrega − desconto. Chamado ao criar pedido
 * e ao cancelar/recusar; sem isso o campo ficava em 0 (default) até o
 * pagamento — garçom e caixa mostravam R$ 0,00. Origem: commit b648280
 * (branch spec/checkout-loja-publica, nunca integrado).
 */
export async function recalcularTotalComanda(comandaId: string): Promise<void> {
    const comanda = await prisma.comanda.findUnique({
        where: { id: comandaId },
        include: { pedidos: { where: { status: { notIn: ['cancelado', 'recusado'] } } } },
    });
    if (!comanda) return;
    const total = calcularTotalComanda(comanda.pedidos) + Number(comanda.taxaEntrega) - Number(comanda.desconto);
    await prisma.comanda.update({ where: { id: comandaId }, data: { totalEstimado: total } });
}
