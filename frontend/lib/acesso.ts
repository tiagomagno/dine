import type { User, UserRole } from '@/types/auth';

/**
 * Telas que cada função da equipe acessa. Quem não está aqui (ADMIN) vê tudo.
 * Isto organiza a interface; a permissão de verdade é conferida pela API.
 *
 * A cozinha também acessa o Bar: há casas em que o bar não tem tela própria.
 */
const TELAS_POR_FUNCAO: Partial<Record<UserRole, string[]>> = {
    GARCOM: ['/garcom', '/comandas'],
    COZINHA: ['/cozinha', '/bar', '/sobremesas'],
    BAR: ['/bar'],
    ENTREGADOR: ['/entregador'],
};

export const funcaoDoUsuario = (u?: User | null) => u?.workspaces?.[0]?.role;

/** Função do usuário guardado no navegador pelo login */
export function funcaoSalva(): UserRole | undefined {
    try {
        return funcaoDoUsuario(JSON.parse(localStorage.getItem('user') || 'null'));
    } catch {
        return undefined;
    }
}

export const ehEquipe = (funcao?: UserRole) => !!funcao && !!TELAS_POR_FUNCAO[funcao];

export function telaInicial(funcao?: UserRole): string {
    if (funcao === 'ADMIN') return '/admin';
    return (funcao && TELAS_POR_FUNCAO[funcao]?.[0]) || '/';
}

export function podeAcessar(funcao: UserRole | undefined, caminho: string): boolean {
    const telas = funcao && TELAS_POR_FUNCAO[funcao];
    return !telas || telas.some((t) => caminho === t || caminho.startsWith(`${t}/`));
}
