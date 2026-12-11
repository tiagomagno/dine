export type UserRole = 'ADMIN' | 'GESTOR' | 'GARCOM' | 'COZINHA' | 'BAR' | 'ENTREGADOR' | 'CLIENTE';

export interface User {
    id: string;
    nome: string;
    email?: string;
    // A API devolve a função por loja, em `workspaces`
    workspaces?: { role: UserRole; estabelecimentoId: string }[];
}

export interface AuthResponse {
    user: User;
    token: string;
}

export interface AuthState {
    user: User | null;
    token: string | null;
    isAuthenticated: boolean;
    isLoading: boolean;
}
