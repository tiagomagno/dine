import { describe, it, expect } from 'vitest';
import { nomeMesa } from '../mesa';

describe('nomeMesa', () => {
    it('acrescenta "Mesa" quando o nome é só o número', () => {
        expect(nomeMesa('5')).toBe('Mesa 5');
        expect(nomeMesa(12)).toBe('Mesa 12');
    });
    it('não repete quando o nome já tem "mesa"', () => {
        expect(nomeMesa('BodegaMesa-1')).toBe('BodegaMesa-1');
        expect(nomeMesa('mesa varanda')).toBe('mesa varanda');
    });
    it('vazio quando não há mesa', () => {
        expect(nomeMesa(undefined)).toBe('');
        expect(nomeMesa('  ')).toBe('');
    });
});
