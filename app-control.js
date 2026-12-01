/* =====================================================================
   APP CONTROL — MESA DE CONTROL COMPACTA (GESTORES / SCORERS / ADMIN)
   ===================================================================== */

let staffTabActual = 'cancha';       // 'cancha' | 'parada' | 'chosen' | 'staff'
let paradaSubTabActual = 'datos';    // 'datos' | 'parametros'
let paramCatSeleccionada = 'triples_tc';
let catOperativaActiva = 'triples_tc';
let liveSessionsCache = {};
let timerIntervalsStaff = {};

function inicializarMesaControlStaff(role) {
  REFS.LIVE_SESSIONS.on('value', (snap) => {
    liveSessionsCache = snap.val() || {};
    if (staffTabActual === 'cancha') {
      renderMarcadoresActivosStaff();
    }
  });

  renderMesaControlShell(role);
}

function cambiarTabStaff(tab) {
  staffTabActual = tab;
  renderMesaControlShell(currentUserRole);
}

function cambiarSubTabParada(subTab) {
  paradaSubTabActual = subTab;
  renderTabParadaYCupos();
}

function seleccionarCategoriaParametros(catKey) {
  paramCatSeleccionada = catKey;
  renderFormularioParametrosCategoria();
}

function seleccionarCategoriaOperativa(catKey) {
  catOperativaActiva = catKey;
  renderTarjetasCompetenciasStaff();
}

