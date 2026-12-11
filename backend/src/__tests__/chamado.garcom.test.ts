import { describe, it, expect } from '@jest/globals';
import { atenderChamado, listarChamados, registrarChamado, temChamado } from '../services/chamado.service.js';

const dados = { comandaId: 'c1', nomeCliente: 'Ana', mesa: '2' };

describe('chamado de garçom', () => {
    it('um por comanda: repetir não gera novo alerta', () => {
        expect(registrarChamado('loja-a', dados).novo).toBe(true);
        expect(registrarChamado('loja-a', dados).novo).toBe(false);
        expect(listarChamados('loja-a')).toHaveLength(1);
    });

    it('cada loja só vê e atende os próprios', () => {
        registrarChamado('loja-b', { ...dados, comandaId: 'c2' });
        expect(atenderChamado('loja-a', 'c2')).toBe(false);
        expect(temChamado('loja-b', 'c2')).toBe(true);
        expect(atenderChamado('loja-b', 'c2')).toBe(true);
        expect(listarChamados('loja-b')).toHaveLength(0);
    });
});
