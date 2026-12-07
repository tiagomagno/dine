import { frontendUrl } from '../utils/frontendUrl.js';

describe('frontendUrl', () => {
    it('usa o primeiro domínio quando o Coolify passa vários separados por vírgula', () => {
        expect(frontendUrl('https://187.77.231.120.nip.io,https://app.187.77.231.120.nip.io'))
            .toBe('https://187.77.231.120.nip.io');
    });
    it('completa o protocolo e tira a barra final', () => {
        expect(frontendUrl('loja.exemplo.com/')).toBe('https://loja.exemplo.com');
        expect(frontendUrl(' http://localhost:3000 ')).toBe('http://localhost:3000');
    });
    it('cai no localhost quando vazio', () => {
        expect(frontendUrl('')).toBe('http://localhost:3000');
        expect(frontendUrl(' , ')).toBe('http://localhost:3000');
    });
});
