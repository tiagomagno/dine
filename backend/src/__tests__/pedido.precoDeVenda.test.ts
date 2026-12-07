import { precoDeVenda } from '../services/pedido.service.js';

describe('precoDeVenda (preço cobrado no pedido)', () => {
    it('usa o promocional quando é menor que o cheio', () => {
        expect(precoDeVenda('30', '24.9')).toBe(24.9);
    });
    it('ignora promocional vazio, zero ou maior que o cheio', () => {
        expect(precoDeVenda(30, null)).toBe(30);
        expect(precoDeVenda(30, 0)).toBe(30);
        expect(precoDeVenda(30, 35)).toBe(30);
    });
});
