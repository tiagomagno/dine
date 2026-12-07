import { validarLinkBanner } from '../services/banner.service.js';

describe('validarLinkBanner (destino do botão do banner)', () => {
    it('não mexe quando não vem e limpa quando vem vazio', async () => {
        await expect(validarLinkBanner(undefined, 'x')).resolves.toBeUndefined();
        await expect(validarLinkBanner('', 'x')).resolves.toBeNull();
    });
    it('aceita link http(s)', async () => {
        await expect(validarLinkBanner('https://exemplo.com/promo', 'x')).resolves.toBe('https://exemplo.com/promo');
    });
    it('recusa javascript:, texto solto e tipos errados', async () => {
        await expect(validarLinkBanner('javascript:alert(1)', 'x')).rejects.toThrow();
        await expect(validarLinkBanner('promo', 'x')).rejects.toThrow();
        await expect(validarLinkBanner(42, 'x')).rejects.toThrow();
    });
});
