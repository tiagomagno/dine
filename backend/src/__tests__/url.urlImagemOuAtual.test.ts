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

import { corHexOuAtual, percentualOuAtual } from '../utils/url.js';

describe('corHexOuAtual', () => {
    it('mantém, remove e normaliza', () => {
        expect(corHexOuAtual(undefined, '#123456')).toBe('#123456');
        expect(corHexOuAtual('', '#123456')).toBe('');
        expect(corHexOuAtual('#ABCDEF', '')).toBe('#abcdef');
        expect(corHexOuAtual('#fff', '')).toBe('#fff');
    });
    it('recusa o que não é hexadecimal', () => {
        expect(() => corHexOuAtual('red', '')).toThrow();
        expect(() => corHexOuAtual('#12345g', '')).toThrow();
        expect(() => corHexOuAtual('url(x)', '')).toThrow();
    });
});

describe('percentualOuAtual', () => {
    it('mantém o atual ou o padrão quando não vem', () => {
        expect(percentualOuAtual(undefined, 30)).toBe(30);
        expect(percentualOuAtual(undefined, undefined)).toBe(50);
    });
    it('limita entre 0 e 100 e arredonda', () => {
        expect(percentualOuAtual(150, 50)).toBe(100);
        expect(percentualOuAtual(-5, 50)).toBe(0);
        expect(percentualOuAtual('33.6', 50)).toBe(34);
    });
    it('recusa texto', () => {
        expect(() => percentualOuAtual('abc', 50)).toThrow();
    });
});
