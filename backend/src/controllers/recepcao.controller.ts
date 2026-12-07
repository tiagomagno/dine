import { Request, Response } from 'express';
import prisma from '../config/database.js';

const STATUS_FILA = ['aguardando', 'chamado', 'sentado', 'cancelado'] as const;
const STATUS_RESERVA = ['pendente', 'confirmada', 'cancelada', 'concluida'] as const;

/** Início/fim de uma reserva (vigência = dataHora + duração). */
export function janelaReserva(dataHora: Date, duracaoMinutos: number) {
  return { inicio: dataHora, fim: new Date(dataHora.getTime() + duracaoMinutos * 60_000) };
}

/** Duas janelas se sobrepõem se uma começa antes de a outra terminar. */
export function sobrepoe(a: { inicio: Date; fim: Date }, b: { inicio: Date; fim: Date }) {
  return a.inicio < b.fim && b.inicio < a.fim;
}

export class RecepcaoController {
  // -------------------------------------------------------------
  // FILA DE ESPERA
  // -------------------------------------------------------------

  async adicionarFila(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      if (!estabelecimentoId) return res.status(400).json({ error: 'Estabelecimento inválido' });

      const { nomeCliente, telefone, quantidadePessoas } = req.body;

      if (!nomeCliente || !quantidadePessoas) {
        return res.status(400).json({ error: 'Nome e quantidade de pessoas são obrigatórios' });
      }

      const fila = await prisma.filaEspera.create({
        data: {
          estabelecimentoId,
          nomeCliente,
          telefone: telefone || null,
          quantidadePessoas: Number(quantidadePessoas)
        }
      });

      return res.status(201).json(fila);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao adicionar cliente na fila de espera' });
    }
  }

  async listarFila(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      if (!estabelecimentoId) return res.status(400).json({ error: 'Estabelecimento inválido' });

      const fila = await prisma.filaEspera.findMany({
        where: { estabelecimentoId },
        orderBy: { createdAt: 'asc' }
      });

      return res.json(fila);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao listar fila de espera' });
    }
  }

  async atualizarStatusFila(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      const { id } = req.params;
      const { status } = req.body;
      if (!STATUS_FILA.includes(status)) return res.status(400).json({ error: 'Status inválido' });

      // Só altera item da própria loja (antes bastava o id)
      const resultado = await prisma.filaEspera.updateMany({ where: { id, estabelecimentoId }, data: { status } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Item da fila não encontrado' });

      return res.json(await prisma.filaEspera.findUnique({ where: { id } }));
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao atualizar status na fila' });
    }
  }

  async removerFila(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      const { id } = req.params;
      const resultado = await prisma.filaEspera.deleteMany({ where: { id, estabelecimentoId } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Item da fila não encontrado' });
      return res.json({ message: 'Apagado com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao remover cliente da fila' });
    }
  }

  // -------------------------------------------------------------
  // RESERVAS
  // -------------------------------------------------------------

  async criarReserva(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      const usuarioId = (req as any).userId as string | undefined;
      if (!estabelecimentoId) return res.status(400).json({ error: 'Estabelecimento inválido' });

      const { nomeCliente, telefone, quantidadePessoas, dataHora, observacoes, mesaId, duracaoMinutos } = req.body;

      if (!nomeCliente || !telefone || !quantidadePessoas || !dataHora) {
        return res.status(400).json({ error: 'Campos obrigatórios faltando' });
      }

      const inicio = new Date(dataHora);
      if (Number.isNaN(inicio.getTime())) return res.status(400).json({ error: 'Data e hora inválidas' });
      const duracao = Math.min(720, Math.max(15, Number(duracaoMinutos) || 120));

      // Mesa: precisa ser da loja e estar livre no período
      if (mesaId) {
        const mesa = await prisma.mesa.findFirst({ where: { id: mesaId, estabelecimentoId }, select: { id: true, numero: true } });
        if (!mesa) return res.status(400).json({ error: 'Mesa não encontrada' });

        const janela = janelaReserva(inicio, duracao);
        const outras = await prisma.reserva.findMany({
          where: { mesaId, estabelecimentoId, status: { in: ['pendente', 'confirmada'] } },
          select: { dataHora: true, duracaoMinutos: true, nomeCliente: true },
        });
        const conflito = outras.find((r) => sobrepoe(janela, janelaReserva(r.dataHora, r.duracaoMinutos)));
        if (conflito) {
          return res.status(409).json({ error: `Mesa ${mesa.numero} já reservada nesse horário (${conflito.nomeCliente})` });
        }
      }

      const reserva = await prisma.reserva.create({
        data: {
          estabelecimentoId,
          nomeCliente,
          telefone,
          quantidadePessoas: Number(quantidadePessoas),
          dataHora: inicio,
          duracaoMinutos: duracao,
          mesaId: mesaId || null,
          criadoPorId: usuarioId || null,
          observacoes: observacoes || null
        },
        include: { mesa: { select: { numero: true } }, criadoPor: { select: { nome: true } } },
      });

      return res.status(201).json(reserva);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao criar reserva' });
    }
  }

  async listarReservas(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      if (!estabelecimentoId) return res.status(400).json({ error: 'Estabelecimento inválido' });

      const reservas = await prisma.reserva.findMany({
        where: { estabelecimentoId },
        include: { mesa: { select: { numero: true } }, criadoPor: { select: { nome: true } } },
        orderBy: { dataHora: 'asc' }
      });

      return res.json(reservas);
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao listar reservas' });
    }
  }

  async atualizarStatusReserva(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      const { id } = req.params;
      const { status } = req.body;
      if (!STATUS_RESERVA.includes(status)) return res.status(400).json({ error: 'Status inválido' });

      // Só altera reserva da própria loja (antes bastava o id)
      const resultado = await prisma.reserva.updateMany({ where: { id, estabelecimentoId }, data: { status } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Reserva não encontrada' });

      return res.json(await prisma.reserva.findUnique({
        where: { id },
        include: { mesa: { select: { numero: true } }, criadoPor: { select: { nome: true } } },
      }));
    } catch (error) {
      console.error(error);
      return res.status(500).json({ error: 'Erro ao atualizar status da reserva' });
    }
  }

  async removerReserva(req: Request, res: Response) {
    try {
      const estabelecimentoId = (req as any).user?.estabelecimentoId;
      const { id } = req.params;
      const resultado = await prisma.reserva.deleteMany({ where: { id, estabelecimentoId } });
      if (resultado.count === 0) return res.status(404).json({ error: 'Reserva não encontrada' });
      return res.json({ message: 'Apagado com sucesso' });
    } catch (error) {
      return res.status(500).json({ error: 'Erro ao remover reserva' });
    }
  }
}
