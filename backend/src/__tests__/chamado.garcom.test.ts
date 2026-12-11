import { describe, it, expect } from '@jest/globals';
import { atenderChamado, buscarChamado, listarChamados, registrarChamado } from '../services/chamado.service.js';

const dados = { tipo: 'garcom' as const, comandaId: 'c1', nomeCliente: 'Ana', mesa: '2' };

describe('chamado de garçom', () => {
    it('um por comanda: repetir não gera novo alerta', () => {
        expect(registrarChamado('loja-a', dados).novo).toBe(true);
        expect(registrarChamado('loja-a', dados).novo).toBe(false);
        expect(listarChamados('loja-a')).toHaveLength(1);
    });

    it('pedir a conta depois de chamar muda o motivo e avisa uma vez', () => {
        registrarChamado('loja-c', dados);
        const conta = { ...dados, tipo: 'conta' as const, formaPagamento: 'pix' as const };
        expect(registrarChamado('loja-c', conta).novo).toBe(true);
        expect(registrarChamado('loja-c', { ...conta, formaPagamento: 'dinheiro' }).novo).toBe(false);
        // Um chamado comum não rebaixa o pedido de conta
        expect(registrarChamado('loja-c', dados).novo).toBe(false);
        expect(buscarChamado('loja-c', 'c1')).toMatchObject({ tipo: 'conta', formaPagamento: 'dinheiro' });
        expect(listarChamados('loja-c')).toHaveLength(1);
    });

    it('cada loja só vê e atende os próprios', () => {
        registrarChamado('loja-b', { ...dados, comandaId: 'c2' });
        expect(atenderChamado('loja-a', 'c2')).toBe(false);
        expect(buscarChamado('loja-b', 'c2')).toBeDefined();
        expect(atenderChamado('loja-b', 'c2')).toBe(true);
        expect(listarChamados('loja-b')).toHaveLength(0);
    });
});
