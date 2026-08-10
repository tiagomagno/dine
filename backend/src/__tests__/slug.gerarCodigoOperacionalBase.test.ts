import { jest } from '@jest/globals';

const usuarioFindUniqueMock = jest.fn() as any;
const prismaMock = {
    usuario: { findUnique: usuarioFindUniqueMock },
};

jest.unstable_mockModule('../config/database.js', () => ({ default: prismaMock }));

const { gerarCodigoOperacionalBase } = await import('../utils/slug.js');

describe('gerarCodigoOperacionalBase', () => {
    beforeEach(() => {
        usuarioFindUniqueMock.mockReset();
    });

    it('usa os 8 primeiros caracteres alfanuméricos em maiúsculo quando não há colisão', async () => {
        usuarioFindUniqueMock.mockResolvedValue(null);

        const base = await gerarCodigoOperacionalBase('Teste Debug 1');

        expect(base).toBe('TESTEDEB');
    });

    it('sufixa com um número quando COZINHA-<base> já existe, evitando colidir com outro estabelecimento de nome parecido', async () => {
        usuarioFindUniqueMock
            .mockResolvedValueOnce({ id: 'existente' }) // COZINHA-TESTEDEB já existe (de "Teste Debug 1")
            .mockResolvedValueOnce(null); // COZINHA-TESTEDEB2 está livre

        const base = await gerarCodigoOperacionalBase('Teste Debug 2');

        expect(base).toBe('TESTEDEB2');
        expect(usuarioFindUniqueMock).toHaveBeenCalledWith({ where: { codigoAcesso: 'COZINHA-TESTEDEB' } });
        expect(usuarioFindUniqueMock).toHaveBeenCalledWith({ where: { codigoAcesso: 'COZINHA-TESTEDEB2' } });
    });
});
