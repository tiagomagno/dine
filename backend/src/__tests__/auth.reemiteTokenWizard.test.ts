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
        configuracoes: {},
    },
};

const estabelecimentoAtualizado = {
    id: 'e1',
    nome: 'Restaurante Teste',
};

const usuarioComEstabelecimentoCompleto = {
    id: 'u1',
    estabelecimentos: [
        {
            estabelecimentoId: 'e1',
            tipo: 'admin',
            estabelecimento: {
                id: 'e1',
                nome: 'Restaurante Teste',
                cep: '01310-100',
                cidade: 'São Paulo',
                estado: 'SP',
                telefone: '(11) 99999-8888',
                configuracoes: {
                    nomeFantasia: 'Restaurante Teste',
                    logradouro: 'Avenida Paulista',
                    numero: '1000',
                    bairro: 'Bela Vista',
                },
            },
        },
    ],
};

const prismaMock = {
    usuarioEstabelecimento: {
        findUnique: (jest.fn() as any).mockResolvedValue(usuarioEstabMock),
    },
    estabelecimento: {
        update: (jest.fn() as any).mockResolvedValue(estabelecimentoAtualizado),
    },
    usuario: {
        findUnique: (jest.fn() as any).mockResolvedValue(usuarioComEstabelecimentoCompleto),
        update: jest.fn(),
    },
};

jest.unstable_mockModule('../config/database.js', () => ({ default: prismaMock }));

const { authService } = await import('../services/auth.service.js');

describe('atualizarEstabelecimento — reemissão de token (AC-014)', () => {
    beforeAll(() => {
        process.env.JWT_SECRET = 'segredo-de-teste';
    });

    it('devolve um token novo com cadastroCompleto:true depois de salvar o estabelecimento completo @spec:AC-014', async () => {
        const resultado = await authService.atualizarEstabelecimento('u1', 'e1', {
            nomeFantasia: 'Restaurante Teste',
            cep: '01310-100',
            logradouro: 'Avenida Paulista',
            numero: '1000',
            bairro: 'Bela Vista',
            cidade: 'São Paulo',
            estado: 'SP',
            telefoneComercial: '(11) 99999-8888',
        });

        expect(resultado.token).toBeDefined();

        const jwt = (await import('jsonwebtoken')).default;
        const payload = jwt.decode(resultado.token as string) as any;
        expect(payload.workspaces[0].cadastroCompleto).toBe(true);
    });
});
