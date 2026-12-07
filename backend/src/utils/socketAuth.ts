import jwt from 'jsonwebtoken';

interface TokenPainel {
    id: string;
    workspaces?: Array<{ estabelecimentoId: string; tipo: string }>;
}

interface Dependencias {
    segredo: string | undefined;
    /** Token na blacklist (logout) — mesma regra do authMiddleware */
    estaRevogado: (token: string) => Promise<boolean>;
}

/**
 * A sala `estabelecimento:<id>` recebe todos os pedidos da loja em tempo real.
 * Só entra quem tem login válido e é da equipe dessa loja (cliente não entra;
 * a loja do cliente usa a sala da própria comanda).
 */
export async function podeEntrarNaSalaDaLoja(token: unknown, estabelecimentoId: unknown, deps: Dependencias): Promise<boolean> {
    if (typeof token !== 'string' || !token || typeof estabelecimentoId !== 'string' || !estabelecimentoId) return false;
    if (!deps.segredo) return false;
    try {
        if (await deps.estaRevogado(token)) return false;
        const dados = jwt.verify(token, deps.segredo) as TokenPainel;
        return (dados.workspaces ?? []).some(
            (w) => w.estabelecimentoId === estabelecimentoId && w.tipo !== 'cliente'
        );
    } catch {
        return false;
    }
}
