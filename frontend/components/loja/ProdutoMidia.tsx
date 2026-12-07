'use client';

import { UtensilsCrossed } from 'lucide-react';

type Midia =
    | { tipo: 'iframe'; src: string }
    | { tipo: 'video'; src: string }
    | null;

/**
 * Converte o link de vídeo cadastrado no produto em algo exibível na loja.
 * Aceita YouTube (watch, shorts, youtu.be, embed), Vimeo e arquivo direto
 * (.mp4/.webm/.mov). Qualquer outro link é ignorado — melhor mostrar a foto
 * do que um iframe quebrado.
 */
export function resolverVideo(url?: string | null): Midia {
    if (!url) return null;
    const u = url.trim();
    if (!u) return null;

    const yt =
        u.match(/youtube\.com\/watch\?(?:.*&)?v=([\w-]{6,})/) ||
        u.match(/youtube\.com\/shorts\/([\w-]{6,})/) ||
        u.match(/youtube\.com\/embed\/([\w-]{6,})/) ||
        u.match(/youtu\.be\/([\w-]{6,})/);
    if (yt) {
        const id = yt[1];
        return { tipo: 'iframe', src: `https://www.youtube.com/embed/${id}?autoplay=1&mute=1&loop=1&playlist=${id}&playsinline=1&rel=0` };
    }

    const vimeo = u.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeo) {
        return { tipo: 'iframe', src: `https://player.vimeo.com/video/${vimeo[1]}?autoplay=1&muted=1&loop=1` };
    }

    if (/\.(mp4|webm|mov)(\?.*)?$/i.test(u)) return { tipo: 'video', src: u };

    return null;
}

/** Foto do produto, ou um ícone neutro quando não há foto (nunca imagem aleatória). */
export function ProdutoImagem({ src, alt, className = '', ajuste = 'cover' }: {
    src?: string | null; alt: string; className?: string;
    /** cover preenche (pode cortar); contain mostra a foto inteira (garrafas, fotos em pé) */
    ajuste?: 'cover' | 'contain';
}) {
    if (src) {
        const fit = ajuste === 'contain' ? 'object-contain p-4' : 'object-cover';
        return <img src={src} alt={alt} loading="lazy" className={`w-full h-full ${fit} ${className}`} />;
    }
    return (
        <div className={`w-full h-full flex items-center justify-center bg-[var(--brand)]/5 ${className}`}>
            <UtensilsCrossed className="w-10 h-10 text-[var(--brand)]/40" />
        </div>
    );
}

/** Mídia do detalhe do produto: vídeo (se houver e for reconhecido) ou foto. */
export function ProdutoMidia({ produto, ajuste = 'cover' }: {
    produto: { nome: string; imagemUrl?: string | null; videoUrl?: string | null };
    ajuste?: 'cover' | 'contain';
}) {
    const video = resolverVideo(produto.videoUrl);

    if (video?.tipo === 'iframe') {
        return (
            <iframe
                src={video.src}
                title={produto.nome}
                className="w-full h-full"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
            />
        );
    }
    if (video?.tipo === 'video') {
        return (
            <video
                src={video.src}
                poster={produto.imagemUrl || undefined}
                className="w-full h-full object-cover"
                autoPlay
                muted
                loop
                playsInline
                controls
            />
        );
    }
    return <ProdutoImagem src={produto.imagemUrl} alt={produto.nome} ajuste={ajuste} />;
}
