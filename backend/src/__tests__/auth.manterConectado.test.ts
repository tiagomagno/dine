import { calcularExpiracaoToken } from '../services/auth.service.js';

describe('calcularExpiracaoToken', () => {
    it('retorna 30d quando manterConectado é true @spec:AC-009', () => {
        expect(calcularExpiracaoToken(true)).toBe('30d');
    });

    it('retorna o padrão de JWT_EXPIRES_IN quando manterConectado é false @spec:AC-010', () => {
        const anterior = process.env.JWT_EXPIRES_IN;
        process.env.JWT_EXPIRES_IN = '7d';
        expect(calcularExpiracaoToken(false)).toBe('7d');
        process.env.JWT_EXPIRES_IN = anterior;
    });

    it('retorna o padrão de JWT_EXPIRES_IN quando manterConectado é undefined @spec:AC-010', () => {
        const anterior = process.env.JWT_EXPIRES_IN;
        process.env.JWT_EXPIRES_IN = '7d';
        expect(calcularExpiracaoToken(undefined)).toBe('7d');
        process.env.JWT_EXPIRES_IN = anterior;
    });

    it('cai pra 7d fixo se JWT_EXPIRES_IN não estiver configurado @spec:AC-010', () => {
        const anterior = process.env.JWT_EXPIRES_IN;
        delete process.env.JWT_EXPIRES_IN;
        expect(calcularExpiracaoToken(false)).toBe('7d');
        process.env.JWT_EXPIRES_IN = anterior;
    });
});
