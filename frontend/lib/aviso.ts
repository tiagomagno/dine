/**
 * Aviso de "pedido pronto" no celular: vibração + som curto.
 * Usado só quando o pedido fica pronto, para o aviso não virar ruído.
 */

let contexto: AudioContext | null = null;

function obterContexto(): AudioContext | null {
    try {
        const Ctx = window.AudioContext || (window as any).webkitAudioContext;
        if (!Ctx) return null;
        contexto = contexto ?? new Ctx();
        return contexto;
    } catch {
        return null;
    }
}

/**
 * O navegador só libera som depois de um toque na tela. Registra o destravamento
 * no primeiro toque; devolve a função que remove os ouvintes.
 */
export function prepararAviso(): () => void {
    const destravar = () => { obterContexto()?.resume().catch(() => {}); };
    document.addEventListener('pointerdown', destravar);
    document.addEventListener('keydown', destravar);
    return () => {
        document.removeEventListener('pointerdown', destravar);
        document.removeEventListener('keydown', destravar);
    };
}

function tocarNotas(notas: number[]) {
    const ctx = obterContexto();
    if (!ctx) return;
    ctx.resume().catch(() => {});
    // Mais alto que o aviso de pedido novo (salão barulhento)
    notas.forEach((freq, i) => {
        const inicio = ctx.currentTime + i * 0.18;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, inicio);
        gain.gain.linearRampToValueAtTime(0.5, inicio + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, inicio + 0.25);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(inicio);
        osc.stop(inicio + 0.25);
    });
}

function avisar(vibracao: number[], notas: number[], som: boolean) {
    // iPhone não tem vibração no navegador; Android vibra mesmo com o som desligado
    try { navigator.vibrate?.(vibracao); } catch { /* sem suporte */ }
    if (som) {
        try { tocarNotas(notas); } catch { /* Web Audio indisponível */ }
    }
}

/** Pedido pronto: dois toques longos, três notas subindo */
export function avisarPronto({ som = true }: { som?: boolean } = {}) {
    avisar([300, 150, 300], [880, 1175, 1568], som);
}

/** Mesa chamando: três toques curtos, duas notas repetidas (dá para distinguir sem olhar) */
export function avisarChamado({ som = true }: { som?: boolean } = {}) {
    avisar([150, 100, 150, 100, 150], [1320, 990, 1320, 990], som);
}

/** Pedidos que passaram para "pronto" entre duas leituras da comanda */
export function novosProntos<T extends { id: string; status: string }>(antes: T[], depois: T[]): T[] {
    const anterior = new Map(antes.map((p) => [p.id, p.status]));
    return depois.filter((p) => p.status === 'pronto' && anterior.has(p.id) && anterior.get(p.id) !== 'pronto');
}
