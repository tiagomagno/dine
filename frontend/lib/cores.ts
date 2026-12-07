/**
 * Cores predominantes de uma imagem (logo) — sugestões para a cor da marca.
 * Ignora transparente, quase branco, quase preto e cinzas (fundo/contorno),
 * agrupa tons parecidos e devolve do mais frequente para o menos.
 */
export function coresPredominantes(pixels: Uint8ClampedArray, maximo = 5): string[] {
    const contagem = new Map<string, { r: number; g: number; b: number; n: number }>();
    for (let i = 0; i < pixels.length; i += 4) {
        const r = pixels[i], g = pixels[i + 1], b = pixels[i + 2], a = pixels[i + 3];
        if (a < 200) continue;
        const max = Math.max(r, g, b), min = Math.min(r, g, b);
        if (max > 240 && min > 240) continue;      // quase branco
        if (max < 25) continue;                     // quase preto
        if (max - min < 25) continue;               // cinza
        const chave = `${r >> 4}-${g >> 4}-${b >> 4}`; // 16 níveis por canal
        const atual = contagem.get(chave);
        if (atual) { atual.r += r; atual.g += g; atual.b += b; atual.n++; }
        else contagem.set(chave, { r, g, b, n: 1 });
    }

    // Tons com menos de 4% dos pixels coloridos são borda/antisserrilhado
    const totalColorido = [...contagem.values()].reduce((s, c) => s + c.n, 0);
    const minimo = totalColorido * 0.04;
    const grupos = [...contagem.values()]
        .filter(c => c.n >= minimo)
        .map(c => ({ r: c.r / c.n, g: c.g / c.n, b: c.b / c.n, n: c.n }))
        .sort((a, b) => b.n - a.n);

    const escolhidas: Array<{ r: number; g: number; b: number }> = [];
    for (const c of grupos) {
        const parecida = escolhidas.some(e => Math.hypot(e.r - c.r, e.g - c.g, e.b - c.b) < 60);
        if (!parecida) escolhidas.push(c);
        if (escolhidas.length >= maximo) break;
    }
    return escolhidas.map(({ r, g, b }) => paraHex(r, g, b));
}

export function paraHex(r: number, g: number, b: number): string {
    return '#' + [r, g, b].map(v => Math.round(v).toString(16).padStart(2, '0')).join('');
}

/** Lê os pixels de uma imagem (arquivo local ou URL com CORS) reduzida a 64×64. */
export async function extrairCoresDaImagem(fonte: File | string): Promise<string[]> {
    const url = typeof fonte === 'string' ? fonte : URL.createObjectURL(fonte);
    try {
        const img = await new Promise<HTMLImageElement>((ok, erro) => {
            const el = new Image();
            el.crossOrigin = 'anonymous';
            el.onload = () => ok(el);
            el.onerror = erro;
            el.src = url;
        });
        const canvas = document.createElement('canvas');
        canvas.width = 64; canvas.height = 64;
        const ctx = canvas.getContext('2d');
        if (!ctx) return [];
        ctx.drawImage(img, 0, 0, 64, 64);
        return coresPredominantes(ctx.getImageData(0, 0, 64, 64).data);
    } catch {
        return [];
    } finally {
        if (typeof fonte !== 'string') URL.revokeObjectURL(url);
    }
}

/** Luminância relativa (WCAG) de uma cor #rgb/#rrggbb. */
export function luminancia(hex: string): number {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const [r, g, b] = [0, 2, 4].map(i => parseInt(h.slice(i, i + 2), 16) / 255)
        .map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razão de contraste WCAG entre duas cores (1 a 21). */
export function contraste(a: string, b: string): number {
    const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
    return (l1 + 0.05) / (l2 + 0.05);
}

/**
 * Primeira cor legível sobre o fundo (contraste ≥ mínimo — 3 é o mínimo
 * WCAG para texto grande/negrito). Nenhuma passa? Branco ou quase preto.
 */
export function corLegivel(candidatas: string[], fundo: string, minimo = 3): string {
    const valida = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i;
    const ok = candidatas.find(c => valida.test(c) && contraste(c, fundo) >= minimo);
    if (ok) return ok;
    return luminancia(fundo) < 0.5 ? '#ffffff' : '#111827';
}
