/* ==========================================================
   VERTEC ESCALA — Gerador de escalas 5x2
   Suporta período por data de início e fim + folga fixa domingo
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

  function normalizarTexto(valor) {
    return String(valor || '').trim().replace(/\s+/g, ' ');
  }

  function normalizarPadrao(padrao) {
    const valor = normalizarTexto(padrao)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
    if (valor === 'alternadas' || valor === 'alternada') return 'alternadas';
    if (valor === 'consecutivas' || valor === 'consecutiva') return 'consecutivas';
    return null;
  }

  function dataUTC(ano, mes, dia) {
    return Date.UTC(ano, mes - 1, dia);
  }

  function diferencaDias(data1, data2) {
    return Math.round((data1 - data2) / MS_DIA);
  }

  function moduloPositivo(valor, divisor) {
    return ((valor % divisor) + divisor) % divisor;
  }

  function dataValida(data) {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) return false;
    const p = data.split('-').map(Number);
    const dt = new Date(p[0], p[1] - 1, p[2]);
    return dt.getFullYear() === p[0] && dt.getMonth() === p[1] - 1 && dt.getDate() === p[2];
  }

  function parseDataISO(iso) {
    const p = String(iso).split('-').map(Number);
    return { ano: p[0], mes: p[1], dia: p[2] };
  }

  function isoParaUTC(iso) {
    const { ano, mes, dia } = parseDataISO(iso);
    return dataUTC(ano, mes, dia);
  }

  /* Lista de datas (ISO) entre inicio e fim, inclusive */
  function listarDatas(inicioISO, fimISO) {
    const inicioUTC = isoParaUTC(inicioISO);
    const fimUTC = isoParaUTC(fimISO);
    const total = diferencaDias(fimUTC, inicioUTC) + 1;
    const datas = [];
    for (let i = 0; i < total; i++) {
      const utc = inicioUTC + i * MS_DIA;
      const d = new Date(utc);
      datas.push({
        iso: d.getUTCFullYear() + '-' +
             String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
             String(d.getUTCDate()).padStart(2, '0'),
        ano: d.getUTCFullYear(),
        mes: d.getUTCMonth() + 1,
        dia: d.getUTCDate(),
        dow: d.getUTCDay()
      });
    }
    return datas;
  }

  // ========================================================
  // VALIDAÇÃO
  // ========================================================

  function validarParametros(params) {
    const erros = [];
    const avisos = [];

    if (!params || typeof params !== 'object') {
      return { valido: false, erros: ['Configurações da escala não informadas.'], avisos };
    }

    const { inicio, fim, padrao, minimo, funcionarios } = params;

    if (!inicio) {
      erros.push('Informe a data de início do período.');
    } else if (!dataValida(String(inicio))) {
      erros.push('A data de início informada é inválida.');
    }

    if (!fim) {
      erros.push('Informe a data de fim do período.');
    } else if (!dataValida(String(fim))) {
      erros.push('A data de fim informada é inválida.');
    }

    if (inicio && fim && dataValida(String(inicio)) && dataValida(String(fim))) {
      const iUTC = isoParaUTC(inicio);
      const fUTC = isoParaUTC(fim);
      if (fUTC < iUTC) {
        erros.push('A data de fim deve ser igual ou posterior à data de início.');
      } else {
        const dias = diferencaDias(fUTC, iUTC) + 1;
        if (dias > 366) {
          erros.push('O período não pode exceder 366 dias.');
        }
      }
    }

    if (!normalizarPadrao(padrao)) {
      erros.push('Selecione um padrão de folgas válido.');
    }

    if (!Array.isArray(funcionarios) || funcionarios.length === 0) {
      erros.push('Cadastre pelo menos um funcionário.');
    } else {
      const nomes = new Set();
      const ids = new Set();
      funcionarios.forEach((f, i) => {
        if (!f || typeof f !== 'object') {
          erros.push(`Funcionário na posição ${i + 1} inválido.`);
          return;
        }
        const nome = normalizarTexto(f.nome);
        if (!nome) { erros.push(`O funcionário ${i + 1} está sem nome.`); return; }
        const key = nome.toLowerCase();
        if (nomes.has(key)) erros.push(`O funcionário "${nome}" está cadastrado mais de uma vez.`);
        nomes.add(key);
        if (f.id !== undefined && f.id !== null) {
          const id = String(f.id);
          if (ids.has(id)) erros.push(`Existe mais de um funcionário com o identificador ${id}.`);
          ids.add(id);
        }
      });
    }

    if (!Number.isInteger(Number(minimo)) || Number(minimo) < 1) {
      erros.push('O mínimo de funcionários por dia deve ser um número inteiro maior que zero.');
    } else if (Array.isArray(funcionarios) && Number(minimo) > funcionarios.length) {
      avisos.push(`Você solicitou ${minimo} funcionários por dia, mas possui somente ${funcionarios.length} cadastrados.`);
    }

    return { valido: erros.length === 0, erros, avisos };
  }

  // ========================================================
  // PADRÃO DE FOLGAS
  // ========================================================

  /*
    Retorna 7 posições (true = folga).
    domingoFixo = true garante folga no índice 0 do ciclo
    (que corresponde à data de início do período).
  */
  function getOffPattern(pos, padrao, domingoFixo) {
    const arr = new Array(7).fill(false);
    const tipo = normalizarPadrao(padrao);

    for (let dia = 0; dia < 7; dia++) {
      const k = moduloPositivo(dia + pos, 7);
      if (tipo === 'consecutivas') {
        if (k === 5 || k === 6) arr[dia] = true;
      } else {
        if (k === 0 || k === 3) arr[dia] = true;
      }
    }

    if (domingoFixo && !arr[0]) {
      for (let i = 1; i < 7; i++) {
        if (arr[i]) { arr[i] = false; arr[0] = true; break; }
      }
    }
    return arr;
  }

  function distribuirPosicoes(n, padrao, domingoFixo) {
    if (!Number.isInteger(n) || n < 1) return [];
    const tipo = normalizarPadrao(padrao);
    if (!tipo) return [];

    const base = Math.floor(n / 7);
    const resto = n % 7;
    const counts = new Array(7).fill(base);

    const independentes = (tipo === 'consecutivas') ? [0, 2, 4] : [0, 1, 2];
    const restantes = [0,1,2,3,4,5,6].filter(p => !independentes.includes(p));
    const ordem = domingoFixo
      ? [0, 2, 4, 1, 3, 5, 6]
      : [...independentes, ...restantes];

    for (let i = 0; i < resto; i++) counts[ordem[i % 7]]++;

    const positions = [];
    for (let pos = 0; pos < 7; pos++) {
      for (let i = 0; i < counts[pos]; i++) positions.push(pos);
    }
    return positions;
  }

  // ========================================================
  // GERAÇÃO
  // ========================================================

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

    const funcionarios = params.funcionarios.map((f, i) => ({
      id: f.id !== undefined && f.id !== null ? f.id : `func_${i + 1}`,
      nome: normalizarTexto(f.nome)
    }));

    const datas = listarDatas(inicio, fim);
    const anchorUTC = isoParaUTC(inicio);
    const positions = distribuirPosicoes(funcionarios.length, padrao, domingoFixo);

    const assignments = funcionarios.map((f, idx) => {
      const offPattern = getOffPattern(positions[idx], padrao, domingoFixo);
      return datas.map(dt => {
        const offset = diferencaDias(dataUTC(dt.ano, dt.mes, dt.dia), anchorUTC);
        const ciclo = moduloPositivo(offset, 7);
        return offPattern[ciclo] ? 'F' : 'T';
      });
    });

    const dailyCounts = datas.map((_, i) => {
      let c = 0;
      for (let f = 0; f < assignments.length; f++) {
        if (assignments[f][i] === 'T') c++;
      }
      return c;
    });

    const diasAbaixoMinimo = dailyCounts.filter(c => c < minimo).length;

    const escala = {
      id: 'esc_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
      createdAt: new Date().toISOString(),
      inicio, fim,
      padrao, minimo, domingoFixo,
      funcionarios,
      datas,          // [{iso, ano, mes, dia, dow}]
      positions,
      assignments,    // matriz [func][diaIdx]
      dailyCounts,    // array por diaIdx
      diasAbaixoMinimo,
      atendeMinimo: diasAbaixoMinimo === 0,
      status: 'rascunho'
    };

    return { ok: true, escala, avisos: val.avisos };
  }

  // ========================================================
  // CONSULTAS
  // ========================================================

  function nomeMes(mes) { return MESES[mes - 1] || ''; }
  function diaSemana(ano, mes, dia) { return DIAS_SEMANA[new Date(ano, mes - 1, dia).getDay()]; }
  function diaSemanaLong(ano, mes, dia) { return DIAS_SEMANA_LONG[new Date(ano, mes - 1, dia).getDay()]; }

  return {
    gerar, validarParametros, getOffPattern, distribuirPosicoes,
    listarDatas, nomeMes, diaSemana, diaSemanaLong,
    MESES, DIAS_SEMANA, DIAS_SEMANA_LONG
  };

})();
