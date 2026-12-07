interface HorarioDia {
    ativo: boolean;
    abre: string;  // "HH:MM"
    fecha: string; // "HH:MM" (00:00 = meia-noite)
}

type HorariosSemana = Record<string, HorarioDia>; // chaves '0' (domingo) .. '6' (sábado)

function parseHoraSimples(str: string | undefined): number | null {
    if (!str || typeof str !== 'string') return null;
    const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
    if (!m) return null;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

/** Deriva o objeto por dia a partir dos campos legados horarioSegSex/horarioSabDom */
function horariosLegado(cfg: Record<string, unknown> | null): HorariosSemana {
    const segSex = (cfg?.horarioSegSex as string) || '10:00 - 23:00';
    const sabDom = (cfg?.horarioSabDom as string) || '11:00 - 00:00';
    const [abreSegSex, fechaSegSex] = segSex.split(' - ').map((s) => s.trim());
    const [abreSabDom, fechaSabDom] = sabDom.split(' - ').map((s) => s.trim());
    const diaUtil: HorarioDia = { ativo: true, abre: abreSegSex || '10:00', fecha: fechaSegSex || '23:00' };
    const fimDeSemana: HorarioDia = { ativo: true, abre: abreSabDom || '11:00', fecha: fechaSabDom || '00:00' };
    return {
        '0': fimDeSemana, '1': diaUtil, '2': diaUtil, '3': diaUtil,
        '4': diaUtil, '5': diaUtil, '6': fimDeSemana,
    };
}

function obterHorarios(cfg: Record<string, unknown> | null): HorariosSemana {
    if (cfg?.horarios && typeof cfg.horarios === 'object') return cfg.horarios as HorariosSemana;
    return horariosLegado(cfg);
}

/**
 * Converte os campos legados horarioSegSex/horarioSabDom (ainda usados pelo
 * fluxo de "completar perfil") para o formato novo por dia da semana.
 */
export function converterHorarioLegadoParaSemana(horarioSegSex?: string, horarioSabDom?: string): HorariosSemana {
    return horariosLegado({ horarioSegSex, horarioSabDom });
}

/**
 * Converte o campo legado horarioFeriado ("HH:MM - HH:MM") pra um único
 * HorarioDia, no mesmo formato usado pelas chaves '0'-'6' de HorariosSemana.
 * Guardado em `configuracoes.horarios.feriado` — sem calendário de datas,
 * `dentroDoHorarioFuncionamento` não lê essa chave (decisão registrada em
 * design.md da feature cadastro-estabelecimento).
 */
export function converterHorarioFeriado(horarioFeriado?: string): HorarioDia | undefined {
    if (!horarioFeriado || typeof horarioFeriado !== 'string') return undefined;
    const [abre, fecha] = horarioFeriado.split(' - ').map((s) => s.trim());
    if (!abre || !fecha) return undefined;
    return { ativo: true, abre, fecha };
}

/**
 * Verifica se uma data/hora agendada cai dentro do horário de funcionamento
 * do estabelecimento, considerando o horário configurado por dia da semana
 * e a pausa manual (fechamento forçado no dia de hoje).
 */
export function dentroDoHorarioFuncionamento(
    data: Date,
    cfg: Record<string, unknown> | null,
): boolean {
    if (cfg?.pausaManual === true) {
        const hoje = new Date();
        const mesmoDia = data.getFullYear() === hoje.getFullYear()
            && data.getMonth() === hoje.getMonth()
            && data.getDate() === hoje.getDate();
        if (mesmoDia) return false;
    }

    const horarios = obterHorarios(cfg);
    const dia = horarios[String(data.getDay())];
    if (!dia || !dia.ativo) return false;

    const open = parseHoraSimples(dia.abre);
    let close = parseHoraSimples(dia.fecha);
    if (open === null || close === null) return true;
    if (close === 0) close = 24 * 60;

    const minutosDoDia = data.getHours() * 60 + data.getMinutes();
    return minutosDoDia >= open && minutosDoDia < close;
}
