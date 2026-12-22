/* VERTEC ESCALA — Aplicação (todas as prioridades) */
(function () {
  'use strict';

  const DIAS = Gerador.DIAS_SEMANA;
  const MESES_CURTO = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

  let escalaAtual = null;
  let dimensionamentoAtual = null;

  function $(id) { return document.getElementById(id); }
  function escapeHtml(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }
  function pad2(n) { return String(n).padStart(2, '0'); }
  function uid(p) { return (p||'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2,8); }
  function fmtDataCurta(dt) { return pad2(dt.dia) + '/' + MESES_CURTO[dt.mes-1]; }
  function fmtDataBR(iso) {
    if (!iso) return '—';
    const p = String(iso).split('-');
    return p.length === 3 ? p[2] + '/' + p[1] + '/' + p[0] : iso;
  }
  function agruparSemanas(datas) {
    const s = [];
    for (let i = 0; i < datas.length; i += 7) s.push(datas.slice(i, i + 7));
    return s;
  }

  /* ==========================================================
     EMPRESA
     ========================================================== */
  function renderEmpresa() {
    const e = Storage.getEmpresa();
    $('empresa-nome').value = e.nome || '';
    $('empresa-cnpj').value = e.cnpj || '';
    $('empresa-msg').textContent = '';
  }
  function bindEmpresa() {
    $('empresa-nome').addEventListener('input', () => {
      const e = Storage.getEmpresa(); e.nome = $('empresa-nome').value;
      Storage.setEmpresa(e);
    });
    $('empresa-cnpj').addEventListener('input', (ev) => {
      const formatted = Validacao.formatarCNPJ(ev.target.value);
      ev.target.value = formatted;
      const e = Storage.getEmpresa(); e.cnpj = formatted;
      Storage.setEmpresa(e);
      const msg = $('empresa-msg');
      if (formatted.length === 18) {
        if (Validacao.validarCNPJ(formatted)) {
          msg.textContent = 'CNPJ válido.'; msg.className = 'msg ok';
        } else {
          msg.textContent = 'CNPJ inválido — verifique os dígitos.'; msg.className = 'msg error';
        }
      } else { msg.textContent = ''; msg.className = 'msg'; }
    });
  }

  /* ==========================================================
     FUNCIONÁRIOS
     ========================================================== */
  function renderFuncionarios() {
    const list = Storage.getFuncionarios();
    const ul = $('func-list');
    if (!list.length) {
      ul.innerHTML = '<li class="hint" style="padding:12px 4px">Nenhum funcionário cadastrado.</li>';
      return;
    }
    ul.innerHTML = list.map((f, i) => `
      <li class="func-item" data-id="${f.id}">
        <input type="text" class="fname" value="${escapeHtml(f.nome)}" maxlength="60" data-idx="${i}">
        <button class="btn-remove" title="Remover" data-id="${f.id}">✕</button>
      </li>`).join('');

    ul.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if (!confirm('Remover este funcionário?')) return;
        Storage.setFuncionarios(Storage.getFuncionarios().filter(x => x.id !== id));
        renderFuncionarios(); atualizarHintConfig();
      });
    });
    ul.querySelectorAll('.fname').forEach(inp => {
      inp.addEventListener('change', () => {
        const list = Storage.getFuncionarios();
        const idx = Number(inp.dataset.idx);
        if (list[idx]) { list[idx].nome = inp.value.trim(); Storage.setFuncionarios(list); }
      });
    });
  }
  function bindFuncionarios() {
    $('btn-add-func').addEventListener('click', adicionarFuncionario);
    $('func-nome').addEventListener('keydown', ev => {
      if (ev.key === 'Enter') { ev.preventDefault(); adicionarFuncionario(); }
    });
  }
  function adicionarFuncionario() {
    const inp = $('func-nome'); const nome = inp.value.trim(); const msg = $('func-msg');
    if (!nome) { msg.textContent = 'Digite um nome.'; msg.className = 'msg error'; return; }
    const list = Storage.getFuncionarios();
    if (list.some(f => f.nome.toLowerCase() === nome.toLowerCase())) {
      msg.textContent = 'Já existe.'; msg.className = 'msg error'; return;
    }
    list.push({ id: uid('f'), nome });
    Storage.setFuncionarios(list);
    inp.value = ''; msg.textContent = ''; msg.className = 'msg';
    renderFuncionarios(); atualizarHintConfig();
  }

  /* ==========================================================
     CONFIGURAÇÃO
     ========================================================== */
  function renderConfig() {
    const cfg = Storage.getConfig();
    if (cfg.inicio) $('cfg-inicio').value = cfg.inicio;
    if (cfg.fim) $('cfg-fim').value = cfg.fim;
    $('cfg-padrao').value = cfg.padrao || 'consecutivas';
    $('cfg-minimo').value = cfg.minimo || 1;
    $('cfg-modo-folga').value = cfg.modoFolga || 'rodizio';
    $('cfg-domingo-fixo').value = cfg.domingoFixo ? 'sim' : 'nao';
    $('cfg-continuar').value = cfg.continuar ? 'sim' : 'nao';
    const f = cfg.faixas || {};
    $('cfg-hora-entrada').value = f.entrada || '08:00';
    $('cfg-hora-saida').value = f.saida || '18:00';
    $('cfg-almoco-inicio').value = f.almocoInicio || '12:00';
    $('cfg-almoco-fim').value = f.almocoFim || '13:00';
    $('cfg-minimo-faixa').value = f.minimo || 1;
    atualizarHintConfig();
  }
  function salvarConfig() {
    const cfg = {
      inicio: $('cfg-inicio').value,
      fim: $('cfg-fim').value,
      padrao: $('cfg-padrao').value,
      minimo: Number($('cfg-minimo').value) || 1,
      modoFolga: $('cfg-modo-folga').value,
      domingoFixo: $('cfg-domingo-fixo').value === 'sim',
      continuar: $('cfg-continuar').value === 'sim',
      faixas: {
        ativa: true,
        entrada: $('cfg-hora-entrada').value,
        saida: $('cfg-hora-saida').value,
        almocoInicio: $('cfg-almoco-inicio').value,
        almocoFim: $('cfg-almoco-fim').value,
        minimo: Number($('cfg-minimo-faixa').value) || 1
      }
    };
    Storage.setConfig(cfg);
    atualizarHintConfig();
    return cfg;
  }
  function bindConfig() {
    ['cfg-inicio','cfg-fim','cfg-padrao','cfg-minimo','cfg-modo-folga',
     'cfg-domingo-fixo','cfg-continuar','cfg-hora-entrada','cfg-hora-saida',
     'cfg-almoco-inicio','cfg-almoco-fim','cfg-minimo-faixa'].forEach(id => {
      const el = $(id); if (!el) return;
      el.addEventListener('change', salvarConfig);
    });
  }
  function atualizarHintConfig() {
    const n = Storage.getFuncionarios().length;
    const hint = $('config-hint');
    if (!hint) return;
    if (!n) { hint.textContent = 'Cadastre funcionários.'; return; }
    const maxMin = Validacao.maxMinimoGarantido(n);
    hint.textContent = `Com ${n} funcionário(s) em 5x2, o máximo garantido todos os dias é ${maxMin}.`;
  }

  /* ==========================================================
     GERAR ESCALA (P1, P3)
     ========================================================== */
  function gerarEscala() {
    const cfg = salvarConfig();
    const funcionarios = Storage.getFuncionarios();
    const msgCfg = $('config-msg');
    msgCfg.textContent = ''; msgCfg.className = 'msg';

    const val = Gerador.validarParametros({
      inicio: cfg.inicio, fim: cfg.fim,
      padrao: cfg.padrao, minimo: cfg.minimo,
      funcionarios
    });
    if (!val.valido) {
      msgCfg.textContent = val.erros.join(' ');
      msgCfg.className = 'msg error'; return;
    }

    let continuidade = null;
    if (cfg.continuar) {
      const ant = Storage.getUltimaConfirmadaAntes(cfg.inicio);
      if (ant) {
        continuidade = Gerador.extrairContinuidade(ant, funcionarios);
        msgCfg.textContent = 'Continuidade aplicada a partir da escala confirmada anterior.';
        msgCfg.className = 'msg ok';
      }
    }

    const res = Gerador.gerar({
      inicio: cfg.inicio, fim: cfg.fim,
      padrao: cfg.padrao, minimo: cfg.minimo,
      domingoFixo: cfg.domingoFixo,
      modoFolga: cfg.modoFolga,
      continuidade,
      funcionarios
    });
    if (!res.ok) {
      msgCfg.textContent = res.erro; msgCfg.className = 'msg error'; return;
    }

    escalaAtual = res.escala;
    Storage.addEscala(escalaAtual);
    Storage.setCurrentId(escalaAtual.id);

    renderEscala();
    renderHistorico();
  }

  /* ==========================================================
     RENDER ESCALA (P6)
     ========================================================== */
  function renderEscala() {
    if (!escalaAtual) {
      $('sec-escala').hidden = true;
      $('btn-excel').disabled = true;
      $('btn-pdf').disabled = true;
      return;
    }
    $('sec-escala').hidden = false;
    $('btn-excel').disabled = false;
    $('btn-pdf').disabled = false;
    $('btn-print-escala').disabled = false;
    $('btn-print-completo').disabled = false;

    const emp = Storage.getEmpresa();
    const info = $('escala-info');
    info.innerHTML =
      `<strong>${escapeHtml(emp.nome || 'Empresa')}</strong> — ` +
      `Período: <strong>${fmtDataBR(escalaAtual.inicio)} a ${fmtDataBR(escalaAtual.fim)}</strong> — ` +
      `Padrão: <strong>${escalaAtual.padrao}</strong> — ` +
      `Modo: <strong>${escalaAtual.modoFolga === 'fixo' ? 'Folgas fixas' : 'Rodízio'}</strong>` +
      (escalaAtual.domingoFixo ? ' — <strong>Folga fixa domingo</strong>' : '') +
      ` — Mínimo: <strong>${escalaAtual.minimo}</strong> — ` +
      `Status: <strong>${escalaAtual.status === 'confirmada' ? 'Confirmada' : 'Rascunho'}</strong>` +
      (escalaAtual.atendeMinimo
        ? ' — <strong>Cobertura OK</strong>'
        : ` — <strong>${escalaAtual.diasAbaixoMinimo} dia(s) abaixo do mínimo</strong>`);

    $('escala-tabela').innerHTML = renderEscalaTable(escalaAtual);

    // P2/P8: validação detalhada
    const cfg = Storage.getConfig();
    const val = Validacao.validarEscalaCompleta(escalaAtual, cfg);
    renderValidacaoEscala(val);

    const tabela = $('escala-tabela');
    tabela.removeEventListener('click', onCellClick);
    tabela.addEventListener('click', onCellClick);

    $('btn-confirmar').disabled = !val.podeConfirmar || escalaAtual.status === 'confirmada';
    $('btn-confirmar').title = val.podeConfirmar ? '' : 'Corrija os erros impeditivos antes de confirmar.';
  }

  function renderEscalaTable(escala) {
    const semanas = agruparSemanas(escala.datas);
    let html = '';

    // P6: totais por funcionário
    const totais = escala.funcionarios.map((f, fIdx) => {
      let trab = 0, folgas = 0, domingosTrab = 0;
      for (let i = 0; i < escala.datas.length; i++) {
        if (escala.assignments[fIdx][i] === 'T') {
          trab++;
          if (escala.datas[i].dow === 0) domingosTrab++;
        } else folgas++;
      }
      return { trab, folgas, domingosTrab };
    });

    semanas.forEach((semana, sIdx) => {
      const primeira = semana[0], ultima = semana[semana.length - 1];
      const titulo = `Semana ${sIdx + 1} — ${fmtDataBR(primeira.iso)} a ${fmtDataBR(ultima.iso)}`;
      html += `<div class="week-block">`;
      html += `<div class="week-title">${titulo}</div>`;
      html += `<div class="table-wrap"><table class="escala-table">`;
      html += `<thead><tr><th class="col-nome">NOME</th>`;
      semana.forEach(dt => {
        const cls = (dt.dow === 0 || dt.dow === 6) ? 'fim-semana' : '';
        html += `<th class="${cls}">${DIAS[dt.dow]}<br><small>${fmtDataCurta(dt)}</small></th>`;
      });
      html += `</tr></thead><tbody>`;

      escala.funcionarios.forEach((f, fIdx) => {
        html += `<tr><td class="col-nome">${escapeHtml(f.nome)}</td>`;
        semana.forEach(dt => {
          const globalIdx = escala.datas.findIndex(x => x.iso === dt.iso);
          const val = escala.assignments[fIdx][globalIdx];
          const dowCls = (dt.dow === 0 || dt.dow === 6) ? 'fim-semana-cell' : '';
          html += `<td class="cell ${val === 'T' ? 't' : 'f'} ${dowCls}" data-emp="${fIdx}" data-idx="${globalIdx}">${val}</td>`;
        });
        html += `</tr>`;
      });

      html += `<tr class="count-row"><td class="col-nome">TRABALHANDO</td>`;
      semana.forEach(dt => {
        const globalIdx = escala.datas.findIndex(x => x.iso === dt.iso);
        const c = escala.dailyCounts[globalIdx];
        html += `<td class="count ${c < escala.minimo ? 'alerta' : ''}" data-count-idx="${globalIdx}">${c}</td>`;
      });
      html += `</tr></tbody></table></div></div>`;
    });

    // P6: tabela de totais
    html += `<div class="totais-table-wrap"><table class="escala-table totais-table">`;
    html += `<thead><tr><th>Funcionário</th><th>Dias trabalhados</th><th>Folgas</th><th>Domingos trabalhados</th></tr></thead><tbody>`;
    escala.funcionarios.forEach((f, fIdx) => {
      const t = totais[fIdx];
      html += `<tr><td class="col-nome">${escapeHtml(f.nome)}</td>` +
              `<td>${t.trab}</td><td>${t.folgas}</td><td>${t.domingosTrab}</td></tr>`;
    });
    html += `</tbody></table></div>`;

    return html;
  }

  function renderValidacaoEscala(val) {
    const box = $('escala-validacao');
    if (!box) return;
    let html = '';
    if (val.erros.length) {
      html += `<div class="msg error"><strong>Erros impeditivos (${val.erros.length}):</strong><ul class="val-list">`;
      val.erros.forEach(e => {
        html += `<li>${escapeHtml(e.mensagem || '')}` +
                (e.funcionario ? ` <span class="val-func">(${escapeHtml(e.funcionario)})</span>` : '') +
                (e.data ? ` <span class="val-data">${fmtDataBR(e.data)}</span>` : '') +
                `</li>`;
      });
      html += `</ul></div>`;
    }
    if (val.avisos.length) {
      html += `<div class="msg warn"><strong>Avisos (${val.avisos.length}):</strong><ul class="val-list">`;
      val.avisos.forEach(a => {
        html += `<li>${escapeHtml(a.mensagem || '')}` +
                (a.funcionario ? ` <span class="val-func">(${escapeHtml(a.funcionario)})</span>` : '') +
                (a.data ? ` <span class="val-data">${fmtDataBR(a.data)}</span>` : '') +
                `</li>`;
      });
      html += `</ul></div>`;
    }
    if (!val.erros.length && !val.avisos.length) {
      html = '<div class="msg ok">✓ Escala válida.</div>';
    }
    box.innerHTML = html;
  }

  function onCellClick(ev) {
    const cell = ev.target.closest('.cell');
    if (!cell || !escalaAtual) return;
    const fIdx = Number(cell.dataset.emp);
    const idx = Number(cell.dataset.idx);

    const atual = escalaAtual.assignments[fIdx][idx];
    const novo = atual === 'T' ? 'F' : 'T';
    escalaAtual.assignments[fIdx][idx] = novo;

    let c = 0;
    for (let i = 0; i < escalaAtual.funcionarios.length; i++)
      if (escalaAtual.assignments[i][idx] === 'T') c++;
    escalaAtual.dailyCounts[idx] = c;

    escalaAtual.diasAbaixoMinimo = escalaAtual.dailyCounts.filter(x => x < escalaAtual.minimo).length;
    escalaAtual.atendeMinimo = escalaAtual.diasAbaixoMinimo === 0;

    // P6: revalidação automática
    const cfg = Storage.getConfig();
    const val = Validacao.validarEscalaCompleta(escalaAtual, cfg);
    renderValidacaoEscala(val);
    $('btn-confirmar').disabled = !val.podeConfirmar || escalaAtual.status === 'confirmada';

    // re-renderiza tabela completa para atualizar totais
    $('escala-tabela').innerHTML = renderEscalaTable(escalaAtual);
    const tabela = $('escala-tabela');
    tabela.removeEventListener('click', onCellClick);
    tabela.addEventListener('click', onCellClick);

    Storage.updateEscala(escalaAtual);
  }

  /* ==========================================================
     CONFIRMAR / DESCARTAR (P8)
     ========================================================== */
  function confirmarEscala() {
    if (!escalaAtual) return;
    const cfg = Storage.getConfig();
    const val = Validacao.validarEscalaCompleta(escalaAtual, cfg);
    if (!val.podeConfirmar) {
      $('escala-msg').textContent = 'Não é possível confirmar: existem erros impeditivos.';
      $('escala-msg').className = 'msg error';
      return;
    }
    escalaAtual.status = 'confirmada';
    Storage.updateEscala(escalaAtual);
    renderEscala(); renderHistorico();
    $('escala-msg').textContent = 'Escala confirmada e salva no histórico.';
    $('escala-msg').className = 'msg ok';
  }
  function descartarEscala() {
    if (!escalaAtual) return;
    if (!confirm('Descartar a escala atual? Ela continuará no histórico como rascunho.')) return;
    escalaAtual = null; Storage.setCurrentId(null);
    $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
    renderEscala();
  }

  /* ==========================================================
     HISTÓRICO (P7)
     ========================================================== */
  function renderHistorico() {
    const arr = Storage.getEscalas();
    const box = $('historico-list');
    if (!arr.length) {
      box.innerHTML = '<div class="hint">Nenhuma escala gerada ainda.</div>';
      return;
    }
    const audit = Storage.auditarEscalas();
    let html = '';
    if (audit.semFim.length) {
      html += `<div class="msg warn">⚠ ${audit.semFim.length} escala(s) sem data final.</div>`;
    }
    if (audit.sobrepostas.length) {
      html += `<div class="msg warn">⚠ ${audit.sobrepostas.length} par(es) de escalas sobrepostas.</div>`;
    }
    html += arr.map(e => {
      const d = new Date(e.createdAt);
      const sub = `Gerada em ${d.toLocaleString('pt-BR')} — ${e.funcionarios.length} func. — ` +
                  `padrão ${e.padrao} — modo ${e.modoFolga || 'rodizio'}`;
      const semFim = !e.fim ? '<span class="hi-warn">sem data fim</span>' : '';
      return `
        <div class="hist-item" data-id="${e.id}">
          <div class="hi-main">
            <div class="hi-title">${fmtDataBR(e.inicio)} a ${fmtDataBR(e.fim)} ${semFim}</div>
            <div class="hi-sub">${sub}</div>
          </div>
          <span class="hi-status ${e.status}">${e.status}</span>
          <button class="btn-load">Abrir</button>
          <button class="btn-del btn-danger">Excluir</button>
        </div>`;
    }).join('');
    box.innerHTML = html;

    box.querySelectorAll('.btn-load').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('.hist-item').dataset.id;
        const esc = Storage.getEscalas().find(e => e.id === id);
        if (esc) {
          escalaAtual = esc; Storage.setCurrentId(esc.id);
          $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
          renderEscala();
          document.getElementById('sec-escala').scrollIntoView({ behavior: 'smooth' });
        }
      });
    });
    box.querySelectorAll('.btn-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('.hist-item').dataset.id;
        if (!confirm('Excluir esta escala do histórico? Esta ação não pode ser desfeita.')) return;
        Storage.removeEscala(id);
        if (escalaAtual && escalaAtual.id === id) {
          escalaAtual = null; Storage.setCurrentId(null); renderEscala();
        }
        renderHistorico();
      });
    });
  }

  /* ==========================================================
     DIMENSIONAMENTO (P5)
     ========================================================== */
  function bindDimensionamento() {
    const btn = $('btn-dimensionar');
    if (btn) btn.addEventListener('click', executarDimensionamento);
  }
  function executarDimensionamento() {
    const cfg = salvarConfig();
    const funcionarios = Storage.getFuncionarios();
    const msg = $('dimensionamento-msg');
    const box = $('dimensionamento-resultado');
    msg.textContent = ''; msg.className = 'msg'; box.innerHTML = '';

    if (!funcionarios.length) {
      msg.textContent = 'Cadastre pelo menos um funcionário.';
      msg.className = 'msg error'; return;
    }
    const res = Dimensionamento.analisar({
      funcionarios, minimo: cfg.minimo, padrao: cfg.padrao,
      inicio: cfg.inicio, domingoFixo: cfg.domingoFixo
    });
    dimensionamentoAtual = res;
    renderDimensionamentoResultado(res);
  }
  function renderDimensionamentoResultado(r) {
    const box = $('dimensionamento-resultado');
    let msgClass = 'dim-message';
    if (r.causa === 'ok') msgClass += ' ok';
    else if (r.causa === 'ma_distribuicao') msgClass += ' warn';
    else msgClass += ' err';

    let html = `<div class="${msgClass}">${escapeHtml(r.mensagem)}</div>`;
    html += `<div class="dim-summary">`;
    html += `<div class="dim-stat"><div class="label">Equipe atual</div><div class="value">${r.atual}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Mínimo/dia</div><div class="value">${r.minimo}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Conta rápida</div><div class="value">${r.teorico}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Equipe recomendada</div><div class="value ${r.adicionalRecomendado === 0 ? 'ok' : 'warn'}">${r.recomendado}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Precisa contratar</div><div class="value ${r.adicionalRecomendado === 0 ? 'ok' : 'warn'}">${r.adicionalRecomendado}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Causa</div><div class="value" style="font-size:.9rem">${r.causa === 'ok' ? 'OK' : r.causa === 'ma_distribuicao' ? 'Má distribuição' : 'Falta de gente'}</div></div>`;
    html += `</div>`;

    if (r.simulacaoAtual) {
      html += `<div class="dim-section-title">Simulação com equipe atual (${r.atual})</div>`;
      html += renderSimTable(r.simulacaoAtual, r.minimo);
      html += `<div class="hint">Dias com falta: <strong>${r.diasFaltaAtual}</strong> de 7.</div>`;
      if (r.diagnosticoAtual && r.diagnosticoAtual.length) {
        html += `<div class="dim-section-title">Dias/horários que provocam falta</div><ul class="val-list">`;
        r.diagnosticoAtual.forEach(d => {
          html += `<li><strong>${d.dia}</strong> (${d.horario}): ${d.trabalhando} trabalhando, faltam ${d.faltam}.</li>`;
        });
        html += `</ul>`;
      }
    }
    if (r.adicionalRecomendado > 0 && r.simulacaoRecomendado) {
      html += `<div class="dim-section-title">Simulação com equipe recomendada (${r.recomendado})</div>`;
      html += renderSimTable(r.simulacaoRecomendado, r.minimo);
      html += `<div class="hint">Dias com falta: <strong>${r.diasFaltaRec}</strong> de 7.</div>`;
      html += `<div class="dim-actions"><button id="btn-aplicar-dim" class="btn-success">➕ Aplicar recomendação</button></div>`;
    }
    box.innerHTML = html;
    const btnAplicar = $('btn-aplicar-dim');
    if (btnAplicar) btnAplicar.addEventListener('click', aplicarRecomendacao);
  }
  function renderSimTable(sim, minimo) {
    const DOW = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
    let html = `<table class="dim-table"><thead><tr><th>Dia</th><th>Trabalhando</th><th>Mínimo</th><th>Situação</th></tr></thead><tbody>`;
    for (let d = 0; d < 7; d++) {
      const c = sim.dailyCounts[d], ok = c >= minimo;
      const label = sim.weekdayOfCycle ? DOW[sim.weekdayOfCycle[d]] : `Dia ${d + 1}`;
      html += `<tr><td class="dia">${label}</td><td class="num">${c}</td><td class="num">${minimo}</td>` +
              `<td class="sit ${ok ? 'ok' : 'falta'}">${ok ? '✓' : '✗'}</td></tr>`;
    }
    html += `</tbody></table>`;
    return html;
  }
  function aplicarRecomendacao() {
    if (!dimensionamentoAtual || dimensionamentoAtual.adicionalRecomendado <= 0) return;
    const qtd = dimensionamentoAtual.adicionalRecomendado;
    if (!confirm(`Adicionar ${qtd} funcionário(s) simulado(s) ao cadastro real?`)) return;
    const list = Storage.getFuncionarios();
    for (let i = 1; i <= qtd; i++) {
      const num = String(i).padStart(2, '0');
      list.push({ id: uid('f'), nome: `Novo funcionário ${num}` });
    }
    Storage.setFuncionarios(list);
    renderFuncionarios(); atualizarHintConfig();
    $('dimensionamento-resultado').innerHTML = '';
    $('dimensionamento-msg').textContent = `${qtd} funcionário(s) adicionado(s). Edite os nomes.`;
    $('dimensionamento-msg').className = 'msg ok';
    dimensionamentoAtual = null;
  }

  /* ==========================================================
     AJUDA
     ========================================================== */
  let helpPopover = null, helpOwner = null;
  function toggleHelpPopover(btn) {
    if (helpOwner === btn && helpPopover) { closeHelpPopover(); return; }
    closeHelpPopover();
    let text = btn.dataset.helpText || '';
    if (btn.dataset.help) {
      const el = document.getElementById(btn.dataset.help);
      if (el) text = (el.textContent || '').trim();
    }
    if (!text) return;
    const pop = document.createElement('div');
    pop.className = 'help-popover'; pop.textContent = text;
    document.body.appendChild(pop);
    const rect = btn.getBoundingClientRect(), popRect = pop.getBoundingClientRect();
    let top = rect.bottom + 8, left = rect.left;
    if (left + popRect.width > window.innerWidth - 12) left = window.innerWidth - popRect.width - 12;
    if (left < 12) left = 12;
    if (top + popRect.height > window.innerHeight - 12) {
      top = rect.top - popRect.height - 8;
      if (top < 12) top = 12;
    }
    pop.style.top = Math.round(top) + 'px'; pop.style.left = Math.round(left) + 'px';
    helpPopover = pop; helpOwner = btn;
  }
  function closeHelpPopover() {
    if (helpPopover) helpPopover.remove();
    helpPopover = null; helpOwner = null;
  }
  function bindHelpButtons() {
    document.addEventListener('click', ev => {
      const btn = ev.target.closest('.help-btn');
      if (btn) { ev.preventDefault(); ev.stopPropagation(); toggleHelpPopover(btn); return; }
      if (helpPopover && !ev.target.closest('.help-popover')) closeHelpPopover();
    });
    document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && helpPopover) closeHelpPopover(); });
    window.addEventListener('resize', closeHelpPopover);
    window.addEventListener('scroll', closeHelpPopover, true);
  }

  /* ==========================================================
     IMPRESSÃO / DOCUMENTOS (P9)
     ========================================================== */
  function buildPrintHTML(escala, opts) {
    opts = opts || {};
    const incluirAssin = opts.assinaturas !== false;
    const incluirCabec = opts.cabecalho !== false;
    const modo = opts.classe || 'print';
    const p = modo === 'preview' ? 'pv-' : 'print-';
    const emp = Storage.getEmpresa();
    const datas = escala.datas;
    const semanas = agruparSemanas(datas);
    const tableClass = modo === 'preview' ? 'pv-table' : 'print-table';

    // totais
    const totais = escala.funcionarios.map((f, fIdx) => {
      let trab = 0, folgas = 0, domTrab = 0;
      for (let i = 0; i < datas.length; i++) {
        if (escala.assignments[fIdx][i] === 'T') { trab++; if (datas[i].dow === 0) domTrab++; }
        else folgas++;
      }
      return { trab, folgas, domTrab };
    });

    let html = '';
    if (incluirCabec) {
      html += `<div class="${p}header">
        <div class="ph-company"><h1>${escapeHtml(emp.nome || 'Empresa')}</h1>
        <p>CNPJ: ${escapeHtml(emp.cnpj || '—')}</p></div>
        <div class="ph-title"><h2>QUADRO DE ESCALA</h2>
        <p>Período: ${fmtDataBR(escala.inicio)} a ${fmtDataBR(escala.fim)} — REGIME 5x2</p></div>
      </div>`;
    }

    // Tabela principal (com repetição de cabeçalho por semana para não cortar)
    html += `<table class="${tableClass}"><thead>`;
    html += `<tr><th rowspan="2" class="pn">NOME</th>`;
    semanas.forEach((sem, i) => {
      html += `<th colspan="${sem.length}" class="pw">Semana ${i + 1}</th>`;
    });
    html += `</tr><tr>`;
    datas.forEach(dt => {
      const cls = (dt.dow === 0 || dt.dow === 6) ? ' fim-semana' : '';
      html += `<th class="pd${cls}">${pad2(dt.dia)}/${pad2(dt.mes)}<br><small>${DIAS[dt.dow]}</small></th>`;
    });
    html += `</tr></thead><tbody>`;

    escala.funcionarios.forEach((f, fIdx) => {
      html += `<tr><td class="pn">${escapeHtml(f.nome)}</td>`;
      for (let i = 0; i < datas.length; i++) {
        const val = escala.assignments[fIdx][i];
        const fim = (datas[i].dow === 0 || datas[i].dow === 6) ? ' fim-semana-cell' : '';
        html += `<td class="pc ${val === 'T' ? 't' : 'f'}${fim}">${val}</td>`;
      }
      html += `</tr>`;
    });

    html += `<tr class="count-row"><td class="pn">TRABALHANDO</td>`;
    for (let i = 0; i < datas.length; i++) {
      const c = escala.dailyCounts[i];
      html += `<td class="pc count ${c < escala.minimo ? 'alerta' : ''}">${c}</td>`;
    }
    html += `</tr></tbody></table>`;

    // P9: tabela de totais
    html += `<table class="${tableClass} totais-print" style="margin-top:8px">`;
    html += `<thead><tr><th class="pn">TOTAIS</th><th>Trabalhados</th><th>Folgas</th><th>Domingos trab.</th></tr></thead><tbody>`;
    escala.funcionarios.forEach((f, fIdx) => {
      const t = totais[fIdx];
      html += `<tr><td class="pn">${escapeHtml(f.nome)}</td><td>${t.trab}</td><td>${t.folgas}</td><td>${t.domTrab}</td></tr>`;
    });
    html += `</tbody></table>`;

    html += `<div class="${p}legend"><strong>Legenda:</strong> T = Trabalho &nbsp;|&nbsp; F = Folga &nbsp;|&nbsp; Fins de semana destacados.</div>`;

    if (incluirAssin) {
      html += `<div class="${p}declaration"><p><strong>DECLARAÇÃO DE CIÊNCIA</strong></p>
        <p>Declaro ter ciência da escala de trabalho acima.</p></div>`;
      html += `<div class="${p}signatures">`;
      escala.funcionarios.forEach(f => {
        html += `<div class="${modo === 'preview' ? 'pv-sig-item' : 'sig-item'}">
          <div class="${modo === 'preview' ? 'pv-sig-line' : 'sig-line'}"></div>
          <div class="${modo === 'preview' ? 'pv-sig-name' : 'sig-name'}">${escapeHtml(f.nome)}</div>
        </div>`;
      });
      html += `</div>`;
    }
    html += `<div class="${p}footer">Gerado em ${new Date().toLocaleString('pt-BR')}</div>`;
    return html;
  }

  let printPendente = null;
  function abrirPreview(opts) {
    if (!escalaAtual) { alert('Gere ou abra uma escala antes.'); return; }
    printPendente = { escala: escalaAtual, opts };
    const html = buildPrintHTML(escalaAtual, Object.assign({}, opts, { classe: 'preview' }));
    $('print-preview').innerHTML = html;
    if (opts && opts.pdf) {
      const note = document.createElement('div');
      note.className = 'preview-note';
      note.textContent = 'Para salvar em PDF, clique em "Imprimir agora" e escolha "Salvar como PDF".';
      $('print-preview').insertBefore(note, $('print-preview').firstChild);
      $('modal-title').textContent = 'EXPORTAR PDF';
    } else $('modal-title').textContent = 'PRÉ-VISUALIZAÇÃO';
    $('print-modal').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function fecharPreview() {
    $('print-modal').hidden = true;
    document.body.style.overflow = '';
    printPendente = null;
  }
  function confirmarImpressao() {
    if (!printPendente) return;
    const { escala, opts } = printPendente;
    const area = $('print-area');
    area.innerHTML = buildPrintHTML(escala, opts);
    area.offsetHeight;
    fecharPreview();
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  }
  function imprimirEscala() { abrirPreview({ assinaturas: false, cabecalho: true }); }
  function imprimirCompleto() { abrirPreview({ assinaturas: true, cabecalho: true }); }

  /* ==========================================================
     EXCEL (P9)
     ========================================================== */
  function exportarExcel() {
    if (!escalaAtual) { alert('Gere ou abra uma escala antes.'); return; }
    const emp = Storage.getEmpresa();
    const datas = escalaAtual.datas;
    const N = datas.length;

    let html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel">' +
               '<head><meta charset="UTF-8"><style>' +
               'table{border-collapse:collapse}' +
               'td,th{border:1px solid #999;font-family:Arial;font-size:10pt;text-align:center;padding:2px}' +
               '.l{text-align:left}.t{background:#dcfce7;color:#166534;font-weight:bold}' +
               '.f{background:#fee2e2;color:#991b1b;font-weight:bold}' +
               '.cnt{background:#f3f4f6;font-weight:bold}' +
               '.alerta{background:#fecaca;color:#991b1b;font-weight:bold}' +
               '.fim{background:#e0e7ff}' +
               '</style></head><body>';

    html += '<table>';
    html += `<tr><td class="l" colspan="${N + 1}"><b>${escapeHtml(emp.nome || 'Empresa')}</b></td></tr>`;
    html += `<tr><td class="l" colspan="${N + 1}">CNPJ: ${escapeHtml(emp.cnpj || '—')}</td></tr>`;
    html += `<tr><td class="l" colspan="${N + 1}"><b>ESCALA — ${fmtDataBR(escalaAtual.inicio)} a ${fmtDataBR(escalaAtual.fim)} — 5x2</b></td></tr>`;
    html += '<tr><td></td></tr>';
    html += '<tr><th class="l">NOME</th>';
    datas.forEach(dt => html += `<th>${pad2(dt.dia)}/${pad2(dt.mes)}</th>`);
    html += '</tr><tr><th class="l">DIA</th>';
    datas.forEach(dt => {
      const fim = (dt.dow === 0 || dt.dow === 6) ? ' fim' : '';
      html += `<th class="${fim}">${DIAS[dt.dow]}</th>`;
    });
    html += '</tr>';
    escalaAtual.funcionarios.forEach((f, fIdx) => {
      html += `<tr><td class="l">${escapeHtml(f.nome)}</td>`;
      for (let i = 0; i < N; i++) {
        const v = escalaAtual.assignments[fIdx][i];
        const fim = (datas[i].dow === 0 || datas[i].dow === 6) ? ' fim' : '';
        html += `<td class="${v === 'T' ? 't' : 'f'}${fim}">${v}</td>`;
      }
      html += '</tr>';
    });
    html += '<tr><td class="l cnt">TRABALHANDO</td>';
    for (let i = 0; i < N; i++) {
      const c = escalaAtual.dailyCounts[i];
      html += `<td class="cnt${c < escalaAtual.minimo ? ' alerta' : ''}">${c}</td>`;
    }
    html += '</tr></table>';

    // totais
    html += '<br><table><tr><th class="l">TOTAIS</th><th>Trabalhados</th><th>Folgas</th><th>Domingos trab.</th></tr>';
    escalaAtual.funcionarios.forEach((f, fIdx) => {
      let trab = 0, folgas = 0, dom = 0;
      for (let i = 0; i < N; i++) {
        if (escalaAtual.assignments[fIdx][i] === 'T') { trab++; if (datas[i].dow === 0) dom++; }
        else folgas++;
      }
      html += `<tr><td class="l">${escapeHtml(f.nome)}</td><td>${trab}</td><td>${folgas}</td><td>${dom}</td></tr>`;
    });
    html += '</table>';
    html += '<p><b>Legenda:</b> T = Trabalho | F = Folga</p>';
    html += '</body></html>';

    baixarArquivo('\uFEFF' + html, `escala-${escalaAtual.inicio}_a_${escalaAtual.fim}.xls`,
      'application/vnd.ms-excel;charset=utf-8');
  }

  /* ==========================================================
     PDF
     ========================================================== */
  function exportarPDF() {
    if (!escalaAtual) { alert('Gere ou abra uma escala antes.'); return; }
    abrirPreview({ assinaturas: true, cabecalho: true, pdf: true });
  }

  /* ==========================================================
     BACKUP (P10)
     ========================================================== */
  function exportarJSON() {
    const backup = Storage.exportBackup();
    const json = JSON.stringify(backup, null, 2);
    baixarArquivo(json, `vertec-escala-backup-${Date.now()}.json`, 'application/json');
  }
  function importarJSON(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        const v = Storage.validarBackup(data);
        if (!v.valido) { alert('Backup inválido:\n' + v.erros.join('\n')); return; }
        if (!confirm('Importar backup? Os dados atuais serão SUBSTITUÍDOS.')) return;
        if (!confirm('Tem CERTEZA? Esta ação substitui empresa, funcionários, configuração e histórico.')) return;
        Storage.importBackup(data);
        alert('Backup importado com sucesso.');
        bootUI();
      } catch (err) {
        alert('Não foi possível importar: ' + err.message);
      }
    };
    reader.readAsText(file);
  }
  function baixarArquivo(conteudo, nome, mime) {
    const blob = new Blob([conteudo], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a); a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
  }

  /* ==========================================================
     RESET (P10 — confirmação reforçada)
     ========================================================== */
  function limparDOMCompleto() {
    $('empresa-nome').value = ''; $('empresa-cnpj').value = '';
    $('empresa-msg').textContent = ''; $('empresa-msg').className = 'msg';
    $('func-nome').value = ''; $('func-msg').textContent = ''; $('func-msg').className = 'msg';
    $('func-list').innerHTML = '';
    $('config-msg').textContent = ''; $('config-msg').className = 'msg';
    $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
    $('escala-info').innerHTML = ''; $('escala-tabela').innerHTML = '';
    $('dimensionamento-msg').textContent = ''; $('dimensionamento-msg').className = 'msg';
    $('dimensionamento-resultado').innerHTML = ''; $('historico-list').innerHTML = '';
    fecharPreview();
  }
    function resetTudo() {
    if (!confirm('Isso apagará TUDO: empresa, funcionários, configurações e todo o histórico. Continuar?')) return;
    if (!confirm('Tem CERTEZA ABSOLUTA? Esta ação não pode ser desfeita.')) return;
    Storage.resetAll();
    try { localStorage.clear(); } catch (e) {}
    escalaAtual = null; dimensionamentoAtual = null;
    limparDOMCompleto();
    try { sessionStorage.setItem('vertec_reset_ok', '1'); } catch (e) {}
    location.reload();
  }

  /* ==========================================================
     BOOT
     ========================================================== */
  function bootUI() {
    renderEmpresa(); renderFuncionarios(); renderConfig(); renderHistorico();
    const curId = Storage.getCurrentId();
    if (curId) {
      const esc = Storage.getEscalas().find(e => e.id === curId);
      if (esc) { escalaAtual = esc; renderEscala(); }
      else { escalaAtual = null; renderEscala(); }
    } else { escalaAtual = null; renderEscala(); }
    atualizarHintConfig();
  }
  function bindGlobais() {
    $('btn-gerar').addEventListener('click', gerarEscala);
    $('btn-confirmar').addEventListener('click', confirmarEscala);
    $('btn-descartar').addEventListener('click', descartarEscala);
    $('btn-excel').addEventListener('click', exportarExcel);
    $('btn-pdf').addEventListener('click', exportarPDF);
    $('btn-print-escala').addEventListener('click', imprimirEscala);
    $('btn-print-completo').addEventListener('click', imprimirCompleto);
    $('btn-export-json').addEventListener('click', exportarJSON);
    $('input-json').addEventListener('change', ev => {
      const f = ev.target.files[0]; if (f) importarJSON(f); ev.target.value = '';
    });
    $('btn-reset').addEventListener('click', resetTudo);
    $('modal-close').addEventListener('click', fecharPreview);
    $('modal-cancel').addEventListener('click', fecharPreview);
    $('modal-print-confirm').addEventListener('click', confirmarImpressao);
    $('print-modal').addEventListener('click', ev => { if (ev.target === $('print-modal')) fecharPreview(); });
    document.addEventListener('keydown', ev => {
      if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'p') {
        ev.preventDefault();
        if (escalaAtual) { if (!$('print-modal').hidden) confirmarImpressao(); else imprimirEscala(); }
      }
      if (ev.key === 'Escape' && !$('print-modal').hidden) fecharPreview();
    });
  }
  function init() {
    bindEmpresa(); bindFuncionarios(); bindConfig();
    bindDimensionamento(); bindGlobais(); bindHelpButtons();
    bootUI();
    try {
      if (sessionStorage.getItem('vertec_reset_ok')) {
        sessionStorage.removeItem('vertec_reset_ok');
        alert('Todos os dados foram apagados.');
      }
    } catch (e) {}
  }
  document.addEventListener('DOMContentLoaded', init);
})();