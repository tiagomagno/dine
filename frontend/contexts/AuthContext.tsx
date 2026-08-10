'use client';

import { createContext, useContext, useEffect, useState } from 'react';
import { useRouter, usePathname } from 'next/navigation';
import { User } from '@/types/auth';
import { authService } from '@/services/auth.service';
import { ApiError } from '@/services/api';

interface AuthContextType {
    user: User | null;
    login: (codigo: string) => Promise<void>;
    logout: () => void;
    isLoading: boolean;
}

const AuthContext = createContext<AuthContextType>({} as AuthContextType);

// Lista de rotas que não exigem login
const PUBLIC_ROUTES = [
    '/',
    '/auth/login',
    '/auth/esqueci-senha',
    '/auth/resetar-senha',
    '/cadastro',
    '/boas-vindas',
    '/boas-vindas/completar-perfil',
    '/acesso',
    '/operacao/login',
];

export function AuthProvider({ children }: { children: React.ReactNode }) {
    const [user, setUser] = useState<User | null>(null);
    const [isLoading, setIsLoading] = useState(true);
    const router = useRouter();
    const pathname = usePathname();

    useEffect(() => {
        const loadUser = async () => {
            const token = localStorage.getItem('token');
            // /superadmin tem seu próprio guard de autenticação (ver app/superadmin/layout.tsx),
            // independente deste contexto — não deve ser gerenciado por aqui.
            const isPublicRoute = PUBLIC_ROUTES.includes(pathname)
                || pathname?.startsWith('/loja')
                || pathname?.startsWith('/pedido')
                || pathname?.startsWith('/superadmin');

            if (token) {
                try {
                    const userData = await authService.me();
                    setUser(userData);
                    localStorage.setItem('user', JSON.stringify(userData));
                } catch (error) {
                    // Só desloga quando o servidor confirma que o token é
                    // inválido/expirado (401/403). Qualquer outra falha —
                    // rate limit (429), erro 5xx, instabilidade de rede —
                    // é transitória: derrubar a sessão nesses casos expulsa
                    // o usuário do painel por um problema que não é dele.
                    const statusInvalido = error instanceof ApiError && (error.status === 401 || error.status === 403);
                    if (statusInvalido) {
                        if (!isPublicRoute) {
                            logout();
                        } else {
                            localStorage.removeItem('token');
                            localStorage.removeItem('user');
                            setUser(null);
                        }
                    }
                    // Falha transitória: mantém o token e o `user` atual (se
                    // houver) intactos — a próxima navegação tenta de novo.
                }
            } else {
                if (!isPublicRoute) {
                    logout();
                } else {
                    setUser(null);
                }
            }
            setIsLoading(false);
        };
        loadUser();
    }, [pathname]);

    const login = async (codigo: string) => {
        try {
            const response = await authService.login(codigo);
            const { token, user } = response;

            if (!token) throw new Error('Token não recebido do servidor');
            if (!user)  throw new Error('Dados do usuário não recebidos do servidor');

            localStorage.setItem('token', token);
            localStorage.setItem('user', JSON.stringify(user));
            setUser(user);

            switch (user.role) {
                case 'GESTOR':
                case 'ADMIN':
                    router.push('/admin');
                    break;
                case 'GARCOM':
                    router.push('/garcom');
                    break;
                case 'COZINHA':
                    router.push('/cozinha');
                    break;
                case 'BAR':
                    router.push('/bar');
                    break;
                case 'CAIXA':
                    router.push('/caixa');
                    break;
                default:
                    router.push('/');
            }
        } catch (error) {
            console.error('❌ Login error:', error);
            throw error;
        }
    };

    const logout = () => {
        const userData = localStorage.getItem('user');
        let role = '';
        try {
            if (userData) role = JSON.parse(userData)?.role ?? '';
        } catch { /* noop */ }

        localStorage.removeItem('token');
        localStorage.removeItem('user');
        setUser(null);

        // Operacionais voltam para /operacao/login; admin/gestor para /auth/login
        const operacionalRoles = ['GARCOM', 'COZINHA', 'BAR', 'CAIXA'];
        if (operacionalRoles.includes(role)) {
            router.push('/operacao/login');
        } else {
            router.push('/auth/login');
        }
    };

    return (
        <AuthContext.Provider value={{ user, login, logout, isLoading }}>
            {children}
        </AuthContext.Provider>
    );
}

export const useAuth = () => useContext(AuthContext);
