import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProdutosPage from '../page';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
    useSearchParams: () => new URLSearchParams(),
}));

function fakeJwt(payload: Record<string, unknown>) {
    const b64 = (obj: unknown) => btoa(JSON.stringify(obj));
    return `${b64({ alg: 'HS256' })}.${b64(payload)}.fakesignature`;
}

function createLocalStorageMock() {
    const token = fakeJwt({ id: 'u1', estabelecimentoId: 'e1' });
    let store: Record<string, string> = { token };
    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => { store[key] = value; },
        removeItem: (key: string) => { delete store[key]; },
        clear: () => { store = {}; },
    };
}

describe('Produtos — categoria oferece Sobremesas como destino', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        vi.stubGlobal(
            'fetch',
            vi.fn().mockResolvedValue({ ok: true, json: async () => [] })
        );
    });

    it('o select de destino da nova categoria tem Cozinha, Bar e Sobremesas @spec:AC-028', async () => {
        const user = userEvent.setup();
        render(<ProdutosPage />);

        await user.click(await screen.findByRole('button', { name: /^adicionar$/i }));

        const modal = await screen.findByText('Gerenciar Categorias');
        const dialog = modal.closest('div')!.parentElement!.parentElement!;

        const select = within(dialog as HTMLElement).getAllByRole('combobox')[0];
        const opcoes = within(select).getAllByRole('option').map((o) => o.textContent);

        expect(opcoes).toEqual(['Cozinha', 'Bar', 'Sobremesas']);
    });
});
