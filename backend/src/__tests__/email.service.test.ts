import { jest } from '@jest/globals';
import { enviarEmailResetSenha } from '../services/email.service.js';

type EnviarFn = (args: { from: string; to: string; subject: string; text: string }) => Promise<unknown>;

describe('enviarEmailResetSenha', () => {
    const anterior = process.env.RESEND_API_KEY;

    afterEach(() => {
        process.env.RESEND_API_KEY = anterior;
    });

    it('envia o e-mail com o link de reset quando o provedor responde com sucesso @spec:AC-006', async () => {
        const enviarFn = jest.fn<EnviarFn>().mockResolvedValue({ id: 'fake' });

        const resultado = await enviarEmailResetSenha(
            { destinatario: 'user@example.com', linkReset: 'http://localhost:3000/auth/resetar-senha?token=abc' },
            enviarFn
        );

        expect(resultado).toEqual({ enviado: true });
        expect(enviarFn).toHaveBeenCalledWith(
            expect.objectContaining({
                to: 'user@example.com',
                text: expect.stringContaining('http://localhost:3000/auth/resetar-senha?token=abc'),
            })
        );
    });

    it('não lança e retorna enviado:false quando o provedor falha @spec:AC-008', async () => {
        const enviarFn = jest.fn<EnviarFn>().mockRejectedValue(new Error('Resend fora do ar'));

        const resultado = await enviarEmailResetSenha(
            { destinatario: 'user@example.com', linkReset: 'http://localhost:3000/auth/resetar-senha?token=abc' },
            enviarFn
        );

        expect(resultado).toEqual({ enviado: false });
    });

    it('retorna enviado:false sem lançar quando RESEND_API_KEY não está configurado @spec:AC-008', async () => {
        delete process.env.RESEND_API_KEY;

        const resultado = await enviarEmailResetSenha({
            destinatario: 'user@example.com',
            linkReset: 'http://localhost:3000/auth/resetar-senha?token=abc',
        });

        expect(resultado).toEqual({ enviado: false });
    });
});