function renderMesaControlShell(role) {
  const container = document.getElementById('view-staff-control');
  if (!container) return;

  const canConfig = canConfigureStopsAndRoles(role);
  const canOperate = isGestorOrAdmin(role);

  container.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.75rem; margin-bottom:1rem; padding-bottom:0.85rem; border-bottom:1px solid var(--border-subtle);">
      <div>
        <h2 style="font-family:'Anton',sans-serif; font-size:1.75rem; color:var(--orange-main); text-transform:uppercase; line-height:1.1;">
          🎛️ MESA DE CONTROL — ${currentStopCache.activo ? currentStopCache.numeroStop : 'SIN STOP ACTIVO'}
        </h2>
        <div style="font-size:0.8rem; color:var(--text-muted);">
          ${currentStopCache.activo ? `📍 ${currentStopCache.comuna} • Código QR: <strong style="color:var(--gold-chosen);">${currentStopCache.qrToken || '----'}</strong>` : 'Activa una parada en la pestaña "Parada y Cupos" para abrir el Check-in.'}
        </div>
      </div>

      <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
        <button class="${staffTabActual === 'cancha' ? 'btn-primary' : 'btn-secondary'}" onclick="cambiarTabStaff('cancha')">🏀 Cancha en Vivo</button>
        ${canConfig ? `<button class="${staffTabActual === 'parada' ? 'btn-primary' : 'btn-secondary'}" onclick="cambiarTabStaff('parada')">📅 Parada y Cupos</button>` : ''}
        ${canOperate ? `<button class="${staffTabActual === 'chosen' ? 'btn-primary' : 'btn-secondary'}" onclick="cambiarTabStaff('chosen')">⭐ Chosen y Cierre</button>` : ''}
        ${canConfig ? `<button class="${staffTabActual === 'staff' ? 'btn-primary' : 'btn-secondary'}" onclick="cambiarTabStaff('staff')">👥 Staff</button>` : ''}
      </div>
    </div>

    <div id="staffTabBody"></div>
  `;

  if (staffTabActual === 'cancha') renderTabCanchaEnVivo();
  else if (staffTabActual === 'parada' && canConfig) renderTabParadaYCupos();
  else if (staffTabActual === 'chosen' && canOperate) renderTabChosenYCierre();
  else if (staffTabActual === 'staff' && canConfig) renderTabStaffRoles();
  else renderTabCanchaEnVivo();
}

/* =====================================================================
   PESTAÑA 1: CANCHA EN VIVO (MARCADORES + COLAS COMPACTAS)
   ===================================================================== */
function renderTabCanchaEnVivo() {
  const body = document.getElementById('staffTabBody');
  if (!body) return;

  body.innerHTML = `
    <div id="staffLiveScoreboardsArea"></div>
    <div id="staffCategoriesCompactArea"></div>
  `;

  renderMarcadoresActivosStaff();
  renderTarjetasCompetenciasStaff();
}

function formatearMinSeg(totalSeg) {
  const s = Math.max(0, parseInt(totalSeg, 10) || 0);
  const mins = Math.floor(s / 60);
  const secs = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function renderMarcadoresActivosStaff() {
  const area = document.getElementById('staffLiveScoreboardsArea');
  if (!area) return;

  const sesiones = Object.entries(liveSessionsCache || {}).filter(([, s]) => s && s.activa);
  if (sesiones.length === 0) {
    area.innerHTML = '';
    return;
  }

  area.innerHTML = sesiones.map(([sessionId, s]) => {
    const esTriples = s.tipo === 'triples';
    const tiempoStr = formatearMinSeg(s.tiempoRestanteSeg);
    const dangerClass = (s.tiempoRestanteSeg <= 10 && s.enCurso) ? 'danger' : '';

    if (esTriples) {
      return `
        <div class="scoreboard-box">
          <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
            <div>
              <span class="status-pill">EN VIVO • ${s.categoriaTitulo || s.categoria}</span>
              <h3 style="font-family:'Anton',sans-serif; font-size:1.6rem; margin-top:0.3rem;">🎯 ${s.jugadorNombre || 'Lanzador'} (${s.fase === 'final' ? 'FINAL' : 'CLASIFICATORIA'})</h3>
            </div>
            ${s.modalidad === 'tiempo' ? `<div class="timer-digits ${dangerClass}" id="timer_${sessionId}">${tiempoStr}</div>` : `<div class="status-pill" style="font-size:0.95rem;">🏀 Modalidad: ${s.balones || 6} Balones</div>`}
          </div>

          <div style="display:flex; align-items:center; justify-content:space-between; flex-wrap:wrap; gap:1rem; margin-top:1rem;">
            <div style="display:flex; align-items:center; gap:0.75rem;">
              <span style="font-family:'Anton',sans-serif; font-size:3.5rem; color:var(--orange-main); line-height:1;">${s.puntosA || 0} PTS</span>
              <div style="display:flex; gap:0.4rem;">
                <button class="btn-pt btn-pt-1" onclick="sumarPuntosLive('${sessionId}', 'A', 1)">+1</button>
                <button class="btn-pt btn-pt-2" onclick="sumarPuntosLive('${sessionId}', 'A', 2)">+2 Money</button>
                <button class="btn-pt btn-pt-minus" onclick="sumarPuntosLive('${sessionId}', 'A', -1)">-1</button>
              </div>
            </div>

            <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
              ${s.modalidad === 'tiempo' ? `<button class="btn-secondary" onclick="toggleCronometroLive('${sessionId}')">${s.enCurso ? '⏸️ Pausar' : '▶️ Iniciar Tiempo'}</button>` : ''}
              <button class="btn-success" onclick="finalizarSesionLive('${sessionId}')">✅ Guardar Puntaje y Cerrar</button>
            </div>
          </div>
        </div>
      `;
    }

    return `
      <div class="scoreboard-box">
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.5rem;">
          <span class="status-pill">EN CANCHA • ${s.categoriaTitulo || s.categoria} (Meta: ${s.metaPts || 5} pts)</span>
          <div style="display:flex; align-items:center; gap:0.5rem;">
            <div class="timer-digits ${dangerClass}" id="timer_${sessionId}">${tiempoStr}</div>
            <button class="btn-secondary" onclick="toggleCronometroLive('${sessionId}')">${s.enCurso ? '⏸️' : '▶️'}</button>
          </div>
        </div>

        <div class="versus-grid">
          <div class="team-score-card">
            <div class="team-name">${s.equipoANombre || 'Lado A'}</div>
            <div class="team-pts">${s.puntosA || 0}</div>
            <div style="display:flex; justify-content:center; gap:0.4rem;">
              <button class="btn-pt btn-pt-1" onclick="sumarPuntosLive('${sessionId}', 'A', 1)">+1</button>
              <button class="btn-pt btn-pt-2" onclick="sumarPuntosLive('${sessionId}', 'A', 2)">+2</button>
              <button class="btn-pt btn-pt-minus" onclick="sumarPuntosLive('${sessionId}', 'A', -1)">-1</button>
            </div>
          </div>

          <div style="font-family:'Anton',sans-serif; font-size:2rem; color:var(--text-muted); text-align:center;">VS</div>

          <div class="team-score-card">
            <div class="team-name">${s.equipoBNombre || 'Lado B'}</div>
            <div class="team-pts">${s.puntosB || 0}</div>
            <div style="display:flex; justify-content:center; gap:0.4rem;">
              <button class="btn-pt btn-pt-1" onclick="sumarPuntosLive('${sessionId}', 'B', 1)">+1</button>
              <button class="btn-pt btn-pt-2" onclick="sumarPuntosLive('${sessionId}', 'B', 2)">+2</button>
              <button class="btn-pt btn-pt-minus" onclick="sumarPuntosLive('${sessionId}', 'B', -1)">-1</button>
            </div>
          </div>
        </div>

        <div style="display:flex; justify-content:flex-end; gap:0.6rem; margin-top:1rem; flex-wrap:wrap;">
          <button class="btn-danger" onclick="cancelarSesionLive('${sessionId}')">✕ Cancelar</button>
          <button class="btn-success" onclick="finalizarSesionLive('${sessionId}')">🏆 Finalizar Partido y Registrar Ganador</button>
        </div>
      </div>
    `;
  }).join('');
}

function renderTarjetasCompetenciasStaff() {
  const area = document.getElementById('staffCategoriesCompactArea');
  if (!area) return;

  const keys = Object.keys(CAT_CONFIG);
  if (!keys.includes(catOperativaActiva)) catOperativaActiva = 'triples_tc';

  const catNode = currentStopCache.categorias?.[catOperativaActiva] || {};
  const base = CAT_CONFIG[catOperativaActiva];
  const cfg = catNode.config || {};
  const inscritos = catNode.inscritos || [];
  const cupoMax = cfg.cupoMax || base.cupoDefault;
  const abierta = cfg.inscripcionesAbiertas !== false;

  const tabsHtml = keys.map(k => {
    const cnt = (currentStopCache.categorias?.[k]?.inscritos || []).length;
    const max = currentStopCache.categorias?.[k]?.config?.cupoMax || CAT_CONFIG[k].cupoDefault;
    return `<button class="${catOperativaActiva === k ? 'btn-primary' : 'btn-secondary'}" style="padding:0.45rem 0.8rem; font-size:0.8rem;" onclick="seleccionarCategoriaOperativa('${k}')">${CAT_CONFIG[k].corto} (${cnt}/${max})</button>`;
  }).join('');

  let contenidoCola = '';
  if (base.tipo === 'triples') {
    const lista = Object.values(catNode.puntajesTriples || {});
    contenidoCola = lista.length === 0
      ? `<p style="color:var(--text-muted); font-size:0.86rem;">Aún no hay lanzadores inscritos en ${base.titulo}.</p>`
      : lista.map(j => `
          <div class="match-card">
            <div>
              <strong>${j.nombre}</strong>
              <span style="font-size:0.78rem; color:var(--text-muted); margin-left:0.5rem;">Qualy: <strong style="color:var(--orange-main);">${j.qualy || 0}</strong> | Final: <strong style="color:var(--gold-chosen);">${j.final || 0}</strong></span>
            </div>
            <div style="display:flex; gap:0.4rem;">
              <button class="btn-primary" style="padding:0.4rem 0.75rem; font-size:0.8rem;" onclick="iniciarTurnoTriples('${catOperativaActiva}', '${j.id}', 'qualy')">🎯 Lanzar Qualy</button>
              <button class="btn-gold" style="padding:0.4rem 0.75rem; font-size:0.8rem;" onclick="iniciarTurnoTriples('${catOperativaActiva}', '${j.id}', 'final')">👑 Final</button>
            </div>
          </div>
        `).join('');
  } else if (catOperativaActiva === '1v1') {
    const partidos = catNode.partidos || [];
    contenidoCola = partidos.length === 0
      ? `<p style="color:var(--text-muted); font-size:0.86rem;">Los cruces 1v1 se generan automáticamente al hacer check-in 2 jugadores.</p>`
      : partidos.map((m, idx) => `
          <div class="match-card ${m.estado === 'finalizado' ? 'done-match' : ''}">
            <div>
              <strong>#${idx + 1}: ${m.jugadorANombre} vs ${m.jugadorBNombre}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">
                ${m.estado === 'finalizado' ? `🏆 Ganador: <strong style="color:var(--green-win);">${m.ganadorNombre}</strong> (${m.puntosA}-${m.puntosB})` : 'Pendiente en cola'}
              </div>
            </div>
            ${m.estado !== 'finalizado' ? `<button class="btn-primary" style="padding:0.4rem 0.8rem; font-size:0.8rem;" onclick="iniciarPartidoDuelo('${catOperativaActiva}', ${idx})">🏀 A Cancha</button>` : ''}
          </div>
        `).join('');
  } else {
    const equipos = Object.values(catNode.equipos || {});
    contenidoCola = equipos.length === 0
      ? `<p style="color:var(--text-muted); font-size:0.86rem;">No hay equipos inscritos en ${base.titulo} todavía.</p>`
      : equipos.map(eq => `
          <div class="match-card">
            <div>
              <strong>🛡️ ${eq.nombre}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">Jugadores: ${(eq.integrantesNombres || []).join(', ') || 'Sin integrantes'}</div>
            </div>
          </div>
        `).join('');
  }

  area.innerHTML = `
    <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:0.85rem;">
      ${tabsHtml}
    </div>

    <div class="panel-box">
      <h3>
        <span>${base.titulo} (${inscritos.length}/${cupoMax} ${base.unidadCupo})</span>
        <div style="display:flex; gap:0.5rem; align-items:center;">
          <button class="${abierta ? 'btn-danger' : 'btn-success'}" style="padding:0.35rem 0.75rem; font-size:0.78rem;" onclick="toggleInscripcionesCategoria('${catOperativaActiva}')">
            ${abierta ? '🔒 Cerrar Inscripción' : '🔓 Abrir Inscripción'}
          </button>
        </div>
      </h3>
      <div style="margin-top:0.75rem;">
        ${contenidoCola}
      </div>
    </div>
  `;
}

/* =====================================================================
   PESTAÑA 2: PARADA Y CUPOS (DISEÑO COMPACTO CON SUB-PESTAÑAS)
   ===================================================================== */
function renderTabParadaYCupos() {
  const body = document.getElementById('staffTabBody');
  if (!body) return;

  body.innerHTML = `
    <div class="modal-tabs" style="max-width:520px; margin-bottom:1rem;">
      <button class="modal-tab-btn ${paradaSubTabActual === 'datos' ? 'active' : ''}" onclick="cambiarSubTabParada('datos')">
        1. Parada Activa y QR
      </button>
      <button class="modal-tab-btn ${paradaSubTabActual === 'parametros' ? 'active' : ''}" onclick="cambiarSubTabParada('parametros')">
        2. Cupos y Reglas por Categoría
      </button>
    </div>

    <div id="paradaSubTabContent"></div>
  `;

  if (paradaSubTabActual === 'datos') {
    renderFormularioDatosParada();
  } else {
    renderFormularioParametrosCategoria();
  }
}

function renderFormularioDatosParada() {
  const box = document.getElementById('paradaSubTabContent');
  if (!box) return;

  const st = currentStopCache;
  const esActivo = Boolean(st.activo);

  box.innerHTML = `
    <div class="dashboard-grid-2">
      <div class="panel-box">
        <h3>
          <span>📍 Configurar Parada (Stop)</span>
          <span class="status-pill" style="${esActivo ? 'color:#4ade80; border-color:#4ade80; background:rgba(34,197,94,0.12);' : ''}">
            ${esActivo ? '🟢 ACTIVO EN CANCHA' : '⏸️ INACTIVO'}
          </span>
        </h3>

        <div class="form-grid">
          <div class="input-group">
            <label>Nombre / Número de Stop*</label>
            <input type="text" id="cfgStopNumero" value="${st.numeroStop || ''}" placeholder="Ej: STOP #1 - QUILICURA" />
          </div>
          <div class="input-group">
            <label>Comuna*</label>
            <input type="text" id="cfgStopComuna" value="${st.comuna || ''}" placeholder="Ej: Quilicura" />
          </div>
        </div>

        <div class="input-group">
          <label>Recinto / Cancha</label>
          <input type="text" id="cfgStopRecinto" value="${st.recinto || ''}" placeholder="Ej: Cancha Parque Central" />
        </div>

        <div class="form-grid">
          <div class="input-group">
            <label>Fecha*</label>
            <input type="date" id="cfgStopFecha" value="${st.fecha || new Date().toISOString().slice(0, 10)}" />
          </div>
          <div class="input-group">
            <label>Hora Inicio*</label>
            <input type="time" id="cfgStopHora" value="${st.hora || '15:00'}" />
          </div>
        </div>

        <div style="display:flex; gap:0.6rem; flex-wrap:wrap; margin-top:0.5rem;">
          <button class="btn-primary" style="flex:1;" onclick="guardarYActivarStop(true)">
            🟢 Guardar y Activar en Cancha
          </button>
          <button class="btn-secondary" onclick="guardarYActivarStop(false)">
            💾 Guardar sin Activar
          </button>
        </div>
      </div>

      <div class="panel-box" style="text-align:center;">
        <h3><span>📲 Afiche QR Check-in Presencial</span></h3>
        <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:0.85rem;">
          Imprime este afiche y pégalo en la mesa de control o reja de la cancha para que los jugadores se registren y hagan check-in solos.
        </p>

        <div id="qrCodePreviewBox" style="background:#fff; padding:1rem; border-radius:12px; display:inline-block; margin-bottom:0.75rem;"></div>

        <div style="font-family:'Anton',sans-serif; font-size:2rem; color:var(--gold-chosen); letter-spacing:4px;">
          CÓDIGO: ${st.qrToken || '----'}
        </div>
        <div style="font-size:0.75rem; color:var(--text-muted); word-break:break-all; margin-top:0.35rem;" id="qrDirectUrlLabel"></div>

        <button class="btn-gold" style="width:100%; margin-top:1rem;" onclick="imprimirAficheCheckIn()">
          🖨️ Imprimir Afiche con Instrucciones
        </button>
      </div>
    </div>
  `;

  generarVistaPreviaQRStop();
}

function generarVistaPreviaQRStop() {
  const qrContainer = document.getElementById('qrCodePreviewBox');
  const urlLabel = document.getElementById('qrDirectUrlLabel');
  if (!qrContainer) return;

  qrContainer.innerHTML = '';
  const token = currentStopCache.qrToken || '';
  if (!token) {
    qrContainer.innerHTML = `<div style="color:#09090b; font-size:0.8rem; font-weight:700; padding:1.5rem;">Activa el Stop para generar su QR</div>`;
    return;
  }

  const baseUrl = window.location.origin + window.location.pathname;
  const fullUrl = `${baseUrl}?qr=1&token=${encodeURIComponent(token)}`;
  if (urlLabel) urlLabel.textContent = fullUrl;

  if (typeof QRCode !== 'undefined') {
    new QRCode(qrContainer, {
      text: fullUrl,
      width: 170,
      height: 170,
      colorDark: '#09090b',
      colorLight: '#ffffff'
    });
  }
}

function imprimirAficheCheckIn() {
  const st = currentStopCache;
  const token = st.qrToken || '';
  if (!token) {
    alert('⚠️ Primero guarda y activa el Stop para generar su código QR.');
    return;
  }

  const qrBox = document.getElementById('qrCodePreviewBox');
  const canvas = qrBox ? qrBox.querySelector('canvas') : null;
  const img = qrBox ? qrBox.querySelector('img') : null;
  const qrDataUrl = canvas ? canvas.toDataURL('image/png') : (img ? img.src : '');

  const baseUrl = window.location.origin + window.location.pathname;
  const fullUrl = `${baseUrl}?qr=1&token=${encodeURIComponent(token)}`;
  const stopTitulo = st.numeroStop || 'REYES DE LA KNCHA';
  const lugar = [st.comuna, st.recinto].filter(Boolean).join(' • ') || 'Streetball Chile';
  const fechaHora = [st.fecha, st.hora ? `${st.hora} hrs` : ''].filter(Boolean).join(' • ');

  const printWin = window.open('', '_blank', 'width=850,height=1050');
  if (!printWin) {
    alert('⚠️ Tu navegador bloqueó la ventana emergente de impresión. Permite las ventanas emergentes e intenta nuevamente.');
    return;
  }

  printWin.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>Afiche Check-in - ${stopTitulo}</title>
      <link href="https://fonts.googleapis.com/css2?family=Anton&family=Oswald:wght@600;700&family=Inter:wght@400;600;800&display=swap" rel="stylesheet">
      <style>
        @page { size: letter portrait; margin: 12mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', sans-serif;
          background: #ffffff;
          color: #09090b;
          display: flex;
          justify-content: center;
        }
        .poster {
          width: 100%;
          max-width: 740px;
          border: 5px solid #09090b;
          border-radius: 18px;
          padding: 24px 28px;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
        }
        .header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 4px solid #ff4d00;
          padding-bottom: 14px;
          margin-bottom: 16px;
        }
        .header img { height: 72px; object-fit: contain; }
        .header-center { text-align: center; flex: 1; padding: 0 12px; }
        .tag {
          display: inline-block;
          background: #ff4d00;
          color: #fff;
          font-family: 'Oswald', sans-serif;
          font-weight: 700;
          font-size: 13px;
          letter-spacing: 1.5px;
          padding: 3px 12px;
          text-transform: uppercase;
          border-radius: 4px;
        }
        .title {
          font-family: 'Anton', sans-serif;
          font-size: 36px;
          line-height: 1.05;
          text-transform: uppercase;
          margin-top: 6px;
        }
        .subtitle {
          font-family: 'Oswald', sans-serif;
          font-size: 16px;
          color: #334155;
          text-transform: uppercase;
          margin-top: 3px;
        }
        .qr-section {
          background: #09090b;
          color: #ffffff;
          border-radius: 16px;
          padding: 20px;
          text-align: center;
          margin-bottom: 18px;
        }
        .qr-frame {
          background: #ffffff;
          padding: 14px;
          border-radius: 14px;
          display: inline-block;
          margin: 10px 0;
        }
        .qr-frame img { width: 230px; height: 230px; display: block; }
        .code-pill {
          display: inline-block;
          background: #ff4d00;
          color: #000000;
          font-family: 'Anton', sans-serif;
          font-size: 34px;
          letter-spacing: 5px;
          padding: 6px 24px;
          border-radius: 10px;
          margin-top: 6px;
        }
        .url-text {
          font-size: 12px;
          color: #cbd5e1;
          margin-top: 8px;
          word-break: break-all;
        }
        .steps-grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 14px;
          margin-bottom: 16px;
        }
        .step-card {
          border: 2px solid #09090b;
          border-radius: 12px;
          padding: 14px 16px;
          background: #f8fafc;
        }
        .step-card h3 {
          font-family: 'Anton', sans-serif;
          font-size: 20px;
          color: #ff4d00;
          text-transform: uppercase;
          margin-bottom: 8px;
          letter-spacing: 0.5px;
        }
        .step-card ol {
          padding-left: 18px;
          font-size: 13.5px;
          line-height: 1.45;
          color: #0f172a;
          font-weight: 600;
        }
        .step-card li { margin-bottom: 5px; }
        .alert-strip {
          background: #fef3c7;
          border: 2px solid #f59e0b;
          border-radius: 10px;
          padding: 10px 14px;
          font-size: 13px;
          font-weight: 700;
          text-align: center;
          color: #78350f;
          margin-bottom: 14px;
        }
        .footer {
          border-top: 2px solid #e2e8f0;
          padding-top: 10px;
          display: flex;
          justify-content: space-between;
          font-family: 'Oswald', sans-serif;
          font-size: 13px;
          color: #475569;
          text-transform: uppercase;
        }
        @media print {
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
        }
      </style>
    </head>
    <body>
      <div class="poster">
        <div class="header">
          <img src="${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}logo-reyes.png" alt="Reyes de la Kncha" onerror="this.style.display='none'" />
          <div class="header-center">
            <span class="tag">Check-in Oficial en Cancha</span>
            <div class="title">${stopTitulo}</div>
            <div class="subtitle">${lugar} ${fechaHora ? '• ' + fechaHora : ''}</div>
          </div>
          <img src="${window.location.origin}${window.location.pathname.replace(/[^/]*$/, '')}logo-tiempofuera.png" alt="Tiempo Fuera" onerror="this.style.display='none'" />
        </div>

        <div class="qr-section">
          <div style="font-family:'Oswald',sans-serif; font-size:20px; letter-spacing:1.5px; text-transform:uppercase; color:#facc15;">
            📲 ESCANEA EL QR CON LA CÁMARA DE TU CELULAR
          </div>
          <div class="qr-frame">
            ${qrDataUrl ? `<img src="${qrDataUrl}" alt="QR Check-in" />` : `<div style="padding:40px;color:#000;font-weight:800;">${fullUrl}</div>`}
          </div>
          <div style="font-size:13px; text-transform:uppercase; letter-spacing:1px; color:#e2e8f0;">
            ¿No te funciona la cámara? Entra a <strong>reyes.tiempofuera.cl</strong> e ingresa el código:
          </div>
          <div class="code-pill">${token}</div>
          <div class="url-text">${fullUrl}</div>
        </div>

        <div class="steps-grid">
          <div class="step-card">
            <h3>1. Si es tu primera vez (Registro)</h3>
            <ol>
              <li>Escanea el QR o entra a <strong>reyes.tiempofuera.cl</strong>.</li>
              <li>Toca <strong>"Soy Jugador"</strong> e inicia sesión con tu cuenta <strong>Google</strong>.</li>
              <li>Completa tu <strong>Nombre, Apodo, Edad y Comuna</strong> (solo se hace una vez).</li>
              <li>Elige tus categorías y confirma tu inscripción.</li>
            </ol>
          </div>

          <div class="step-card">
            <h3>2. Si ya tienes cuenta (Check-in)</h3>
            <ol>
              <li>Escanea el <strong>código QR de este afiche</strong> (o escribe el código <strong>${token}</strong>).</li>
              <li>Inicia sesión con tu cuenta Google registrada.</li>
              <li>Selecciona las categorías que jugarás hoy (Triples, 1v1, 3v3 o 5v5).</li>
              <li>¡Listo! Ya apareces en la cola oficial de partidos.</li>
            </ol>
          </div>
        </div>

        <div class="alert-strip">
          ⚡ IMPORTANTE: Para 3v3 y 5v5, el capitán crea el equipo y sus compañeros se unen con el código de equipo en la misma app.
        </div>

        <div class="footer">
          <span>De la pantalla a la kncha • Streetball Chile</span>
          <span>Producción Oficial: Tiempo Fuera (@tiempofuera_cl)</span>
        </div>
      </div>

      <script>
        window.onload = function() {
          setTimeout(function() { window.print(); }, 450);
        };
      </script>
    </body>
    </html>
  `);
  printWin.document.close();
}

