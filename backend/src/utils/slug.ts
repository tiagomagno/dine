import prisma from '../config/database.js';

export function slugify(texto: string): string {
    return texto
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-+|-+$)/g, '');
}

export async function gerarSlugUnico(nome: string): Promise<string> {
    const base = slugify(nome) || 'loja';
    let slug = base;
    let contador = 1;

    while (await prisma.estabelecimento.findUnique({ where: { slug } })) {
        contador += 1;
        slug = `${base}-${contador}`;
    }

    return slug;
}

/**
 * Base pro codigo_acesso dos usuários operacionais criados no onboarding
 * (COZINHA-<base>, BAR-<base>, GARCOM-<base>, ENTREGADOR-<base>). Sem checar
 * colisão, dois estabelecimentos cujo nome compartilha os 8 primeiros
 * caracteres alfanuméricos (ex. "Teste Debug 1" e "Teste Debug 2", ambos
 * "TESTEDEB") geravam o mesmo código e o segundo onboarding quebrava com
 * unique constraint em `codigo_acesso`. COZINHA-<base> é sempre criado em
 * todo onboarding, então checar só esse já garante que os outros três
 * (mesmo <base>, prefixo diferente) também estão livres.
 */
export async function gerarCodigoOperacionalBase(nome: string): Promise<string> {
    const base = nome.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8) || 'LOJA';
    let candidato = base;
    let contador = 1;

    while (await prisma.usuario.findUnique({ where: { codigoAcesso: `COZINHA-${candidato}` } })) {
        contador += 1;
        candidato = `${base}${contador}`;
    }

    return candidato;
}
