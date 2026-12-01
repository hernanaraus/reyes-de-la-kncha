/* =====================================================================
   APP TV — PROYECCIÓN EN VIVO CON CANCHA CENITAL NARANJO FLÚOR
   ===================================================================== */

function iniciarModoTV() {
  document.body.classList.add('tv-mode');
  document.getElementById('mainHeader').classList.add('hidden');
  document.getElementById('appMainContainer').classList.add('hidden');
  document.getElementById('mainFooter').classList.add('hidden');

  const tvRoot = document.getElementById('view-tv');
  tvRoot.classList.remove('hidden');

  let tvStopInfo = {};
  let tvSessions = {};
  let tvChosenAlert = { activo: false };

  const renderTV = () => {
    const sessionsArr = Object.values(tvSessions || {});
    const count = sessionsArr.length;

    const headerHtml = `
      <div class="tv-topbar">
        <div class="tv-brand-left">
          <img src="logo-reyes.png" alt="Reyes de la Kncha" class="tv-logo-rk"
               onerror="this.outerHTML='<div style=\'font-family:Anton,sans-serif;font-size:2.2rem;color:#ff4d00;\'>👑 REYES DE LA KNCHA</div>'" />
          <div class="tv-stop-info">
            <div class="tv-stop-title">${tvStopInfo.numeroStop || 'REYES DE LA KNCHA'}</div>
            <div class="tv-stop-sub">📍 ${tvStopInfo.comuna || 'STREETBALL CHILE'} • ${tvStopInfo.fecha || ''}</div>
          </div>
        </div>
        <div style="display:flex; align-items:center; gap:0.8rem;">
          <div style="text-align:right; font-size:0.75rem; color:var(--text-muted); text-transform:uppercase; font-weight:700;">Producción<br>Oficial</div>
          <img src="logo-tiempofuera.png" alt="Tiempo Fuera" class="tv-logo-tf"
               onerror="this.outerHTML='<div style=\'font-family:Anton,sans-serif;font-style:italic;font-size:1.8rem;color:#fff;\'>TIEMPO FUERA</div>'" />
        </div>
      </div>
    `;

    const footerHtml = `
      <div class="tv-footer">
        <span>🏀 REYES DE LA KNCHA — LIGA ANUAL STREETBALL CHILE</span>
        <span>${count > 1 ? `⚡ ${count} COMPETENCIAS EN SIMULTÁNEO` : 'DE LA PANTALLA A LA KNCHA'}</span>
      </div>
    `;

    // MODO ANUNCIO DE CHOSEN EN PANTALLA GIGANTE
    if (tvChosenAlert && tvChosenAlert.activo) {
      tvRoot.innerHTML = `
        ${headerHtml}
        <div class="tv-stage" style="background:radial-gradient(circle, rgba(250,204,21,0.28) 0%, rgba(9,9,11,0.96) 72%); border:3px solid var(--gold-chosen);">
          <div class="tv-overlay-layer" style="text-align:center;">
            <div style="background:var(--gold-chosen); color:#000; font-family:'Oswald',sans-serif; font-weight:800; font-size:clamp(1.2rem,2.4vw,2rem); padding:0.4rem 1.8rem; border-radius:999px; letter-spacing:3px; text-transform:uppercase; margin-bottom:2vh;">
              👑 ELECCIÓN OFICIAL DE LA PARADA 👑
            </div>
            <div style="font-family:'Anton',sans-serif; font-size:clamp(2.5rem,5vw,4.5rem); color:#fff; text-transform:uppercase; letter-spacing:2px;">
              EL CHOSEN DEL STOP ES:
            </div>
            <div style="font-family:'Anton',sans-serif; font-size:clamp(4.5rem,11vw,9.5rem); color:var(--gold-chosen); text-transform:uppercase; line-height:1; text-shadow:0 0 45px rgba(250,204,21,0.75); margin:2vh 0;">
              ⭐ ${tvChosenAlert.nombre} ⭐
            </div>
            <div style="font-family:'Oswald',sans-serif; font-size:clamp(1.4rem,2.8vw,2.4rem); color:#e2e8f0; text-transform:uppercase; letter-spacing:2px;">
              📍 ${tvChosenAlert.comuna || 'COMUNIDAD STREETBALL CHILE'} — CLASIFICADO A LA GRAN FINAL
            </div>
          </div>
        </div>
        ${footerHtml}
      `;
      return;
    }

    // MODO ESPERA (0 SCORERS ACTIVOS) -> MEDIA CANCHA CON CANASTA ABAJO
    if (count === 0) {
      tvRoot.innerHTML = `
        ${headerHtml}
        <div class="tv-stage">
          <div class="tv-court-bg">${svgMediaCanchaAbajo()}</div>
          <div class="tv-overlay-layer" style="text-align:center;">
            <div class="tv-cat-pill">EN VIVO DESDE LA KNCHA</div>
            <div style="font-family:'Anton',sans-serif; font-size:clamp(3.2rem,7.5vw,6.8rem); text-transform:uppercase; line-height:1.05; text-shadow:0 0 30px rgba(0,0,0,0.9);">
              BUSCANDO AL<br><span style="color:var(--orange-main);">REY DE LA KNCHA</span>
            </div>
            <div style="font-family:'Oswald',sans-serif; font-size:clamp(1.2rem,2.2vw,1.9rem); color:#e2e8f0; margin-top:1.5vh; letter-spacing:2px; text-transform:uppercase;">
              Inscripciones abiertas en el QR de mesa de control
            </div>
          </div>
        </div>
        ${footerHtml}
      `;
      return;
    }

    // 1 SCORER ACTIVO -> MEDIA CANCHA VISTA CENITAL CON CANASTA ORIENTADA ABAJO
    if (count === 1) {
      const s = sessionsArr[0];
      tvRoot.innerHTML = `
        ${headerHtml}
        <div class="tv-stage">
          <div class="tv-court-bg">${svgMediaCanchaAbajo()}</div>
          <div class="tv-overlay-layer">
            ${renderBloqueMarcadorTV(s, false)}
          </div>
        </div>
        ${footerHtml}
      `;
      return;
    }

    // 2 SCORERS EN PARALELO -> CANCHA COMPLETA CON DIVISIÓN CENTRAL Y CANASTAS IZQUIERDA / DERECHA
    if (count === 2) {
      tvRoot.innerHTML = `
        ${headerHtml}
        <div class="tv-stage">
          <div class="tv-court-bg">${svgCanchaCompletaHorizontal()}</div>
          <div class="tv-overlay-layer">
            <div class="tv-split-grid-2">
              <div class="tv-court-half-card">${renderBloqueMarcadorTV(sessionsArr[0], true)}</div>
              <div class="tv-court-half-card">${renderBloqueMarcadorTV(sessionsArr[1], true)}</div>
            </div>
          </div>
        </div>
        ${footerHtml}
      `;
      return;
    }

    // 3 O 4 SCORERS EN PARALELO -> GRILLA DE 4 MITADES
    tvRoot.innerHTML = `
      ${headerHtml}
      <div class="tv-stage">
        <div class="tv-court-bg">${svgCanchaCompletaHorizontal()}</div>
        <div class="tv-overlay-layer">
          <div class="tv-split-grid-4">
            ${sessionsArr.slice(0, 4).map(s => `<div class="tv-court-half-card">${renderBloqueMarcadorTV(s, true)}</div>`).join('')}
          </div>
        </div>
      </div>
      ${footerHtml}
    `;
  };

  REFS.STOP_ACTUAL.on('value', (snap) => {
    tvStopInfo = snap.val() || {};
    renderTV();
  });

  REFS.LIVE_SESSIONS.on('value', (snap) => {
    tvSessions = snap.val() || {};
    renderTV();
  });

  REFS.PANTALLA_TV.child('chosenAlert').on('value', (snap) => {
    tvChosenAlert = snap.val() || { activo: false };
    renderTV();
  });
}

