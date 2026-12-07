import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import prisma from '../config/database.js';
import { NotFoundError, UnauthorizedError, BadRequestError, ConflictError } from '../types/errors.js';
import { logger } from '../utils/logger.js';
import { gerarSlugUnico, gerarCodigoOperacionalBase } from '../utils/slug.js';
import { converterHorarioLegadoParaSemana, converterHorarioFeriado } from '../utils/horario.js';
import { enviarEmailResetSenha } from './email.service.js';
import { urlImagemOuAtual, corHexOuAtual, percentualOuAtual } from '../utils/url.js';
import { temaOuAtual, fonteOuAtual, coresAplicacaoOuAtual, modoBannerOuAtual, textoBannerOuAtual, idsProdutosBannerOuAtual } from '../utils/lojaVisual.js';

import { frontendUrl as urlDoFrontend } from '../utils/frontendUrl.js';
/** Mantém só os produtos que são do próprio estabelecimento (na ordem pedida). */
async function produtosDaLoja(ids: string[], estabelecimentoId: string): Promise<string[]> {
    if (!ids.length) return [];
    const validos = await prisma.produto.findMany({
        where: { id: { in: ids }, categoria: { estabelecimentoId } },
        select: { id: true },
    });
    const conjunto = new Set(validos.map((p) => p.id));
    if (conjunto.size !== ids.length) throw new BadRequestError('Produto do banner não encontrado');
    return ids;
}

interface LoginDTO {
    email?: string;
    senha?: string;
    codigo?: string;
    manterConectado?: boolean;
}

interface RegisterDTO {
    nome: string;
    email: string;
    senha: string;
    estabelecimentoId?: string;
}

interface OnboardingDTO {
    leadToken?: string;
    estabelecimento: {
        nome: string;
        operaLocal?: boolean;
        operaHospedado?: boolean;
        operaDelivery?: boolean;
        telefone?: string;
        email?: string;
    };
    gestor: {
        nome: string;
        email: string;
        senha: string;
    };
}

interface PreCadastroDTO {
    nomeEstabelecimento: string;
    nomeGestor?: string;
    email: string;
    telefone?: string;
    planoId?: string;
}

interface EstabelecimentoParaChecagem {
    nome: string;
    cep: string | null;
    cidade: string | null;
    estado: string | null;
    telefone: string | null;
    configuracoes: unknown;
}

/**
 * Calcula se o cadastro do estabelecimento está completo — mesmos 8 campos
 * hoje espelhados no formulário do wizard de onboarding (nomeFantasia, cep,
 * logradouro, numero, bairro, cidade, estado, telefone). Fonte única de
 * verdade: antes esse cálculo só existia (com bug) no frontend.
 */
export function calcularCadastroCompleto(estabelecimento: EstabelecimentoParaChecagem): boolean {
    const str = (v: unknown) => !!(v && String(v).trim() !== '');
    const cfg = (estabelecimento.configuracoes as Record<string, unknown>) || {};

    return !!(
        (str(cfg.nomeFantasia) || str(estabelecimento.nome)) &&
        str(estabelecimento.cep) &&
        str(cfg.logradouro) &&
        str(cfg.numero) &&
        str(cfg.bairro) &&
        str(estabelecimento.cidade) &&
        str(estabelecimento.estado) &&
        (str(estabelecimento.telefone) || str(cfg.telefoneComercial) || str(cfg.telefone))
    );
}

/**
 * Prazo de expiração do JWT: 30 dias com "manter conectado" marcado,
 * senão o padrão de sempre (`JWT_EXPIRES_IN`, hoje 7 dias).
 */
export function calcularExpiracaoToken(manterConectado?: boolean): string {
    return manterConectado ? '30d' : (process.env.JWT_EXPIRES_IN || '7d');
}

export class AuthService {
    /**
     * Criar Pré-Cadastro (Lead)
     */
    async preCadastro(data: PreCadastroDTO) {
        logger.info('Novo pré-cadastro', { email: data.email });
        
        let lead = await prisma.preCadastroLead.findUnique({
            where: { email: data.email }
        });

        if (lead) {
            lead = await prisma.preCadastroLead.update({
                where: { email: data.email },
                data: {
                    nomeEstabelecimento: data.nomeEstabelecimento,
                    nomeGestor: data.nomeGestor,
                    telefone: data.telefone,
                    planoId: data.planoId,
                }
            });
        } else {
            lead = await prisma.preCadastroLead.create({
                data: {
                    nomeEstabelecimento: data.nomeEstabelecimento,
                    nomeGestor: data.nomeGestor,
                    email: data.email,
                    telefone: data.telefone,
                    planoId: data.planoId,
                }
            });
        }

        return { token: lead.token };
    }

