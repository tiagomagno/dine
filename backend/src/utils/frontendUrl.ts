/**
 * Endereço público do frontend (links de e-mail, QR das mesas, OAuth).
 *
 * O Coolify aceita vários domínios separados por vírgula e o FRONTEND_URL foi
 * preenchido assim ("https://a.com,https://app.a.com"): o QR saía com o texto
 * inteiro e o celular não abria. Usa o primeiro endereço, garante o protocolo
 * e tira a barra final.
 */
export function frontendUrl(valor: string | undefined = process.env.FRONTEND_URL): string {
    const primeiro = (valor ?? '')
        .split(',')
        .map((s) => s.trim())
        .find(Boolean);
    if (!primeiro) return 'http://localhost:3000';
    const comProtocolo = /^https?:\/\//i.test(primeiro) ? primeiro : `https://${primeiro}`;
    return comProtocolo.replace(/\/+$/, '');
}
