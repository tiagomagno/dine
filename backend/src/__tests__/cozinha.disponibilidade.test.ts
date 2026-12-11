import { describe, it, expect, jest, beforeEach } from '@jest/globals';

const findFirst = jest.fn<any>();
const update = jest.fn<any>();

// Testes rodam em ESM: o mock precisa ser registrado antes do import dinâmico
const notificarCardapio = jest.fn();
jest.unstable_mockModule('../config/database.js', () => ({ default: { produto: { findFirst, update } } }));
jest.unstable_mockModule('../config/socket.js', () => ({ notificarCardapio, notificarComanda: jest.fn(), getIO: jest.fn(), setIO: jest.fn(), isIOInitialized: () => false }));

const { definirDisponibilidade } = await import('../controllers/cozinha.controller.js');

async function chamar(userTipo: string, body: unknown) {
    const res = { json: jest.fn() };
    const next = jest.fn();
    await definirDisponibilidade({ estabelecimentoId: 'loja-1', userTipo, params: { id: 'p1' }, body } as any, res as any, next);
    await new Promise((f) => setImmediate(f));
    return { res, next };
}

describe('esgotar item pela produção', () => {
    beforeEach(() => { jest.clearAllMocks(); });

    it('bar só alcança itens do bar e da própria loja', async () => {
        findFirst.mockResolvedValue(null);
        const { next } = await chamar('bar', { disponivel: false });

        expect((findFirst.mock.calls[0][0] as any).where.categoria).toEqual({ estabelecimentoId: 'loja-1', destino: { in: ['BAR'] } });
        expect(update).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 404 }));
    });

    it('altera só a disponibilidade e avisa a loja', async () => {
        findFirst.mockResolvedValue({ id: 'p1' });
        update.mockResolvedValue({ id: 'p1', disponivel: false });
        await chamar('cozinha', { disponivel: false, preco: 1 });

        expect((update.mock.calls[0][0] as any).data).toEqual({ disponivel: false });
        expect(notificarCardapio).toHaveBeenCalledWith('loja-1');
    });

    it('recusa valor que não é verdadeiro/falso', async () => {
        const { next } = await chamar('cozinha', { disponivel: 'sim' });

        expect(findFirst).not.toHaveBeenCalled();
        expect(next).toHaveBeenCalledWith(expect.objectContaining({ statusCode: 400 }));
    });
});
