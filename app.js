/* VERTEC ESCALA — Aplicação */
(function(){
  'use strict';

  const DIAS = Gerador.DIAS_SEMANA;
  const MESES = Gerador.MESES;
  const MESES_CURTO = ['jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];

  let escalaAtual = null;
  let dimensionamentoAtual = null;

  /* ---------- Helpers ---------- */
  function $(id){ return document.getElementById(id); }
  function escapeHtml(s){
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({
      '&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'
    }[c]));
  }
  function pad2(n){ return String(n).padStart(2,'0'); }
  function uid(prefix){
    return (prefix||'id') + '_' + Date.now() + '_' + Math.random().toString(36).slice(2,8);
  }
  function fmtDataCurta(dt){
    return pad2(dt.dia) + '/' + MESES_CURTO[dt.mes-1];
  }
  function fmtDataBR(iso){
    if(!iso) return '—';
    const p = String(iso).split('-');
    if(p.length !== 3) return iso;
    return p[2] + '/' + p[1] + '/' + p[0];
  }
  function agruparSemanas(datas){
    const semanas = [];
    for (let i = 0; i < datas.length; i += 7) semanas.push(datas.slice(i, i + 7));
    return semanas;
  }

  /* ---------- EMPRESA ---------- */
  function renderEmpresa(){
    const e = Storage.getEmpresa();
    $('empresa-nome').value = e.nome || '';
    $('empresa-cnpj').value = e.cnpj || '';
    $('empresa-msg').textContent = '';
  }
  function bindEmpresa(){
    $('empresa-nome').addEventListener('input', () => {
      const e = Storage.getEmpresa();
      e.nome = $('empresa-nome').value;
      Storage.setEmpresa(e);
    });
    $('empresa-cnpj').addEventListener('input', (ev) => {
      const formatted = Validacao.formatarCNPJ(ev.target.value);
      ev.target.value = formatted;
      const e = Storage.getEmpresa();
      e.cnpj = formatted;
      Storage.setEmpresa(e);
      const msg = $('empresa-msg');
      if(formatted.length === 18){
        if(Validacao.validarCNPJ(formatted)){ msg.textContent = 'CNPJ válido.'; msg.className = 'msg ok'; }
        else { msg.textContent = 'CNPJ inválido — verifique os dígitos.'; msg.className = 'msg error'; }
      } else {
        msg.textContent = ''; msg.className = 'msg';
      }
    });
  }

  /* ---------- FUNCIONÁRIOS ---------- */
  function renderFuncionarios(){
    const list = Storage.getFuncionarios();
    const ul = $('func-list');
    if(!list.length){
      ul.innerHTML = '<li class="hint" style="padding:12px 4px">Nenhum funcionário cadastrado ainda.</li>';
      return;
    }
    ul.innerHTML = list.map((f, i) => `
      <li class="func-item" data-id="${f.id}">
        <input type="text" class="fname" value="${escapeHtml(f.nome)}" maxlength="60" data-idx="${i}">
        <button class="btn-remove" title="Remover" data-id="${f.id}">✕</button>
      </li>
    `).join('');

    ul.querySelectorAll('.btn-remove').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.id;
        if(!confirm('Remover este funcionário?')) return;
        const novo = Storage.getFuncionarios().filter(x => x.id !== id);
        Storage.setFuncionarios(novo);
        renderFuncionarios();
        atualizarHintConfig();
      });
    });
    ul.querySelectorAll('.fname').forEach(inp => {
      inp.addEventListener('change', () => {
        const list = Storage.getFuncionarios();
        const idx = Number(inp.dataset.idx);
        if(list[idx]){ list[idx].nome = inp.value.trim(); Storage.setFuncionarios(list); }
      });
    });
  }
  function bindFuncionarios(){
    $('btn-add-func').addEventListener('click', adicionarFuncionario);
    $('func-nome').addEventListener('keydown', (ev) => {
      if(ev.key === 'Enter'){ ev.preventDefault(); adicionarFuncionario(); }
    });
  }
  function adicionarFuncionario(){
    const inp = $('func-nome');
    const nome = inp.value.trim();
    const msg = $('func-msg');
    if(!nome){
      msg.textContent = 'Digite um nome.'; msg.className = 'msg error';
      return;
    }
    const list = Storage.getFuncionarios();
    if(list.some(f => f.nome.toLowerCase() === nome.toLowerCase())){
      msg.textContent = 'Já existe um funcionário com esse nome.';
      msg.className = 'msg error';
      return;
    }
    list.push({ id: uid('f'), nome });
    Storage.setFuncionarios(list);
    inp.value = '';
    msg.textContent = ''; msg.className = 'msg';
    renderFuncionarios();
    atualizarHintConfig();
  }

  /* ---------- CONFIGURAÇÃO ---------- */
  function renderConfig(){
    const cfg = Storage.getConfig();
    if(cfg.inicio) $('cfg-inicio').value = cfg.inicio;
    if(cfg.fim) $('cfg-fim').value = cfg.fim;
    $('cfg-padrao').value = cfg.padrao || 'consecutivas';
    $('cfg-minimo').value = cfg.minimo || 1;
    $('cfg-domingo-fixo').checked = !!cfg.domingoFixo;
    atualizarHintConfig();
  }
  function salvarConfig(){
    const cfg = {
      inicio: $('cfg-inicio').value,
      fim: $('cfg-fim').value,
      padrao: $('cfg-padrao').value,
      minimo: Number($('cfg-minimo').value) || 1,
      domingoFixo: $('cfg-domingo-fixo').checked
    };
    Storage.setConfig(cfg);
    atualizarHintConfig();
    return cfg;
  }
  function bindConfig(){
    ['cfg-inicio','cfg-fim','cfg-padrao','cfg-minimo','cfg-domingo-fixo'].forEach(id => {
      const el = $(id);
      if(!el) return;
      el.addEventListener('change', salvarConfig);
    });
  }
  function atualizarHintConfig(){
    const n = Storage.getFuncionarios().length;
    const hint = $('config-hint');
    if(!hint) return;
    if(!n){
      hint.textContent = 'Cadastre funcionários para ver o limite do regime 5x2.';
      return;
    }
    const maxMin = Validacao.maxMinimoGarantido(n);
    hint.textContent = `Com ${n} funcionário(s) em 5x2, o máximo garantido todos os dias é ${maxMin} pessoa(s). ` +
                       `Use a seção de dimensionamento para ver o cálculo completo.`;
  }

  /* ---------- GERAR ESCALA ---------- */
  function gerarEscala(){
    const cfg = salvarConfig();
    const funcionarios = Storage.getFuncionarios();
    const msgCfg = $('config-msg');
    msgCfg.textContent = ''; msgCfg.className = 'msg';

    const val = Gerador.validarParametros({
      inicio: cfg.inicio, fim: cfg.fim,
      padrao: cfg.padrao, minimo: cfg.minimo,
      funcionarios
    });
    if(!val.valido){
      msgCfg.textContent = val.erros.join(' ');
      msgCfg.className = 'msg error';
      return;
    }

    const res = Gerador.gerar({
      inicio: cfg.inicio, fim: cfg.fim,
      padrao: cfg.padrao, minimo: cfg.minimo,
      domingoFixo: cfg.domingoFixo,
      funcionarios
    });
    if(!res.ok){
      msgCfg.textContent = res.erro;
      msgCfg.className = 'msg error';
      return;
    }

    if(val.avisos.length){
      msgCfg.textContent = val.avisos.join(' ');
      msgCfg.className = 'msg warn';
    }

    escalaAtual = res.escala;
    Storage.addEscala(escalaAtual);
    Storage.setCurrentId(escalaAtual.id);

    renderEscala();
    renderHistorico();
  }

  /* ---------- RENDER ESCALA ---------- */
  function renderEscala(){
    if(!escalaAtual){
      $('sec-escala').hidden = true;
      $('btn-excel').disabled = true;
      $('btn-pdf').disabled = true;
      return;
    }
    $('sec-escala').hidden = false;
    $('btn-excel').disabled = false;
    $('btn-pdf').disabled = false;
    $('btn-confirmar').disabled = escalaAtual.status === 'confirmada';
    $('btn-print-escala').disabled = false;
    $('btn-print-completo').disabled = false;

    const emp = Storage.getEmpresa();
    const info = $('escala-info');
    info.innerHTML =
      `<strong>${escapeHtml(emp.nome || 'Empresa')}</strong> — ` +
      `Período: <strong>${fmtDataBR(escalaAtual.inicio)} a ${fmtDataBR(escalaAtual.fim)}</strong> — ` +
      `Padrão: <strong>${escalaAtual.padrao === 'consecutivas' ? 'Consecutivas' : 'Alternadas'}</strong>` +
      (escalaAtual.domingoFixo ? ' — <strong>Folga fixa domingo</strong>' : '') +
      ` — Mínimo: <strong>${escalaAtual.minimo}</strong> — ` +
      `Status: <strong>${escalaAtual.status === 'confirmada' ? 'Confirmada' : 'Rascunho'}</strong>` +
      (escalaAtual.atendeMinimo
        ? ' — <strong>Cobertura OK</strong>'
        : ` — <strong>${escalaAtual.diasAbaixoMinimo} dia(s) abaixo do mínimo</strong>`);

    $('escala-tabela').innerHTML = renderEscalaTable(escalaAtual);

    const tabela = $('escala-tabela');
    tabela.removeEventListener('click', onCellClick);
    tabela.addEventListener('click', onCellClick);
  }

  function renderEscalaTable(escala){
    const semanas = agruparSemanas(escala.datas);
    let html = '';

    semanas.forEach((semana, sIdx) => {
      const primeira = semana[0];
      const ultima = semana[semana.length - 1];
      const titulo = `Semana ${sIdx + 1} — ${fmtDataBR(primeira.iso)} a ${fmtDataBR(ultima.iso)}`;

      html += `<div class="week-block">`;
      html += `<div class="week-title">${titulo}</div>`;
      html += `<div class="table-wrap"><table class="escala-table">`;
      html += `<thead><tr><th class="col-nome">NOME</th>`;
      semana.forEach(dt => {
        html += `<th>${DIAS[dt.dow]}<br><small>${fmtDataCurta(dt)}</small></th>`;
      });
      html += `</tr></thead><tbody>`;

      escala.funcionarios.forEach((f, fIdx) => {
        html += `<tr><td class="col-nome">${escapeHtml(f.nome)}</td>`;
        semana.forEach(dt => {
          const globalIdx = escala.datas.findIndex(x => x.iso === dt.iso);
          const val = escala.assignments[fIdx][globalIdx];
          html += `<td class="cell ${val === 'T' ? 't' : 'f'}" data-emp="${fIdx}" data-idx="${globalIdx}">${val}</td>`;
        });
        html += `</tr>`;
      });

      html += `<tr class="count-row"><td class="col-nome">TRABALHANDO</td>`;
      semana.forEach(dt => {
        const globalIdx = escala.datas.findIndex(x => x.iso === dt.iso);
        const c = escala.dailyCounts[globalIdx];
        const alerta = c < escala.minimo;
        html += `<td class="count ${alerta ? 'alerta' : ''}" data-count-idx="${globalIdx}">${c}</td>`;
      });
      html += `</tr></tbody></table></div></div>`;
    });

    return html;
  }

  function onCellClick(ev){
    const cell = ev.target.closest('.cell');
    if(!cell || !escalaAtual) return;
    const fIdx = Number(cell.dataset.emp);
    const idx = Number(cell.dataset.idx);

    const atual = escalaAtual.assignments[fIdx][idx];
    const novo = atual === 'T' ? 'F' : 'T';
    escalaAtual.assignments[fIdx][idx] = novo;

    let c = 0;
    for(let i = 0; i < escalaAtual.funcionarios.length; i++){
      if(escalaAtual.assignments[i][idx] === 'T') c++;
    }
    escalaAtual.dailyCounts[idx] = c;

    escalaAtual.diasAbaixoMinimo = escalaAtual.dailyCounts.filter(x => x < escalaAtual.minimo).length;
    escalaAtual.atendeMinimo = escalaAtual.diasAbaixoMinimo === 0;

    cell.textContent = novo;
    cell.className = 'cell ' + (novo === 'T' ? 't' : 'f');

    const countCell = $('escala-tabela').querySelector(`[data-count-idx="${idx}"]`);
    if(countCell){
      countCell.textContent = c;
      countCell.className = 'count' + (c < escalaAtual.minimo ? ' alerta' : '');
    }

    Storage.updateEscala(escalaAtual);
  }

  /* ---------- CONFIRMAR / DESCARTAR ---------- */
  function confirmarEscala(){
    if(!escalaAtual) return;
    escalaAtual.status = 'confirmada';
    Storage.updateEscala(escalaAtual);
    renderEscala();
    renderHistorico();
    $('escala-msg').textContent = 'Escala confirmada e salva no histórico.';
    $('escala-msg').className = 'msg ok';
  }
  function descartarEscala(){
    if(!escalaAtual) return;
    if(!confirm('Descartar a escala atual? Ela continuará no histórico como rascunho.')) return;
    escalaAtual = null;
    Storage.setCurrentId(null);
    $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
    renderEscala();
  }

  /* ---------- HISTÓRICO ---------- */
  function renderHistorico(){
    const arr = Storage.getEscalas();
    const box = $('historico-list');
    if(!arr.length){
      box.innerHTML = '<div class="hint">Nenhuma escala gerada ainda.</div>';
      return;
    }
    box.innerHTML = arr.map(e => {
      const d = new Date(e.createdAt);
      const sub = `Gerada em ${d.toLocaleString('pt-BR')} — ${e.funcionarios.length} funcionário(s) — ` +
                  `padrão ${e.padrao === 'consecutivas' ? 'consecutivas' : 'alternadas'}` +
                  (e.domingoFixo ? ' — folga fixa domingo' : '');
      return `
        <div class="hist-item" data-id="${e.id}">
          <div class="hi-main">
            <div class="hi-title">${fmtDataBR(e.inicio)} a ${fmtDataBR(e.fim)}</div>
            <div class="hi-sub">${sub}</div>
          </div>
          <span class="hi-status ${e.status}">${e.status}</span>
          <button class="btn-load">Abrir</button>
          <button class="btn-del btn-danger">Excluir</button>
        </div>`;
    }).join('');

    box.querySelectorAll('.btn-load').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('.hist-item').dataset.id;
        const esc = Storage.getEscalas().find(e => e.id === id);
        if(esc){
          escalaAtual = esc;
          Storage.setCurrentId(esc.id);
          $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
          renderEscala();
          document.getElementById('sec-escala').scrollIntoView({behavior:'smooth'});
        }
      });
    });
    box.querySelectorAll('.btn-del').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.closest('.hist-item').dataset.id;
        if(!confirm('Excluir esta escala do histórico?')) return;
        Storage.removeEscala(id);
        if(escalaAtual && escalaAtual.id === id){
          escalaAtual = null;
          Storage.setCurrentId(null);
          renderEscala();
        }
        renderHistorico();
      });
    });
  }

  /* ============================================================
     DIMENSIONAMENTO
     ============================================================ */
  function bindDimensionamento(){
    const btn = $('btn-dimensionar');
    if(btn) btn.addEventListener('click', executarDimensionamento);
  }

  function executarDimensionamento(){
    const cfg = salvarConfig();
    const funcionarios = Storage.getFuncionarios();
    const msg = $('dimensionamento-msg');
    const box = $('dimensionamento-resultado');

    msg.textContent = ''; msg.className = 'msg';
    box.innerHTML = '';

    if(!funcionarios.length){
      msg.textContent = 'Cadastre pelo menos um funcionário para analisar o dimensionamento.';
      msg.className = 'msg error';
      return;
    }

    const res = Dimensionamento.analisar({
      funcionarios,
      minimo: cfg.minimo,
      padrao: cfg.padrao,
      inicio: cfg.inicio,
      domingoFixo: cfg.domingoFixo
    });
    dimensionamentoAtual = res;
    renderDimensionamentoResultado(res);
  }

  function renderDimensionamentoResultado(r){
    const box = $('dimensionamento-resultado');

    let msgClass = 'dim-message';
    if(r.atualAtende && r.adicionalRecomendado === 0) msgClass += ' ok';
    else if(r.adicionalRecomendado > 0) msgClass += ' warn';
    else msgClass += ' err';

    let html = `<div class="${msgClass}">${escapeHtml(r.mensagem)}</div>`;

    html += `<div class="dim-summary">`;
    html += `<div class="dim-stat"><div class="label">Sua equipe hoje</div><div class="value">${r.atual}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Suficiente</div><div class="value">${r.minimo}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Conta rápida</div><div class="value">${r.teorico}</div><div class="sub"></div></div>`;
    html += `<div class="dim-stat"><div class="label">Faltam</div><div class="value ${r.adicionalTeorico > 0 ? 'warn' : 'ok'}">${r.adicionalTeorico}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Equipe recomendada</div><div class="value ${r.adicionalRecomendado === 0 ? 'ok' : 'warn'}">${r.recomendado}</div></div>`;
    html += `<div class="dim-stat"><div class="label">Precisa contratar</div><div class="value ${r.adicionalRecomendado === 0 ? 'ok' : 'warn'}">${r.adicionalRecomendado}</div></div>`;
    html += `</div>`;

    if(r.simulacaoAtual){
      html += `<div class="dim-section-title">Simulação com a equipe atual (${r.atual})</div>`;
      html += renderSimTable(r.simulacaoAtual, r.minimo);
      html += `<div class="hint">Dias com falta: <strong>${r.diasFaltaAtual}</strong> de 7.</div>`;
    }

    if(r.adicionalRecomendado > 0 && r.simulacaoRecomendado){
      html += `<div class="dim-section-title">Simulação com a equipe recomendada (${r.recomendado})</div>`;
      html += renderSimTable(r.simulacaoRecomendado, r.minimo);
      html += `<div class="hint">Dias com falta: <strong>${r.diasFaltaRec}</strong> de 7.</div>`;

      html += `<div class="dim-section-title">Funcionários simulados (não cadastrados)</div>`;
      html += `<div class="dim-simulados">`;
      for(let i = 1; i <= r.adicionalRecomendado; i++){
        const num = String(i).padStart(2, '0');
        html += `<div class="dim-sim-item">➕ Novo funcionário ${num}</div>`;
      }
      html += `</div>`;
      html += `<div class="dim-actions">
        <button id="btn-aplicar-dim" class="btn-success">➕ Aplicar recomendação ao cadastro</button>
      </div>`;
    }

    box.innerHTML = html;

    const btnAplicar = $('btn-aplicar-dim');
    if(btnAplicar) btnAplicar.addEventListener('click', aplicarRecomendacao);
  }

  function renderSimTable(sim, minimo){
    const DOW = ['Domingo','Segunda','Terça','Quarta','Quinta','Sexta','Sábado'];
    let html = `<table class="dim-table"><thead><tr>
      <th>Dia da semana</th>
      <th>Trabalhando</th>
      <th>Mínimo</th>
      <th>Situação</th>
    </tr></thead><tbody>`;
    for(let d = 0; d < 7; d++){
      const c = sim.dailyCounts[d];
      const ok = c >= minimo;
      const label = sim.weekdayOfCycle
        ? DOW[sim.weekdayOfCycle[d]]
        : `Dia ${d+1} do ciclo`;
      html += `<tr>
        <td class="dia">${label}</td>
        <td class="num">${c}</td>
        <td class="num">${minimo}</td>
        <td class="sit ${ok ? 'ok' : 'falta'}">${ok ? '✓ Atendido' : '✗ Insuficiente'}</td>
      </tr>`;
    }
    html += `</tbody></table>`;
    return html;
  }

  function aplicarRecomendacao(){
    if(!dimensionamentoAtual || dimensionamentoAtual.adicionalRecomendado <= 0) return;
    const qtd = dimensionamentoAtual.adicionalRecomendado;
    if(!confirm(
      `Isso adicionará ${qtd} funcionário(s) simulado(s) ao cadastro real.\n\n` +
      `Os nomes virão como "Novo funcionário 01", "Novo funcionário 02" etc. ` +
      `Você poderá editá-los na seção de funcionários depois.\n\nContinuar?`
    )) return;

    const list = Storage.getFuncionarios();
    for(let i = 1; i <= qtd; i++){
      const num = String(i).padStart(2, '0');
      list.push({ id: uid('f'), nome: `Novo funcionário ${num}` });
    }
    Storage.setFuncionarios(list);
    renderFuncionarios();
    atualizarHintConfig();

    $('dimensionamento-resultado').innerHTML = '';
    $('dimensionamento-msg').textContent =
      `${qtd} funcionário(s) adicionado(s). Edite os nomes na seção de funcionários e reanalise se quiser.`;
    $('dimensionamento-msg').className = 'msg ok';
    dimensionamentoAtual = null;
  }

  /* ============================================================
     AJUDA (?)
     ============================================================ */
  let helpPopover = null;
  let helpOwner = null;
  function toggleHelpPopover(btn){
    if(helpOwner === btn && helpPopover){ closeHelpPopover(); return; }
    closeHelpPopover();
    let text = btn.dataset.helpText || '';
    if(btn.dataset.help){
      const el = document.getElementById(btn.dataset.help);
      if(el) text = (el.textContent || el.innerText || '').trim();
    }
    if(!text) return;
    const pop = document.createElement('div');
    pop.className = 'help-popover';
    pop.textContent = text;
    document.body.appendChild(pop);
    const rect = btn.getBoundingClientRect();
    const popRect = pop.getBoundingClientRect();
    let top = rect.bottom + 8, left = rect.left;
    if(left + popRect.width > window.innerWidth - 12) left = window.innerWidth - popRect.width - 12;
    if(left < 12) left = 12;
    if(top + popRect.height > window.innerHeight - 12){
      top = rect.top - popRect.height - 8;
      if(top < 12) top = 12;
    }
    pop.style.top = Math.round(top) + 'px';
    pop.style.left = Math.round(left) + 'px';
    helpPopover = pop;
    helpOwner = btn;
  }
  function closeHelpPopover(){
    if(helpPopover) helpPopover.remove();
    helpPopover = null; helpOwner = null;
  }
  function bindHelpButtons(){
    document.addEventListener('click', (ev) => {
      const btn = ev.target.closest('.help-btn');
      if(btn){ ev.preventDefault(); ev.stopPropagation(); toggleHelpPopover(btn); return; }
      if(helpPopover && !ev.target.closest('.help-popover')) closeHelpPopover();
    });
    document.addEventListener('keydown', (ev) => {
      if(ev.key === 'Escape' && helpPopover) closeHelpPopover();
    });
    window.addEventListener('resize', closeHelpPopover);
    window.addEventListener('scroll', closeHelpPopover, true);
  }

  /* ============================================================
     IMPRESSÃO
     ============================================================ */
  function buildPrintHTML(escala, opts){
    opts = opts || {};
    const incluirAssin = opts.assinaturas !== false;
    const incluirCabec = opts.cabecalho !== false;
    const modo = opts.classe || 'print';
    const p = modo === 'preview' ? 'pv-' : 'print-';

    const emp = Storage.getEmpresa();
    const datas = escala.datas;
    const semanas = agruparSemanas(datas);

    const tableClass = modo === 'preview' ? 'pv-table' : 'print-table';
    const hdrClass   = p + 'header';
    const legendClass= p + 'legend';
    const declClass  = p + 'declaration';
    const sigsClass  = p + 'signatures';
    const sigItemC   = (modo === 'preview' ? 'pv-sig-item' : 'sig-item');
    const sigLineC   = (modo === 'preview' ? 'pv-sig-line' : 'sig-line');
    const sigNameC   = (modo === 'preview' ? 'pv-sig-name' : 'sig-name');
    const footerC    = p + 'footer';

    let html = '';

    if(incluirCabec){
      html += `<div class="${hdrClass}">
        <div class="ph-company">
          <h1>${escapeHtml(emp.nome || 'Empresa')}</h1>
          <p>CNPJ: ${escapeHtml(emp.cnpj || '—')}</p>
        </div>
        <div class="ph-title">
          <h2>QUADRO DE ESCALA</h2>
          <p>Período: ${fmtDataBR(escala.inicio)} a ${fmtDataBR(escala.fim)} — REGIME 5x2</p>
        </div>
      </div>`;
    }

    html += `<table class="${tableClass}"><thead>`;
    html += `<tr><th rowspan="2" class="pn">NOME</th>`;
    semanas.forEach((sem, i) => {
      html += `<th colspan="${sem.length}" class="pw">Semana ${i+1}</th>`;
    });
    html += `</tr><tr>`;
    datas.forEach(dt => {
      html += `<th class="pd">${pad2(dt.dia)}/${pad2(dt.mes)}<br><small>${DIAS[dt.dow]}</small></th>`;
    });
    html += `</tr></thead><tbody>`;

    escala.funcionarios.forEach((f, fIdx) => {
      html += `<tr><td class="pn">${escapeHtml(f.nome)}</td>`;
      for(let i = 0; i < datas.length; i++){
        const val = escala.assignments[fIdx][i];
        html += `<td class="pc ${val === 'T' ? 't' : 'f'}">${val}</td>`;
      }
      html += `</tr>`;
    });

    html += `<tr class="count-row"><td class="pn">TRABALHANDO</td>`;
    for(let i = 0; i < datas.length; i++){
      const c = escala.dailyCounts[i];
      const alerta = c < escala.minimo;
      html += `<td class="pc count ${alerta ? 'alerta' : ''}">${c}</td>`;
    }
    html += `</tr></tbody></table>`;

    html += `<div class="${legendClass}">
      <strong>Legenda:</strong> T = Trabalho &nbsp;|&nbsp; F = Folga
    </div>`;

    if(incluirAssin){
      html += `<div class="${declClass}">
        <p><strong>DECLARAÇÃO DE CIÊNCIA</strong></p>
        <p>Declaro ter ciência da escala de trabalho acima, comprometendo-me a cumpri-la.</p>
      </div>`;
      html += `<div class="${sigsClass}">`;
      escala.funcionarios.forEach(f => {
        html += `<div class="${sigItemC}">
          <div class="${sigLineC}"></div>
          <div class="${sigNameC}">${escapeHtml(f.nome)}</div>
        </div>`;
      });
      html += `</div>`;
    }

    html += `<div class="${footerC}">
      Gerado em ${new Date().toLocaleString('pt-BR')}
    </div>`;

    return html;
  }

  let printPendente = null;

  function abrirPreview(opts){
    if(!escalaAtual){ alert('Gere ou abra uma escala antes de imprimir.'); return; }
    printPendente = { escala: escalaAtual, opts };
    const html = buildPrintHTML(escalaAtual, Object.assign({}, opts, { classe: 'preview' }));
    const box = $('print-preview');
    box.innerHTML = html;

    if(opts && opts.pdf){
      const note = document.createElement('div');
      note.className = 'preview-note';
      note.textContent = 'Para salvar em PDF, clique em "Imprimir agora" e escolha "Salvar como PDF" como destino.';
      box.insertBefore(note, box.firstChild);
      $('modal-title').textContent = 'EXPORTAR PDF';
    } else {
      $('modal-title').textContent = 'PRÉ-VISUALIZAÇÃO DA IMPRESSÃO';
    }

    $('print-modal').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  function fecharPreview(){
    $('print-modal').hidden = true;
    document.body.style.overflow = '';
    printPendente = null;
  }

  function confirmarImpressao(){
    if(!printPendente) return;
    const { escala, opts } = printPendente;
    const area = $('print-area');
    area.innerHTML = buildPrintHTML(escala, opts);
    area.offsetHeight;
    fecharPreview();
    requestAnimationFrame(() => requestAnimationFrame(() => window.print()));
  }

  function imprimirEscala(){ abrirPreview({ assinaturas: false, cabecalho: true }); }
  function imprimirCompleto(){ abrirPreview({ assinaturas: true, cabecalho: true }); }

  /* ---------- EXCEL ---------- */
  function exportarExcel(){
    if(!escalaAtual){ alert('Gere ou abra uma escala antes de exportar.'); return; }
    const emp = Storage.getEmpresa();
    const datas = escalaAtual.datas;
    const N = datas.length;

    let html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" ' +
               'xmlns:x="urn:schemas-microsoft-com:office:excel">' +
               '<head><meta charset="UTF-8"><style>' +
               'table{border-collapse:collapse}' +
               'td,th{border:1px solid #999;font-family:Arial;font-size:10pt;text-align:center;padding:2px}' +
               '.l{text-align:left}' +
               '.t{background:#dcfce7;color:#166534;font-weight:bold}' +
               '.f{background:#fee2e2;color:#991b1b;font-weight:bold}' +
               '.cnt{background:#f3f4f6;font-weight:bold}' +
               '.alerta{background:#fecaca;color:#991b1b;font-weight:bold}' +
               '</style></head><body>';

    html += '<table>';
    html += `<tr><td class="l" colspan="${N + 1}"><b>${escapeHtml(emp.nome || 'Empresa')}</b></td></tr>`;
    html += `<tr><td class="l" colspan="${N + 1}">CNPJ: ${escapeHtml(emp.cnpj || '—')}</td></tr>`;
    html += `<tr><td class="l" colspan="${N + 1}"><b>QUADRO DE ESCALA — ${fmtDataBR(escalaAtual.inicio)} a ${fmtDataBR(escalaAtual.fim)} — REGIME 5x2</b></td></tr>`;
    html += '<tr><td></td></tr>';

    html += '<tr><th class="l">NOME</th>';
    datas.forEach(dt => html += `<th>${pad2(dt.dia)}/${pad2(dt.mes)}</th>`);
    html += '</tr>';

    html += '<tr><th class="l">DIA</th>';
    datas.forEach(dt => html += `<th>${DIAS[dt.dow]}</th>`);
    html += '</tr>';

    escalaAtual.funcionarios.forEach((f, fIdx) => {
      html += `<tr><td class="l">${escapeHtml(f.nome)}</td>`;
      for(let i = 0; i < N; i++){
        const v = escalaAtual.assignments[fIdx][i];
        html += `<td class="${v === 'T' ? 't' : 'f'}">${v}</td>`;
      }
      html += '</tr>';
    });

    html += '<tr><td class="l cnt">TRABALHANDO</td>';
    for(let i = 0; i < N; i++){
      const c = escalaAtual.dailyCounts[i];
      html += `<td class="cnt${c < escalaAtual.minimo ? ' alerta' : ''}">${c}</td>`;
    }
    html += '</tr></table></body></html>';

    baixarArquivo('\uFEFF' + html,
      `escala-${escalaAtual.inicio}_a_${escalaAtual.fim}.xls`,
      'application/vnd.ms-excel;charset=utf-8');
  }

  /* ---------- PDF ---------- */
  function exportarPDF(){
    if(!escalaAtual){ alert('Gere ou abra uma escala antes de exportar.'); return; }
    abrirPreview({ assinaturas: true, cabecalho: true, pdf: true });
  }

  /* ---------- BACKUP ---------- */
  function exportarJSON(){
    const backup = Storage.exportBackup();
    const json = JSON.stringify(backup, null, 2);
    baixarArquivo(json, `vertec-escala-backup-${Date.now()}.json`, 'application/json');
  }
  function importarJSON(file){
    const reader = new FileReader();
    reader.onload = () => {
      try{
        const data = JSON.parse(reader.result);
        if(!confirm('Importar backup? Os dados atuais serão substituídos.')) return;
        Storage.importBackup(data);
        alert('Backup importado com sucesso.');
        bootUI();
      }catch(err){
        alert('Não foi possível importar: ' + err.message);
      }
    };
    reader.readAsText(file);
  }
  function baixarArquivo(conteudo, nome, mime){
    const blob = new Blob([conteudo], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nome;
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { document.body.removeChild(a); URL.revokeObjectURL(url); }, 100);
  }

  /* ---------- RESET ---------- */
  function limparDOMCompleto(){
    $('empresa-nome').value = '';
    $('empresa-cnpj').value = '';
    $('empresa-msg').textContent = ''; $('empresa-msg').className = 'msg';
    $('func-nome').value = '';
    $('func-msg').textContent = ''; $('func-msg').className = 'msg';
    $('func-list').innerHTML = '';
    $('config-msg').textContent = ''; $('config-msg').className = 'msg';
    $('escala-msg').textContent = ''; $('escala-msg').className = 'msg';
    $('escala-info').innerHTML = '';
    $('escala-tabela').innerHTML = '';
    $('dimensionamento-msg').textContent = ''; $('dimensionamento-msg').className = 'msg';
    $('dimensionamento-resultado').innerHTML = '';
    $('historico-list').innerHTML = '';
    fecharPreview();
  }
  function resetTudo(){
    if(!confirm('Isso apagará empresa, funcionários, configurações e todo o histórico de escalas. Continuar?')) return;
    Storage.resetAll();
    try { localStorage.clear(); } catch(e){}
    escalaAtual = null;
    dimensionamentoAtual = null;
    limparDOMCompleto();
    try { sessionStorage.setItem('vertec_reset_ok', '1'); } catch(e){}
    location.reload();
  }

  /* ---------- BOOT ---------- */
  function bootUI(){
    renderEmpresa();
    renderFuncionarios();
    renderConfig();
    renderHistorico();

    const curId = Storage.getCurrentId();
    if(curId){
      const esc = Storage.getEscalas().find(e => e.id === curId);
      if(esc){ escalaAtual = esc; renderEscala(); }
      else { escalaAtual = null; renderEscala(); }
    } else {
      escalaAtual = null; renderEscala();
    }
    atualizarHintConfig();
  }

  function bindGlobais(){
    $('btn-gerar').addEventListener('click', gerarEscala);
    $('btn-confirmar').addEventListener('click', confirmarEscala);
    $('btn-descartar').addEventListener('click', descartarEscala);
    $('btn-excel').addEventListener('click', exportarExcel);
    $('btn-pdf').addEventListener('click', exportarPDF);
    $('btn-print-escala').addEventListener('click', imprimirEscala);
    $('btn-print-completo').addEventListener('click', imprimirCompleto);
    $('btn-export-json').addEventListener('click', exportarJSON);
    $('input-json').addEventListener('change', (ev) => {
      const f = ev.target.files[0];
      if(f) importarJSON(f);
      ev.target.value = '';
    });
    $('btn-reset').addEventListener('click', resetTudo);
    $('modal-close').addEventListener('click', fecharPreview);
    $('modal-cancel').addEventListener('click', fecharPreview);
    $('modal-print-confirm').addEventListener('click', confirmarImpressao);
    $('print-modal').addEventListener('click', (ev) => {
      if(ev.target === $('print-modal')) fecharPreview();
    });

    document.addEventListener('keydown', (ev) => {
      if((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'p'){
        ev.preventDefault();
        if(escalaAtual){
          if(!$('print-modal').hidden) confirmarImpressao();
          else imprimirEscala();
        }
      }
      if(ev.key === 'Escape' && !$('print-modal').hidden) fecharPreview();
    });
  }

  function init(){
    bindEmpresa();
    bindFuncionarios();
    bindConfig();
    bindDimensionamento();
    bindGlobais();
    bindHelpButtons();
    bootUI();
    try {
      if(sessionStorage.getItem('vertec_reset_ok')){
        sessionStorage.removeItem('vertec_reset_ok');
        alert('Todos os dados foram apagados.');
      }
    } catch(e){}
  }

  document.addEventListener('DOMContentLoaded', init);
})();
