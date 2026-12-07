import { janelaReserva, sobrepoe } from '../controllers/recepcao.controller.js';

describe('vigência e conflito de reservas', () => {
    const d = (h: string) => new Date(`2026-12-10T${h}:00`);
    it('fim = início + duração', () => {
        expect(janelaReserva(d('19:00'), 90).fim.toISOString()).toBe(d('20:30').toISOString());
    });
    it('detecta sobreposição e libera horários encostados', () => {
        const a = janelaReserva(d('19:00'), 120);
        expect(sobrepoe(a, janelaReserva(d('20:00'), 60))).toBe(true);
        expect(sobrepoe(a, janelaReserva(d('21:00'), 60))).toBe(false);
        expect(sobrepoe(a, janelaReserva(d('17:00'), 120))).toBe(false);
    });
});
