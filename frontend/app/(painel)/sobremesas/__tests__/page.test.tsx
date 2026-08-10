import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, waitFor } from '@testing-library/react';
import SobremesasPage from '../page';

vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: vi.fn() }),
}));

function createLocalStorageMock() {
    let store: Record<string, string> = { token: 'fake-token' };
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

describe('Painel de Sobremesas', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
    });

    it('busca pedidos filtrando por destino=SOBREMESAS (não COZINHA nem BAR) @spec:AC-029', async () => {
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ novos: [], emPreparo: [], prontos: [] }),
        });
        vi.stubGlobal('fetch', fetchMock);

        render(<SobremesasPage />);

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining('destino=SOBREMESAS'),
                expect.anything()
            );
        });
    });
});
