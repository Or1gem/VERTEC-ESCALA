/* VERTEC ESCALA — Armazenamento (P3, P7, P10) */
const Storage = (function () {
  const KEYS = {
    empresa: 'vertec_empresa',
    funcionarios: 'vertec_funcionarios',
    config: 'vertec_config',
    escalas: 'vertec_escalas',
    currentId: 'vertec_currentId',
    versao: 'vertec_versao'
  };
  const VERSAO_ATUAL = 3;

  function get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function set(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); }
    catch (e) { console.error('Falha ao salvar', key, e); }
  }

  function hojeISO() {
    const d = new Date();
    return d.getFullYear() + '-' +
           String(d.getMonth() + 1).padStart(2, '0') + '-' +
           String(d.getDate()).padStart(2, '0');
  }
  function fimDoMesISO() {
    const d = new Date();
    const ult = new Date(d.getFullYear(), d.getMonth() + 1, 0);
    return ult.getFullYear() + '-' +
           String(ult.getMonth() + 1).padStart(2, '0') + '-' +
           String(ult.getDate()).padStart(2, '0');
  }

  return {
    getEmpresa() { return get(KEYS.empresa, { nome: '', cnpj: '' }); },
    setEmpresa(e) { set(KEYS.empresa, { nome: e.nome || '', cnpj: e.cnpj || '' }); },

    getFuncionarios() { return get(KEYS.funcionarios, []); },
    setFuncionarios(list) { set(KEYS.funcionarios, list); },

    getConfig() {
      return get(KEYS.config, {
        inicio: hojeISO(), fim: fimDoMesISO(),
        padrao: 'consecutivas', minimo: 1,
        domingoFixo: false, modoFolga: 'rodizio',
        continuar: false,
        faixas: { ativa: false, entrada: '08:00', saida: '18:00',
                  almocoInicio: '12:00', almocoFim: '13:00', minimo: 1 }
      });
    },
    setConfig(c) { set(KEYS.config, c); },

    getEscalas() { return get(KEYS.escalas, []); },
    setEscalas(arr) { set(KEYS.escalas, arr); },

    addEscala(escala) {
      const arr = this.getEscalas();
      arr.unshift(escala);
      this.setEscalas(arr);
    },
    updateEscala(escala) {
      const arr = this.getEscalas();
      const idx = arr.findIndex(e => e.id === escala.id);
      if (idx >= 0) { arr[idx] = escala; this.setEscalas(arr); }
    },
    removeEscala(id) {
      this.setEscalas(this.getEscalas().filter(e => e.id !== id));
    },

    getCurrentId() { return get(KEYS.currentId, null); },
    setCurrentId(id) { set(KEYS.currentId, id); },

    /* P3 — busca última escala confirmada antes de uma data */
    getUltimaConfirmadaAntes(dataISO) {
      const arr = this.getEscalas().filter(e => e.status === 'confirmada' && e.fim < dataISO);
      if (!arr.length) return null;
      arr.sort((a, b) => (a.fim < b.fim ? 1 : -1));
      return arr[0];
    },

    /* P7 — identifica escalas antigas sem data fim ou sobrepostas */
    auditarEscalas() {
      const arr = this.getEscalas();
      const semFim = arr.filter(e => !e.fim);
      const sobrepostas = [];
      for (let i = 0; i < arr.length; i++) {
        for (let j = i + 1; j < arr.length; j++) {
          const a = arr[i], b = arr[j];
          if (a.inicio && b.inicio && a.fim && b.fim) {
            if (a.inicio <= b.fim && b.inicio <= a.fim) {
              sobrepostas.push([a, b]);
            }
          }
        }
      }
      return { semFim, sobrepostas };
    },

    /* P10 — validação de backup */
    validarBackup(data) {
      const erros = [];
      if (!data || typeof data !== 'object') erros.push('Arquivo não é um objeto JSON.');
      if (data) {
        if (data.empresa && typeof data.empresa !== 'object')
          erros.push('"empresa" deve ser objeto.');
        if (data.funcionarios && !Array.isArray(data.funcionarios))
          erros.push('"funcionarios" deve ser array.');
        if (data.config && typeof data.config !== 'object')
          erros.push('"config" deve ser objeto.');
        if (data.escalas && !Array.isArray(data.escalas))
          erros.push('"escalas" deve ser array.');
        if (!data.app) erros.push('Backup sem identificação do app.');
      }
      return { valido: erros.length === 0, erros };
    },

    exportBackup() {
      return {
        app: 'VERTEC ESCALA', versao: VERSAO_ATUAL,
        exportadoEm: new Date().toISOString(),
        empresa: this.getEmpresa(),
        funcionarios: this.getFuncionarios(),
        config: this.getConfig(),
        escalas: this.getEscalas()
      };
    },

    importBackup(data) {
      const v = this.validarBackup(data);
      if (!v.valido) throw new Error('Backup inválido: ' + v.erros.join(' '));
      if (data.empresa) this.setEmpresa(data.empresa);
      if (Array.isArray(data.funcionarios)) this.setFuncionarios(data.funcionarios);
      if (data.config) this.setConfig(data.config);
      if (Array.isArray(data.escalas)) this.setEscalas(data.escalas);
    },

    resetAll() {
      Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    }
  };
})();