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
