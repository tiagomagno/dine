import { urlImagemOuAtual } from '../utils/url.js';

describe('urlImagemOuAtual', () => {
    it('mantém o valor atual quando o campo não vem', () => {
        expect(urlImagemOuAtual(undefined, 'https://a.com/logo.png')).toBe('https://a.com/logo.png');
        expect(urlImagemOuAtual(undefined, undefined)).toBe('');
    });

    it('string vazia remove a imagem', () => {
        expect(urlImagemOuAtual('  ', 'https://a.com/logo.png')).toBe('');
    });

    it('aceita http e https', () => {
        expect(urlImagemOuAtual('http://localhost:3001/uploads/x.png', '')).toBe('http://localhost:3001/uploads/x.png');
        expect(urlImagemOuAtual('https://cdn.com/capa.jpg', '')).toBe('https://cdn.com/capa.jpg');
    });

    it('recusa outros protocolos e texto que não é URL', () => {
        expect(() => urlImagemOuAtual('javascript:alert(1)', '')).toThrow();
        expect(() => urlImagemOuAtual('data:image/png;base64,AAA', '')).toThrow();
        expect(() => urlImagemOuAtual('/uploads/x.png', '')).toThrow();
        expect(() => urlImagemOuAtual(123, '')).toThrow();
    });
});
