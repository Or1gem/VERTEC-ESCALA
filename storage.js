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

  function hojeISO(){
    const d = new Date();
    return d.getFullYear() + '-' +
           String(d.getMonth()+1).padStart(2,'0') + '-' +
           String(d.getDate()).padStart(2,'0');
  }

  function fimDoMesISO(){
    const d = new Date();
    const ult = new Date(d.getFullYear(), d.getMonth()+1, 0);
    return ult.getFullYear() + '-' +
           String(ult.getMonth()+1).padStart(2,'0') + '-' +
           String(ult.getDate()).padStart(2,'0');
  }

  return {
    getEmpresa(){ return get(KEYS.empresa, {nome:'', cnpj:''}); },
    setEmpresa(e){ set(KEYS.empresa, {nome: e.nome||'', cnpj: e.cnpj||''}); },

    getFuncionarios(){ return get(KEYS.funcionarios, []); },
    setFuncionarios(list){ set(KEYS.funcionarios, list); },

    getConfig(){
      return get(KEYS.config, {
        inicio: hojeISO(),
        fim: fimDoMesISO(),
        padrao: 'consecutivas',
        minimo: 1,
        domingoFixo: false
      });
    },
    setConfig(c){ set(KEYS.config, c); },

    getEscalas(){ return get(KEYS.escalas, []); },
    setEscalas(arr){ set(KEYS.escalas, arr); },
    addEscala(escala){
      const arr = this.getEscalas();
      arr.unshift(escala);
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

    getCurrentId(){ return get(KEYS.currentId, null); },
    setCurrentId(id){ set(KEYS.currentId, id); },

    exportBackup(){
      return {
        app: 'VERTEC ESCALA',
        versao: 3,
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

    resetAll(){
      Object.values(KEYS).forEach(k => localStorage.removeItem(k));
    }
  };
})();