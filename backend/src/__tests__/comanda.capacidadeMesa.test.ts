import { jest } from '@jest/globals';

// Cada pessoa abre a própria comanda na mesa, até a capacidade dela
describe('cliente criarComanda — capacidade da mesa', () => {
    const dados = {
        estabelecimentoId: 'e1', mesaId: 'm1', tipoComanda: 'mesa' as const,
        nomeCliente: 'Alex', telefoneCliente: '11999999999',
    };

    afterEach(() => jest.restoreAllMocks());

    it('recusa quando a mesa já tem comandas abertas igual à capacidade', async () => {
        const { default: prisma } = await import('../config/database.js');
        const { clienteService } = await import('../services/cliente.service.js');
        jest.spyOn(prisma.mesa, 'findFirst').mockResolvedValue({ id: 'm1', capacidade: 4 } as any);
        jest.spyOn(prisma.comanda, 'count').mockResolvedValue(4);
        await expect(clienteService.criarComanda(dados as any)).rejects.toThrow(/lugares ocupados/);
    });

    it('recusa mesa de outra loja', async () => {
        const { default: prisma } = await import('../config/database.js');
        const { clienteService } = await import('../services/cliente.service.js');
        jest.spyOn(prisma.mesa, 'findFirst').mockResolvedValue(null);
        await expect(clienteService.criarComanda(dados as any)).rejects.toThrow(/Mesa não encontrada/);
    });

    it('abre a comanda quando ainda há lugar', async () => {
        const { default: prisma } = await import('../config/database.js');
        const { clienteService } = await import('../services/cliente.service.js');
        const { comandaService } = await import('../services/comanda.service.js');
        jest.spyOn(prisma.mesa, 'findFirst').mockResolvedValue({ id: 'm1', capacidade: 4 } as any);
        jest.spyOn(prisma.comanda, 'count').mockResolvedValue(1);
        const criar = jest.spyOn(comandaService, 'criarComanda').mockResolvedValue({ codigo: 'ABC123' } as any);
        await expect(clienteService.criarComanda(dados as any)).resolves.toEqual({ codigo: 'ABC123' });
        expect(criar).toHaveBeenCalled();
    });
});
