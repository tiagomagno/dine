import { BadRequestError } from '../types/errors.js';

/**
 * Valida um link de imagem vindo do painel (logo, capa da loja).
 * - `undefined` → mantém o valor atual (campo não enviado)
 * - `''`        → remove a imagem
 * - só aceita http(s): bloqueia `javascript:`, `data:` etc., já que o valor
 *   vai parar num `<img src>` da loja pública.
 */
export function urlImagemOuAtual(novo: unknown, atual: unknown): string {
    if (novo === undefined || novo === null) return typeof atual === 'string' ? atual : '';
    if (typeof novo !== 'string') throw new BadRequestError('Link de imagem inválido');
    const valor = novo.trim();
    if (valor === '') return '';
    let url: URL;
    try {
        url = new URL(valor);
    } catch {
        throw new BadRequestError('Link de imagem inválido');
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
        throw new BadRequestError('Link de imagem deve começar com http:// ou https://');
    }
    return url.toString();
}

/**
 * Cor da marca em hexadecimal (#rgb ou #rrggbb). `undefined` mantém a atual,
 * `''` remove; qualquer outro formato é recusado (o valor vira CSS na loja).
 */
export function corHexOuAtual(nova: unknown, atual: unknown): string {
    if (nova === undefined || nova === null) return typeof atual === 'string' ? atual : '';
    if (typeof nova !== 'string') throw new BadRequestError('Cor inválida');
    const valor = nova.trim();
    if (valor === '') return '';
    if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(valor)) throw new BadRequestError('Cor deve estar no formato #RRGGBB');
    return valor.toLowerCase();
}

/** Percentual 0–100 (enquadramento vertical da capa). Fora disso, limita. */
export function percentualOuAtual(novo: unknown, atual: unknown, padrao = 50): number {
    const base = typeof atual === 'number' && Number.isFinite(atual) ? atual : padrao;
    if (novo === undefined || novo === null || novo === '') return base;
    const n = Number(novo);
    if (!Number.isFinite(n)) throw new BadRequestError('Posição inválida');
    return Math.min(100, Math.max(0, Math.round(n)));
}
