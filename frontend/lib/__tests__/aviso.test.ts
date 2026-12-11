import { describe, it, expect, vi } from 'vitest';
import { avisarPronto, novosProntos } from '../aviso';

describe('novosProntos', () => {
    it('só conta o que mudou para pronto entre duas leituras', () => {
        const antes = [{ id: 'a', status: 'em_preparo' }, { id: 'b', status: 'pronto' }, { id: 'c', status: 'recebido' }];
        const depois = [
            { id: 'a', status: 'pronto' },
            { id: 'b', status: 'pronto' },
            { id: 'c', status: 'em_preparo' },
            { id: 'd', status: 'pronto' }, // não visto antes: não avisa (primeira carga)
        ];
        expect(novosProntos(antes, depois).map((p) => p.id)).toEqual(['a']);
    });
});

describe('avisarPronto', () => {
    it('vibra mesmo com o som desligado e não quebra sem Web Audio', () => {
        const vibrate = vi.fn();
        Object.defineProperty(navigator, 'vibrate', { value: vibrate, configurable: true });
        avisarPronto({ som: false });
        avisarPronto();
        expect(vibrate).toHaveBeenCalledTimes(2);
        expect(vibrate).toHaveBeenCalledWith([300, 150, 300]);
    });
});
