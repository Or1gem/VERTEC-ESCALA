
/* ==========================================================
   VERTEC ESCALA
   Gerador de escalas 5x2
   Versão melhorada

   Recursos:
   - Validação de dados
   - Distribuição equilibrada de folgas
   - Ciclo contínuo de 7 dias
   - Padrão 5x2 consecutivo ou alternado
   - Cálculo da cobertura diária
   - Identificação de dias abaixo do mínimo
   - Resumo de validação
   ========================================================== */

const Gerador = (function () {

  // ========================================================
  // 1. CONSTANTES
  // ========================================================

  const DIAS_SEMANA = [
    'DOM', 'SEG', 'TER', 'QUA',
    'QUI', 'SEX', 'SAB'
  ];

  const DIAS_SEMANA_LONG = [
    'Domingo',
    'Segunda-feira',
    'Terça-feira',
    'Quarta-feira',
    'Quinta-feira',
    'Sexta-feira',
    'Sábado'
  ];

  const MESES = [
    'Janeiro', 'Fevereiro', 'Março',
    'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro',
    'Outubro', 'Novembro', 'Dezembro'
  ];

  const MS_DIA = 86400000;

  const PADROES_VALIDOS = [
    'alternadas',
    'consecutivas'
  ];


  // ========================================================
  // 2. FUNÇÕES AUXILIARES
  // ========================================================

  function normalizarTexto(valor) {
    return String(valor || '')
      .trim()
      .replace(/\s+/g, ' ');
  }


  function normalizarPadrao(padrao) {

    const valor = normalizarTexto(padrao)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');

    if (
      valor === 'alternadas' ||
      valor === 'alternada'
    ) {
      return 'alternadas';
    }

    if (
      valor === 'consecutivas' ||
      valor === 'consecutiva'
    ) {
      return 'consecutivas';
    }

    return null;
  }


  function dataUTC(ano, mes, dia) {
    return Date.UTC(ano, mes - 1, dia);
  }


  function diferencaDias(data1, data2) {
    return Math.round(
      (data1 - data2) / MS_DIA
    );
  }


  function moduloPositivo(valor, divisor) {
    return ((valor % divisor) + divisor) % divisor;
  }


  function diasNoMes(ano, mes) {
    return new Date(
      ano,
      mes,
      0
    ).getDate();
  }


  function dataValida(data) {

    if (!/^\d{4}-\d{2}-\d{2}$/.test(data)) {
      return false;
    }

    const partes = data.split('-').map(Number);

    const ano = partes[0];
    const mes = partes[1];
    const dia = partes[2];

    const dataTeste = new Date(
      ano,
      mes - 1,
      dia
    );

    return (
      dataTeste.getFullYear() === ano &&
      dataTeste.getMonth() === mes - 1 &&
      dataTeste.getDate() === dia
    );
  }


  // ========================================================
  // 3. VALIDAÇÃO DOS PARÂMETROS
  // ========================================================

  function validarParametros(params) {

    const erros = [];
    const avisos = [];

    if (!params || typeof params !== 'object') {
      return {
        valido: false,
        erros: ['Configurações da escala não informadas.'],
        avisos
      };
    }

    const {
      ano,
      mes,
      inicio,
      padrao,
      minimo,
      funcionarios
    } = params;


    // Ano

    if (
      !Number.isInteger(Number(ano)) ||
      Number(ano) < 2000 ||
      Number(ano) > 2100
    ) {
      erros.push('Informe um ano válido entre 2000 e 2100.');
    }


    // Mês

    if (
      !Number.isInteger(Number(mes)) ||
      Number(mes) < 1 ||
      Number(mes) > 12
    ) {
      erros.push('Informe um mês válido entre 1 e 12.');
    }


    // Data âncora

    if (!inicio) {

      erros.push(
        'Informe a data de início do ciclo.'
      );

    } else if (!dataValida(String(inicio))) {

      erros.push(
        'A data de início informada é inválida.'
      );

    }


    // Padrão

    const padraoNormalizado = normalizarPadrao(padrao);

    if (!padraoNormalizado) {

      erros.push(
        'Selecione um padrão de folgas válido.'
      );

    }


    // Funcionários

    if (
      !Array.isArray(funcionarios) ||
      funcionarios.length === 0
    ) {

      erros.push(
        'Cadastre pelo menos um funcionário.'
      );

    } else {

      const nomes = new Set();
      const ids = new Set();

      funcionarios.forEach((funcionario, indice) => {

        if (!funcionario || typeof funcionario !== 'object') {

          erros.push(
            `Funcionário na posição ${indice + 1} inválido.`
          );

          return;
        }

        const nome = normalizarTexto(funcionario.nome);

        if (!nome) {

          erros.push(
            `O funcionário ${indice + 1} está sem nome.`
          );

          return;
        }

        const nomeNormalizado = nome.toLowerCase();

        if (nomes.has(nomeNormalizado)) {

          erros.push(
            `O funcionário "${nome}" está cadastrado mais de uma vez.`
          );

        }

        nomes.add(nomeNormalizado);


        if (
          funcionario.id !== undefined &&
          funcionario.id !== null
        ) {

          const id = String(funcionario.id);

          if (ids.has(id)) {

            erros.push(
              `Existe mais de um funcionário com o identificador ${id}.`
            );

          }

          ids.add(id);
        }

      });

    }


    // Mínimo diário

    if (
      !Number.isInteger(Number(minimo)) ||
      Number(minimo) < 1
    ) {

      erros.push(
        'O mínimo de funcionários por dia deve ser um número inteiro maior que zero.'
      );

    } else if (
      Array.isArray(funcionarios) &&
      Number(minimo) > funcionarios.length
    ) {

      avisos.push(
        `Você solicitou ${minimo} funcionários por dia, mas possui somente ${funcionarios.length} cadastrados.`
      );

    }


    return {
      valido: erros.length === 0,
      erros,
      avisos
    };

  }


  // ========================================================
  // 4. PADRÃO DE FOLGAS
  // ========================================================

  /*
    Retorna 7 posições.

    true  = folga
    false = trabalho

    Alternadas:
    2 folgas não consecutivas.

    Consecutivas:
    2 folgas seguidas.
  */

  function getOffPattern(pos, padrao) {

    const arr = new Array(7).fill(false);

    const tipo = normalizarPadrao(padrao);

    for (let dia = 0; dia < 7; dia++) {

      const k = moduloPositivo(
        dia + pos,
        7
      );

      if (tipo === 'consecutivas') {

        if (k === 5 || k === 6) {
          arr[dia] = true;
        }

      } else {

        if (k === 0 || k === 3) {
          arr[dia] = true;
        }

      }

    }

    return arr;

  }


  // ========================================================
  // 5. DISTRIBUIÇÃO EQUILIBRADA
  // ========================================================

  /*
    Distribui os funcionários entre 7 posições.

    O objetivo é reduzir a quantidade de pessoas
    de folga no mesmo dia.

    Isso aumenta a quantidade de funcionários
    trabalhando diariamente.
  */

  function distribuirPosicoes(n, padrao) {

    if (
      !Number.isInteger(n) ||
      n < 1
    ) {
      return [];
    }

    const tipo = normalizarPadrao(padrao);

    if (!tipo) {
      return [];
    }


    const quantidadeBase = Math.floor(n / 7);
    const resto = n % 7;

    const counts = new Array(7).fill(
      quantidadeBase
    );


    /*
      Para evitar concentração de folgas,
      utilizamos posições independentes.

      O padrão é cíclico, portanto
      as posições são avaliadas de 0 a 6.
    */

    const independentes = (
      tipo === 'consecutivas'
        ? [0, 2, 4]
        : [0, 1, 2]
    );

    const restantes = [
      0, 1, 2, 3, 4, 5, 6
    ].filter(
      pos => !independentes.includes(pos)
    );


    for (let i = 0; i < resto; i++) {

      if (i < independentes.length) {

        counts[independentes[i]]++;

      } else {

        counts[
          restantes[i - independentes.length]
        ]++;

      }

    }


    const positions = [];

    for (let pos = 0; pos < 7; pos++) {

      for (
        let i = 0;
        i < counts[pos];
        i++
      ) {

        positions.push(pos);

      }

    }

    return positions;

  }


  // ========================================================
  // 6. CÁLCULO DO CICLO
  // ========================================================

  function calcularDiaDoCiclo(
    ano,
    mes,
    dia,
    anchorUTC
  ) {

    const atualUTC = dataUTC(
      ano,
      mes,
      dia
    );

    const offset = diferencaDias(
      atualUTC,
      anchorUTC
    );

    return moduloPositivo(offset, 7);

  }


  // ========================================================
  // 7. VALIDAÇÃO DO PADRÃO 5X2
  // ========================================================

  /*
    Cada ciclo completo de 7 dias deve conter:

    5 dias de trabalho
    2 dias de folga

    A verificação utiliza a data âncora,
    inclusive quando o ciclo atravessa meses.
  */

  function validarCicloFuncionario(
    assignment,
    anchorUTC,
    ano,
    mes,
    dia
  ) {

    const inicioMesUTC = dataUTC(
      ano,
      mes,
      1
    );

    const diaAtualUTC = dataUTC(
      ano,
      mes,
      dia
    );

    const offsetAtual = diferencaDias(
      diaAtualUTC,
      anchorUTC
    );

    const inicioCicloUTC =
      anchorUTC +
      Math.floor(offsetAtual / 7) * 7 * MS_DIA;


    const fimCicloUTC =
      inicioCicloUTC + 6 * MS_DIA;


    // Verifica somente quando os sete dias
    // do ciclo estão dentro do período analisado.

    if (
      inicioCicloUTC < inicioMesUTC ||
      fimCicloUTC > dataUTC(
        ano,
        mes,
        diasNoMes(ano, mes)
      )
    ) {

      return null;

    }


    let trabalho = 0;
    let folga = 0;

    for (let i = 0; i < 7; i++) {

      const diaUTC =
        inicioCicloUTC + i * MS_DIA;

      const diaMes = new Date(diaUTC)
        .getUTCDate();

      const valor = assignment[diaMes - 1];

      if (valor === 'T') trabalho++;
      if (valor === 'F') folga++;

    }


    return (
      trabalho === 5 &&
      folga === 2
    );

  }


  // ========================================================
  // 8. VALIDAÇÃO DA COBERTURA DIÁRIA
  // ========================================================

  function validarCobertura(
    dailyCounts,
    minimo
  ) {

    const diasInsuficientes = [];

    dailyCounts.forEach((quantidade, indice) => {

      if (quantidade < minimo) {

        diasInsuficientes.push({

          dia: indice + 1,

          trabalhando: quantidade,

          minimo,

          faltam: minimo - quantidade

        });

      }

    });


    return {

      atendeMinimo:
        diasInsuficientes.length === 0,

      diasInsuficientes,

      quantidadeDiasInsuficientes:
        diasInsuficientes.length

    };

  }


  // ========================================================
  // 9. RESUMO DA ESCALA
  // ========================================================

  function calcularResumo(
    assignments,
    funcionarios,
    minimo
  ) {

    if (
      !assignments.length ||
      !assignments[0].length
    ) {

      return null;

    }


    const totalDias = assignments[0].length;

    const dailyCounts = [];

    let menorCobertura = Infinity;
    let maiorCobertura = 0;
    let somaCobertura = 0;


    for (let dia = 0; dia < totalDias; dia++) {

      let trabalhando = 0;

      for (
        let funcionario = 0;
        funcionario < assignments.length;
        funcionario++
      ) {

        if (
          assignments[funcionario][dia] === 'T'
        ) {

          trabalhando++;

        }

      }


      dailyCounts.push(trabalhando);

      menorCobertura = Math.min(
        menorCobertura,
        trabalhando
      );

      maiorCobertura = Math.max(
        maiorCobertura,
        trabalhando
      );

      somaCobertura += trabalhando;

    }


    const cobertura = validarCobertura(
      dailyCounts,
      minimo
    );


    return {

      totalFuncionarios: funcionarios.length,

      totalDias,

      totalJornadasDisponiveis:
        funcionarios.length * 5,

      menorCobertura,

      maiorCobertura,

      mediaDiaria:
        Number((somaCobertura / totalDias).toFixed(2)),

      minimoSolicitado: minimo,

      minimoGarantidoNoMes: menorCobertura,

      atendeMinimo: cobertura.atendeMinimo,

      diasInsuficientes:
        cobertura.diasInsuficientes,

      quantidadeDiasInsuficientes:
        cobertura.quantidadeDiasInsuficientes

    };

  }


  // ========================================================
  // 10. VALIDAÇÃO COMPLETA DA ESCALA GERADA
  // ========================================================

  function validarEscala(escala) {

    const erros = [];
    const avisos = [];


    if (!escala) {

      return {

        valido: false,

        erros: [
          'Escala não encontrada.'
        ],

        avisos: []

      };

    }


    if (
      !Array.isArray(escala.funcionarios) ||
      !Array.isArray(escala.assignments)
    ) {

      return {

        valido: false,

        erros: [
          'Estrutura da escala inválida.'
        ],

        avisos: []

      };

    }


    if (
      escala.funcionarios.length !==
      escala.assignments.length
    ) {

      erros.push(
        'A quantidade de funcionários não corresponde à quantidade de linhas da escala.'
      );

    }


    const totalDias = diasNoMes(
      escala.ano,
      escala.mes
    );


    escala.assignments.forEach(
      (assignment, indice) => {

        if (
          !Array.isArray(assignment) ||
          assignment.length !== totalDias
        ) {

          erros.push(
            `A linha do funcionário ${indice + 1} possui quantidade incorreta de dias.`
          );

          return;

        }


        assignment.forEach((valor, dia) => {

          if (
            valor !== 'T' &&
            valor !== 'F'
          ) {

            erros.push(
              `Valor inválido na linha ${indice + 1}, dia ${dia + 1}.`
            );

          }

        });

      }
    );


    if (erros.length > 0) {

      return {

        valido: false,

        erros,

        avisos

      };

    }


    const anchor = new Date(
      escala.inicio + 'T00:00:00'
    );

    const anchorUTC = Date.UTC(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate()
    );


    let ciclosVerificados = 0;


    escala.assignments.forEach(
      (assignment) => {

        for (
          let dia = 1;
          dia <= totalDias;
          dia++
        ) {

          const resultado = validarCicloFuncionario(
            assignment,
            anchorUTC,
            escala.ano,
            escala.mes,
            dia
          );

          if (resultado !== null) {

            ciclosVerificados++;

            if (!resultado) {

              erros.push(
                `Existe um ciclo diferente de 5 dias de trabalho e 2 de folga no dia ${dia}.`
              );

            }

            break;

          }

        }

      }
    );


    const resumo = calcularResumo(
      escala.assignments,
      escala.funcionarios,
      escala.minimo
    );


    if (
      resumo &&
      !resumo.atendeMinimo
    ) {

      avisos.push(
        `${resumo.quantidadeDiasInsuficientes} dia(s) estão abaixo do mínimo solicitado.`
      );

    }


    if (ciclosVerificados === 0) {

      avisos.push(
        'Não foi possível verificar um ciclo semanal completo dentro do mês. A sequência foi calculada pela data âncora.'
      );

    }


    return {

      valido: erros.length === 0,

      erros,

      avisos,

      resumo,

      ciclosVerificados

    };

  }


  // ========================================================
  // 11. GERAÇÃO DA ESCALA COMPLETA
  // ========================================================

  function gerar(params) {

    // Validação inicial

    const validacaoParametros =
      validarParametros(params);


    if (!validacaoParametros.valido) {

      return {

        ok: false,

        erro: validacaoParametros.erros.join(' '),

        erros: validacaoParametros.erros,

        avisos: validacaoParametros.avisos

      };

    }


    const ano = Number(params.ano);
    const mes = Number(params.mes);
    const inicio = String(params.inicio);

    const padrao = normalizarPadrao(
      params.padrao
    );

    const minimo = Number(params.minimo);


    const funcionarios = params.funcionarios.map(
      (f, indice) => ({

        id:
          f.id !== undefined && f.id !== null
            ? f.id
            : `func_${indice + 1}`,

        nome: normalizarTexto(f.nome)

      })
    );


    // Data âncora

    const anchor = new Date(
      inicio + 'T00:00:00'
    );

    const anchorUTC = Date.UTC(
      anchor.getFullYear(),
      anchor.getMonth(),
      anchor.getDate()
    );


    // Quantidade de dias do mês

    const totalDias = diasNoMes(
      ano,
      mes
    );


    // Distribuição dos funcionários

    const positions = distribuirPosicoes(
      funcionarios.length,
      padrao
    );


    // Geração das linhas individuais

    const assignments = funcionarios.map(
      (funcionario, indice) => {

        const posicao = positions[indice];

        const offPattern = getOffPattern(
          posicao,
          padrao
        );

        const dias = [];


        for (
          let dia = 1;
          dia <= totalDias;
          dia++
        ) {

          const ciclo = calcularDiaDoCiclo(
            ano,
            mes,
            dia,
            anchorUTC
          );


          dias.push(
            offPattern[ciclo] ? 'F' : 'T'
          );

        }


        return dias;

      }
    );


    // Contagem diária

    const dailyCounts = [];

    for (
      let dia = 0;
      dia < totalDias;
      dia++
    ) {

      let trabalhando = 0;

      for (
        let funcionario = 0;
        funcionario < funcionarios.length;
        funcionario++
      ) {

        if (
          assignments[funcionario][dia] === 'T'
        ) {

          trabalhando++;

        }

      }

      dailyCounts.push(trabalhando);

    }


    // Resumo matemático

    const resumo = calcularResumo(
      assignments,
      funcionarios,
      minimo
    );


    // Estrutura da escala

    const escala = {

      id:
        'esc_' +
        Date.now() +
        '_' +
        Math.random().toString(36).slice(2, 8),

      createdAt: new Date().toISOString(),

      ano,

      mes,

      inicio,

      padrao,

      minimo,

      funcionarios,

      positions,

      assignments,

      dailyCounts,

      resumo,

      status: 'rascunho'

    };


    // Validação final

    const validacao = validarEscala(
      escala
    );


    escala.validacao = validacao;


    return {

      ok: true,

      escala,

      avisos: [
        ...validacaoParametros.avisos,
        ...validacao.avisos
      ]

    };

  }


  // ========================================================
  // 12. FUNÇÕES DE CONSULTA
  // ========================================================

  function nomeMes(mes) {

    return MESES[mes - 1] || '';

  }


  function diaSemana(ano, mes, dia) {

    return DIAS_SEMANA[
      new Date(ano, mes - 1, dia).getDay()
    ];

  }


  function diaSemanaLong(ano, mes, dia) {

    return DIAS_SEMANA_LONG[
      new Date(ano, mes - 1, dia).getDay()
    ];

  }


  function obterCobertura(escala, dia) {

    if (
      !escala ||
      !Array.isArray(escala.dailyCounts)
    ) {

      return null;

    }

    if (
      !Number.isInteger(dia) ||
      dia < 1 ||
      dia > escala.dailyCounts.length
    ) {

      return null;

    }

    return {

      dia,

      trabalhando: escala.dailyCounts[dia - 1],

      minimo: escala.minimo,

      atende:
        escala.dailyCounts[dia - 1] >= escala.minimo,

      faltam: Math.max(
        0,
        escala.minimo - escala.dailyCounts[dia - 1]
      )

    };

  }


  // ========================================================
  // 13. EXPORTAÇÃO DA API
  // ========================================================

  return {

    gerar,

    validarParametros,

    validarEscala,

    validarCobertura,

    calcularResumo,

    getOffPattern,

    distribuirPosicoes,

    calcularDiaDoCiclo,

    obterCobertura,

    nomeMes,

    diaSemana,

    diaSemanaLong,

    MESES,

    DIAS_SEMANA,

    DIAS_SEMANA_LONG

  };

})();
