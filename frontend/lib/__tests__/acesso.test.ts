import { describe, it, expect } from 'vitest';
import { podeAcessar, telaInicial } from '../acesso';

describe('acesso por função', () => {
    it('gestor acessa qualquer tela', () => {
        expect(podeAcessar('ADMIN', '/admin/usuarios')).toBe(true);
    });

    it.each([
        ['GARCOM', ['/garcom', '/garcom/comanda/1', '/comandas'], ['/admin/dashboard', '/cozinha', '/caixa']],
        ['COZINHA', ['/cozinha', '/sobremesas'], ['/bar', '/admin/produtos', '/garcom']],
        ['BAR', ['/bar'], ['/cozinha', '/comandas', '/barato']],
    ] as const)('%s só acessa as próprias telas', (funcao, sim, nao) => {
        sim.forEach((c) => expect(podeAcessar(funcao, c)).toBe(true));
        nao.forEach((c) => expect(podeAcessar(funcao, c)).toBe(false));
    });

    it('tela inicial de cada função', () => {
        expect(telaInicial('GARCOM')).toBe('/garcom');
        expect(telaInicial('COZINHA')).toBe('/cozinha');
        expect(telaInicial('ADMIN')).toBe('/admin');
        expect(telaInicial(undefined)).toBe('/');
    });
});