    /**
     * Buscar Pré-Cadastro pelo Token
     */
    async buscarLeadPorToken(token: string) {
        const lead = await prisma.preCadastroLead.findUnique({
            where: { token }
        });

        if (!lead) {
            throw new NotFoundError('Lead não encontrado ou token inválido');
        }

        return lead;
    }
    /**
     * Gerar token JWT
     */
    private gerarToken(
        usuario: {
            id: string;
            estabelecimentos: Array<{ estabelecimentoId: string; tipo: string; estabelecimento?: EstabelecimentoParaChecagem }>
        },
        opcoes: { manterConectado?: boolean } = {}
    ): string {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET não configurado');
        }

        return jwt.sign(
            {
                id: usuario.id,
                workspaces: usuario.estabelecimentos.map(e => ({
                    estabelecimentoId: e.estabelecimentoId,
                    tipo: e.tipo,
                    cadastroCompleto: e.estabelecimento ? calcularCadastroCompleto(e.estabelecimento) : undefined,
                })),
            },
            jwtSecret,
            {
                expiresIn: calcularExpiracaoToken(opcoes.manterConectado) as any,
            }
        );
    }

    /**
     * Login de usuário (via código ou email/senha)
     */
    async login(data: LoginDTO) {
        logger.info('Tentativa de login', { tipo: data.codigo ? 'codigo' : 'email' });

        let usuario;

        // Login via Código
        if (data.codigo) {
            usuario = await prisma.usuario.findUnique({
                where: { codigoAcesso: data.codigo },
                include: { estabelecimentos: { include: { estabelecimento: true } } },
            });

            if (!usuario) {
                throw new UnauthorizedError('Código inválido');
            }
        }
        // Login via Email/Senha
        else if (data.email && data.senha) {
            usuario = await prisma.usuario.findUnique({
                where: { email: data.email },
                include: { estabelecimentos: { include: { estabelecimento: true } } },
            });

            if (!usuario || !usuario.senhaHash) {
                throw new UnauthorizedError('Credenciais inválidas');
            }

            const senhaValida = await bcrypt.compare(data.senha, usuario.senhaHash);
            if (!senhaValida) {
                throw new UnauthorizedError('Credenciais inválidas');
            }
        } else {
            throw new BadRequestError('Informe email/senha ou código de acesso');
        }

        // Verificar se usuário está ativo
        if (!usuario.ativo) {
            throw new UnauthorizedError('Usuário inativo');
        }

        // Gerar token JWT
        const token = this.gerarToken(usuario, { manterConectado: data.manterConectado });

        // Atualizar último acesso
        await prisma.usuario.update({
            where: { id: usuario.id },
            data: { ultimoAcesso: new Date() },
        });

        const workspaces = usuario.estabelecimentos.map(e => ({
            role: e.tipo.toUpperCase(),
            estabelecimentoId: e.estabelecimentoId,
            estabelecimento: e.estabelecimento,
            cadastroCompleto: calcularCadastroCompleto(e.estabelecimento),
        }));

        logger.info('Login realizado com sucesso', { userId: usuario.id });

        return {
            token,
            user: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                workspaces,
            },
        };
    }

    /**
     * Login via OAuth (Google/Microsoft). Só autentica quem já tem conta —
     * o e-mail verificado pelo provedor precisa bater com um Usuario
     * existente. Se for a primeira vez que esse provedor é usado, vincula
     * automaticamente (sem exigir senha), preservando o login local caso
     * o usuário já tivesse uma senha cadastrada.
     */
    async loginComOAuth(params: { provider: 'google' | 'microsoft'; providerId: string; email: string; nome: string }) {
        const { provider, providerId, email } = params;
        logger.info('Tentativa de login OAuth', { provider });

        let usuario = await prisma.usuario.findUnique({
            where: { provider_providerId: { provider, providerId } },
            include: { estabelecimentos: { include: { estabelecimento: true } } },
        });

        if (!usuario) {
            const porEmail = await prisma.usuario.findUnique({
                where: { email },
                include: { estabelecimentos: { include: { estabelecimento: true } } },
            });

            if (!porEmail) {
                throw new NotFoundError('Nenhuma conta encontrada com esse e-mail. Crie uma conta primeiro.');
            }

            if (porEmail.provider !== 'local') {
                throw new ConflictError('Este e-mail já está vinculado a outro método de login.');
            }

            usuario = await prisma.usuario.update({
                where: { id: porEmail.id },
                data: { provider, providerId },
                include: { estabelecimentos: { include: { estabelecimento: true } } },
            });
        }

        if (!usuario.ativo) {
            throw new UnauthorizedError('Usuário inativo');
        }

        const token = this.gerarToken(usuario);

        await prisma.usuario.update({
            where: { id: usuario.id },
            data: { ultimoAcesso: new Date() },
        });

        logger.info('Login OAuth realizado com sucesso', { userId: usuario.id, provider });

        const workspaces = usuario.estabelecimentos.map(e => ({
            role: e.tipo.toUpperCase(),
            estabelecimentoId: e.estabelecimentoId,
            estabelecimento: e.estabelecimento,
            cadastroCompleto: calcularCadastroCompleto(e.estabelecimento),
        }));

        return {
            token,
            user: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                workspaces,
            },
        };
    }

    /**
     * Registrar novo usuário admin
     */
    async register(data: RegisterDTO) {
        logger.info('Registro de novo usuário', { email: data.email });

        // Verificar se email já existe
        const usuarioExistente = await prisma.usuario.findUnique({
            where: { email: data.email },
        });

        if (usuarioExistente) {
            throw new ConflictError('Email já cadastrado');
        }

        // Hash da senha
        const senhaHash = await bcrypt.hash(data.senha, 10);

        // Criar usuário
        const usuario = await prisma.usuario.create({
            data: {
                nome: data.nome,
                email: data.email,
                senhaHash,
                estabelecimentos: data.estabelecimentoId ? {
                    create: {
                        estabelecimentoId: data.estabelecimentoId,
                        tipo: 'admin'
                    }
                } : undefined
            },
            include: {
                estabelecimentos: { include: { estabelecimento: true } },
            },
        });

        // Gerar token
        const token = this.gerarToken(usuario);

        logger.info('Usuário criado com sucesso', { userId: usuario.id });

        const workspaces = usuario.estabelecimentos.map(e => ({
            role: e.tipo.toUpperCase(),
            estabelecimentoId: e.estabelecimentoId,
            estabelecimento: e.estabelecimento,
            cadastroCompleto: calcularCadastroCompleto(e.estabelecimento),
        }));

        return {
            token,
            usuario: {
                id: usuario.id,
                nome: usuario.nome,
                email: usuario.email,
                workspaces,
            },
        };
    }

    /**
     * Onboarding de novo estabelecimento
     * Cria estabelecimento + gestor + usuários operacionais com códigos automáticos
     */
    async onboarding(data: OnboardingDTO) {
        logger.info('Onboarding de novo estabelecimento', { nome: data.estabelecimento.nome });

        // Verificar se e-mail do gestor já existe
        const gestorExistente = await prisma.usuario.findUnique({
            where: { email: data.gestor.email },
        });
        if (gestorExistente) {
            throw new ConflictError('Este e-mail já está cadastrado na plataforma');
        }

        // Base dos códigos de acesso operacionais (ex: "Bar do Zé" → "BARDOZE"),
        // com checagem de colisão — dois nomes com o mesmo prefixo de 8
        // caracteres (ex. "Teste Debug 1"/"Teste Debug 2") não podem gerar o
        // mesmo COZINHA-<base>/BAR-<base>/etc.
        const slug = await gerarCodigoOperacionalBase(data.estabelecimento.nome);

        // Criar o estabelecimento
        const slugLoja = await gerarSlugUnico(data.estabelecimento.nome);
        const estabelecimento = await prisma.estabelecimento.create({
            data: {
                nome: data.estabelecimento.nome,
                slug: slugLoja,
                operaLocal: data.estabelecimento.operaLocal ?? false,
                operaHospedado: data.estabelecimento.operaHospedado ?? false,
                operaDelivery: data.estabelecimento.operaDelivery ?? false,
                telefone: data.estabelecimento.telefone,
                email: data.estabelecimento.email,
                ativo: true,
            },
        });

        // Criar gestor
        const senhaHash = await bcrypt.hash(data.gestor.senha, 10);
        const gestor = await prisma.usuario.create({
            data: {
                nome: data.gestor.nome,
                email: data.gestor.email,
                senhaHash,
                ativo: true,
                estabelecimentos: {
                    create: {
                        estabelecimentoId: estabelecimento.id,
                        tipo: 'admin'
                    }
                }
            },
            include: {
                estabelecimentos: { include: { estabelecimento: true } }
            }
        });

        // Criar usuários operacionais com códigos únicos dependendo do tipo de negócio
        // Criar usuários operacionais com códigos únicos dependendo do tipo de negócio
        const codigoCozinha = `COZINHA-${slug}`;

        let operacionais: any[] = [
            { nome: 'Cozinha', codigoAcesso: codigoCozinha, tipo: 'cozinha', ativo: true },
        ];

        let codigosOperacionais: any = { cozinha: codigoCozinha };

        if (data.estabelecimento.operaDelivery) {
            const codigoEntregador = `ENTREGADOR-${slug}`;
            operacionais.push({ nome: 'Entregador', codigoAcesso: codigoEntregador, tipo: 'entregador', ativo: true });
            codigosOperacionais.entregador = codigoEntregador;
        }

        if (data.estabelecimento.operaLocal || data.estabelecimento.operaHospedado) {
            const codigoGarcom = `GARCOM-${slug}`;
            const codigoBar = `BAR-${slug}`;
            operacionais.push(
                { nome: 'Garçom', codigoAcesso: codigoGarcom, tipo: 'garcom', ativo: true },
                { nome: 'Bar', codigoAcesso: codigoBar, tipo: 'bar', ativo: true }
            );
            codigosOperacionais.garcom = codigoGarcom;
            codigosOperacionais.bar = codigoBar;
        }

        for (const op of operacionais) {
            await prisma.usuario.create({
                data: {
                    nome: op.nome,
                    codigoAcesso: op.codigoAcesso,
                    ativo: true,
                    estabelecimentos: {
                        create: {
                            estabelecimentoId: estabelecimento.id,
                            tipo: op.tipo
                        }
                    }
                }
            });
        }

        // Marcar lead como convertido, se aplicável
        if (data.leadToken) {
            await prisma.preCadastroLead.updateMany({
                where: { token: data.leadToken },
                data: { convertido: true }
            });
            logger.info('Lead convertido no onboarding', { token: data.leadToken });
        }

        // Gerar token para auto-login do gestor
        const token = this.gerarToken(gestor);

        logger.info('Onboarding concluído', { estabelecimentoId: estabelecimento.id, gestorId: gestor.id });

        const workspaces = gestor.estabelecimentos.map(e => ({
            role: e.tipo.toUpperCase(),
            estabelecimentoId: e.estabelecimentoId,
            estabelecimento: e.estabelecimento,
            cadastroCompleto: calcularCadastroCompleto(e.estabelecimento),
        }));

        return {
            token,
            user: {
                id: gestor.id,
                nome: gestor.nome,
                email: gestor.email,
                workspaces
            },
            codigosOperacionais,
        };
    }

    /**
     * Buscar dados do usuário autenticado
     */
    async buscarUsuarioAtual(userId: string) {
        const usuario = await prisma.usuario.findUnique({
            where: { id: userId },
            include: {
                estabelecimentos: { include: { estabelecimento: true } },
            },
        });

        if (!usuario) {
            throw new NotFoundError('Usuário não encontrado');
        }

        const workspaces = usuario.estabelecimentos.map(e => ({
            role: e.tipo.toUpperCase(),
            estabelecimentoId: e.estabelecimentoId,
            estabelecimento: e.estabelecimento,
            cadastroCompleto: calcularCadastroCompleto(e.estabelecimento),
        }));

        return {
            id: usuario.id,
            nome: usuario.nome,
            email: usuario.email,
            workspaces,
        };
    }

    /**
     * Atualizar dados do estabelecimento e dados do gestor principal
     */
    async atualizarEstabelecimento(userId: string, estabelecimentoId: string, data: any) {
        const usuarioEstab = await prisma.usuarioEstabelecimento.findUnique({
            where: { usuarioId_estabelecimentoId: { usuarioId: userId, estabelecimentoId } },
            include: { estabelecimento: true, usuario: true },
        });

        if (!usuarioEstab || usuarioEstab.tipo !== 'admin') {
            throw new UnauthorizedError('Apenas gestores podem editar o perfil e estabelecimento');
        }
        
        const usuario = usuarioEstab.usuario;

        // 1. Atualizar o usuário Gestor
        if (data.senhaGestor && data.senhaGestor.trim() !== '') {
            const senhaHash = await bcrypt.hash(data.senhaGestor, 10);
            await prisma.usuario.update({
                where: { id: userId },
                data: {
                    nome: data.nomeGestor || usuario.nome,
                    senhaHash,
                },
            });
        } else if (data.nomeGestor && data.nomeGestor !== usuario.nome) {
            await prisma.usuario.update({
                where: { id: userId },
                data: { nome: data.nomeGestor },
            });
        }

        // 2. Atualizar Estabelecimento
        const est = usuarioEstab.estabelecimento;
        let configuracoesAtuais = {};
        try {
            configuracoesAtuais = est.configuracoes ? (typeof est.configuracoes === 'string' ? JSON.parse(est.configuracoes) : est.configuracoes) : {};
        } catch (e) {
            configuracoesAtuais = {};
        }

        const atuais = configuracoesAtuais as any;

        // `horarios` (por dia da semana) é o formato atual. O fluxo de
        // "completar perfil" ainda envia os campos legados
        // horarioSegSex/horarioSabDom — se vierem sem `horarios`, convertemos.
        const horariosBase = data.horarios
            ?? (data.horarioSegSex || data.horarioSabDom ? converterHorarioLegadoParaSemana(data.horarioSegSex, data.horarioSabDom) : undefined)
            ?? atuais.horarios;
        // Feriado é uma categoria à parte (chave `feriado`, sem calendário de
        // datas — ver design.md de cadastro-estabelecimento), mesclada por
        // cima de `horariosBase` pra não perder as demais chaves da semana.
        const feriado = converterHorarioFeriado(data.horarioFeriado) ?? atuais.horarios?.feriado;
        const horarios = horariosBase || feriado
            ? { ...(horariosBase ?? {}), ...(feriado ? { feriado } : {}) }
            : undefined;

        const novasConfiguracoes = {
            ...configuracoesAtuais,
            nomeFantasia: data.nomeFantasia ?? est.nome,
            razaoSocial: data.razaoSocial ?? atuais.razaoSocial ?? '',
            logradouro: data.logradouro ?? atuais.logradouro ?? '',
            numero: data.numero ?? atuais.numero ?? '',
            bairro: data.bairro ?? atuais.bairro ?? '',
            complemento: data.complemento ?? atuais.complemento ?? '',
            instagram: data.instagram ?? atuais.instagram ?? '',
            redesSociais: data.redesSociais ?? atuais.redesSociais ?? [],
            tipoNegocio: data.tipoNegocio ?? atuais.tipoNegocio ?? '',
            raioEntrega: data.raioEntrega ?? atuais.raioEntrega ?? '5',
            tempoMedioEntrega: data.tempoMedioEntrega ?? atuais.tempoMedioEntrega ?? '45',
            horarios,
            pausaManual: data.pausaManual ?? atuais.pausaManual ?? false,
            pedidoMinimo: data.pedidoMinimo ?? atuais.pedidoMinimo ?? '',
            aceitaRetirada: data.aceitaRetirada ?? atuais.aceitaRetirada ?? true,
            aceitaConsumoLocal: data.aceitaConsumoLocal ?? atuais.aceitaConsumoLocal ?? true,
            aceitaDelivery: data.aceitaDelivery ?? atuais.aceitaDelivery ?? true,
            corPrimaria: data.corPrimaria ?? atuais.corPrimaria ?? '',
            // Identidade visual da loja pública ('' remove)
            logoUrl: urlImagemOuAtual(data.logoUrl, atuais.logoUrl),
            capaUrl: urlImagemOuAtual(data.capaUrl, atuais.capaUrl),
            capaPosicaoY: percentualOuAtual(data.capaPosicaoY, atuais.capaPosicaoY),
            corSecundaria: corHexOuAtual(data.corSecundaria, atuais.corSecundaria),
            temaLoja: temaOuAtual(data.temaLoja, atuais.temaLoja),
            fonteTitulos: fonteOuAtual(data.fonteTitulos, atuais.fonteTitulos),
            coresAplicacao: coresAplicacaoOuAtual(data.coresAplicacao, atuais.coresAplicacao),
            // Topo da loja: 'texto' (título, apoio e até 2 produtos) ou 'imagem' (banners)
            bannerModo: modoBannerOuAtual(data.bannerModo, atuais.bannerModo, atuais.textoBanner),
            bannerTitulo: textoBannerOuAtual(data.bannerTitulo, atuais.bannerTitulo, 80),
            bannerTexto: textoBannerOuAtual(data.bannerTexto, atuais.bannerTexto, 160),
            bannerProdutos: await produtosDaLoja(idsProdutosBannerOuAtual(data.bannerProdutos, atuais.bannerProdutos), est.id),
            formasPagamento: data.formasPagamento ?? atuais.formasPagamento ?? ['dinheiro', 'pix', 'cartao_credito', 'cartao_debito'],
        };

        const result = await prisma.estabelecimento.update({
            where: { id: est.id },
            data: {
                nome: data.nomeFantasia || est.nome,
                cnpj: data.cnpj || est.cnpj,
                cep: data.cep || est.cep,
                telefone: data.telefoneComercial || est.telefone,
                email: data.emailGestor || est.email,
                cidade: data.cidade || est.cidade,
                estado: data.estado || est.estado,
                operaLocal: data.aceitaConsumoLocal ?? est.operaLocal,
                operaHospedado: data.operaHospedado ?? est.operaHospedado,
                operaDelivery: data.aceitaDelivery ?? est.operaDelivery,
                // Só remonta o endereço quando ele vem no payload — atualizações
                // parciais (ex.: pausar a loja pelo topo do painel) apagavam o
                // endereço gravando ", - ".
                endereco: data.logradouro !== undefined
                    ? `${data.logradouro || ''}, ${data.numero || ''} - ${data.bairro || ''}`
                    : est.endereco,
                configuracoes: novasConfiguracoes,
            },
        });

        // Reemite o token: o cadastroCompleto embutido nele só muda neste
        // exato momento (conclusão do wizard) — sem isso, o middleware de
        // gate ficaria preso num token antigo já desatualizado.
        const usuarioAtualizado = await prisma.usuario.findUnique({
            where: { id: userId },
            include: { estabelecimentos: { include: { estabelecimento: true } } },
        });
        const token = usuarioAtualizado ? this.gerarToken(usuarioAtualizado) : undefined;

        return { message: 'Estabelecimento atualizado com sucesso', estabelecimento: result, token };
    }

    /**
     * Solicitar recuperação de senha (gera token de reset)
     * Apenas gestores (admin com email/senha) podem usar
     */
    async forgotPassword(email: string) {
        const usuario = await prisma.usuario.findUnique({
            where: { email },
            include: { estabelecimentos: true }
        });

        // Sempre retornar sucesso para não expor se o email existe
        if (!usuario || !usuario.senhaHash || !usuario.estabelecimentos.some(e => e.tipo === 'admin')) {
            return { message: 'Se o e-mail estiver cadastrado, você receberá as instruções.' };
        }

        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET não configurado');
        }

        const resetToken = jwt.sign(
            { userId: usuario.id, purpose: 'reset-password' },
            jwtSecret,
            { expiresIn: '1h' }
        );

        logger.info('Token de reset gerado', { userId: usuario.id });

        const frontendUrl = urlDoFrontend();
        const linkReset = `${frontendUrl}/auth/resetar-senha?token=${resetToken}`;

        // Envio de e-mail nunca deve fazer essa função lançar nem mudar a
        // resposta — falha do provedor (ou RESEND_API_KEY ausente) já é
        // tratada dentro de enviarEmailResetSenha (AC-008).
        await enviarEmailResetSenha({ destinatario: usuario.email!, linkReset });

        // O token NUNCA volta na resposta HTTP em produção — isso permitiria
        // reset de senha de qualquer admin sem acesso ao e-mail.
        if (process.env.NODE_ENV === 'production') {
            return {
                message: 'Se o e-mail estiver cadastrado, você receberá as instruções.',
            };
        }

        return {
            message: 'Se o e-mail estiver cadastrado, você receberá as instruções.',
            resetToken, // Apenas fora de produção, para facilitar testes locais.
        };
    }

    /**
     * Redefinir senha usando token de reset
     */
    async resetPassword(token: string, novaSenha: string) {
        const jwtSecret = process.env.JWT_SECRET;
        if (!jwtSecret) {
            throw new Error('JWT_SECRET não configurado');
        }

        let payload: { userId?: string; purpose?: string };
        try {
            payload = jwt.verify(token, jwtSecret) as any;
        } catch {
            throw new BadRequestError('Link de recuperação inválido ou expirado. Solicite novamente.');
        }

        if (payload.purpose !== 'reset-password' || !payload.userId) {
            throw new BadRequestError('Token inválido.');
        }

        const senhaHash = await bcrypt.hash(novaSenha, 10);
        await prisma.usuario.update({
            where: { id: payload.userId },
            data: { senhaHash },
        });

        logger.info('Senha redefinida com sucesso', { userId: payload.userId });

        return { message: 'Senha redefinida com sucesso. Você já pode fazer login.' };
    }
}

export const authService = new AuthService();