function renderBloqueMarcadorTV(s, isCompact) {
  const segs = s.segundosRestantes ?? 0;
  const min = String(Math.floor(segs / 60)).padStart(2, '0');
  const sec = String(segs % 60).padStart(2, '0');

  if (s.tipo === 'triples') {
    return `
      <div style="text-align:center;">
        <div class="tv-cat-pill">${s.catTitulo || 'TRIPLES'}</div>
        ${segs > 0 ? `<div class="tv-clock ${isCompact ? 'compact' : ''} ${segs <= 10 ? 'danger' : ''}">${min}:${sec}</div>` : ''}
        <div style="font-family:'Oswald',sans-serif; font-size:clamp(1.8rem,3.5vw,3.4rem); text-transform:uppercase; color:#fff; margin-bottom:1vh;">
          🎯 ${s.equipoA || 'Lanzador'}
        </div>
        <div class="tv-team-score ${isCompact ? 'compact' : ''}">${s.ptsA || 0}</div>
        <div style="font-family:'Oswald',sans-serif; font-size:1.1rem; color:var(--text-muted); text-transform:uppercase; letter-spacing:1.5px;">Triples Convertidos</div>
      </div>
    `;
  }

  return `
    <div style="width:100%; text-align:center;">
      <div class="tv-cat-pill">${s.catTitulo || 'EN CANCHA'}</div>
      <div class="tv-clock ${isCompact ? 'compact' : ''} ${segs <= 15 ? 'danger' : ''}">${min}:${sec}</div>
      <div class="tv-duel-board" style="${isCompact ? 'gap:1vw;' : ''}">
        <div class="tv-team-box" style="${isCompact ? 'padding:1.2vh 0.8vw;' : ''}">
          <div class="tv-team-name" style="${isCompact ? 'font-size:clamp(1.2rem,2.1vw,2rem);' : ''}">${s.equipoA || 'Equipo A'}</div>
          <div class="tv-team-score ${isCompact ? 'compact' : ''}">${s.ptsA || 0}</div>
        </div>
        <div class="tv-vs" style="${isCompact ? 'font-size:1.8rem;' : ''}">VS</div>
        <div class="tv-team-box" style="${isCompact ? 'padding:1.2vh 0.8vw;' : ''}">
          <div class="tv-team-name" style="${isCompact ? 'font-size:clamp(1.2rem,2.1vw,2rem);' : ''}">${s.equipoB || 'Equipo B'}</div>
          <div class="tv-team-score ${isCompact ? 'compact' : ''}">${s.ptsB || 0}</div>
        </div>
      </div>
    </div>
  `;
}