function renderFormularioParametrosCategoria() {
  const box = document.getElementById('paradaSubTabContent');
  if (!box) return;

  const keys = Object.keys(CAT_CONFIG);
  if (!keys.includes(paramCatSeleccionada)) paramCatSeleccionada = 'triples_tc';

  const base = CAT_CONFIG[paramCatSeleccionada];
  const catNode = currentStopCache.categorias?.[paramCatSeleccionada] || {};
  const cfg = catNode.config || {};

  const cupoMax = cfg.cupoMax || base.cupoDefault;
  const abierta = cfg.inscripcionesAbiertas !== false;
  const duracionSeg = Number.isFinite(cfg.duracionSeg) ? cfg.duracionSeg : base.duracionDefault;
  const mins = Math.floor(duracionSeg / 60);
  const secs = duracionSeg % 60;
  const modalidad = cfg.modalidad || (base.tipo === 'triples' ? 'balones' : 'duelo');
  const balones = cfg.balones || base.balonesDefault || 6;
  const metaPts = cfg.metaPts || base.metaDefault || 5;

  const selectorPills = keys.map(k => `
    <button class="${paramCatSeleccionada === k ? 'btn-primary' : 'btn-secondary'}" style="padding:0.45rem 0.85rem; font-size:0.82rem;" onclick="seleccionarCategoriaParametros('${k}')">
      ${CAT_CONFIG[k].corto}
    </button>
  `).join('');

  const esTriples = base.tipo === 'triples';
  const esTimeAttack = esTriples && modalidad === 'tiempo';
  const esPorLanzamientos = esTriples && modalidad === 'balones';

  box.innerHTML = `
    <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-bottom:1rem;">
      ${selectorPills}
    </div>

    <div class="panel-box" style="max-width:640px;">
      <h3>
        <span>⚙️ ${base.titulo}</span>
        <span class="status-pill">${abierta ? '🟢 Inscripción Abierta' : '🔒 Cerrada'}</span>
      </h3>

      <div class="form-grid">
        <div class="input-group">
          <label>Límite de Cupos (${base.unidadCupo})</label>
          <input type="number" id="paramCupoMax" min="2" max="128" value="${cupoMax}" />
        </div>

        <div class="input-group">
          <label>Estado de Inscripción</label>
          <select id="paramEstadoInscripcion">
            <option value="true" ${abierta ? 'selected' : ''}>🟢 Abierta (Permite Check-in)</option>
            <option value="false" ${!abierta ? 'selected' : ''}>🔒 Cerrada (Bloquea nuevos ingresos)</option>
          </select>
        </div>
      </div>

      ${esTriples ? `
        <div class="input-group">
          <label>Formato de Competencia de Triples</label>
          <select id="paramModalidadTriples" onchange="toggleCamposModalidadTriples()">
            <option value="balones" ${esPorLanzamientos ? 'selected' : ''}>🏀 Por Lanzamientos (Cantidad fija de balones)</option>
            <option value="tiempo" ${esTimeAttack ? 'selected' : ''}>⏱️ Time Attack (Contrarreloj por tiempo)</option>
          </select>
        </div>

        <div id="boxParamBalones" class="input-group ${esPorLanzamientos ? '' : 'hidden'}">
          <label>Cantidad de Balones por Ronda</label>
          <input type="number" id="paramBalones" min="3" max="30" value="${balones}" />
        </div>
      ` : `
        <div class="input-group">
          <label>Puntos para Ganar el Partido (Meta)</label>
          <input type="number" id="paramMetaPts" min="1" max="50" value="${metaPts}" />
        </div>
      `}

      <div id="boxParamTiempoMinSeg" class="${(esTriples && !esTimeAttack) ? 'hidden' : ''}">
        <label style="display:block; font-size:0.75rem; font-weight:700; text-transform:uppercase; color:#cbd5e1; margin-bottom:0.35rem;">
          ⏱️ Duración del Reloj (Minutos y Segundos)
        </label>
        <div class="form-grid">
          <div class="input-group">
            <label>Minutos</label>
            <input type="number" id="paramMinutos" min="0" max="60" value="${mins}" />
          </div>
          <div class="input-group">
            <label>Segundos</label>
            <input type="number" id="paramSegundos" min="0" max="59" value="${secs}" />
          </div>
        </div>
      </div>

      <button class="btn-primary" style="width:100%; margin-top:0.5rem;" onclick="guardarParametrosCategoria('${paramCatSeleccionada}')">
        💾 Guardar Configuración de ${base.corto}
      </button>
    </div>
  `;
}

