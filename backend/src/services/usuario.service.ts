import bcrypt from 'bcryptjs';
import prisma from '../config/database.js';
import { BadRequestError, NotFoundError, ConflictError } from '../types/errors.js';
import { slugify } from '../utils/slug.js';

const TIPOS_GERENCIAVEIS = ['admin', 'garcom', 'cozinha', 'bar', 'entregador'] as const;
type TipoGerenciavel = typeof TIPOS_GERENCIAVEIS[number];

async function gerarCodigoAcessoUnico(nome: string, tipo: string): Promise<string> {
    const base = `${tipo.toUpperCase()}-${slugify(nome).toUpperCase()}`;
    let codigo = base;
    let contador = 1;
    while (await prisma.usuario.findUnique({ where: { codigoAcesso: codigo } })) {
        contador += 1;
        codigo = `${base}-${contador}`;
    }
    return codigo;
}

export class UsuarioService {
    /** Lista os usuários da equipe (exclui clientes finais, gerenciados via CRM) */
    async listar(estabelecimentoId: string) {
        const usuarios = await prisma.usuario.findMany({
            where: {
                estabelecimentos: { some: { estabelecimentoId, tipo: { in: [...TIPOS_GERENCIAVEIS] } } }
            },
            include: { estabelecimentos: { where: { estabelecimentoId } } },
            orderBy: { createdAt: 'desc' },
        });

        return usuarios.map(u => ({
            id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, codigoAcesso: u.codigoAcesso,
            tipo: u.estabelecimentos[0]?.tipo, ativo: u.ativo, ultimoAcesso: u.ultimoAcesso, createdAt: u.createdAt,
        }));
    }

    async criar(estabelecimentoId: string, data: {
        nome: string; email?: string; telefone?: string; senha?: string; tipo: TipoGerenciavel;
    }) {
        if (!data.nome?.trim()) throw new BadRequestError('Nome é obrigatório');
        if (!TIPOS_GERENCIAVEIS.includes(data.tipo)) throw new BadRequestError('Tipo de usuário inválido');

        if (data.email) {
            const existente = await prisma.usuario.findUnique({ where: { email: data.email } });
            if (existente) throw new ConflictError('Já existe um usuário com este e-mail');
        }

        const codigoAcesso = await gerarCodigoAcessoUnico(data.nome, data.tipo);
        const senhaHash = data.senha ? await bcrypt.hash(data.senha, 10) : undefined;

        const u = await prisma.usuario.create({
            data: {
                nome: data.nome.trim(),
                email: data.email || undefined,
                telefone: data.telefone || undefined,
                senhaHash,
                codigoAcesso,
                ativo: true,
                estabelecimentos: {
                    create: { estabelecimentoId, tipo: data.tipo }
                }
            },
            include: { estabelecimentos: { where: { estabelecimentoId } } },
        });

        return {
            id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, codigoAcesso: u.codigoAcesso,
            tipo: u.estabelecimentos[0]?.tipo, ativo: u.ativo, ultimoAcesso: u.ultimoAcesso, createdAt: u.createdAt,
        };
    }

    async atualizar(id: string, estabelecimentoId: string, data: Partial<{
        nome: string; email: string; telefone: string; senha: string; tipo: TipoGerenciavel; ativo: boolean;
    }>) {
        const usuarioEstab = await prisma.usuarioEstabelecimento.findUnique({
            where: { usuarioId_estabelecimentoId: { usuarioId: id, estabelecimentoId } },
            include: { usuario: true }
        });
        if (!usuarioEstab) throw new NotFoundError('Usuário não encontrado');
        const usuario = usuarioEstab.usuario;

        if (data.email && data.email !== usuario.email) {
            const existente = await prisma.usuario.findUnique({ where: { email: data.email } });
            if (existente) throw new ConflictError('Já existe um usuário com este e-mail');
        }

        const senhaHash = data.senha ? await bcrypt.hash(data.senha, 10) : undefined;

        const u = await prisma.usuario.update({
            where: { id },
            data: {
                nome: data.nome?.trim(),
                email: data.email,
                telefone: data.telefone,
                ativo: data.ativo,
                senhaHash,
                estabelecimentos: data.tipo ? {
                    update: {
                        where: { usuarioId_estabelecimentoId: { usuarioId: id, estabelecimentoId } },
                        data: { tipo: data.tipo }
                    }
                } : undefined
            },
            include: { estabelecimentos: { where: { estabelecimentoId } } },
        });

        return {
            id: u.id, nome: u.nome, email: u.email, telefone: u.telefone, codigoAcesso: u.codigoAcesso,
            tipo: u.estabelecimentos[0]?.tipo, ativo: u.ativo, ultimoAcesso: u.ultimoAcesso, createdAt: u.createdAt,
        };
    }

    async deletar(id: string, estabelecimentoId: string) {
        const usuarioEstab = await prisma.usuarioEstabelecimento.findUnique({
            where: { usuarioId_estabelecimentoId: { usuarioId: id, estabelecimentoId } }
        });
        if (!usuarioEstab) throw new NotFoundError('Usuário não encontrado');

        try {
            await prisma.usuario.delete({ where: { id } });
        } catch {
            // Usuário tem histórico vinculado (pedidos aprovados, avaliações, corridas...) —
            // não é seguro apagar de vez. Desativa em vez de falhar silenciosamente.
            await prisma.usuario.update({ where: { id }, data: { ativo: false } });
            throw new BadRequestError('Este usuário já tem histórico registrado e não pode ser excluído — foi desativado em vez disso.');
        }
    }
}

export const usuarioService = new UsuarioService();
