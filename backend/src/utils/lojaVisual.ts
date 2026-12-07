import { BadRequestError } from '../types/errors.js';

/** Fontes de título disponíveis na loja (chaves espelhadas em frontend/lib/fontesLoja.ts). */
export const FONTES_TITULO = ['anton', 'bebas', 'oswald', 'playfair', 'montserrat', 'poppins'] as const;
export const TEMAS_LOJA = ['escuro', 'claro'] as const;
/** Elementos da loja que podem usar a cor principal ou a secundária. */
export const ELEMENTOS_COR = ['botoes', 'etiquetas', 'tituloBanner', 'categoriaAtiva'] as const;

type Elemento = typeof ELEMENTOS_COR[number];
type QualCor = 'principal' | 'secundaria';

function opcaoOuAtual<T extends string>(nova: unknown, atual: unknown, opcoes: readonly T[], padrao: T, nome: string): T {
    if (nova === undefined || nova === null || nova === '') {
        return opcoes.includes(atual as T) ? (atual as T) : padrao;
    }
    if (!opcoes.includes(nova as T)) throw new BadRequestError(`${nome} inválido`);
    return nova as T;
}

export const temaOuAtual = (novo: unknown, atual: unknown) => opcaoOuAtual(novo, atual, TEMAS_LOJA, 'escuro', 'Tema');
export const fonteOuAtual = (nova: unknown, atual: unknown) => opcaoOuAtual(nova, atual, FONTES_TITULO, 'anton', 'Fonte');

/** Mapa elemento → cor. Só aceita os elementos e valores conhecidos; o que faltar fica 'principal'. */
export function coresAplicacaoOuAtual(novo: unknown, atual: unknown): Record<Elemento, QualCor> {
    const base = (atual && typeof atual === 'object' ? atual : {}) as Record<string, unknown>;
    const fonte = novo === undefined || novo === null ? base : novo;
    if (typeof fonte !== 'object' || Array.isArray(fonte)) throw new BadRequestError('Aplicação de cores inválida');
    const resultado = {} as Record<Elemento, QualCor>;
    for (const el of ELEMENTOS_COR) {
        const v = (fonte as Record<string, unknown>)[el] ?? base[el];
        if (v !== undefined && v !== 'principal' && v !== 'secundaria') throw new BadRequestError('Aplicação de cores inválida');
        resultado[el] = (v as QualCor) ?? 'principal';
    }
    return resultado;
}

export const MODOS_BANNER = ['texto', 'imagem'] as const;
export type ModoBanner = typeof MODOS_BANNER[number];
export const MAX_PRODUTOS_BANNER = 2;

/** Formato do topo da loja. Legado: textoBanner === false equivalia a 'imagem'. */
export function modoBannerOuAtual(novo: unknown, atual: unknown, legadoTextoBanner?: unknown): ModoBanner {
    const atualResolvido = atual ?? (legadoTextoBanner === false ? 'imagem' : undefined);
    return opcaoOuAtual(novo, atualResolvido, MODOS_BANNER, 'texto', 'Formato do banner');
}

/** Texto livre do banner (título/apoio): limita tamanho; undefined mantém o atual. */
export function textoBannerOuAtual(novo: unknown, atual: unknown, maximo: number): string {
    if (novo === undefined || novo === null) return typeof atual === 'string' ? atual : '';
    if (typeof novo !== 'string') throw new BadRequestError('Texto do banner inválido');
    const valor = novo.trim();
    if (valor.length > maximo) throw new BadRequestError(`Texto do banner com mais de ${maximo} caracteres`);
    return valor;
}

/**
 * Produtos em destaque no banner em texto: até 2 ids, sem repetição.
 * A checagem de que pertencem à loja é feita por quem chama (precisa do banco).
 */
export function idsProdutosBannerOuAtual(novo: unknown, atual: unknown): string[] {
    if (novo === undefined || novo === null) return Array.isArray(atual) ? atual.filter((x) => typeof x === 'string') : [];
    if (!Array.isArray(novo) || novo.some((x) => typeof x !== 'string')) throw new BadRequestError('Produtos do banner inválidos');
    const unicos = [...new Set(novo as string[])];
    if (unicos.length > MAX_PRODUTOS_BANNER) throw new BadRequestError(`No máximo ${MAX_PRODUTOS_BANNER} produtos no banner`);
    return unicos;
}
