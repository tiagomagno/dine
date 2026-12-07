import { jest } from '@jest/globals';

const prismaMock = {
    usuario: {
        findUnique: jest.fn(),
    },
};

jest.unstable_mockModule('../config/database.js', () => ({ default: prismaMock }));

const emailServiceMock = { enviarEmailResetSenha: jest.fn() };
jest.unstable_mockModule('../services/email.service.js', () => emailServiceMock);

const { authService } = await import('../services/auth.service.js');

describe('forgotPassword — não revela se o e-mail existe (AC-007)', () => {
    beforeAll(() => {
        process.env.JWT_SECRET = 'segredo-de-teste';
    });

    beforeEach(() => {
        (prismaMock.usuario.findUnique as any).mockReset();
        (emailServiceMock.enviarEmailResetSenha as any).mockReset();
    });

    it('retorna a mensagem genérica e não envia e-mail quando o usuário não existe @spec:AC-007', async () => {
        (prismaMock.usuario.findUnique as any).mockResolvedValue(null);

        const resultado = await authService.forgotPassword('nao-existe@example.com');

        expect(resultado.message).toBe('Se o e-mail estiver cadastrado, você receberá as instruções.');
        expect((resultado as any).resetToken).toBeUndefined();
        expect(emailServiceMock.enviarEmailResetSenha).not.toHaveBeenCalled();
    });

    it('retorna a mesma mensagem genérica quando o usuário existe mas não é admin @spec:AC-007', async () => {
        (prismaMock.usuario.findUnique as any).mockResolvedValue({
            id: 'u1',
            email: 'garcom@example.com',
            senhaHash: 'hash',
            estabelecimentos: [{ tipo: 'garcom' }],
        });

        const resultado = await authService.forgotPassword('garcom@example.com');

        expect(resultado.message).toBe('Se o e-mail estiver cadastrado, você receberá as instruções.');
        expect((resultado as any).resetToken).toBeUndefined();
        expect(emailServiceMock.enviarEmailResetSenha).not.toHaveBeenCalled();
    });
});