/* SVG 1: MEDIA CANCHA CENITAL CON CANASTA ORIENTADA ABAJO (NARANJO FLÚOR) */
function svgMediaCanchaAbajo() {
  return `
    <svg class="tv-court-svg" viewBox="0 0 1000 600" preserveAspectRatio="none">
      <rect x="20" y="10" width="960" height="580" fill="none" stroke="#ff5e00" stroke-width="5" />
      <!-- Línea de media cancha arriba -->
      <path d="M 380 10 A 120 120 0 0 0 620 10" fill="none" stroke="#ff5e00" stroke-width="4" />
      <!-- Línea de 3 puntos hacia abajo -->
      <path d="M 110 590 L 110 380 A 390 360 0 0 1 890 380 L 890 590" fill="none" stroke="#ff5e00" stroke-width="5" />
      <!-- Pintura / Llave abajo -->
      <rect x="370" y="340" width="260" height="250" fill="rgba(255,94,0,0.06)" stroke="#ff5e00" stroke-width="4" />
      <circle cx="500" cy="340" r="130" fill="none" stroke="#ff5e00" stroke-width="4" />
      <!-- Tablero y Aro abajo -->
      <line x1="435" y1="545" x2="565" y2="545" stroke="#ff5e00" stroke-width="7" />
      <circle cx="500" cy="518" r="22" fill="none" stroke="#ff5e00" stroke-width="5" />
    </svg>
  `;
}

/* SVG 2: CANCHA COMPLETA HORIZONTAL CON CANASTAS A IZQUIERDA Y DERECHA (2+ SCORERS) */
function svgCanchaCompletaHorizontal() {
  return `
    <svg class="tv-court-svg" viewBox="0 0 1200 600" preserveAspectRatio="none">
      <rect x="16" y="16" width="1168" height="568" fill="none" stroke="#ff5e00" stroke-width="5" />
      <!-- Línea central y círculo -->
      <line x1="600" y1="16" x2="600" y2="584" stroke="#ff5e00" stroke-width="5" />
      <circle cx="600" cy="300" r="95" fill="none" stroke="#ff5e00" stroke-width="4" />
      <!-- Mitad Izquierda: Triple, Pintura y Aro -->
      <path d="M 16 75 L 180 75 A 260 225 0 0 1 180 525 L 16 525" fill="none" stroke="#ff5e00" stroke-width="4" />
      <rect x="16" y="210" width="210" height="180" fill="rgba(255,94,0,0.06)" stroke="#ff5e00" stroke-width="4" />
      <circle cx="226" cy="300" r="90" fill="none" stroke="#ff5e00" stroke-width="4" />
      <line x1="55" y1="255" x2="55" y2="345" stroke="#ff5e00" stroke-width="6" />
      <circle cx="78" cy="300" r="18" fill="none" stroke="#ff5e00" stroke-width="4" />
      <!-- Mitad Derecha: Triple, Pintura y Aro -->
      <path d="M 1184 75 L 1020 75 A 260 225 0 0 0 1020 525 L 1184 525" fill="none" stroke="#ff5e00" stroke-width="4" />
      <rect x="974" y="210" width="210" height="180" fill="rgba(255,94,0,0.06)" stroke="#ff5e00" stroke-width="4" />
      <circle cx="974" cy="300" r="90" fill="none" stroke="#ff5e00" stroke-width="4" />
      <line x1="1145" y1="255" x2="1145" y2="345" stroke="#ff5e00" stroke-width="6" />
      <circle cx="1122" cy="300" r="18" fill="none" stroke="#ff5e00" stroke-width="4" />
    </svg>
  `;
}
