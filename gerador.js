/* ==========================================================
   VERTEC ESCALA — Gerador de escalas 5x2
   P1: rodízio automático x fixo
   P2: validação de sequência
   P3: continuidade entre meses
   ========================================================== */
const Gerador = (function () {

  const DIAS_SEMANA = ['DOM','SEG','TER','QUA','QUI','SEX','SAB'];
  const DIAS_SEMANA_LONG = [
    'Domingo','Segunda-feira','Terça-feira','Quarta-feira',
    'Quinta-feira','Sexta-feira','Sábado'
  ];
  const MESES = [
    'Janeiro','Fevereiro','Março','Abril','Maio','Junho',
    'Julho','Agosto','Setembro','Outubro','Novembro','Dezembro'
  ];
  const MS_DIA = 86400000;

  function normalizarTexto(v) { return String(v || '').trim().replace(/\s+/g, ' '); }

  function normalizarPadrao(p) {
    const v = normalizarTexto(p).toLowerCase()
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    if (v === 'alternadas' || v === 'alternada') return 'alternadas';
    if (v === 'consecutivas' || v === 'consecutiva') return 'consecutivas';
    return null;
  }

  function dataUTC(a, m, d) { return Date.UTC(a, m - 1, d); }
  function diferencaDias(a, b) { return Math.round((a - b) / MS_DIA); }
  function moduloPositivo(v, d) { return ((v % d) + d) % d; }

  function dataValida(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    const p = data.split('-').map(Number);
    const dt = new Date(p[0], p[1] - 1, p[2]);
    return dt.getFullYear() === p[0] && dt.getMonth() === p[1] - 1 && dt.getDate() === p[2];
  }
  function isoParaUTC(iso) {
    const p = String(iso).split('-').map(Number);
    return dataUTC(p[0], p[1], p[2]);
  }
  function isoDeUTC(utc) {
    const d = new Date(utc);
    return d.getUTCFullYear() + '-' +
           String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
           String(d.getUTCDate()).padStart(2, '0');
  }

  function listarDatas(inicioISO, fimISO) {
    const i = isoParaUTC(inicioISO), f = isoParaUTC(fimISO);
    const total = diferencaDias(f, i) + 1;
    const datas = [];
    for (let k = 0; k < total; k++) {
      const utc = i + k * MS_DIA;
      const d = new Date(utc);
      datas.push({
        iso: isoDeUTC(utc),
        ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(),
        dow: d.getUTCDay()
      });
    }
    return datas;
  }

  /* ---------- Validação de parâmetros ---------- */
  function validarParametros(params) {
    const erros = [], avisos = [];
    if (!params || typeof params !== 'object') {
      return { valido: false, erros: ['Configurações não informadas.'], avisos };
    }
    const { inicio, fim, padrao, minimo, funcionarios } = params;

    if (!inicio) erros.push('Informe a data de início.');
    else if (!dataValida(String(inicio))) erros.push('Data de início inválida.');

    if (!fim) erros.push('Informe a data de fim.');
    else if (!dataValida(String(fim))) erros.push('Data de fim inválida.');

    if (inicio && fim && dataValida(inicio) && dataValida(fim)) {
      const i = isoParaUTC(inicio), f = isoParaUTC(fim);
      if (f < i) erros.push('A data de fim deve ser igual ou posterior à de início.');
      else if (diferencaDias(f, i) + 1 > 366) erros.push('Período não pode exceder 366 dias.');
    }

    if (!normalizarPadrao(padrao)) erros.push('Padrão de folgas inválido.');

    if (!Array.isArray(funcionarios) || !funcionarios.length) {
      erros.push('Cadastre pelo menos um funcionário.');
    } else {
      const nomes = new Set(), ids = new Set();
      funcionarios.forEach((f, i) => {
        if (!f || typeof f !== 'object') { erros.push(`Funcionário ${i + 1} inválido.`); return; }
        const nome = normalizarTexto(f.nome);
        if (!nome) { erros.push(`Funcionário ${i + 1} sem nome.`); return; }
        const k = nome.toLowerCase();
        if (nomes.has(k)) erros.push(`"${nome}" cadastrado mais de uma vez.`);
        nomes.add(k);
        if (f.id != null) {
          const id = String(f.id);
          if (ids.has(id)) erros.push(`ID duplicado: ${id}.`);
          ids.add(id);
        }
      });
    }

    if (!Number.isInteger(Number(minimo)) || Number(minimo) < 1) {
      erros.push('Mínimo por dia deve ser inteiro > 0.');
    } else if (Array.isArray(funcionarios) && Number(minimo) > funcionarios.length) {
      avisos.push(`Mínimo ${minimo} > ${funcionarios.length} cadastrado(s).`);
    }

    return { valido: erros.length === 0, erros, avisos };
  }

  /* ==========================================================
     P1 — Padrões de folga e distribuição
     ========================================================== */
  function getOffPattern(pos, padrao, domingoFixo) {
    const arr = new Array(7).fill(false);
    const tipo = normalizarPadrao(padrao);
    for (let dia = 0; dia < 7; dia++) {
      const k = moduloPositivo(dia + pos, 7);
      if (tipo === 'consecutivas') { if (k === 5 || k === 6) arr[dia] = true; }
      else { if (k === 0 || k === 3) arr[dia] = true; }
    }
    if (domingoFixo && !arr[0]) {
      for (let i = 1; i < 7; i++) if (arr[i]) { arr[i] = false; arr[0] = true; break; }
    }
    return arr;
  }

  function distribuirPosicoes(n, padrao, domingoFixo) {
    if (!Number.isInteger(n) || n < 1) return [];
    const tipo = normalizarPadrao(padrao);
    if (!tipo) return [];
    const base = Math.floor(n / 7), resto = n % 7;
    const counts = new Array(7).fill(base);
    const independentes = (tipo === 'consecutivas') ? [0, 2, 4] : [0, 1, 2];
    const restantes = [0,1,2,3,4,5,6].filter(p => !independentes.includes(p));
    const ordem = domingoFixo ? [0, 2, 4, 1, 3, 5, 6] : [...independentes, ...restantes];
    for (let i = 0; i < resto; i++) counts[ordem[i % 7]]++;
    const positions = [];
    for (let pos = 0; pos < 7; pos++)
      for (let i = 0; i < counts[pos]; i++) positions.push(pos);
    return positions;
  }

  /* ==========================================================
     P1 — Rodízio: alterna posições entre semanas/meses
     ========================================================== */
  function aplicarRodizio(positions, inicioUTC, modoFolga, domingoFixo) {
    if (modoFolga !== 'rodizio') return positions;
    // Rotaciona a cada 7 dias (a cada semana) para equilibrar domingos
    const semana = Math.floor(diferencaDias(inicioUTC, Date.UTC(2024, 0, 1)) / 7);
    const desloc = moduloPositivo(semana, 7);
    if (domingoFixo) {
      // não rotaciona quem tem folga fixa no domingo (posição 0)
      return positions.map(p => p === 0 ? 0 : moduloPositivo(p + desloc, 7));
    }
    return positions.map(p => moduloPositivo(p + desloc, 7));
  }

  /* ==========================================================
     P3 — Continuidade entre meses
     ========================================================== */
  function extrairContinuidade(escalaAnterior, funcionarios) {
    if (!escalaAnterior || !Array.isArray(escalaAnterior.assignments)) return null;
    const dias = escalaAnterior.datas || [];
    const n = dias.length;
    if (!n) return null;
    const ultimoDia = dias[n - 1].iso;
    const ultimoDow = dias[n - 1].dow;
    // Para cada funcionário, guarda os últimos 6 dias (T/F) e a posição no ciclo
    const mapa = {};
    const nomesAnt = escalaAnterior.funcionarios || [];
    nomesAnt.forEach((f, idx) => {
      const seq = escalaAnterior.assignments[idx] || [];
      const ultimos = seq.slice(Math.max(0, n - 6));
      mapa[normalizarTexto(f.nome).toLowerCase()] = {
        ultimos, pos: escalaAnterior.positions ? escalaAnterior.positions[idx] : null
      };
    });
    return { ultimoDia, ultimoDow, mapa, padrao: escalaAnterior.padrao, domingoFixo: escalaAnterior.domingoFixo };
  }

  /* Ajusta o início do ciclo para não reiniciar o rodízio */
  function calcularAnchorComContinuidade(inicioISO, continuidade) {
    if (!continuidade) return isoParaUTC(inicioISO);
    // Se a nova escala começa no dia seguinte ao último dia da anterior,
    // usamos o último dia como âncora para manter o ciclo.
    const inicioUTC = isoParaUTC(inicioISO);
    const ultimoUTC = isoParaUTC(continuidade.ultimoDia);
    if (diferencaDias(inicioUTC, ultimoUTC) === 1) {
      return ultimoUTC; // âncora = último dia; ciclo continua
    }
    return inicioUTC;
  }

  /* ==========================================================
     GERAÇÃO
     ========================================================== */
  function gerar(params) {
    const val = validarParametros(params);
    if (!val.valido) {
      return { ok: false, erro: val.erros.join(' '), erros: val.erros, avisos: val.avisos };
    }

    const inicio = String(params.inicio);
    const fim = String(params.fim);
    const padrao = normalizarPadrao(params.padrao);
    const minimo = Number(params.minimo);
    const domingoFixo = !!params.domingoFixo;
    const modoFolga = params.modoFolga === 'fixo' ? 'fixo' : 'rodizio';
    const continuidade = params.continuidade || null;

    const funcionarios = params.funcionarios.map((f, i) => ({
      id: f.id != null ? f.id : `func_${i + 1}`,
      nome: normalizarTexto(f.nome)
    }));

    const datas = listarDatas(inicio, fim);
    const anchorUTC = calcularAnchorComContinuidade(inicio, continuidade);

    let positions = distribuirPosicoes(funcionarios.length, padrao, domingoFixo);
    positions = aplicarRodizio(positions, anchorUTC, modoFolga, domingoFixo);

    const assignments = funcionarios.map((f, idx) => {
      const offPattern = getOffPattern(positions[idx], padrao, domingoFixo);
      return datas.map(dt => {
        const offset = diferencaDias(dataUTC(dt.ano, dt.mes, dt.dia), anchorUTC);
        const ciclo = moduloPositivo(offset, 7);
        return offPattern[ciclo] ? 'F' : 'T';
      });
    });

    // P3: se continuidade, reaplica os últimos dias do mês anterior
    let ajusteContinuidade = null;
    if (continuidade && continuidade.mapa) {
      ajusteContinuidade = aplicarContinuidade(assignments, funcionarios, datas, continuidade);
    }

    const dailyCounts = datas.map((_, i) => {
      let c = 0;
      for (let f = 0; f < assignments.length; f++)
        if (assignments[f][i] === 'T') c++;
      return c;
    });

    const diasAbaixoMinimo = dailyCounts.filter(c => c < minimo).length;

    const escala = {
      id: 'esc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      createdAt: new Date().toISOString(),
      inicio, fim, padrao, minimo, domingoFixo, modoFolga,
      funcionarios, datas, positions, assignments,
      dailyCounts, diasAbaixoMinimo,
      atendeMinimo: diasAbaixoMinimo === 0,
      status: 'rascunho',
      continuidadeAplicada: !!ajusteContinuidade,
      versao: 3
    };

    return { ok: true, escala, avisos: val.avisos };
  }

  function aplicarContinuidade(assignments, funcionarios, datas, cont) {
    // Ajusta apenas o primeiro dia se necessário para não repetir trabalho excessivo
    const primeiro = datas[0];
    if (!primeiro) return false;
    let alterou = false;
    funcionarios.forEach((f, idx) => {
      const chave = normalizarTexto(f.nome).toLowerCase();
      const info = cont.mapa[chave];
      if (!info || !info.ultimos.length) return;
      // Se o primeiro dia da nova escala é imediatamente após o último,
      // e o último dia anterior foi 'T', e a sequência já tem 6 dias, força folga
      const ultimoAnt = info.ultimos[info.ultimos.length - 1];
      let consec = 0;
      for (let k = info.ultimos.length - 1; k >= 0 && info.ultimos[k] === 'T'; k--) consec++;
      if (ultimoAnt === 'T' && consec >= 6 && assignments[idx][0] === 'T') {
        assignments[idx][0] = 'F';
        alterou = true;
      }
    });
    return alterou;
  }

  function nomeMes(m) { return MESES[m - 1] || ''; }
  function diaSemana(a, m, d) { return DIAS_SEMANA[new Date(a, m - 1, d).getDay()]; }
  function diaSemanaLong(a, m, d) { return DIAS_SEMANA_LONG[new Date(a, m - 1, d).getDay()]; }

  return {
    gerar, validarParametros, getOffPattern, distribuirPosicoes,
    listarDatas, nomeMes, diaSemana, diaSemanaLong,
    extrairContinuidade, MESES, DIAS_SEMANA, DIAS_SEMANA_LONG
  };
})();