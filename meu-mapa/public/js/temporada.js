/* =====================================================================
   temporada.js · Passi de temporada de tempestes
   ---------------------------------------------------------------------
   La temporada de tempestes a Catalunya va de l'1 d'abril al 30 de
   novembre. Fora de temporada (de l'1 de desembre al 31 de març) el
   passi es pot reservar per a la temporada següent amb descompte.
   Un cop comença la temporada, surt el preu normal.

   Ús:  const t = window.TC_TEMPORADA.estat();      // dates i si és reserva
        window.TC_TEMPORADA.preu('entusiasta')       // cèntims que toquen avui
   ===================================================================== */
(function () {
  'use strict';

  const INICI = { mes: 3, dia: 1 };   // 1 d'abril (mesos 0-11)
  const FI    = { mes: 10, dia: 30 }; // 30 de novembre

  // Preus en cèntims.
  const PREUS = {
    entusiasta:   { normal: 1999, reserva: 1599 },
    professional: { normal: 4499, reserva: 3599 }
  };

  function estat(ara) {
    ara = ara || new Date();
    const any = ara.getFullYear();
    const inici = new Date(any, INICI.mes, INICI.dia);
    const fi = new Date(any, FI.mes, FI.dia, 23, 59, 59);

    if (ara >= inici && ara <= fi) {
      return { any, enCurs: true, reserva: false, inici, fi };
    }
    const anyVinent = ara > fi ? any + 1 : any;
    return {
      any: anyVinent,
      enCurs: false,
      reserva: true,
      inici: new Date(anyVinent, INICI.mes, INICI.dia),
      fi: new Date(anyVinent, FI.mes, FI.dia, 23, 59, 59),
      // La reserva amb descompte s'acaba el dia abans que comenci la temporada.
      fiReserva: new Date(anyVinent, INICI.mes, INICI.dia - 1)
    };
  }

  function preu(pla, ara) {
    const p = PREUS[pla];
    if (!p) return null;
    return estat(ara).reserva ? p.reserva : p.normal;
  }

  const descompte = pla => {
    const p = PREUS[pla];
    return p ? Math.round((1 - p.reserva / p.normal) * 100) : 0;
  };

  // Textos llestos per mostrar.
  function textos(ara) {
    const e = estat(ara);
    return {
      titol: 'Temporada de tempestes ' + e.any,
      dates: "de l'1 d'abril al 30 de novembre de " + e.any,
      etiqueta: e.reserva ? 'Reserva anticipada' : 'Temporada en curs',
      detall: e.reserva
        ? "Reserva abans de l'1 d'abril i paga menys. Cobreix de l'1 d'abril al 30 de novembre de " + e.any + '.'
        : 'Temporada ' + e.any + ' en curs: accés fins al 30 de novembre de ' + e.any + '.'
    };
  }

  const formatPreu = cents => (cents / 100).toFixed(2).replace('.', ',') + ' €';

  window.TC_TEMPORADA = { PREUS, estat, preu, descompte, textos, formatPreu };
})();
