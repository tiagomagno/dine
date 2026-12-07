export interface HorarioDia {
    ativo: boolean;
    abre: string;  // "HH:MM"
    fecha: string; // "HH:MM" (00:00 = meia-noite)
}

export type HorariosSemana = Record<string, HorarioDia>; // chaves '0' (domingo) .. '6' (sábado)

export const DIAS_SEMANA_LABEL = ['Domingo', 'Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'];

export function parseHorario(str: string): { open: number; close: number } | null {
    if (!str || typeof str !== 'string') return null;
    const m = str.trim().match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
    if (!m) return null;
    const open = parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
    let close = parseInt(m[3], 10) * 60 + parseInt(m[4], 10);
    if (close === 0) close = 24 * 60; // 00:00 = meia-noite
    return { open, close };
}

function parseHoraSimples(str: string | undefined): number | null {
    if (!str || typeof str !== 'string') return null;
    const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function formatHoraParaExibicao(h: number, m: number): string {
    if (h === 24 || (h === 0 && m === 0)) return 'meia-noite';
    return `${h}h${m.toString().padStart(2, '0')}`;
}

/** Deriva o objeto por dia a partir dos campos legados horarioSegSex/horarioSabDom */
function horariosLegado(cfg: Record<string, unknown> | null): HorariosSemana {
    const segSex = (cfg?.horarioSegSex as string) || '10:00 - 23:00';
    const sabDom = (cfg?.horarioSabDom as string) || '11:00 - 00:00';
    const [abreSegSex, fechaSegSex] = segSex.split(' - ').map(s => s.trim());
    const [abreSabDom, fechaSabDom] = sabDom.split(' - ').map(s => s.trim());
    const diaUtil: HorarioDia = { ativo: true, abre: abreSegSex || '10:00', fecha: fechaSegSex || '23:00' };
    const fimDeSemana: HorarioDia = { ativo: true, abre: abreSabDom || '11:00', fecha: fechaSabDom || '00:00' };
    return {
        '0': fimDeSemana, '1': diaUtil, '2': diaUtil, '3': diaUtil,
        '4': diaUtil, '5': diaUtil, '6': fimDeSemana,
    };
}

/** Lê `configuracoes.horarios`; se não existir, deriva dos campos legados (sem exigir migration) */
export function obterHorarios(cfg: Record<string, unknown> | null): HorariosSemana {
    if (cfg?.horarios && typeof cfg.horarios === 'object') return cfg.horarios as HorariosSemana;
    return horariosLegado(cfg);
}

export function obterStatusHorario(cfg: Record<string, unknown> | null): {
    aberto: boolean;
    texto: string;
    fechaEm?: string;
    fechandoEmBreve: boolean;
} {
    if (cfg?.pausaManual === true) {
        return { aberto: false, texto: 'Fechado temporariamente', fechandoEmBreve: false };
    }

    const horarios = obterHorarios(cfg);
    const now = new Date();
    const dia = horarios[String(now.getDay())];

    if (!dia || !dia.ativo) {
        return { aberto: false, texto: 'Fechado hoje', fechandoEmBreve: false };
    }

    const open = parseHoraSimples(dia.abre);
    let close = parseHoraSimples(dia.fecha);
    if (open === null || close === null) return { aberto: true, texto: 'Horário não informado', fechandoEmBreve: false };
    if (close === 0) close = 24 * 60;

    const nowMins = now.getHours() * 60 + now.getMinutes();
    const aberto = nowMins >= open && nowMins < close;
    const closeH = Math.floor(close / 60) % 24;
    const closeM = close % 60;
    const fechaEmStr = formatHoraParaExibicao(closeH, closeM);
    const minsParaFechar = close - nowMins;
    const fechandoEmBreve = aberto && minsParaFechar > 0 && minsParaFechar <= 60;

    if (aberto) {
        return { aberto: true, texto: `Aberto até ${fechaEmStr}`, fechaEm: fechaEmStr, fechandoEmBreve };
    }
    const openH = Math.floor(open / 60);
    const openM = open % 60;
    return {
        aberto: false,
        texto: `Fechado • Abre às ${formatHoraParaExibicao(openH, openM)}`,
        fechandoEmBreve: false,
    };
}
