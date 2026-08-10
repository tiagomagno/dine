import { Resend } from 'resend';
import { logger } from '../utils/logger.js';

let client: Resend | null = null;

function getClient(): Resend | null {
    const apiKey = process.env.RESEND_API_KEY;
    if (!apiKey) return null;
    if (!client) client = new Resend(apiKey);
    return client;
}

const REMETENTE_PADRAO = () => process.env.RESEND_FROM_EMAIL || 'onboarding@resend.dev';

type EnviarFn = (args: { from: string; to: string; subject: string; text: string }) => Promise<unknown>;

/**
 * Envia o e-mail de redefinição de senha. Nunca lança — falha do provedor
 * é registrada no log e reportada como `{ enviado: false }`, para que o
 * chamador (forgotPassword) continue devolvendo a mesma resposta genérica
 * de sempre, sem expor o erro interno nem o token.
 *
 * `enviarFn` é injetável só para teste (evita mockar o SDK do Resend
 * inteiro) — em produção sempre usa o client real do Resend.
 */
export async function enviarEmailResetSenha(
    params: { destinatario: string; linkReset: string },
    enviarFn?: EnviarFn
): Promise<{ enviado: boolean }> {
    const enviar: EnviarFn | null =
        enviarFn ?? (getClient() ? (args) => getClient()!.emails.send(args) : null);

    if (!enviar) {
        logger.error('Resend não configurado (RESEND_API_KEY ausente) — e-mail de reset não enviado', {
            destinatario: params.destinatario,
        });
        return { enviado: false };
    }

    try {
        await enviar({
            from: REMETENTE_PADRAO(),
            to: params.destinatario,
            subject: 'Redefinição de senha — Dine',
            text:
                `Recebemos uma solicitação para redefinir a senha da sua conta Dine.\n\n` +
                `Clique no link abaixo para escolher uma nova senha (válido por 1 hora):\n` +
                `${params.linkReset}\n\n` +
                `Se você não solicitou isso, ignore este e-mail.`,
        });
        return { enviado: true };
    } catch (error) {
        logger.error('Falha ao enviar e-mail de reset via Resend', {
            destinatario: params.destinatario,
            error: error instanceof Error ? error.message : String(error),
        });
        return { enviado: false };
    }
}
