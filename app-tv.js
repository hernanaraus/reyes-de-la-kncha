/* =====================================================================
   APP TV — PANTALLA GIGANTE / PROYECTOR EN VIVO (GRÁFICAS ORIGINALES)
   ===================================================================== */

let tvStopData = {};
let tvLiveSessions = {};
let tvTickInterval = null;

function inyectarEstilosYEsqueletoTV() {
  if (!document.getElementById('tvOriginalStyles')) {
    const style = document.createElement('style');
    style.id = 'tvOriginalStyles';
    style.textContent = `
      body.tv-mode {
        padding-top: 0 !important;
        overflow: hidden !important;
        user-select: none;
        background-color: #09090b;
      }
      #view-tv {
        position: fixed;
        inset: 0;
        display: flex;
        flex-direction: column;
        justify-content: space-between;
        padding: 1.8vh 3vw;
        z-index: 2000;
        background:
          radial-gradient(circle at 85% 20%, rgba(255, 77, 0, 0.25) 0%, transparent 48%),
          radial-gradient(circle at 15% 80%, rgba(255, 77, 0, 0.16) 0%, transparent 52%),
          linear-gradient(180deg, rgba(9, 9, 11, 0.82) 0%, rgba(9, 9, 11, 0.97) 100%),
          url('https://images.unsplash.com/photo-1546519638-68e109498ffc?auto=format&fit=crop&w=1600&q=80') center/cover no-repeat;
      }
      .tv-topbar {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-bottom: 2px solid rgba(255, 77, 0, 0.45);
        padding-bottom: 1.2vh;
      }
      .tv-brand-left { display: flex; align-items: center; gap: 1.2rem; }
      .tv-logo-rk {
        height: 9.5vh;
        max-height: 90px;
        object-fit: contain;
        mix-blend-mode: lighten;
        filter: drop-shadow(0 0 14px rgba(255, 77, 0, 0.5));
      }
      .tv-stop-info { border-left: 4px solid #ff4d00; padding-left: 1.1rem; }
      .tv-stop-title {
        font-family: 'Anton', sans-serif;
        font-size: clamp(1.5rem, 2.8vw, 2.6rem);
        text-transform: uppercase;
        letter-spacing: 1px;
        line-height: 1.05;
        color: #f8fafc;
      }
      .tv-stop-sub {
        font-family: 'Oswald', sans-serif;
        font-size: clamp(1rem, 1.6vw, 1.45rem);
        color: #ff4d00;
        text-transform: uppercase;
        letter-spacing: 1.5px;
      }
      .tv-logo-tf {
        height: 10.5vh;
        max-height: 100px;
        object-fit: contain;
        filter: drop-shadow(0 0 2px #ffffff) drop-shadow(0 0 16px rgba(255, 255, 255, 0.85));
      }
      .tv-rules-ticker {
        background: rgba(15, 15, 18, 0.94);
        border: 2px solid #ff4d00;
        border-radius: 10px;
        padding: 0.7vh 1.5vw;
        margin: 1vh auto 0;
        width: 100%;
        max-width: 1500px;
        display: flex;
        align-items: center;
        justify-content: center;
        gap: 1.2vw;
        box-shadow: 0 4px 20px rgba(255, 77, 0, 0.25);
      }
      .tv-rules-badge {
        font-family: 'Anton', sans-serif;
        font-size: clamp(1rem, 1.6vw, 1.45rem);
        color: #ff4d00;
        text-transform: uppercase;
        letter-spacing: 1px;
        white-space: nowrap;
      }
      .tv-rules-text {
        font-family: 'Oswald', sans-serif;
        font-size: clamp(0.95rem, 1.45vw, 1.35rem);
        color: #fff;
        text-transform: uppercase;
        letter-spacing: 0.8px;
      }
      .tv-stage {
        flex: 1;
        display: flex;
        flex-direction: column;
        justify-content: center;
        align-items: center;
        text-align: center;
        padding: 1vh 0;
      }
      .tv-idle-tag {
        background: #ff4d00;
        color: #000;
        font-family: 'Oswald', sans-serif;
        font-weight: 700;
        font-size: clamp(1.1rem, 2vw, 1.7rem);
        padding: 0.4rem 1.6rem;
        letter-spacing: 2px;
        text-transform: uppercase;
        transform: skewX(-10deg);
        margin-bottom: 1.5vh;
      }
      .tv-idle-title {
        font-family: 'Anton', sans-serif;
        font-size: clamp(3rem, 7.8vw, 7.2rem);
        text-transform: uppercase;
        line-height: 0.98;
        letter-spacing: 2px;
        color: #f8fafc;
      }
      .tv-idle-title span {
        display: block;
        color: #ff4d00;
        text-shadow: 0 0 40px rgba(255, 77, 0, 0.45);
      }
      .tv-champs-strip {
        width: 100%;
        max-width: 1450px;
        margin-top: 2.2vh;
        display: grid;
        grid-template-columns: repeat(5, 1fr);
        gap: 1vw;
      }
      .tv-champ-pill {
        background: rgba(18, 18, 22, 0.88);
        border: 1px solid rgba(255, 255, 255, 0.14);
        border-top: 4px solid rgba(255, 255, 255, 0.25);
        border-radius: 12px;
        padding: 1vh 0.8vw;
        text-align: center;
      }
      .tv-champ-pill.won {
        border-color: rgba(34, 197, 94, 0.55);
        border-top: 4px solid #22c55e;
        background: rgba(20, 35, 24, 0.9);
        box-shadow: 0 0 22px rgba(34, 197, 94, 0.2);
      }
      .tv-champ-cat {
        font-family: 'Oswald', sans-serif;
        font-size: clamp(0.75rem, 1.05vw, 0.95rem);
        color: #94a3b8;
        text-transform: uppercase;
        letter-spacing: 1px;
      }
      .tv-champ-winner {
        font-family: 'Anton', sans-serif;
        font-size: clamp(1.05rem, 1.55vw, 1.45rem);
        color: #4ade80;
        text-transform: uppercase;
        margin-top: 0.3vh;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .tv-champ-pending {
        font-family: 'Oswald', sans-serif;
        font-size: clamp(0.85rem, 1.15vw, 1rem);
        color: rgba(255, 255, 255, 0.35);
        margin-top: 0.3vh;
        text-transform: uppercase;
      }
      .tv-chosen-elected-box {
        background: linear-gradient(145deg, rgba(250, 204, 21, 0.25), rgba(255, 77, 0, 0.28));
        border: 4px solid #facc15;
        border-radius: 28px;
        padding: 4vh 6vw;
        box-shadow: 0 0 80px rgba(250, 204, 21, 0.4);
      }
      .tv-cat-pill {
        background: rgba(255, 77, 0, 0.18);
        border: 2px solid #ff4d00;
        color: #fff;
        font-family: 'Oswald', sans-serif;
        font-weight: 700;
        font-size: clamp(1.15rem, 2vw, 1.85rem);
        padding: 0.3rem 1.6rem;
        border-radius: 999px;
        text-transform: uppercase;
        letter-spacing: 2px;
        margin-bottom: 1.2vh;
      }
      .tv-clock {
        font-family: 'Anton', sans-serif;
        font-size: clamp(4.2rem, 10vw, 8.8rem);
        line-height: 0.95;
        letter-spacing: 4px;
        color: #fff;
        text-shadow: 0 0 30px rgba(255, 77, 0, 0.55);
        margin-bottom: 2vh;
      }
      .tv-clock.danger {
        color: #ef4444;
        animation: tvPulse 0.7s infinite alternate;
      }
      @keyframes tvPulse {
        from { opacity: 1; }
        to { opacity: 0.45; }
      }
      .tv-duel-board {
        display: grid;
        grid-template-columns: 1fr auto 1fr;
        gap: 3vw;
        width: 100%;
        max-width: 1500px;
        align-items: center;
      }
      .tv-team-box {
        background: rgba(18, 18, 22, 0.88);
        border: 2px solid rgba(255, 255, 255, 0.16);
        border-top: 8px solid #ff4d00;
        border-radius: 22px;
        padding: 3vh 2vw;
        box-shadow: 0 20px 50px rgba(0, 0, 0, 0.75);
      }
      .tv-team-name {
        font-family: 'Oswald', sans-serif;
        font-size: clamp(2rem, 4.2vw, 3.8rem);
        text-transform: uppercase;
        line-height: 1.08;
        margin-bottom: 1.5vh;
        color: #f8fafc;
        word-break: break-word;
      }
      .tv-team-score {
        font-family: 'Anton', sans-serif;
        font-size: clamp(6.5rem, 16vw, 14rem);
        color: #ff4d00;
        line-height: 0.92;
        text-shadow: 0 0 35px rgba(255, 77, 0, 0.4);
      }
      .tv-vs {
        font-family: 'Anton', sans-serif;
        font-size: clamp(2.5rem, 5vw, 4.5rem);
        color: #94a3b8;
      }
      .tv-triple-card {
        background: rgba(18, 18, 22, 0.9);
        border: 3px solid #ff4d00;
        border-radius: 24px;
        padding: 3.5vh 5vw;
        min-width: 58vw;
        box-shadow: 0 20px 60px rgba(255, 77, 0, 0.25);
      }
      .tv-triple-record {
        margin-top: 2.5vh;
        font-family: 'Oswald', sans-serif;
        font-size: clamp(1.3rem, 2.4vw, 2.1rem);
        color: #facc15;
        letter-spacing: 1px;
        text-transform: uppercase;
      }
      .tv-champ-name {
        font-family: 'Anton', sans-serif;
        font-size: clamp(3.5rem, 8.5vw, 7.5rem);
        color: #4ade80;
        text-transform: uppercase;
        line-height: 1.05;
        margin-top: 1vh;
      }
      .tv-footer {
        display: flex;
        justify-content: space-between;
        align-items: center;
        border-top: 1px solid rgba(255, 255, 255, 0.14);
        padding-top: 1.2vh;
        font-family: 'Oswald', sans-serif;
        font-size: clamp(0.9rem, 1.3vw, 1.15rem);
        color: #94a3b8;
        letter-spacing: 1px;
        text-transform: uppercase;
      }
    `;
    document.head.appendChild(style);
  }

  const tvView = document.getElementById('view-tv');
  if (!tvView) return;

  tvView.classList.remove('hidden');
  tvView.innerHTML = `
    <div class="tv-topbar">
      <div class="tv-brand-left">
        <img src="logo-reyes.png" alt="Reyes de la Kncha" class="tv-logo-rk" onerror="this.outerHTML='<div style=\\'font-family:Anton,sans-serif;font-size:2.4rem;color:#ff4d00;\\'>👑 REYES DE LA KNCHA</div>'" />
        <div class="tv-stop-info">
          <div class="tv-stop-title" id="tvStopName">REYES DE LA KNCHA</div>
          <div class="tv-stop-sub" id="tvStopComuna">STREETBALL CHILE</div>
        </div>
      </div>
      <img src="logo-tiempofuera.png" alt="Tiempo Fuera" class="tv-logo-tf" onerror="this.outerHTML='<div style=\\'font-family:Anton,sans-serif;font-style:italic;font-size:2.2rem;color:#fff;text-shadow:0 0 10px #fff;\\'>TIEMPO FUERA</div>'" />
    </div>

    <div class="tv-rules-ticker">
      <div class="tv-rules-badge">📋 REGLAS RÁPIDAS:</div>
      <div class="tv-rules-text" id="tvRulesBannerText">
        5 VS 5: 15 PTS O 8 MIN • 3 VS 3: 11 PTS O 5 MIN • 1 VS 1: 5 PTS O 2 MIN • TRIPLE = 2 PTS | TODO LO DEMÁS = 1 PT
      </div>
    </div>

    <div class="tv-stage" id="tvStageContent"></div>

    <div class="tv-footer">
      <span>De la pantalla a la kncha • Presiona F11 para pantalla completa</span>
      <span>Producción Oficial: Tiempo Fuera (@tiempofuera_cl)</span>
    </div>
  `;
}

