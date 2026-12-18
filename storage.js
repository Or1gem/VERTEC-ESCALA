/* VERTEC ESCALA — Armazenamento LocalStorage */
const Storage = (function(){
  const KEYS = {
    empresa:      'vertec_empresa',
    funcionarios: 'vertec_funcionarios',
    config:       'vertec_config',
    escalas:      'vertec_escalas',
    currentId:    'vertec_currentId'
  };

  function get(key, fallback){
    try{
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    }catch(e){ return fallback; }
  }
  function set(key, val){
    try{ localStorage.setItem(key, JSON.stringify(val)); }
    catch(e){ console.error('Falha ao salvar', key, e); }
  }

  return {
    /* Empresa */
    getEmpresa(){ return get(KEYS.empresa, {nome:'', cnpj:''}); },
    setEmpresa(e){ set(KEYS.empresa, {nome: e.nome||'', cnpj: e.cnpj||''}); },

    /* Funcionários */
    getFuncionarios(){ return get(KEYS.funcionarios, []); },
    setFuncionarios(list){ set(KEYS.funcionarios, list); },

    /* Configuração */
    getConfig(){
      return get(KEYS.config, {
        mes: new Date().getMonth()+1,
        ano: new Date().getFullYear(),
        inicio: '',
        padrao: 'consecutivas',
        minimo: 1
      });
    },
    setConfig(c){ set(KEYS.config, c); },

    /* Escalas (histórico) */
    getEscalas(){ return get(KEYS.escalas, []); },
    setEscalas(arr){ set(KEYS.escalas, arr); },
    addEscala(escala){
      const arr = this.getEscalas();
      arr.unshift(escala); // mais recente primeiro
      this.setEscalas(arr);
    },
    updateEscala(escala){
      const arr = this.getEscalas();
      const idx = arr.findIndex(e => e.id === escala.id);
      if(idx >= 0){ arr[idx] = escala; this.setEscalas(arr); }
    },
    removeEscala(id){
      const arr = this.getEscalas().filter(e => e.id !== id);
      this.setEscalas(arr);
    },

    /* Escala atual */
    getCurrentId(){ return get(KEYS.currentId, null); },
    setCurrentId(id){ set(KEYS.currentId, id); },

    /* Backup */
    exportBackup(){
      return {
        app: 'VERTEC ESCALA',
        versao: 1,
        exportadoEm: new Date().toISOString(),
        empresa: this.getEmpresa(),
        funcionarios: this.getFuncionarios(),
        config: this.getConfig(),
        escalas: this.getEscalas()
      };
    },
    importBackup(data){
      if(!data || typeof data !== 'object') throw new Error('Backup inválido.');
      if(data.empresa) this.setEmpresa(data.empresa);
      if(Array.isArray(data.funcionarios)) this.setFuncionarios(data.funcionarios);
      if(data.config) this.setConfig(data.config);
      if(Array.isArray(data.escalas)) this.setEscalas(data.escalas);
    },

    /* Reset */
    resetAll(){
      Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    }
  };
})();