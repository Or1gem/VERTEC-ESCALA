/* VERTEC ESCALA — Validação */
const Validacao = (function(){

  function onlyDigits(s){ return String(s||'').replace(/\D/g,''); }

  function formatarCNPJ(value){
    const d = onlyDigits(value).slice(0,14);
    let out = d;
    if(d.length > 2)  out = d.slice(0,2) + '.' + d.slice(2);
    if(d.length > 5)  out = d.slice(0,2) + '.' + d.slice(2,5) + '.' + d.slice(5);
    if(d.length > 8)  out = d.slice(0,2) + '.' + d.slice(2,5) + '.' + d.slice(5,8) + '/' + d.slice(8);
    if(d.length > 12) out = d.slice(0,2) + '.' + d.slice(2,5) + '.' + d.slice(5,8) + '/' + d.slice(8,12) + '-' + d.slice(12);
    return out;
  }

  function validarCNPJ(cnpj){
    const d = onlyDigits(cnpj);
    if(d.length !== 14) return false;
    if(/^(\d)\1+$/.test(d)) return false;
    const calc = (base) => {
      let sum = 0, peso = base.length - 7;
      for(let i = 0; i < base.length; i++){
        sum += parseInt(base[i], 10) * peso--;
        if(peso < 2) peso = 9;
      }
      const r = sum % 11;
      return r < 2 ? 0 : 11 - r;
    };
    const d1 = calc(d.slice(0,12));
    const d2 = calc(d.slice(0,12) + d1);
    return d[12] === String(d1) && d[13] === String(d2);
  }

  /* Máximo garantido de pessoas trabalhando por dia
     para N funcionários em regime 5x2 (qualquer padrão). */
  function maxMinimoGarantido(n){
    if(!n || n < 1) return 0;
    return Math.floor(5 * n / 7);
  }

  function validarConfig(config, funcionarios){
    const erros = [];
    if(!config.mes || config.mes < 1 || config.mes > 12) erros.push('Mês inválido.');
    if(!config.ano || config.ano < 2020 || config.ano > 2100) erros.push('Ano inválido.');
    if(!config.inicio) erros.push('Informe a data de início (âncora do ciclo).');
    if(!config.minimo || config.minimo < 1) erros.push('Mínimo de funcionários deve ser pelo menos 1.');
    if(!funcionarios || !funcionarios.length) erros.push('Cadastre pelo menos um funcionário.');
    return erros;
  }

  function validarGeracao(config, funcionarios){
    const erros = validarConfig(config, funcionarios);
    const avisos = [];
    if(!erros.length){
      const maxMin = maxMinimoGarantido(funcionarios.length);
      if(config.minimo > maxMin){
        avisos.push(
          `Com ${funcionarios.length} funcionário(s) no regime 5x2, o máximo garantido ` +
          `todos os dias é ${maxMin}. Você pediu mínimo ${config.minimo}. ` +
          `A escala será gerada, mas alguns dias ficarão abaixo do mínimo e serão sinalizados.`
        );
      }
    }
    return { erros, avisos };
  }

  return { formatarCNPJ, validarCNPJ, maxMinimoGarantido, validarConfig, validarGeracao };
})();