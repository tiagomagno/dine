import { jest } from '@jest/globals';

const usuarioEstabMock = {
    tipo: 'admin',
    usuario: { id: 'u1', nome: 'Gestor Teste' },
    estabelecimento: {
        id: 'e1',
        nome: 'Restaurante Teste',
        cnpj: null,
        cep: null,
        cidade: null,
        estado: null,
        telefone: null,
        operaHospedado: false,
        configuracoes: {
            horarios: {
                '0': { ativo: true, abre: '11:00', fecha: '00:00' },
                '1': { ativo: true, abre: '10:00', fecha: '23:00' },
            },
        },
    },
};

const usuarioComEstabelecimentoCompleto = {
    id: 'u1',
    estabelecimentos: [
        { estabelecimentoId: 'e1', tipo: 'admin', estabelecimento: usuarioEstabMock.estabelecimento },
    ],
};

let ultimaChamadaUpdate: any = null;
const prismaMock = {
    usuarioEstabelecimento: {
        findUnique: (jest.fn() as any).mockResolvedValue(usuarioEstabMock),
    },
    estabelecimento: {
        update: (jest.fn() as any).mockImplementation(async (args: any) => {
            ultimaChamadaUpdate = args;
            return { id: 'e1', nome: args.data.nome };
        }),
    },
    usuario: {
        findUnique: (jest.fn() as any).mockResolvedValue(usuarioComEstabelecimentoCompleto),
        update: jest.fn(),
    },
};

jest.unstable_mockModule('../config/database.js', () => ({ default: prismaMock }));

const { authService } = await import('../services/auth.service.js');

describe('atualizarEstabelecimento — novos campos de configuracoes', () => {
    beforeAll(() => {
        process.env.JWT_SECRET = 'segredo-de-teste';
    });

    it('salva redesSociais em configuracoes @spec:AC-017', async () => {
        await authService.atualizarEstabelecimento('u1', 'e1', {
            redesSociais: [{ rede: 'instagram', valor: 'meurestaurante' }],
        });

        expect(ultimaChamadaUpdate.data.configuracoes.redesSociais).toEqual([
            { rede: 'instagram', valor: 'meurestaurante' },
        ]);
    });

    it('salva tipoNegocio e operaHospedado de forma independente de aceitaConsumoLocal @spec:AC-022', async () => {
        await authService.atualizarEstabelecimento('u1', 'e1', {
            tipoNegocio: 'hotel',
            operaHospedado: true,
            aceitaConsumoLocal: false,
        });

        expect(ultimaChamadaUpdate.data.configuracoes.tipoNegocio).toBe('hotel');
        expect(ultimaChamadaUpdate.data.operaHospedado).toBe(true);
        expect(ultimaChamadaUpdate.data.operaLocal).toBe(false);
    });

    it('converte horarioFeriado numa chave "feriado" sem apagar os dias da semana já salvos @spec:AC-023', async () => {
        await authService.atualizarEstabelecimento('u1', 'e1', {
            horarioFeriado: '09:00 - 18:00',
        });

        const horarios = ultimaChamadaUpdate.data.configuracoes.horarios;
        expect(horarios.feriado).toEqual({ ativo: true, abre: '09:00', fecha: '18:00' });
        expect(horarios['0']).toEqual({ ativo: true, abre: '11:00', fecha: '00:00' });
        expect(horarios['1']).toEqual({ ativo: true, abre: '10:00', fecha: '23:00' });
    });
});
