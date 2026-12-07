// Fluxo do consumo local: área aceita e já inicia o preparo; garçom entrega
describe('PedidoService.TRANSICOES_VALIDAS — fluxo KDS', () => {
    it('aceitar no bar/cozinha leva direto a em_preparo', async () => {
        const { PedidoService } = await import('../services/pedido.service.js');
        const t = PedidoService.TRANSICOES_VALIDAS;
        expect(t.recebido).toContain('em_preparo');
        expect(t.pago).toContain('em_preparo');
        expect(t.confirmado).toContain('em_preparo'); // pedidos antigos
        expect(t.em_preparo).toContain('pronto');
        expect(t.pronto).toContain('entregue');
    });

    it('não pula etapas: recebido não vai direto a pronto/entregue', async () => {
        const { PedidoService } = await import('../services/pedido.service.js');
        const t = PedidoService.TRANSICOES_VALIDAS;
        expect(t.recebido).not.toContain('pronto');
        expect(t.recebido).not.toContain('entregue');
        expect(t.em_preparo).not.toContain('entregue');
    });
});
