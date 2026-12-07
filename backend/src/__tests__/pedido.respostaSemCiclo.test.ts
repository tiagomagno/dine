import { jest } from '@jest/globals';

// Resposta de criarPedido precisa virar JSON (ia como erro 500 ao cliente)
describe('criarPedido — resposta serializável', () => {
    it('não cria referência circular com pedidosGerados', async () => {
        const { pedidoService } = await import('../services/pedido.service.js');
        const fake = [{ id: 'a', numeroPedido: 1 }, { id: 'b', numeroPedido: 2 }];
        jest.spyOn(pedidoService, 'criarPedidos').mockResolvedValue(fake as any);
        const resposta = await pedidoService.criarPedido({ comandaCodigo: 'X', itens: [] } as any);
        expect(() => JSON.stringify(resposta)).not.toThrow();
        expect(resposta.id).toBe('a');
        expect(resposta.pedidosGerados).toHaveLength(2);
    });
});
