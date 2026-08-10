import { inicioDoPeriodo } from '../controllers/dashboard.controller.js';

describe('inicioDoPeriodo', () => {
    it('retorna hoje às 00:00 quando periodo é "hoje" ou ausente/inválido', () => {
        const agora = new Date();
        for (const periodo of ['hoje', undefined, 'semana', '']) {
            const inicio = inicioDoPeriodo(periodo);
            expect(inicio.getFullYear()).toBe(agora.getFullYear());
            expect(inicio.getMonth()).toBe(agora.getMonth());
            expect(inicio.getDate()).toBe(agora.getDate());
            expect(inicio.getHours()).toBe(0);
            expect(inicio.getMinutes()).toBe(0);
        }
    });

    it('retorna o primeiro dia do mês atual quando periodo é "mes"', () => {
        const agora = new Date();
        const inicio = inicioDoPeriodo('mes');
        expect(inicio.getFullYear()).toBe(agora.getFullYear());
        expect(inicio.getMonth()).toBe(agora.getMonth());
        expect(inicio.getDate()).toBe(1);
    });

    it('retorna 1º de janeiro do ano atual quando periodo é "ano"', () => {
        const agora = new Date();
        const inicio = inicioDoPeriodo('ano');
        expect(inicio.getFullYear()).toBe(agora.getFullYear());
        expect(inicio.getMonth()).toBe(0);
        expect(inicio.getDate()).toBe(1);
    });
});
