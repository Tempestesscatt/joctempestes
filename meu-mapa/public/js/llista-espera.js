/* =====================================================================
   llista-espera.js · Avís "Properament" + llista d'espera dels plans
   ---------------------------------------------------------------------
   Els pagaments estan desactivats. Quan algú clica un pla de pagament,
   s'obre aquest avís: si s'hi apunta, es desa a Firebase quin pla vol,
   amb el seu nom i correu, per avisar-lo quan els plans estiguin actius.

   Ús:  window.obrirLlistaEspera({ pla: 'entusiasta', cicle: 'mensual' })
   Cal que la pàgina defineixi window._firebaseUser i window.loginWithGoogle.

   Es desa a /enquesta/respostes/{uid} (el mateix camí que feia servir
   l'antiga enquesta, que les regles de Firebase ja permeten), amb
   tipus: 'llista_espera' i avisar: true.
   ===================================================================== */
(function () {
  'use strict';

  const DB_URL = 'https://tempestescat-default-rtdb.europe-west1.firebasedatabase.app';
  const RUTA = DB_URL + '/enquesta/respostes';

  const PLANS = {
    entusiasta:   { nom: 'Entusiasta',   mensual: '3,99 € / mes', anual: '39,90 € / any' },
    professional: { nom: 'Professional', mensual: '8,99 € / mes', anual: '89,99 € / any' },
    equips:       { nom: 'Equips',       mensual: 'Preu personalitzat', anual: 'Preu personalitzat' }
  };

  // Preu del passi de temporada (amb descompte de reserva si toca), des de temporada.js.
  function preuTemporada(pla) {
    const T = window.TC_TEMPORADA;
    if (!T || !T.PREUS[pla]) return 'Preu personalitzat';
    const e = T.estat();
    return T.formatPreu(T.preu(pla)) + ' / temporada ' + e.any + (e.reserva ? ' (reserva)' : '');
  }
  const preuDe = (pla, cicle) => cicle === 'temporada' ? preuTemporada(pla) : ((PLANS[pla] || {})[cicle] || '');

  const esc = s => String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');

  /* ─────────── Estils (s'injecten una sola vegada) ─────────── */
  const CSS = `
.le-overlay{position:fixed;inset:0;z-index:100000;display:flex;align-items:center;justify-content:center;padding:20px;
  background:rgba(0,0,0,.55);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);opacity:0;transition:opacity .25s ease}
.le-overlay.on{opacity:1}
.le-modal{position:relative;width:100%;max-width:440px;max-height:calc(100dvh - 40px);overflow:auto;
  background:var(--card,#1a1a1a);color:var(--text,#f0f0f0);border:1px solid var(--line,#2a2a2a);border-radius:20px;
  padding:34px 30px 28px;box-shadow:0 30px 90px rgba(0,0,0,.5);text-align:center;font-family:var(--font,Inter,system-ui,sans-serif);
  transform:translateY(16px) scale(.97);transition:transform .35s cubic-bezier(.2,.8,.2,1)}
.le-overlay.on .le-modal{transform:none}
.le-x{position:absolute;top:14px;right:14px;width:34px;height:34px;border-radius:50%;border:1px solid var(--line,#2a2a2a);
  background:transparent;color:var(--muted,#a0a0a0);font-size:18px;line-height:1;cursor:pointer;transition:.2s}
.le-x:hover{color:var(--text,#f0f0f0);border-color:var(--muted,#a0a0a0)}
.le-ico{width:62px;height:62px;margin:0 auto 18px;border-radius:50%;display:flex;align-items:center;justify-content:center;
  font-size:24px;background:var(--accent-soft,#222);border:1px solid var(--line,#2a2a2a);color:var(--text,#f0f0f0)}
.le-ico.ok{background:#22c55e;border-color:#22c55e;color:#fff;animation:le-pop .5s cubic-bezier(.2,.8,.2,1)}
@keyframes le-pop{0%{transform:scale(0)}60%{transform:scale(1.12)}100%{transform:scale(1)}}
.le-modal h3{font-family:var(--display,'Space Grotesk',sans-serif);font-size:22px;font-weight:700;letter-spacing:-.02em;margin:0 0 10px;line-height:1.25}
.le-modal p{font-size:14.5px;line-height:1.65;color:var(--muted,#a0a0a0);margin:0 0 8px}
.le-modal p b{color:var(--text,#f0f0f0);font-weight:600}
.le-pla{display:inline-flex;align-items:center;gap:10px;margin:14px 0 20px;padding:9px 18px;border-radius:30px;
  background:var(--accent-soft,#222);border:1px solid var(--line,#2a2a2a);font-size:13px;font-weight:600}
.le-pla span{color:var(--muted,#a0a0a0);font-weight:500}
.le-btn{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;min-height:48px;padding:12px 20px;border-radius:28px;
  border:1px solid var(--text,#f0f0f0);background:var(--text,#f0f0f0);color:var(--bg,#0a0a0a);font-family:inherit;font-size:14.5px;font-weight:700;
  cursor:pointer;transition:opacity .2s,transform .2s}
.le-btn:hover{opacity:.88;transform:translateY(-1px)}
.le-btn[disabled]{opacity:.5;cursor:wait;transform:none}
.le-btn.ghost{background:transparent;color:var(--text,#f0f0f0);border-color:var(--line,#2a2a2a);margin-top:10px}
.le-btn.ghost:hover{border-color:var(--text,#f0f0f0)}
.le-mini{font-size:12px!important;margin-top:14px!important;opacity:.85}
.le-err{color:#ef4444!important;font-size:13px!important;margin-top:12px!important}
.le-spin{width:16px;height:16px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%;animation:le-gira .7s linear infinite}
@keyframes le-gira{to{transform:rotate(360deg)}}
@media (max-width:480px){.le-modal{padding:30px 20px 22px;border-radius:18px}.le-modal h3{font-size:20px}}
@media (prefers-reduced-motion:reduce){.le-overlay,.le-modal{transition:none}.le-ico.ok{animation:none}}
`;

  function injectarEstils() {
    if (document.getElementById('le-estils')) return;
    const s = document.createElement('style');
    s.id = 'le-estils';
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* ─────────── Estat ─────────── */
  let overlay = null;
  let actual = { pla: 'entusiasta', cicle: 'mensual' };
  let registrat = null; // pla al qual l'usuari ja està apuntat (o null)
  let ultimFocus = null;

  const usuari = () => window._firebaseUser || window._fbUser || null;

  async function api(metode, url, cos) {
    const u = usuari();
    if (!u) throw new Error('sense-sessio');
    const token = await u.getIdToken();
    const opts = { method: metode, cache: 'no-store', headers: { 'Content-Type': 'application/json' } };
    if (cos !== undefined) opts.body = JSON.stringify(cos);
    return fetch(url + '?auth=' + encodeURIComponent(token), opts);
  }

  async function llegirRegistre() {
    const u = usuari();
    if (!u) return null;
    try {
      const r = await api('GET', RUTA + '/' + encodeURIComponent(u.uid) + '.json');
      if (!r.ok) return null;
      return await r.json();
    } catch (e) { return null; }
  }

  async function desar() {
    const u = usuari();
    const anterior = (await llegirRegistre()) || {};
    const info = PLANS[actual.pla] || PLANS.entusiasta;
    // Es conserven les respostes antigues de l'enquesta (si n'hi havia).
    const cos = {
      pla: actual.pla,
      preu: preuDe(actual.pla, actual.cicle),
      cicle: actual.cicle,
      funcions: Array.isArray(anterior.funcions) ? anterior.funcions : [],
      comentari: anterior.comentari || '',
      equips_necessitats: anterior.equips_necessitats || '',
      equips_motiu: anterior.equips_motiu || '',
      avisar: true,
      nom: u.displayName || '',
      email: u.email || '',
      data: Date.now()
    };
    const r = await api('PUT', RUTA + '/' + encodeURIComponent(u.uid) + '.json', cos);
    if (!r.ok) throw new Error('firebase-' + r.status);
    try { localStorage.setItem('tc_llista_espera', actual.pla); } catch (e) {}
    registrat = actual.pla;
  }

  /* ─────────── Pantalles ─────────── */
  function chipPla() {
    const info = PLANS[actual.pla] || PLANS.entusiasta;
    const preu = preuDe(actual.pla, actual.cicle) || info.mensual;
    return `<div class="le-pla">Pla ${esc(info.nom)} <span>· ${esc(preu)}</span></div>`;
  }

  function pintar(estat, extra) {
    if (!overlay) return;
    const modal = overlay.querySelector('.le-modal');
    const info = PLANS[actual.pla] || PLANS.entusiasta;
    const u = usuari();
    let html = '<button class="le-x" type="button" aria-label="Tancar" data-le="tancar">×</button>';

    if (estat === 'fet') {
      html += `
        <div class="le-ico ok"><i class="fa-solid fa-check"></i></div>
        <h3>Ja ets a la llista!</h3>
        <p>T'avisarem a <b>${esc(u && u.email)}</b> i amb una notificació a la web quan el pla <b>${esc(info.nom)}</b> estigui disponible.</p>
        <p class="le-mini">Mentrestant, pots fer servir el pla Gratuït sense cap límit de temps.</p>
        <button class="le-btn" type="button" data-le="tancar" style="margin-top:18px">Perfecte</button>`;
    } else if (estat === 'carregant') {
      html += `
        <div class="le-ico"><span class="le-spin"></span></div>
        <h3>Un moment…</h3>
        <p>Estem comprovant el teu compte.</p>`;
    } else {
      const jaApuntat = registrat && u;
      const mateixPla = jaApuntat && registrat === actual.pla;
      html += `
        <div class="le-ico"><i class="fa-regular fa-bell"></i></div>
        <h3>${mateixPla ? 'Ja ets a la llista d\'espera' : 'Els plans de pagament arriben aviat'}</h3>`;

      if (mateixPla) {
        html += `<p>T'avisarem a <b>${esc(u.email)}</b> i amb una notificació a la web quan el pla <b>${esc(info.nom)}</b> estigui disponible.</p>${chipPla()}
          <button class="le-btn" type="button" data-le="tancar">D'acord</button>`;
      } else {
        html += `<p>Encara no cobrem cap pla. Apunta't a la llista d'espera i <b>t'avisarem per correu i amb una notificació a la web</b> quan estigui disponible.</p>${chipPla()}`;
        if (!u) {
          html += `<button class="le-btn" type="button" data-le="login"><i class="fa-brands fa-google"></i> Inicia sessió per apuntar-t'hi</button>
            <p class="le-mini">Necessitem el teu correu per poder-te avisar. No et cobrarem res.</p>`;
        } else {
          const canvi = jaApuntat ? `<p class="le-mini">Ara estàs apuntat al pla ${esc((PLANS[registrat] || {}).nom || registrat)}. Si continues, canviarem la teva preferència.</p>` : '';
          html += `<button class="le-btn" type="button" data-le="apuntar"><i class="fa-regular fa-bell"></i> Avisa'm quan estigui disponible</button>
            <p class="le-mini">T'avisarem a <b>${esc(u.email)}</b>. No et cobrarem res.</p>${canvi}`;
        }
      }
      if (extra) html += `<p class="le-err">${esc(extra)}</p>`;
    }
    modal.innerHTML = html;
    const primer = modal.querySelector('.le-btn') || modal.querySelector('.le-x');
    if (primer) primer.focus({ preventScroll: true });
  }

  async function refrescar() {
    if (!overlay) return;
    if (usuari()) {
      pintar('carregant');
      const reg = await llegirRegistre();
      registrat = reg && reg.avisar && reg.pla ? reg.pla : null;
    } else {
      registrat = null;
    }
    pintar('inici');
  }

  /* ─────────── Obrir / tancar ─────────── */
  function tancar() {
    if (!overlay) return;
    const o = overlay;
    overlay = null;
    o.classList.remove('on');
    document.documentElement.style.overflow = '';
    setTimeout(() => o.remove(), 260);
    if (ultimFocus && ultimFocus.focus) ultimFocus.focus({ preventScroll: true });
  }

  async function accio(tipus, boto) {
    if (tipus === 'tancar') return tancar();
    if (tipus === 'login') {
      if (typeof window.loginWithGoogle !== 'function') return;
      boto.disabled = true;
      boto.innerHTML = '<span class="le-spin"></span> Obrint Google…';
      await window.loginWithGoogle();
      // Esperem que Firebase actualitzi l'usuari (fins a 5 s).
      for (let i = 0; i < 25 && !usuari(); i++) await new Promise(r => setTimeout(r, 200));
      return refrescar();
    }
    if (tipus === 'apuntar') {
      boto.disabled = true;
      boto.innerHTML = '<span class="le-spin"></span> Desant…';
      try {
        await desar();
        pintar('fet');
      } catch (e) {
        pintar('inici', 'No s\'ha pogut desar. Torna-ho a provar d\'aquí a una estona.');
      }
    }
  }

  window.obrirLlistaEspera = function (opcions) {
    opcions = opcions || {};
    actual = {
      pla: PLANS[opcions.pla] ? opcions.pla : 'entusiasta',
      cicle: ['temporada', 'mensual', 'anual'].includes(opcions.cicle) ? opcions.cicle : 'temporada'
    };
    injectarEstils();
    if (overlay) tancar();
    ultimFocus = document.activeElement;

    overlay = document.createElement('div');
    overlay.className = 'le-overlay';
    overlay.innerHTML = '<div class="le-modal" role="dialog" aria-modal="true" aria-label="Llista d\'espera dels plans"></div>';
    overlay.addEventListener('click', e => {
      if (e.target === overlay) return tancar();
      const b = e.target.closest('[data-le]');
      if (b) accio(b.dataset.le, b);
    });
    document.body.appendChild(overlay);
    document.documentElement.style.overflow = 'hidden';
    requestAnimationFrame(() => overlay && overlay.classList.add('on'));
    refrescar();
  };

  document.addEventListener('keydown', e => { if (e.key === 'Escape' && overlay) tancar(); });
})();