function toggleCamposModalidadTriples() {
  const mod = document.getElementById('paramModalidadTriples')?.value;
  const boxBalones = document.getElementById('boxParamBalones');
  const boxTiempo = document.getElementById('boxParamTiempoMinSeg');
  if (!boxBalones || !boxTiempo) return;

  if (mod === 'tiempo') {
    boxBalones.classList.add('hidden');
    boxTiempo.classList.remove('hidden');
  } else {
    boxBalones.classList.remove('hidden');
    boxTiempo.classList.add('hidden');
  }
}

async function guardarParametrosCategoria(catKey) {
  try {
    const base = CAT_CONFIG[catKey];
    const cupoMax = Math.max(2, parseInt(document.getElementById('paramCupoMax').value, 10) || base.cupoDefault);
    const inscripcionesAbiertas = document.getElementById('paramEstadoInscripcion').value === 'true';

    const mins = Math.max(0, parseInt(document.getElementById('paramMinutos')?.value, 10) || 0);
    const secs = Math.min(59, Math.max(0, parseInt(document.getElementById('paramSegundos')?.value, 10) || 0));
    const duracionSeg = Math.max(10, (mins * 60) + secs);

    const updates = {
      cupoMax,
      inscripcionesAbiertas,
      duracionSeg
    };

    if (base.tipo === 'triples') {
      const modalidad = document.getElementById('paramModalidadTriples').value;
      updates.modalidad = modalidad;
      if (modalidad === 'balones') {
        updates.balones = Math.max(1, parseInt(document.getElementById('paramBalones').value, 10) || 6);
      }
    } else {
      updates.modalidad = 'duelo';
      updates.metaPts = Math.max(1, parseInt(document.getElementById('paramMetaPts').value, 10) || base.metaDefault);
    }

    await REFS.STOP_ACTUAL.child(`categorias/${catKey}/config`).update(updates);
    alert(`✅ Configuración guardada para ${base.titulo}.`);
  } catch (err) {
    console.error('Error guardando parámetros:', err);
    alert(`❌ Error al guardar parámetros: ${err.message}`);
  }
}

