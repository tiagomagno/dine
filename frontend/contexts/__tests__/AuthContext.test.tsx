import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import { AuthProvider, useAuth } from '../AuthContext';
import { ApiError } from '@/services/api';

const mockPush = vi.fn();
vi.mock('next/navigation', () => ({
    useRouter: () => ({ push: mockPush, replace: mockPush }),
    usePathname: () => '/admin/dashboard',
}));

const meMock = vi.fn();
const loginMock = vi.fn();
vi.mock('@/services/auth.service', () => ({
    authService: {
        me: () => meMock(),
        login: (codigo: string) => loginMock(codigo),
    },
}));

function createLocalStorageMock() {
    let store: Record<string, string> = {};
    return {
        getItem: (key: string) => store[key] ?? null,
        setItem: (key: string, value: string) => { store[key] = value; },
        removeItem: (key: string) => { delete store[key]; },
        clear: () => { store = {}; },
    };
}

function Probe() {
    const { user, isLoading } = useAuth();
    return <div data-testid="probe">{isLoading ? 'carregando' : user ? `logado:${user.id}` : 'sem-usuario'}</div>;
}

describe('AuthContext — não desloga em falha transitória (@/services/api ApiError)', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        localStorage.setItem('token', 'fake-token');
        mockPush.mockClear();
    });

    afterEach(() => {
        localStorage.clear();
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    it('mantém o token e não redireciona quando /auth/me falha com 429', async () => {
        meMock.mockRejectedValue(new ApiError('Muitas requisições detectadas', 429));

        render(<AuthProvider><Probe /></AuthProvider>);

        await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('sem-usuario'));

        expect(localStorage.getItem('token')).toBe('fake-token');
        expect(mockPush).not.toHaveBeenCalled();
    });

    it('mantém o token quando /auth/me falha com erro de rede (sem status)', async () => {
        meMock.mockRejectedValue(new TypeError('Failed to fetch'));

        render(<AuthProvider><Probe /></AuthProvider>);

        await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('sem-usuario'));

        expect(localStorage.getItem('token')).toBe('fake-token');
        expect(mockPush).not.toHaveBeenCalled();
    });

    it('desloga e redireciona quando /auth/me falha com 401 de verdade', async () => {
        meMock.mockRejectedValue(new ApiError('Token inválido', 401));

        render(<AuthProvider><Probe /></AuthProvider>);

        await waitFor(() => expect(localStorage.getItem('token')).toBeNull());

        expect(mockPush).toHaveBeenCalledWith('/auth/login');
    });

    it('mantém a sessão quando /auth/me responde com sucesso', async () => {
        meMock.mockResolvedValue({ id: 'u1', nome: 'Gestor', role: 'ADMIN' });

        render(<AuthProvider><Probe /></AuthProvider>);

        await waitFor(() => expect(screen.getByTestId('probe')).toHaveTextContent('logado:u1'));

        expect(localStorage.getItem('token')).toBe('fake-token');
    });
});

describe('AuthContext — leva cada função da equipe à própria tela', () => {
    beforeEach(() => {
        vi.stubGlobal('localStorage', createLocalStorageMock());
        mockPush.mockClear();
        meMock.mockResolvedValue({ id: 'u1', nome: 'Equipe' });
    });

    afterEach(() => {
        vi.restoreAllMocks();
        vi.unstubAllGlobals();
    });

    function Entrar() {
        const { login } = useAuth();
        return <button onClick={() => login('CODIGO')}>entrar</button>;
    }

    it.each([
        ['GARCOM', '/garcom'],
        ['COZINHA', '/cozinha'],
        ['BAR', '/bar'],
        ['ENTREGADOR', '/entregador'],
        ['ADMIN', '/admin'],
    ])('%s entra em %s', async (role, rota) => {
        loginMock.mockResolvedValue({
            token: 't',
            user: { id: 'u1', nome: 'Equipe', workspaces: [{ role, estabelecimentoId: 'e1' }] },
        });

        render(<AuthProvider><Entrar /></AuthProvider>);
        screen.getByText('entrar').click();

        await waitFor(() => expect(mockPush).toHaveBeenCalledWith(rota));
    });
});