function iniciarModoTV() {
  document.body.classList.add('tv-mode');

  ['mainHeader', 'mainControlContainer', 'mainFooter', 'publicPortalView', 'authModal'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.add('hidden');
  });

  inyectarEstilosYEsqueletoTV();

  REFS.STOP_ACTUAL.on('value', (snap) => {
    tvStopData = snap.val() || {};
    renderPantallaTVEnVivo();
  });

  REFS.LIVE_SESSIONS.on('value', (snap) => {
    tvLiveSessions = snap.val() || {};
    renderPantallaTVEnVivo();
  });

  if (tvTickInterval) clearInterval(tvTickInterval);
  tvTickInterval = setInterval(() => {
    renderPantallaTVEnVivo();
  }, 1000);

  renderPantallaTVEnVivo();
}

function formatearTiempoTV(seg) {
  const s = Math.max(0, parseInt(seg, 10) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function obtenerFranjaCampeonesTV() {
  const keysPrincipales = ['triples_infantil', 'triples_tc', '1v1', '3v3', '5v5'];
  const cats = tvStopData.categorias || {};

  const cards = keysPrincipales.map(k => {
    const corto = CAT_CONFIG[k]?.corto || k;
    const ganador = cats[k]?.ganador || '';
    if (ganador) {
      return `
        <div class="tv-champ-pill won">
          <div class="tv-champ-cat">👑 ${corto}</div>
          <div class="tv-champ-winner">${ganador}</div>
        </div>
      `;
    }
    return `
      <div class="tv-champ-pill">
        <div class="tv-champ-cat">${corto}</div>
        <div class="tv-champ-pending">En disputa</div>
      </div>
    `;
  }).join('');

  return `<div class="tv-champs-strip">${cards}</div>`;
}

function obtenerRecordTriplesTV(catKey, fase) {
  const puntajes = tvStopData.categorias?.[catKey]?.puntajesTriples || {};
  let maxPts = 0;
  let lider = '-';
  Object.values(puntajes).forEach(j => {
    const pts = fase === 'final' ? (j.final || 0) : (j.qualy || 0);
    if (pts > maxPts) {
      maxPts = pts;
      lider = j.nombre || '-';
    }
  });
  return { maxPts, lider };
}

function renderPantallaTVEnVivo() {
  const stopNameEl = document.getElementById('tvStopName');
  const stopComunaEl = document.getElementById('tvStopComuna');
  const rulesEl = document.getElementById('tvRulesBannerText');
  const stage = document.getElementById('tvStageContent');
  if (!stage) return;

  if (stopNameEl) stopNameEl.textContent = tvStopData.numeroStop || 'REYES DE LA KNCHA';
  if (stopComunaEl) stopComunaEl.textContent = tvStopData.comuna ? `${tvStopData.comuna} ${tvStopData.recinto ? '• ' + tvStopData.recinto : ''}` : 'STREETBALL CHILE';

  const sesionesActivas = Object.values(tvLiveSessions || {}).filter(s => s && s.activa);
  const sesion = sesionesActivas[0] || null;

  // 1. HAY UN DUELO EN VIVO EN CANCHA
  if (sesion && sesion.tipo === 'duelo') {
    const seg = sesion.tiempoRestanteSeg || 0;
    const peligro = seg <= 15 && seg > 0;
    if (rulesEl) {
      rulesEl.textContent = `${(sesion.categoriaTitulo || sesion.categoria).toUpperCase()}: META ${sesion.metaPts || 5} PUNTOS • TRIPLE = 2 PTS | TODO LO DEMÁS = 1 PT`;
    }

    stage.innerHTML = `
      <div class="tv-cat-pill">${sesion.categoriaTitulo || sesion.categoria} • EN VIVO</div>
      <div class="tv-clock ${peligro ? 'danger' : ''}">${formatearTiempoTV(seg)}</div>
      <div class="tv-duel-board">
        <div class="tv-team-box">
          <div class="tv-team-name">${sesion.equipoANombre || 'Lado A'}</div>
          <div class="tv-team-score">${sesion.puntosA || 0}</div>
        </div>
        <div class="tv-vs">VS</div>
        <div class="tv-team-box">
          <div class="tv-team-name">${sesion.equipoBNombre || 'Lado B'}</div>
          <div class="tv-team-score">${sesion.puntosB || 0}</div>
        </div>
      </div>
    `;
    return;
  }

  // 2. HAY UN LANZADOR DE TRIPLES EN VIVO EN CANCHA
  if (sesion && sesion.tipo === 'triples') {
    const seg = sesion.tiempoRestanteSeg || 0;
    const peligro = sesion.modalidad === 'tiempo' && seg <= 10 && seg > 0;
    const rec = obtenerRecordTriplesTV(sesion.categoria, sesion.fase);

    if (rulesEl) {
      rulesEl.textContent = sesion.modalidad === 'tiempo'
        ? `${(sesion.categoriaTitulo || 'TRIPLES').toUpperCase()}: TIME ATTACK CONTRARRELOJ • LOS 2 MEJORES PASAN A GRAN FINAL`
        : `${(sesion.categoriaTitulo || 'TRIPLES').toUpperCase()}: RONDA DE ${sesion.balones || 6} BALONES • LOS 2 MEJORES PASAN A GRAN FINAL`;
    }

    const indicadorTop = sesion.modalidad === 'tiempo'
      ? `<div class="tv-clock ${peligro ? 'danger' : ''}">${formatearTiempoTV(seg)}</div>`
      : `<div class="tv-clock" style="font-size:clamp(3rem, 6vw, 5.2rem); color:#facc15;">🏀 ${sesion.balones || 6} BALONES</div>`;

    stage.innerHTML = `
      <div class="tv-cat-pill">${sesion.categoriaTitulo || 'Triples'} • ${sesion.fase === 'final' ? '🏆 GRAN FINAL' : '🎯 CLASIFICATORIA'}</div>
      ${indicadorTop}
      <div class="tv-triple-card">
        <div style="font-family:'Oswald',sans-serif; font-size:1.5rem; color:#94a3b8; text-transform:uppercase; letter-spacing:2px;">En Cancha</div>
        <div class="tv-team-name" style="font-size:clamp(2.5rem, 5vw, 4.6rem); margin-top:0.5vh;">${sesion.jugadorNombre || 'Lanzador'}</div>
        <div class="tv-team-score">${sesion.puntosA || 0}</div>
      </div>
      <div class="tv-triple-record">🔥 Récord a Superar: <strong>${rec.maxPts} PTS</strong> (${rec.lider})</div>
    `;
    return;
  }

  // 3. ANUNCIO OFICIAL DE EL CHOSEN EN TV
  if (tvStopData.chosen && tvStopData.chosen.anunciadoEnTV && tvStopData.chosen.nombre) {
    if (rulesEl) {
      rulesEl.textContent = 'RECONOCIMIENTO OFICIAL DE LA COMUNA • CLASIFICADO DIRECTO A LA GRAN FINAL ANUAL';
    }
    stage.innerHTML = `
      <div class="tv-cat-pill" style="border-color:#facc15; color:#facc15;">⭐ Reconocimiento Máximo de la Comuna</div>
      <div class="tv-chosen-elected-box">
        <div style="font-family:'Oswald',sans-serif; font-size:2.1rem; letter-spacing:3px; text-transform:uppercase; color:#facc15;">⭐ EL CHOSEN ELECTO DEL STOP</div>
        <div class="tv-champ-name" style="color:#fff; text-shadow:0 0 30px rgba(250,204,21,0.6);">${tvStopData.chosen.nombre}</div>
      </div>
      ${obtenerFranjaCampeonesTV()}
    `;
    return;
  }

  // 4. PANTALLA PRINCIPAL EN ESPERA ("BUSCANDO AL REY DE LA KNCHA")
  if (rulesEl) {
    rulesEl.textContent = '5 VS 5: 15 PTS O 8 MIN • 3 VS 3: 11 PTS O 5 MIN • 1 VS 1: 5 PTS O 2 MIN • TRIPLE = 2 PTS | TODO LO DEMÁS = 1 PT';
  }

  stage.innerHTML = `
    <div class="tv-idle-tag">Liga Anual Oficial Streetball</div>
    <div class="tv-idle-title">BUSCANDO AL<span>REY DE LA KNCHA</span></div>
    ${obtenerFranjaCampeonesTV()}
  `;
}

// Arranque automático si se abre con ?tv=1
window.addEventListener('DOMContentLoaded', () => {
  const isTv = new URLSearchParams(window.location.search).get('tv') === '1';
  if (isTv) {
    iniciarModoTV();
  }
});