async function guardarYActivarStop(activar) {
  try {
    const numeroStop = (document.getElementById('cfgStopNumero')?.value || '').trim();
    const comuna = (document.getElementById('cfgStopComuna')?.value || '').trim();
    const recinto = (document.getElementById('cfgStopRecinto')?.value || '').trim();
    const fecha = (document.getElementById('cfgStopFecha')?.value || '').trim();
    const hora = (document.getElementById('cfgStopHora')?.value || '15:00').trim();

    if (!numeroStop || !comuna || !fecha) {
      alert('⚠️ Completa al menos el Nombre del Stop, la Comuna y la Fecha.');
      return;
    }

    const baseStop = (currentStopCache && currentStopCache.categorias)
      ? JSON.parse(JSON.stringify(currentStopCache))
      : crearEstructuraStopVacia();

    const stopId = baseStop.id || `stop_${slugify(numeroStop)}_${fecha.replace(/-/g, '')}`;
    const qrToken = baseStop.qrToken || generarTokenStop();
    const anio = parseInt(fecha.slice(0, 4), 10) || new Date().getFullYear();

    baseStop.id = stopId;
    baseStop.anio = anio;
    baseStop.numeroStop = numeroStop;
    baseStop.comuna = comuna;
    baseStop.recinto = recinto;
    baseStop.fecha = fecha;
    baseStop.hora = hora;
    baseStop.activo = Boolean(activar);
    baseStop.qrToken = qrToken;

    await REFS.STOP_ACTUAL.set(baseStop);

    await REFS.PUBLIC_PORTAL.child('siguienteParada').set({
      id: stopId,
      numeroStop,
      comuna,
      recinto,
      fecha,
      hora
    });

    await REFS.PUBLIC_PORTAL.child(`calendario/${stopId}`).update({
      id: stopId,
      anio,
      numeroStop,
      comuna,
      recinto,
      fecha,
      hora
    });

    alert(activar
      ? `🟢 ¡${numeroStop} guardado y ACTIVADO en cancha!\nCódigo QR: ${qrToken}`
      : `💾 ¡${numeroStop} guardado correctamente!`);

    renderFormularioDatosParada();
  } catch (err) {
    console.error('Error guardando Stop:', err);
    alert(`❌ No se pudo guardar el Stop en Firebase: ${err.message}`);
  }
}

