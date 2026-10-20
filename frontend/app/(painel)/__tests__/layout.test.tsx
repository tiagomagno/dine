import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import PainelLayout from '../layout';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
    usePathname: () => '/',
}));

vi.mock('@/components/PainelSidebar', () => ({
    default: () => <div data-testid="sidebar" />,
}));

vi.mock('@/components/Header', () => ({
    default: () => <div data-testid="header" />,
}));

function mockMeResponse(estabelecimentoOverrides: Record<string, unknown> = {}) {
    return {
        ok: true,
        json: async () => ({
            id: 'u1',
            nome: 'Usuário Teste',
            email: 'u@example.com',
            workspaces: [
                {
                    role: 'ADMIN',
                    estabelecimentoId: 'e1',
                    estabelecimento: {
                        id: 'e1',
                        nome: 'Restaurante Teste',
                        cnpj: null,
                        telefone: '(11) 99999-8888',
                        email: 'u@example.com',
                        cidade: 'São Paulo',
                        estado: 'SP',
                        cep: '01310-100',
                        configuracoes: {
                            nomeFantasia: 'Restaurante Teste',
                            logradouro: 'Avenida Paulista',
                            numero: '1000',
                            bairro: 'Bela Vista',
                        },
                        ...estabelecimentoOverrides,
                    },
                },
            ],
        }),
    };
}

function createLocalStorageMock() {
    let store: Record<string, string> = {};
    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => {
            store[key] = value;
        },
        removeItem: (key: string) => {
            delete store[key];
        },
        clear: () => {
            store = {};
        },
    };
}

describe('PainelLayout — banner de cadastro incompleto', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        localStorage.setItem('token', 'fake-token');
    });

    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
    });

    it('não mostra o banner quando os 8 campos obrigatórios estão preenchidos @spec:AC-025', async () => {
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue(mockMeResponse()));

        render(<PainelLayout>{null}</PainelLayout>);

        await waitFor(() => {
            expect(screen.queryByText(/ainda não está configurada por completo/i)).not.toBeInTheDocument();
        });
    });

    it('mostra o banner quando falta algum campo obrigatório @spec:AC-025', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(
                mockMeResponse({ telefone: null, configuracoes: { nomeFantasia: 'Restaurante Teste' } })
            )
        );

        render(<PainelLayout>{null}</PainelLayout>);

        await waitFor(() => {
            expect(screen.getByText(/ainda não está configurada por completo/i)).toBeInTheDocument();
        });
    });

    it('o link do banner aponta para /boas-vindas, não pra rota inexistente @spec:AC-004', async () => {
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue(mockMeResponse({ telefone: null, configuracoes: {} }))
        );

        render(<PainelLayout>{null}</PainelLayout>);

        const link = await screen.findByRole('link', { name: /completar perfil/i });
        expect(link).toHaveAttribute('href', '/boas-vindas');
    });
});
