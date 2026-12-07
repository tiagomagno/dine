import { describe, it, expect } from 'vitest';
import { linkDaRede, redesDaLoja } from '../redesSociais';

describe('redes sociais da loja', () => {
    it('monta link a partir do usuário (com ou sem @)', () => {
        expect(linkDaRede('instagram', '@boteco.sim')?.url).toBe('https://instagram.com/boteco.sim');
        expect(linkDaRede('tiktok', 'boteco')?.url).toBe('https://www.tiktok.com/@boteco');
        expect(linkDaRede('facebook', 'boteco')?.url).toBe('https://facebook.com/boteco');
    });
    it('aceita link pronto e site sem protocolo', () => {
        expect(linkDaRede('instagram', 'https://instagram.com/x')?.url).toBe('https://instagram.com/x');
        expect(linkDaRede('site', 'boteco.com.br')?.url).toBe('https://boteco.com.br/');
    });
    it('recusa javascript:, usuário inválido e rede desconhecida', () => {
        expect(linkDaRede('site', 'javascript:alert(1)')).toBeNull();
        expect(linkDaRede('instagram', 'a b<c>')).toBeNull();
        expect(linkDaRede('orkut', 'x')).toBeNull();
    });
    it('usa o campo legado instagram quando a lista não tem Instagram', () => {
        expect(redesDaLoja({ instagram: 'legado', redesSociais: [{ rede: 'tiktok', valor: 'tt' }] }).map(l => l.rede)).toEqual(['instagram', 'tiktok']);
    });
});
