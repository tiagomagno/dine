import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import EstabelecimentosPage from '../page';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock('../../areas-entrega/page', () => ({
    default: () => <div data-testid="conteudo-areas-entrega">Conteúdo de Área de Entrega</div>,
}));

vi.mock('../../canais/page', () => ({
    default: () => <div data-testid="conteudo-canais">Conteúdo de Canais de Venda</div>,
}));

function createLocalStorageMock() {
    let store: Record<string, string> = { token: 'fake-token' };
    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => { store[key] = value; },
        removeItem: (key: string) => { delete store[key]; },
        clear: () => { store = {}; },
    };
}

describe('Estabelecimentos — abas de Área de Entrega e Canais de Venda', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, json: async () => ({ workspaces: [] }) }));
    });

    it('mostra a aba Área de Entrega e troca o conteúdo ao clicar @spec:AC-030', async () => {
        const user = userEvent.setup();
        render(<EstabelecimentosPage />);

        expect(screen.queryByTestId('conteudo-areas-entrega')).not.toBeInTheDocument();

        await user.click(screen.getByRole('button', { name: /área de entrega/i }));

        expect(screen.getByTestId('conteudo-areas-entrega')).toBeInTheDocument();
    });

    it('mostra a aba Canais de Venda e troca o conteúdo ao clicar @spec:AC-031', async () => {
        const user = userEvent.setup();
        render(<EstabelecimentosPage />);

        await user.click(screen.getByRole('button', { name: /canais de venda/i }));

        expect(screen.getByTestId('conteudo-canais')).toBeInTheDocument();
    });
});