async function toggleInscripcionesCategoria(catKey) {
  try {
    const actual = currentStopCache.categorias?.[catKey]?.config?.inscripcionesAbiertas !== false;
    await REFS.STOP_ACTUAL.child(`categorias/${catKey}/config/inscripcionesAbiertas`).set(!actual);
  } catch (err) {
    alert(`❌ Error cambiando estado: ${err.message}`);
  }
}

/* =====================================================================
   OPERACIÓN DE PARTIDOS, TRIPLES Y CRONÓMETRO EN VIVO
   ===================================================================== */
function encolarCruceAutomatico1v1(catNode, playerId, displayNombre, edad) {
  catNode.partidos = catNode.partidos || [];
  const pendienteSinRival = catNode.partidos.find(p => !p.jugadorBId && p.estado === 'pendiente');

  if (pendienteSinRival) {
    pendienteSinRival.jugadorBId = playerId;
    pendienteSinRival.jugadorBNombre = displayNombre;
    pendienteSinRival.edadB = edad;
  } else {
    catNode.partidos.push({
      id: `m1v1_${Date.now()}_${Math.floor(Math.random() * 100)}`,
      jugadorAId: playerId,
      jugadorANombre: displayNombre,
      edadA: edad,
      jugadorBId: '',
      jugadorBNombre: 'Esperando rival...',
      puntosA: 0,
      puntosB: 0,
      estado: 'pendiente',
      ganadorId: '',
      ganadorNombre: ''
    });
  }
}

