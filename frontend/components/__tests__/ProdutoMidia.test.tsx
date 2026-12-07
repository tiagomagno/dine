import { describe, it, expect } from 'vitest';
import { resolverVideo } from '../loja/ProdutoMidia';

describe('resolverVideo', () => {
    it.each([
        ['https://www.youtube.com/watch?v=abc123XYZ', 'abc123XYZ'],
        ['https://www.youtube.com/watch?feature=share&v=abc123XYZ', 'abc123XYZ'],
        ['https://youtu.be/abc123XYZ', 'abc123XYZ'],
        ['https://www.youtube.com/shorts/abc123XYZ', 'abc123XYZ'],
        ['https://www.youtube.com/embed/abc123XYZ', 'abc123XYZ'],
    ])('converte link do YouTube %s em embed', (url, id) => {
        const r = resolverVideo(url);
        expect(r?.tipo).toBe('iframe');
        expect(r?.src).toContain(`youtube.com/embed/${id}`);
    });

    it('converte link do Vimeo', () => {
        expect(resolverVideo('https://vimeo.com/123456')).toEqual({
            tipo: 'iframe',
            src: 'https://player.vimeo.com/video/123456?autoplay=1&muted=1&loop=1',
        });
    });

    it('usa <video> para arquivo direto', () => {
        expect(resolverVideo('https://cdn.exemplo.com/prato.mp4')).toEqual({ tipo: 'video', src: 'https://cdn.exemplo.com/prato.mp4' });
    });

    it('ignora vazio e links desconhecidos (mostra a foto)', () => {
        expect(resolverVideo(undefined)).toBeNull();
        expect(resolverVideo('  ')).toBeNull();
        expect(resolverVideo('https://exemplo.com/pagina')).toBeNull();
    });
});
