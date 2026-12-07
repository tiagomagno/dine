import { describe, it, expect } from 'vitest';
import { coresPredominantes, paraHex } from '../cores';

function imagem(...blocos: Array<[number, number, number, number, number]>) {
    // [r, g, b, alfa, quantidade de pixels]
    const px: number[] = [];
    for (const [r, g, b, a, n] of blocos) for (let i = 0; i < n; i++) px.push(r, g, b, a);
    return new Uint8ClampedArray(px);
}

describe('coresPredominantes (sugestão de cores da logo)', () => {
    it('devolve as cores da marca da mais frequente para a menos', () => {
        const cores = coresPredominantes(imagem([233, 70, 60, 255, 300], [20, 60, 160, 255, 100]));
        expect(cores).toEqual(['#e9463c', '#143ca0']);
    });

    it('ignora fundo branco, preto, cinza e transparente', () => {
        const cores = coresPredominantes(imagem(
            [255, 255, 255, 255, 1000], [5, 5, 5, 255, 800], [128, 128, 128, 255, 500],
            [233, 70, 60, 0, 500], [233, 70, 60, 255, 10],
        ));
        expect(cores).toEqual(['#e9463c']);
    });

    it('junta tons quase iguais numa cor só', () => {
        const cores = coresPredominantes(imagem([233, 70, 60, 255, 50], [240, 76, 66, 255, 40]));
        expect(cores).toHaveLength(1);
    });

    it('paraHex formata com dois dígitos por canal', () => {
        expect(paraHex(0, 15, 255)).toBe('#000fff');
    });
});

describe('coresPredominantes — bordas', () => {
    it('ignora tons raros de antisserrilhado (menos de 4%)', () => {
        const px: number[] = [];
        const add = (r: number, g: number, b: number, n: number) => { for (let i = 0; i < n; i++) px.push(r, g, b, 255); };
        add(233, 70, 60, 500); add(20, 60, 160, 480); add(244, 201, 198, 15); add(107, 130, 187, 12);
        expect(coresPredominantes(new Uint8ClampedArray(px))).toEqual(['#e9463c', '#143ca0']);
    });
});

import { contraste, corLegivel } from '../cores';

describe('contraste e corLegivel (textos de destaque da loja)', () => {
    it('contraste branco x preto é 21', () => {
        expect(Math.round(contraste('#ffffff', '#000000'))).toBe(21);
    });
    it('verde-escuro sobre fundo escuro não passa; cai para a secundária dourada', () => {
        expect(corLegivel(['#0b4645', '#b8935e'], '#0e0e0e')).toBe('#b8935e');
    });
    it('no fundo claro a principal escura serve', () => {
        expect(corLegivel(['#0b4645', '#b8935e'], '#f9fafb')).toBe('#0b4645');
    });
    it('nenhuma serve: branco no escuro, quase preto no claro', () => {
        expect(corLegivel(['#111111'], '#0e0e0e')).toBe('#ffffff');
        expect(corLegivel(['#fafafa'], '#ffffff')).toBe('#111827');
    });
});