async function iniciarTurnoTriples(catKey, playerId, fase) {
  try {
    const catNode = currentStopCache.categorias?.[catKey] || {};
    const cfg = catNode.config || {};
    const jugador = catNode.puntajesTriples?.[playerId];
    if (!jugador) return;

    const sessionId = `live_${catKey}`;
    await REFS.LIVE_SESSIONS.child(sessionId).set({
      activa: true,
      tipo: 'triples',
      categoria: catKey,
      categoriaTitulo: CAT_CONFIG[catKey].corto,
      fase,
      jugadorId: playerId,
      jugadorNombre: jugador.nombre,
      modalidad: cfg.modalidad || 'balones',
      balones: cfg.balones || 6,
      tiempoRestanteSeg: cfg.duracionSeg || 60,
      enCurso: false,
      puntosA: 0
    });
  } catch (err) {
    alert(`❌ Error iniciando turno: ${err.message}`);
  }
}

async function iniciarPartidoDuelo(catKey, matchIndex) {
  try {
    const catNode = currentStopCache.categorias?.[catKey] || {};
    const cfg = catNode.config || {};
    const match = (catNode.partidos || [])[matchIndex];
    if (!match || !match.jugadorBId) {
      alert('⚠️ Este cruce aún está esperando segundo rival.');
      return;
    }

    const sessionId = `live_${catKey}`;
    await REFS.LIVE_SESSIONS.child(sessionId).set({
      activa: true,
      tipo: 'duelo',
      categoria: catKey,
      categoriaTitulo: CAT_CONFIG[catKey].corto,
      matchIndex,
      equipoAId: match.jugadorAId,
      equipoANombre: match.jugadorANombre,
      equipoBId: match.jugadorBId,
      equipoBNombre: match.jugadorBNombre,
      metaPts: cfg.metaPts || 5,
      tiempoRestanteSeg: cfg.duracionSeg || 120,
      enCurso: false,
      puntosA: 0,
      puntosB: 0
    });
  } catch (err) {
    alert(`❌ Error enviando partido a cancha: ${err.message}`);
  }
}

async function sumarPuntosLive(sessionId, lado, delta) {
  const s = liveSessionsCache[sessionId];
  if (!s) return;
  const field = lado === 'A' ? 'puntosA' : 'puntosB';
  const nuevo = Math.max(0, (s[field] || 0) + delta);
  await REFS.LIVE_SESSIONS.child(`${sessionId}/${field}`).set(nuevo);
}

function toggleCronometroLive(sessionId) {
  const s = liveSessionsCache[sessionId];
  if (!s) return;
  const nuevoEstado = !s.enCurso;
  REFS.LIVE_SESSIONS.child(`${sessionId}/enCurso`).set(nuevoEstado);

  if (timerIntervalsStaff[sessionId]) {
    clearInterval(timerIntervalsStaff[sessionId]);
    delete timerIntervalsStaff[sessionId];
  }

  if (nuevoEstado) {
    timerIntervalsStaff[sessionId] = setInterval(() => {
      const actual = liveSessionsCache[sessionId];
      if (!actual || !actual.activa || !actual.enCurso) {
        clearInterval(timerIntervalsStaff[sessionId]);
        delete timerIntervalsStaff[sessionId];
        return;
      }
      const nextSeg = Math.max(0, (actual.tiempoRestanteSeg || 0) - 1);
      REFS.LIVE_SESSIONS.child(`${sessionId}/tiempoRestanteSeg`).set(nextSeg);
      if (nextSeg === 0) {
        REFS.LIVE_SESSIONS.child(`${sessionId}/enCurso`).set(false);
        clearInterval(timerIntervalsStaff[sessionId]);
        delete timerIntervalsStaff[sessionId];
      }
    }, 1000);
  }
}

async function cancelarSesionLive(sessionId) {
  if (timerIntervalsStaff[sessionId]) {
    clearInterval(timerIntervalsStaff[sessionId]);
    delete timerIntervalsStaff[sessionId];
  }
  await REFS.LIVE_SESSIONS.child(sessionId).remove();
}

async function finalizarSesionLive(sessionId) {
  const s = liveSessionsCache[sessionId];
  if (!s) return;

  if (timerIntervalsStaff[sessionId]) {
    clearInterval(timerIntervalsStaff[sessionId]);
    delete timerIntervalsStaff[sessionId];
  }

  if (s.tipo === 'triples') {
    const campo = s.fase === 'final' ? 'final' : 'qualy';
    await REFS.STOP_ACTUAL.child(`categorias/${s.categoria}/puntajesTriples/${s.jugadorId}/${campo}`).set(s.puntosA || 0);
  } else if (s.tipo === 'duelo' && typeof s.matchIndex === 'number') {
    const ptsA = s.puntosA || 0;
    const ptsB = s.puntosB || 0;
    const ganaA = ptsA >= ptsB;
    await REFS.STOP_ACTUAL.child(`categorias/${s.categoria}/partidos/${s.matchIndex}`).update({
      puntosA: ptsA,
      puntosB: ptsB,
      estado: 'finalizado',
      ganadorId: ganaA ? s.equipoAId : s.equipoBId,
      ganadorNombre: ganaA ? s.equipoANombre : s.equipoBNombre
    });
  }

  await REFS.LIVE_SESSIONS.child(sessionId).remove();
}

/* =====================================================================
   PESTAÑA 3: CHOSEN, INVITADOS ESPECIALES Y CIERRE DE STOP
   ===================================================================== */
function renderTabChosenYCierre() {
  const body = document.getElementById('staffTabBody');
  if (!body) return;

  const jugadoresComunidad = Object.values(publicPlayersCache || {}).filter(p => p.esComunidad);

  const opcionesJugadores = jugadoresComunidad.map(p => `
    <option value="${p.uid}" ${currentStopCache.chosen?.elegidoId === p.uid ? 'selected' : ''}>
      ${getDisplayName(p)} (${p.comuna || 'Chile'}) — ${(p.stopsAsistidos || []).length} Stops
    </option>
  `).join('');

  body.innerHTML = `
    <div class="dashboard-grid-2">
      <div class="panel-box" style="border-color:rgba(250,204,21,0.45);">
        <h3><span style="color:var(--gold-chosen);">⭐ Elección de "El Chosen" del Stop</span></h3>
        <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:0.85rem;">
          Solo jugadores con perfil de comunidad son elegibles para El Chosen e Invitado Especial.
        </p>

        <div class="input-group">
          <label>Jugador Elegido como Chosen</label>
          <select id="selChosenDelStop">
            <option value="">-- Selecciona un jugador de comunidad --</option>
            ${opcionesJugadores}
          </select>
        </div>

        <div style="display:flex; gap:0.6rem; flex-wrap:wrap;">
          <button class="btn-gold" style="flex:1;" onclick="guardarChosenDelStop(false)">⭐ Guardar Chosen</button>
          <button class="btn-primary" onclick="guardarChosenDelStop(true)">📺 Anunciar en Pantalla TV</button>
        </div>
      </div>

      <div class="panel-box">
        <h3><span>🏁 Cerrar y Archivar Stop en Cuadro de Honor</span></h3>
        <p style="font-size:0.82rem; color:var(--text-muted); margin-bottom:0.9rem;">
          Al cerrar el Stop, sus resultados pasan al Cuadro de Honor anual y se apaga el Check-in QR hasta la próxima parada.
        </p>
        <button class="btn-danger" style="width:100%;" onclick="archivarYCerrarStopActual()">
          🔒 Cerrar Stop y Publicar en Cuadro de Honor
        </button>
      </div>
    </div>
  `;
}

