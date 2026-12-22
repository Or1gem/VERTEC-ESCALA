/* VERTEC ESCALA — Dimensionamento (P5 melhorado)
   Diferencia falta de funcionários vs. má distribuição de folgas.
   Informa dias/horários que provocam contratação e justificativa. */
const Dimensionamento = (function () {

  const MS_DIA = 86400000;
  function isoParaUTC(iso) {
    const p = String(iso).split('-').map(Number);
    return Date.UTC(p[0], p[1] - 1, p[2]);
  }
  function diferencaDias(a, b) { return Math.round((a - b) / MS_DIA); }

  function simularCiclo(n, padrao, inicio, domingoFixo) {
    if (n < 1) return null;
    const positions = Gerador.distribuirPosicoes(n, padrao, domingoFixo);
    const offByPos = [];
    for (let p = 0; p < 7; p++)
      offByPos.push(Gerador.getOffPattern(p, padrao, domingoFixo));

    let weekdayOfCycle = null;
    if (inicio) {
      const anchorUTC = isoParaUTC(inicio);
      const anchorDow = new Date(anchorUTC).getUTCDay();
      weekdayOfCycle = [];
      for (let d = 0; d < 7; d++) weekdayOfCycle.push((anchorDow + d) % 7);
    }

    const dailyCounts = new Array(7).fill(0);
    for (let d = 0; d < 7; d++) {
      let working = 0;
      for (let i = 0; i < n; i++)
        if (!offByPos[positions[i]][d]) working++;
      dailyCounts[d] = working;
    }

    return {
      n, positions, dailyCounts, weekdayOfCycle,
      minWorking: Math.min.apply(null, dailyCounts),
      maxWorking: Math.max.apply(null, dailyCounts)
    };
  }

  function contarDiasFalta(sim, minimo) {
    let c = 0;
    for (let d = 0; d < 7; d++) if (sim.dailyCounts[d] < minimo) c++;
    return c;
  }

  /* P5: identifica dias e horários que provocam necessidade */
  function diagnosticar(sim, minimo) {
    const DOW = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
    const problemas = [];
    for (let d = 0; d < 7; d++) {
      const c = sim.dailyCounts[d];
      if (c < minimo) {
        const label = sim.weekdayOfCycle
          ? DOW[sim.weekdayOfCycle[d]]
          : `Dia ${d + 1} do ciclo`;
        problemas.push({
          dia: label,
          trabalhando: c,
          faltam: minimo - c,
          horario: 'Dia inteiro'
        });
      }
    }
    return problemas;
  }

  function analisar(params) {
    const funcionarios = params.funcionarios || [];
    const minimo = Math.max(1, Number(params.minimo) || 1);
    const padrao = params.padrao === 'alternadas' ? 'alternadas' : 'consecutivas';
    const inicio = params.inicio || null;
    const domingoFixo = !!params.domingoFixo;
    const atual = funcionarios.length;

    const teorico = Math.ceil(minimo * 7 / 5);
    const adicionalTeorico = Math.max(0, teorico - atual);

    const simAtual = atual > 0 ? simularCiclo(atual, padrao, inicio, domingoFixo) : null;
    const atualAtende = !!(simAtual && simAtual.minWorking >= minimo);

    let recomendado = null, simRec = null;
    if (atualAtende) {
      recomendado = atual; simRec = simAtual;
    } else {
      const inicioBusca = Math.max(atual + 1, teorico);
      const limite = Math.max(inicioBusca + 30, 200);
      for (let n = inicioBusca; n <= limite; n++) {
        const sim = simularCiclo(n, padrao, inicio, domingoFixo);
        if (sim && sim.minWorking >= minimo) {
          recomendado = n; simRec = sim; break;
        }
      }
      if (recomendado === null) {
        recomendado = teorico;
        simRec = simularCiclo(teorico, padrao, inicio, domingoFixo);
      }
    }

    const adicionalRecomendado = Math.max(0, recomendado - atual);
    const diasFaltaAtual = simAtual ? contarDiasFalta(simAtual, minimo) : 7;
    const diasFaltaRec = simRec ? contarDiasFalta(simRec, minimo) : 7;

    // P5: diagnóstico detalhado
    const diagnosticoAtual = simAtual ? diagnosticar(simAtual, minimo) : [];
    const diagnosticoRec = simRec ? diagnosticar(simRec, minimo) : [];

    // P5: diferencial falta de funcionários vs. má distribuição
    let causa = 'ok';
    if (atual === 0) causa = 'sem_funcionarios';
    else if (atualAtende) causa = 'ok';
    else if (adicionalRecomendado > 0) {
      // Verifica se é falta de gente ou má distribuição:
      // se todos os dias têm >= mínimo-1 e apenas alguns falham -> má distribuição
      const todosQuase = simAtual.dailyCounts.every(c => c >= minimo - 1);
      causa = todosQuase ? 'ma_distribuicao' : 'falta_funcionarios';
    }

    const mensagem = construirMensagem({
      atual, minimo, teorico, adicionalTeorico,
      recomendado, adicionalRecomendado,
      simAtual, simRec, atualAtende, causa, diagnosticoAtual
    });

    return {
      ok: true, atual, minimo, padrao, inicio, domingoFixo,
      teorico, adicionalTeorico,
      simulacaoAtual: simAtual, atualAtende, diasFaltaAtual, diagnosticoAtual,
      recomendado, adicionalRecomendado, simulacaoRecomendado: simRec,
      diasFaltaRec, diagnosticoRec, causa, mensagem
    };
  }

  function construirMensagem(p) {
    const { atual, minimo, teorico, adicionalTeorico,
            recomendado, adicionalRecomendado,
            simAtual, simRec, atualAtende, causa, diagnosticoAtual } = p;

    if (atual === 0) {
      return `Nenhum funcionário cadastrado. Para manter ${minimo} por dia em 5x2, ` +
             `a estimativa inicial é ${teorico} funcionário(s). ` +
             `Após simulação: ${recomendado} funcionário(s).`;
    }
    if (atualAtende && adicionalRecomendado === 0) {
      return `Sua empresa possui ${atual} funcionário(s). A distribuição atende ao mínimo de ` +
             `${minimo} por dia em todos os dias (pior dia: ${simAtual.minWorking}).`;
    }

    const partes = [];
    partes.push(`Atualmente: ${atual} funcionário(s).`);
    if (causa === 'ma_distribuicao') {
      partes.push(`O problema é de MÁ DISTRIBUIÇÃO de folgas, não de falta de funcionários: ` +
                  `na maioria dos dias há ${minimo - 1} ou mais trabalhando, ` +
                  `mas ${diagnosticoAtual.length} dia(s) ficam abaixo do mínimo.`);
      partes.push(`Ajustar o rodízio (ou alternar folgas fixas) pode resolver sem contratar.`);
    } else {
      partes.push(`Há FALTA DE FUNCIONÁRIOS: ${diagnosticoAtual.length} dia(s) ficam abaixo do mínimo.`);
      partes.push(`• Estimativa inicial: ${teorico} no total (adicionar ${adicionalTeorico}).`);
      partes.push(`• Após simulação: ${recomendado} no total (adicionar ${adicionalRecomendado}).`);
      if (simRec && simRec.minWorking >= minimo) {
        partes.push(`A simulação confirmou que ${recomendado} atendem em todos os dias.`);
      }
    }
    return partes.join(' ');
  }

  return { analisar, simularCiclo, contarDiasFalta, diagnosticar };
})();