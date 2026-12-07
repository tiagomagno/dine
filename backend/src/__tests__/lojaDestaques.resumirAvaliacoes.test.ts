import { resumirAvaliacoes, MINIMO_AVALIACOES } from '../services/lojaDestaques.service.js';

const nota = (a: number, c: number) => ({ notaAtendimento: a, notaComida: c });

describe('resumirAvaliacoes (selo de nota da loja)', () => {
    it('não mostra selo abaixo do mínimo de avaliações (AC-045)', () => {
        expect(resumirAvaliacoes([])).toBeNull();
        expect(resumirAvaliacoes(Array(MINIMO_AVALIACOES - 1).fill(nota(5, 5)))).toBeNull();
    });

    it('a partir do mínimo, devolve média geral com 1 casa e o total', () => {
        const notas = [nota(5, 5), nota(4, 5), nota(5, 4), nota(3, 4), nota(5, 5)];
        expect(resumirAvaliacoes(notas)).toEqual({ media: 4.5, total: 5 });
    });
});
