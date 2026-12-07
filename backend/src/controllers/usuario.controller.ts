import { Response } from 'express';
import { AuthRequest } from '../types/express.js';
import { usuarioService } from '../services/usuario.service.js';
import { asyncHandler } from '../middlewares/error.middleware.js';

/** Listar usuários da equipe (admin) */
export const listarUsuarios = asyncHandler(async (req: AuthRequest, res: Response) => {
    const usuarios = await usuarioService.listar(req.estabelecimentoId!);
    res.json(usuarios);
});

/** Criar usuário da equipe (admin) */
export const criarUsuario = asyncHandler(async (req: AuthRequest, res: Response) => {
    const usuario = await usuarioService.criar(req.estabelecimentoId!, req.body);
    res.status(201).json(usuario);
});

/** Atualizar usuário (admin) */
export const atualizarUsuario = asyncHandler(async (req: AuthRequest, res: Response) => {
    const usuario = await usuarioService.atualizar(req.params.id, req.estabelecimentoId!, req.body);
    res.json(usuario);
});

/** Excluir (ou desativar, se houver histórico) usuário (admin) */
export const deletarUsuario = asyncHandler(async (req: AuthRequest, res: Response) => {
    await usuarioService.deletar(req.params.id, req.estabelecimentoId!);
    res.status(204).send();
});
