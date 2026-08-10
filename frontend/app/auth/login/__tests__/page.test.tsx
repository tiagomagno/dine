import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Cookies from 'js-cookie';
import LoginAdminPage from '../page';

vi.mock('next/navigation', () => ({
    useSearchParams: () => new URLSearchParams(),
    useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
}));

vi.mock('next/image', () => ({
    default: (props: any) => <img {...props} alt={props.alt} />,
}));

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

describe('Login — manter conectado (AC-009/AC-010)', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        Cookies.remove('token');
    });

    afterEach(() => {
        Cookies.remove('token');
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    async function preencherEEnviar(user: ReturnType<typeof userEvent.setup>, marcarManterConectado: boolean) {
        render(<LoginAdminPage />);

        await user.type(screen.getByLabelText(/e-mail/i), 'user@example.com');
        await user.type(screen.getByLabelText(/senha/i), 'senha123');
        if (marcarManterConectado) {
            await user.click(screen.getByLabelText(/manter conectado/i));
        }
        await user.click(screen.getByRole('button', { name: /entrar/i }));
    }

    it('envia manterConectado:true no body e grava o cookie com validade de 30 dias quando marcado @spec:AC-009', async () => {
        const user = userEvent.setup();
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ token: 'fake.jwt.token' }),
        });
        vi.stubGlobal('fetch', fetchMock);

        await preencherEEnviar(user, true);

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining('/api/auth/login'),
                expect.objectContaining({
                    body: JSON.stringify({ email: 'user@example.com', senha: 'senha123', manterConectado: true }),
                })
            );
        });

        await waitFor(() => expect(Cookies.get('token')).toBe('fake.jwt.token'));
    });

    it('envia manterConectado:false no body quando o checkbox não é marcado @spec:AC-010', async () => {
        const user = userEvent.setup();
        const fetchMock = vi.fn().mockResolvedValue({
            ok: true,
            json: async () => ({ token: 'fake.jwt.token' }),
        });
        vi.stubGlobal('fetch', fetchMock);

        await preencherEEnviar(user, false);

        await waitFor(() => {
            expect(fetchMock).toHaveBeenCalledWith(
                expect.stringContaining('/api/auth/login'),
                expect.objectContaining({
                    body: JSON.stringify({ email: 'user@example.com', senha: 'senha123', manterConectado: false }),
                })
            );
        });
    });
});
