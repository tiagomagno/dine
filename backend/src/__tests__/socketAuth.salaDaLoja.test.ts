import jwt from 'jsonwebtoken';
import { podeEntrarNaSalaDaLoja } from '../utils/socketAuth.js';

const segredo = 'segredo-de-teste';
const deps = { segredo, estaRevogado: async () => false };
const token = (workspaces: Array<{ estabelecimentoId: string; tipo: string }>) =>
    jwt.sign({ id: 'u1', workspaces }, segredo);

describe('podeEntrarNaSalaDaLoja', () => {
    it('aceita equipe da própria loja', async () => {
        expect(await podeEntrarNaSalaDaLoja(token([{ estabelecimentoId: 'loja-a', tipo: 'garcom' }]), 'loja-a', deps)).toBe(true);
    });

    it('recusa sem token, token inválido ou de outra loja', async () => {
        expect(await podeEntrarNaSalaDaLoja(undefined, 'loja-a', deps)).toBe(false);
        expect(await podeEntrarNaSalaDaLoja('lixo', 'loja-a', deps)).toBe(false);
        expect(await podeEntrarNaSalaDaLoja(jwt.sign({ id: 'u1', workspaces: [{ estabelecimentoId: 'loja-a', tipo: 'admin' }] }, 'outro'), 'loja-a', deps)).toBe(false);
        expect(await podeEntrarNaSalaDaLoja(token([{ estabelecimentoId: 'loja-b', tipo: 'admin' }]), 'loja-a', deps)).toBe(false);
    });

    it('recusa cliente e token revogado', async () => {
        expect(await podeEntrarNaSalaDaLoja(token([{ estabelecimentoId: 'loja-a', tipo: 'cliente' }]), 'loja-a', deps)).toBe(false);
        const revogado = { segredo, estaRevogado: async () => true };
        expect(await podeEntrarNaSalaDaLoja(token([{ estabelecimentoId: 'loja-a', tipo: 'admin' }]), 'loja-a', revogado)).toBe(false);
    });

    it('recusa quando o servidor não tem segredo configurado', async () => {
        expect(await podeEntrarNaSalaDaLoja(token([{ estabelecimentoId: 'loja-a', tipo: 'admin' }]), 'loja-a', { ...deps, segredo: undefined })).toBe(false);
    });
});
