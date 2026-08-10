import { calcularCadastroCompleto } from '../services/auth.service.js';

function estabelecimentoCompleto(overrides: Partial<Parameters<typeof calcularCadastroCompleto>[0]> = {}) {
    return {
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
        ...overrides,
    };
}

describe('calcularCadastroCompleto', () => {
    it('retorna true quando os 8 campos obrigatórios estão preenchidos @spec:AC-003', () => {
        expect(calcularCadastroCompleto(estabelecimentoCompleto())).toBe(true);
    });

    it.each([
        ['cep', { cep: null }],
        ['cidade', { cidade: null }],
        ['estado', { estado: null }],
        ['telefone', { telefone: null }],
    ])('retorna false quando falta %s (campo direto da tabela) @spec:AC-003', (_campo, overrides) => {
        expect(calcularCadastroCompleto(estabelecimentoCompleto(overrides as any))).toBe(false);
    });

    it.each(['logradouro', 'numero', 'bairro'])(
        'retorna false quando falta %s (dentro de configuracoes, sem fallback) @spec:AC-003',
        (campo) => {
            const base = estabelecimentoCompleto();
            const cfg = { ...(base.configuracoes as Record<string, unknown>) };
            delete cfg[campo];
            expect(calcularCadastroCompleto({ ...base, configuracoes: cfg })).toBe(false);
        }
    );

    it('retorna false quando falta nomeFantasia em configuracoes E o nome direto da tabela @spec:AC-003', () => {
        const base = estabelecimentoCompleto();
        const cfg = { ...(base.configuracoes as Record<string, unknown>) };
        delete cfg.nomeFantasia;
        expect(calcularCadastroCompleto({ ...base, nome: '', configuracoes: cfg })).toBe(false);
    });

    it('aceita nome direto da tabela quando nomeFantasia não está em configuracoes @spec:AC-003', () => {
        const base = estabelecimentoCompleto();
        const cfg = { ...(base.configuracoes as Record<string, unknown>) };
        delete cfg.nomeFantasia;
        expect(calcularCadastroCompleto({ ...base, nome: 'Restaurante Teste', configuracoes: cfg })).toBe(true);
    });

    it('aceita telefone salvo em configuracoes.telefoneComercial quando a coluna direta está vazia @spec:AC-003', () => {
        const base = estabelecimentoCompleto({ telefone: null });
        expect(
            calcularCadastroCompleto({
                ...base,
                configuracoes: { ...(base.configuracoes as object), telefoneComercial: '(11) 98888-7777' },
            })
        ).toBe(true);
    });

    it('trata campos em branco (só espaços) como ausentes @spec:AC-003', () => {
        expect(calcularCadastroCompleto(estabelecimentoCompleto({ cep: '   ' }))).toBe(false);
    });
});
