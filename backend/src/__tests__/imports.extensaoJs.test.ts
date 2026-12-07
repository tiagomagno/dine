import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';

// Em produção o backend roda como ESM puro (node dist/server.js): import
// relativo sem ".js" derruba o servidor na largada. O tsx do dev aceita, então
// o erro só aparecia no deploy.
function arquivosTs(dir: string): string[] {
    return readdirSync(dir).flatMap((nome) => {
        const caminho = join(dir, nome);
        if (statSync(caminho).isDirectory()) return nome === '__tests__' ? [] : arquivosTs(caminho);
        return caminho.endsWith('.ts') && !caminho.endsWith('.d.ts') ? [caminho] : [];
    });
}

describe('imports relativos', () => {
    it('todos terminam em .js (exigência do ESM em produção)', () => {
        const raiz = join(process.cwd(), 'src');
        const semExtensao = arquivosTs(raiz).flatMap((arquivo) => {
            const linhas = readFileSync(arquivo, 'utf-8').split('\n');
            return linhas
                .map((linha, i) => ({ linha, n: i + 1 }))
                .filter(({ linha }) => /(?:from|import\()\s*['"]\.{1,2}\/[^'"]*['"]/.test(linha) && !/\.(js|json)['"]/.test(linha))
                .map(({ n }) => `${relative(raiz, arquivo)}:${n}`);
        });
        expect(semExtensao).toEqual([]);
    });
});
