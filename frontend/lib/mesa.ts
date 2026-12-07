/**
 * Nome da mesa para exibir. O número é texto livre: se a casa já escreveu
 * "Mesa" no nome (ex.: "BodegaMesa-1"), não repete o prefixo
 * ("Mesa BodegaMesa-1"); senão mostra "Mesa 5".
 */
export function nomeMesa(numero: string | number | null | undefined): string {
    const n = String(numero ?? '').trim();
    if (!n) return '';
    return /mesa/i.test(n) ? n : `Mesa ${n}`;
}
