/* ==========================================================
   VERTEC ESCALA — Validação
   Prioridades 2 (sequência), 4 (cobertura por faixa) e 8 (mensagens)
   ========================================================== */
const Validacao = (function () {

  const MS_DIA = 86400000;

  function formatarCNPJ(v) {
    v = String(v || '').replace(/\D/g, '').slice(0, 14);
    v = v.replace(/^(\d{2})(\d)/, '$1.$2');
    v = v.replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3');
    v = v.replace(/\.(\d{3})(\d)/, '.$1/$2');
    v = v.replace(/(\d{4})(\d)/, '$1-$2');
    return v;
  }

  function validarCNPJ(cnpj) {
    const c = String(cnpj || '').replace(/\D/g, '');
    if (c.length !== 14) return false;
    if (/^(\d)\1{13}$/.test(c)) return false;

    function calc(base) {
      let peso = base.length - 7;
      let soma = 0;
      for (let i = 0; i < base.length; i++) {
        soma += Number(base[i]) * peso--;
        if (peso < 2) peso = 9;
      }
      const resto = soma % 11;
      return resto < 2 ? 0 : 11 - resto;
    }
    const d1 = calc(c.slice(0, 12));
    const d2 = calc(c.slice(0, 12) + d1);
    return c[12] === String(d1) && c[13] === String(d2);
  }

  function maxMinimoGarantido(n) {
    if (!Number.isInteger(n) || n < 1) return 0;
    return Math.floor(n * 5 / 7);
  }

  /* ---------- Helpers de data ---------- */
  function isoParaUTC(iso) {
    const p = String(iso).split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }
  function dowUTC(utc) { return new Date(utc).getUTCDay(); }
  function isoDeUTC(utc) {
    const d = new Date(utc);
    return d.getUTCFullYear() + '-' +
           String(d.getUTCMonth() + 1).padStart(2, '0') + '-' +
           String(d.getUTCDate()).padStart(2, '0');
  }
  function fmtBR(iso) {
    if (!iso) return '—';
    const p = String(iso).split('-');
    return p[2] + '/' + p[1] + '/' + p[0];
  }

  /* ==========================================================
     PRIORIDADE 2 — Validação da sequência de trabalho
     ========================================================== */
  function validarSequencia(escala) {
    const erros = [];
    const avisos = [];
    if (!escala || !Array.isArray(escala.assignments)) {
      return { erros, avisos };
    }
    const datas = escala.datas || [];
    const funcs = escala.funcionarios || [];

    funcs.forEach((f, fIdx) => {
      const seq = escala.assignments[fIdx] || [];
      let consecutivos = 0;
      let maxConsecutivos = 0;
      let inicioSeq = null;
      let ultimaFolga = -1;

      for (let i = 0; i < seq.length; i++) {
        if (seq[i] === 'T') {
          consecutivos++;
          if (consecutivos === 1) inicioSeq = i;
          if (consecutivos > maxConsecutivos) maxConsecutivos = consecutivos;
          if (consecutivos > 6) {
            erros.push({
              funcionario: f.nome,
              data: datas[i] ? datas[i].iso : null,
              mensagem: `${f.nome} trabalha ${consecutivos} dias consecutivos ` +
                        `(início em ${datas[inicioSeq] ? fmtBR(datas[inicioSeq].iso) : '?'}). ` +
                        `Máximo permitido em 5x2 é 6 dias.`
            });
          }
        } else {
          if (consecutivos > 0 && ultimaFolga >= 0 && i - ultimaFolga < 2) {
            // duas folgas não consecutivas — apenas informativo
          }
          consecutivos = 0;
          ultimaFolga = i;
          inicioSeq = null;
        }
      }

      if (maxConsecutivos > 0 && maxConsecutivos <= 6) {
        // ok
      }
    });

    // Validação da passagem de semana (domingo -> segunda)
    for (let i = 1; i < datas.length; i++) {
      const prev = datas[i - 1];
      const cur = datas[i];
      if (prev && cur && prev.dow === 0 && cur.dow === 1) {
        funcs.forEach((f, fIdx) => {
          const seq = escala.assignments[fIdx] || [];
          if (seq[i - 1] === 'T' && seq[i] === 'T') {
            // verifica se já vem de uma sequência longa
            let c = 0;
            for (let k = i - 1; k >= 0 && seq[k] === 'T'; k--) c++;
            if (c >= 6) {
              avisos.push({
                funcionario: f.nome,
                data: cur.iso,
                mensagem: `${f.nome} atravessa a semana trabalhando ${c} dias ` +
                          `(domingo ${fmtBR(prev.iso)} → segunda ${fmtBR(cur.iso)}).`
              });
            }
          }
        });
      }
    }

    return { erros, avisos };
  }

  /* ==========================================================
     PRIORIDADE 4 — Cobertura por faixa de horário
     ========================================================== */
  function validarCoberturaFaixas(escala, faixas) {
    const erros = [];
    const avisos = [];
    if (!faixas || !faixas.ativa) return { erros, avisos };
    if (!escala || !Array.isArray(escala.dailyCounts)) return { erros, avisos };

    const minimoFaixa = Math.max(1, Number(faixas.minimo) || 1);
    const datas = escala.datas || [];

    // Em 5x2 simples, todos trabalham na mesma faixa (entrada->saída).
    // O almoço é revezado: metade almoça no primeiro horário, metade no segundo.
    // Modelo: se N trabalham no dia, no almoço ficam ceil(N/2) e floor(N/2).
    for (let i = 0; i < escala.dailyCounts.length; i++) {
      const c = escala.dailyCounts[i];
      const dt = datas[i];
      if (c < minimoFaixa) {
        erros.push({
          data: dt ? dt.iso : null,
          horario: `${faixas.entrada}–${faixas.saida}`,
          mensagem: `Falta de funcionários em ${dt ? fmtBR(dt.iso) : '?'} ` +
                    `no horário ${faixas.entrada}–${faixas.saida}: ` +
                    `${c} trabalhando, mínimo ${minimoFaixa}.`
        });
      }
      // Almoço: verifica se metade cobre o mínimo
      const almoco1 = Math.ceil(c / 2);
      const almoco2 = Math.floor(c / 2);
      if (almoco1 < minimoFaixa || almoco2 < minimoFaixa) {
        erros.push({
          data: dt ? dt.iso : null,
          horario: `${faixas.almocoInicio}–${faixas.almocoFim}`,
          mensagem: `Falta de funcionários no almoço de ${dt ? fmtBR(dt.iso) : '?'} ` +
                    `(${faixas.almocoInicio}–${faixas.almocoFim}): ` +
                    `pior turno com ${Math.min(almoco1, almoco2)} trabalhando, mínimo ${minimoFaixa}.`
        });
      }
    }
    return { erros, avisos };
  }

  /* ==========================================================
     PRIORIDADE 8 — Validação completa com mensagens claras
     ========================================================== */
  function validarEscalaCompleta(escala, cfg) {
    const seq = validarSequencia(escala);
    const faixas = validarCoberturaFaixas(escala, cfg && cfg.faixas);
    const erros = [...seq.erros, ...faixas.erros];
    const avisos = [...seq.avisos, ...faixas.avisos];

    // Erros impeditivos: qualquer erro de sequência ou cobertura
    const impeditivos = erros.length;
    return {
      erros,
      avisos,
      impeditivos,
      podeConfirmar: impeditivos === 0,
      resumo: impeditivos === 0
        ? (avisos.length ? `${avisos.length} aviso(s), nenhum erro impeditivo.` : 'Escala válida.')
        : `${impeditivos} erro(s) impeditivo(s). Corrija antes de confirmar.`
    };
  }

  return {
    formatarCNPJ, validarCNPJ, maxMinimoGarantido,
    validarSequencia, validarCoberturaFaixas, validarEscalaCompleta,
    isoParaUTC, dowUTC, isoDeUTC, fmtBR
  };
})();