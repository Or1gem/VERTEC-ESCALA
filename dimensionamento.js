/* VERTEC ESCALA — Dimensionamento de Funcionários
   Suporta período por data de início e fim + folga fixa domingo */
const Dimensionamento = (function(){

  const MS_DIA = 86400000;

  function isoParaUTC(iso){
    const p = String(iso).split('-').map(Number);
    return Date.UTC(p[0], p[1]-1, p[2]);
  }
  function diferencaDias(a, b){ return Math.round((a - b) / MS_DIA); }

  /* Simula o ciclo 5x2 de 7 dias para N funcionários. */
  function simularCiclo(n, padrao, inicio, domingoFixo){
    if(n < 1) return null;

    const positions = Gerador.distribuirPosicoes(n, padrao, domingoFixo);
    const offByPos = [];
    for(let p = 0; p < 7; p++) offByPos.push(Gerador.getOffPattern(p, padrao, domingoFixo));

    let weekdayOfCycle = null;
    if(inicio){
      const anchorUTC = isoParaUTC(inicio);
      const anchorDow = new Date(anchorUTC).getUTCDay();
      weekdayOfCycle = [];
      for(let d = 0; d < 7; d++) weekdayOfCycle.push((anchorDow + d) % 7);
    }

    const dailyCounts = new Array(7).fill(0);
    for(let d = 0; d < 7; d++){
      let working = 0;
      for(let i = 0; i < n; i++){
        if(!offByPos[positions[i]][d]) working++;
      }
      dailyCounts[d] = working;
    }

    return {
      n, positions, dailyCounts, weekdayOfCycle,
      minWorking: Math.min.apply(null, dailyCounts),
      maxWorking: Math.max.apply(null, dailyCounts)
    };
  }

  function contarDiasFalta(sim, minimo){
    let c = 0;
    for(let d = 0; d < 7; d++) if(sim.dailyCounts[d] < minimo) c++;
    return c;
  }

  function analisar(params){
    const funcionarios = params.funcionarios || [];
    const minimo = Math.max(1, Number(params.minimo) || 1);
    const padrao = params.padrao === 'alternadas' ? 'alternadas' : 'consecutivas';
    const inicio = params.inicio || null;
    const domingoFixo = !!params.domingoFixo;
    const atual = funcionarios.length;

    const teorico = Math.ceil(minimo * 7 / 5);
    const adicionalTeorico = Math.max(0, teorico - atual);

    const simulacaoAtual = atual > 0 ? simularCiclo(atual, padrao, inicio, domingoFixo) : null;
    const atualAtende = !!(simulacaoAtual && simulacaoAtual.minWorking >= minimo);

    let recomendado = null;
    let simulacaoRecomendado = null;

    if(atualAtende){
      recomendado = atual;
      simulacaoRecomendado = simulacaoAtual;
    } else {
      const inicioBusca = Math.max(atual + 1, teorico);
      const limite = Math.max(inicioBusca + 30, 200);
      for(let n = inicioBusca; n <= limite; n++){
        const sim = simularCiclo(n, padrao, inicio, domingoFixo);
        if(sim && sim.minWorking >= minimo){
          recomendado = n;
          simulacaoRecomendado = sim;
          break;
        }
      }
      if(recomendado === null){
        recomendado = teorico;
        simulacaoRecomendado = simularCiclo(teorico, padrao, inicio, domingoFixo);
      }
    }

    const adicionalRecomendado = Math.max(0, recomendado - atual);
    const diasFaltaAtual = simulacaoAtual ? contarDiasFalta(simulacaoAtual, minimo) : 7;
    const diasFaltaRec = simulacaoRecomendado ? contarDiasFalta(simulacaoRecomendado, minimo) : 7;

    const mensagem = construirMensagem({
      atual, minimo, teorico, adicionalTeorico,
      recomendado, adicionalRecomendado,
      simulacaoAtual, simulacaoRecomendado, atualAtende
    });

    return {
      ok: true, atual, minimo, padrao, inicio, domingoFixo,
      teorico, adicionalTeorico,
      simulacaoAtual, atualAtende, diasFaltaAtual,
      recomendado, adicionalRecomendado,
      simulacaoRecomendado, diasFaltaRec,
      mensagem
    };
  }

  function construirMensagem(p){
    const { atual, minimo, teorico, adicionalTeorico,
            recomendado, adicionalRecomendado,
            simulacaoAtual, simulacaoRecomendado, atualAtende } = p;

    if(atual === 0){
      return `Nenhum funcionário cadastrado. Para manter pelo menos ${minimo} funcionário(s) ` +
             `trabalhando por dia em 5x2, a estimativa inicial é de ${teorico} funcionário(s) no total. ` +
             `Após simulação, a recomendação validada é de ${recomendado} funcionário(s).`;
    }
    if(atualAtende && adicionalRecomendado === 0){
      return `Sua empresa possui ${atual} funcionário(s). A distribuição atual atende ao mínimo de ` +
             `${minimo} por dia em todos os dias da semana (pior dia: ` +
             `${simulacaoAtual.minWorking} funcionário(s) trabalhando).`;
    }

    const partes = [];
    partes.push(`Atualmente sua empresa possui ${atual} funcionário(s).`);
    partes.push(`Para manter pelo menos ${minimo} funcionário(s) trabalhando todos os dias:`);
    partes.push(`• Estimativa inicial: ${teorico} funcionário(s) no total (adicionar ${adicionalTeorico}).`);
    partes.push(`• Após validação por simulação: ${recomendado} funcionário(s) no total (adicionar ${adicionalRecomendado}).`);
    if(simulacaoRecomendado && simulacaoRecomendado.minWorking >= minimo){
      partes.push(`A simulação confirmou que ${recomendado} funcionário(s) atendem ao mínimo em todos os dias.`);
    }
    return partes.join(' ');
  }

  return { analisar, simularCiclo, contarDiasFalta };
})();
