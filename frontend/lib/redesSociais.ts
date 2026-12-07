/**
 * Redes sociais da loja (Configurações > Dados do negócio / boas-vindas):
 * `configuracoes.redesSociais = [{ rede, valor }]`, onde `valor` é usuário
 * ou link; legado: `configuracoes.instagram`. Devolve só links http(s)
 * montados de forma segura (nada de `javascript:` vindo do cadastro).
 */
export type RedeSocialId = 'instagram' | 'facebook' | 'tiktok' | 'site';

export interface LinkRede { rede: RedeSocialId; rotulo: string; url: string }

const BASES: Record<Exclude<RedeSocialId, 'site'>, (usuario: string) => string> = {
    instagram: (u) => `https://instagram.com/${u}`,
    facebook: (u) => `https://facebook.com/${u}`,
    tiktok: (u) => `https://www.tiktok.com/@${u}`,
};
const ROTULOS: Record<RedeSocialId, string> = { instagram: 'Instagram', facebook: 'Facebook', tiktok: 'TikTok', site: 'Site' };

function urlSegura(valor: string): string | null {
    try {
        const u = new URL(valor);
        return u.protocol === 'http:' || u.protocol === 'https:' ? u.toString() : null;
    } catch { return null; }
}

export function linkDaRede(rede: string, valor: string): LinkRede | null {
    if (!(rede in ROTULOS)) return null;
    const id = rede as RedeSocialId;
    const v = (valor || '').trim();
    if (!v) return null;
    if (/^https?:\/\//i.test(v)) {
        const url = urlSegura(v);
        return url ? { rede: id, rotulo: ROTULOS[id], url } : null;
    }
    if (id === 'site') {
        const url = urlSegura(`https://${v}`);
        return url ? { rede: id, rotulo: ROTULOS[id], url } : null;
    }
    const usuario = v.replace(/^@/, '');
    if (!/^[A-Za-z0-9._-]{1,60}$/.test(usuario)) return null;
    return { rede: id, rotulo: ROTULOS[id], url: BASES[id](usuario) };
}

export function redesDaLoja(cfg: Record<string, unknown>): LinkRede[] {
    const lista = Array.isArray(cfg.redesSociais) ? cfg.redesSociais as Array<{ rede?: string; valor?: string }> : [];
    const links = lista.map(r => linkDaRede(String(r?.rede ?? ''), String(r?.valor ?? ''))).filter(Boolean) as LinkRede[];
    if (!links.some(l => l.rede === 'instagram') && typeof cfg.instagram === 'string') {
        const ig = linkDaRede('instagram', cfg.instagram);
        if (ig) links.unshift(ig);
    }
    return links;
}