async function guardarChosenDelStop(anunciarTV) {
  const uid = document.getElementById('selChosenDelStop')?.value;
  if (!uid) {
    alert('⚠️ Selecciona un jugador de la lista.');
    return;
  }
  const jug = publicPlayersCache[uid];
  if (!jug) return;

  const nombrePublico = getDisplayName(jug);
  await REFS.STOP_ACTUAL.child('chosen').update({
    elegidoId: uid,
    nombre: nombrePublico,
    anunciadoEnTV: Boolean(anunciarTV)
  });

  await REFS.JUGADORES_PUBLIC.child(uid).update({
    esChosen: true,
    vecesChosen: (jug.vecesChosen || 0) + 1
  });

  if (currentStopCache.id) {
    await REFS.PUBLIC_PORTAL.child(`calendario/${currentStopCache.id}/chosenNombre`).set(nombrePublico);
  }

  alert(anunciarTV
    ? `📺 ¡${nombrePublico} anunciado en la Pantalla Gigante TV como EL CHOSEN!`
    : `⭐ ¡${nombrePublico} registrado como El Chosen de esta parada!`);
}

async function archivarYCerrarStopActual() {
  if (!hayStopActivoEnCancha()) {
    alert('⚠️ No hay ningún Stop activo para cerrar.');
    return;
  }
  if (!confirm(`¿Seguro que deseas cerrar "${currentStopCache.numeroStop}" y enviarlo al Cuadro de Honor?`)) return;

  const st = JSON.parse(JSON.stringify(currentStopCache));
  st.activo = false;
  st.chosenPublico = st.chosen?.nombre || 'Por definir';

  await REFS.HISTORIAL_STOPS.child(st.id).set(st);
  await REFS.STOP_ACTUAL.child('activo').set(false);
  await REFS.LIVE_SESSIONS.remove();

  alert('🏆 ¡Stop cerrado y publicado en el Cuadro de Honor!');
  renderMesaControlShell(currentUserRole);
}

/* =====================================================================
   PESTAÑA 4: STAFF Y ROLES (SUPER ADMIN / GESTOR SUPER)
   ===================================================================== */
function renderTabStaffRoles() {
  const body = document.getElementById('staffTabBody');
  if (!body) return;

  body.innerHTML = `
    <div class="panel-box" style="max-width:640px;">
      <h3><span>👥 Asignar Permisos de Staff (Correo Google)</span></h3>
      <div class="form-grid">
        <div class="input-group">
          <label>Correo Google del Operador*</label>
          <input type="email" id="newStaffEmail" placeholder="operador@gmail.com" />
        </div>
        <div class="input-group">
          <label>Rol en Cancha*</label>
          <select id="newStaffRole">
            <option value="scorer">Scorer (Solo Marcadores y Reloj)</option>
            <option value="gestor">Gestor (Cancha, Colas y Chosen)</option>
            <option value="gestor_super">Gestor Super (Crear Stops, QR y Roles)</option>
          </select>
        </div>
      </div>
      <button class="btn-primary" onclick="guardarRolStaff()">✅ Guardar Rol de Operador</button>
      <div id="staffRolesListBox" style="margin-top:1rem;"></div>
    </div>
  `;

  cargarListaStaffRoles();
}

async function cargarListaStaffRoles() {
  const box = document.getElementById('staffRolesListBox');
  if (!box) return;
  const snap = await REFS.STAFF_ROLES.once('value');
  const data = snap.val() || {};
  const entries = Object.entries(data);

  box.innerHTML = entries.length === 0
    ? `<p style="font-size:0.82rem; color:var(--text-muted);">Solo están activos los Super Admins por defecto.</p>`
    : entries.map(([key, val]) => `
        <div class="match-card">
          <div>
            <strong>${keyToEmail(key)}</strong>
            <span class="status-pill" style="margin-left:0.5rem;">${val.role}</span>
          </div>
          <button class="btn-danger" style="padding:0.3rem 0.65rem; font-size:0.75rem;" onclick="eliminarRolStaff('${key}')">Quitar</button>
        </div>
      `).join('');
}

async function guardarRolStaff() {
  const email = (document.getElementById('newStaffEmail')?.value || '').trim().toLowerCase();
  const role = document.getElementById('newStaffRole')?.value || 'scorer';
  if (!email || !email.includes('@')) {
    alert('⚠️ Ingresa un correo electrónico válido.');
    return;
  }
  await REFS.STAFF_ROLES.child(emailToKey(email)).set({
    email,
    role,
    actualizado: new Date().toISOString()
  });
  document.getElementById('newStaffEmail').value = '';
  cargarListaStaffRoles();
  alert(`✅ Permiso "${role}" asignado a ${email}.`);
}

async function eliminarRolStaff(key) {
  await REFS.STAFF_ROLES.child(key).remove();
  cargarListaStaffRoles();
}

/* =====================================================================
   UTILIDADES PROYECTOR TV
   ===================================================================== */
function obtenerUrlProyectorTV() {
  return `${window.location.origin}${window.location.pathname}?tv=1`;
}

function abrirPantallaTV() {
  window.open(obtenerUrlProyectorTV(), '_blank');
}

function copiarLinkProyector() {
  const url = obtenerUrlProyectorTV();
  if (navigator.clipboard) {
    navigator.clipboard.writeText(url).then(() => {
      alert(`📋 Link de Pantalla Gigante TV copiado:\n${url}`);
    });
  } else {
    prompt('Copia este enlace para abrir en la pantalla gigante:', url);
  }
}
