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
vi.mock('@/services/auth.service', () => ({
    authService: {
        me: () => meMock(),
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
