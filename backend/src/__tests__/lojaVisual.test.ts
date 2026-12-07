import { temaOuAtual, fonteOuAtual, coresAplicacaoOuAtual } from '../utils/lojaVisual.js';

describe('opções visuais da loja', () => {
    it('tema: padrão escuro, aceita claro, recusa outro', () => {
        expect(temaOuAtual(undefined, undefined)).toBe('escuro');
        expect(temaOuAtual('claro', 'escuro')).toBe('claro');
        expect(temaOuAtual(undefined, 'claro')).toBe('claro');
        expect(() => temaOuAtual('rosa', 'escuro')).toThrow();
    });

    it('fonte: só da lista', () => {
        expect(fonteOuAtual(undefined, undefined)).toBe('anton');
        expect(fonteOuAtual('playfair', 'anton')).toBe('playfair');
        expect(() => fonteOuAtual('comic-sans', 'anton')).toThrow();
    });

    it('cores: completa o que faltar com principal e mantém o atual', () => {
        expect(coresAplicacaoOuAtual(undefined, undefined)).toEqual({
            botoes: 'principal', etiquetas: 'principal', tituloBanner: 'principal', categoriaAtiva: 'principal',
        });
        expect(coresAplicacaoOuAtual({ etiquetas: 'secundaria' }, { botoes: 'secundaria' })).toEqual({
            botoes: 'secundaria', etiquetas: 'secundaria', tituloBanner: 'principal', categoriaAtiva: 'principal',
        });
    });

    it('cores: recusa valor desconhecido', () => {
        expect(() => coresAplicacaoOuAtual({ botoes: '#fff' }, undefined)).toThrow();
        expect(() => coresAplicacaoOuAtual('tudo', undefined)).toThrow();
    });
});

import { modoBannerOuAtual, textoBannerOuAtual, idsProdutosBannerOuAtual } from '../utils/lojaVisual.js';

describe('banner principal (texto ou imagem)', () => {
    it('formato: padrão texto; legado textoBanner=false vira imagem', () => {
        expect(modoBannerOuAtual(undefined, undefined)).toBe('texto');
        expect(modoBannerOuAtual(undefined, undefined, false)).toBe('imagem');
        expect(modoBannerOuAtual('imagem', 'texto')).toBe('imagem');
        expect(() => modoBannerOuAtual('video', 'texto')).toThrow();
    });
    it('texto: limita tamanho e mantém o atual', () => {
        expect(textoBannerOuAtual(undefined, 'Oi', 80)).toBe('Oi');
        expect(textoBannerOuAtual('  Novo  ', 'Oi', 80)).toBe('Novo');
        expect(() => textoBannerOuAtual('x'.repeat(81), '', 80)).toThrow();
    });
    it('produtos: até 2, sem repetir', () => {
        expect(idsProdutosBannerOuAtual(['a', 'a', 'b'], [])).toEqual(['a', 'b']);
        expect(() => idsProdutosBannerOuAtual(['a', 'b', 'c'], [])).toThrow();
        expect(idsProdutosBannerOuAtual(undefined, ['z'])).toEqual(['z']);
    });
});
