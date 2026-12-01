/* =====================================================================
   APP CONTROL — MESA DE GESTORES, SCORERS Y SUPER ADMIN
   ===================================================================== */

let activeCatKey = null;
let mySessionId = `session_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
let activeMatchIndex = null;
let activeTriplesPlayerId = null;
let timerInterval = null;
let liveSessionsCache = {};
let staffRolesCache = {};

REFS.LIVE_SESSIONS.on('value', (snap) => {
  liveSessionsCache = snap.val() || {};
  const timerEl = document.getElementById('ctrlTimerDigits');
  const mySess = liveSessionsCache[mySessionId];
  if (timerEl && mySess) {
    const segs = mySess.segundosRestantes ?? 0;
    if (mySess.tipo === 'triples') {
      timerEl.textContent = `${segs}s`;
    } else {
      const min = String(Math.floor(segs / 60)).padStart(2, '0');
      const sec = String(segs % 60).padStart(2, '0');
      timerEl.textContent = `${min}:${sec}`;
    }
    timerEl.classList.toggle('danger', segs <= 15);
    return;
  }

  if (activeCatKey && document.getElementById('ctrlCompView') && !document.getElementById('ctrlCompView').classList.contains('hidden')) {
    renderCompetenciaActiva();
  }
});

window.addEventListener('beforeunload', () => {
  if (mySessionId) {
    REFS.LIVE_SESSIONS.child(mySessionId).remove().catch(() => {});
  }
});

function inicializarMesaControlStaff(role) {
  const container = document.getElementById('view-staff-control');
  const esGestor = isGestorOrAdmin(role);
  const puedeCrearStopYRoles = canConfigureStopsAndRoles(role);
  const esSuperAdmin = role === 'super_admin';

  container.innerHTML = `
    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:1rem; margin-bottom:1.25rem; padding-bottom:1rem; border-bottom:1px solid var(--border-subtle);">
      <div>
        <h2 style="font-family:'Anton',sans-serif; font-size:2rem; color:var(--orange-main); text-transform:uppercase;">
          🎛️ MESA DE CONTROL — REYES DE LA KNCHA
        </h2>
        <p style="font-size:0.85rem; color:var(--text-muted);">
          Operador: <strong style="color:#fff;">${currentUser.email}</strong> • Rol: <strong style="color:var(--gold-chosen); text-transform:uppercase;">${role}</strong>
        </p>
      </div>
      <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
        ${puedeCrearStopYRoles ? `<button class="btn-primary" onclick="toggleSubPanelStaff('panelConfigStop')">⚙️ Crear / Activar Stop y Cupos</button>` : ''}
        ${puedeCrearStopYRoles ? `<button class="btn-secondary" onclick="imprimirAficheQRStop()">🖨️ Imprimir Afiche QR</button>` : ''}
        ${esGestor ? `<button class="btn-gold" onclick="toggleSubPanelStaff('panelChosenStaff')">⭐ Nominar / Anunciar Chosen</button>` : ''}
        ${puedeCrearStopYRoles ? `<button class="btn-secondary" onclick="toggleSubPanelStaff('panelStaffUsers')">👥 Roles Staff</button>` : ''}
        <button class="btn-secondary" onclick="navegarPortalPublico()">🌐 Ver Portal Público</button>
      </div>
    </div>

    <!-- SUBPANEL 1: CREACIÓN / ACTIVACIÓN DE STOP Y QR (SOLO SUPER ADMIN Y GESTOR CON SUPER PODERES) -->
    ${puedeCrearStopYRoles ? `
    <div id="panelConfigStop" class="panel-box hidden" style="border-color:var(--orange-main);">
      <h3>
        <span>⚙️ Creación, Activación de Parada y Cupos Máximos</span>
        <span class="status-pill" id="cfgStopActivePill">Estado Stop</span>
      </h3>

      <div style="display:grid; grid-template-columns:1.6fr 1fr; gap:1rem; align-items:center; background:rgba(255,255,255,0.03); border:1px solid rgba(255,255,255,0.1); border-radius:12px; padding:1rem; margin-bottom:1rem;">
        <div>
          <div class="form-grid">
            <div class="input-group">
              <label>N° de Stop / Título*</label>
              <input type="text" id="cfgStopNum" placeholder="Ej: STOP #1 - QUILICURA" />
            </div>
            <div class="input-group">
              <label>Comuna*</label>
              <input type="text" id="cfgStopComuna" placeholder="Ej: Quilicura" />
            </div>
            <div class="input-group">
              <label>Recinto / Cancha</label>
              <input type="text" id="cfgStopRecinto" placeholder="Ej: Multicancha Parque Central" />
            </div>
            <div class="input-group">
              <label>Fecha*</label>
              <input type="date" id="cfgStopFecha" />
            </div>
            <div class="input-group">
              <label>Hora de Inicio</label>
              <input type="time" id="cfgStopHora" />
            </div>
            <div class="input-group">
              <label>Estado en Cancha</label>
              <select id="cfgStopActivoSelect">
                <option value="true">🟢 ACTIVO (Check-in QR Habilitado)</option>
                <option value="false">⏸️ INACTIVO / PROGRAMADO (Check-in Cerrado)</option>
              </select>
            </div>
          </div>
        </div>

        <!-- VISTA PREVIA QR DEL STOP -->
        <div style="background:#fff; color:#09090b; border-radius:12px; padding:0.9rem; text-align:center;">
          <div style="font-family:'Anton',sans-serif; font-size:1rem; text-transform:uppercase; color:#ff4d00; margin-bottom:0.4rem;">QR CHECK-IN DEL STOP</div>
          <div id="staffStopQrPreview" style="display:flex; justify-content:center; margin:0.4rem auto;"></div>
          <div style="font-size:0.75rem; font-weight:800; margin-top:0.35rem;">Código Cancha: <span id="staffStopQrCodeLabel" style="font-size:1rem; color:#ff4d00;">----</span></div>
          <button class="btn-primary" style="width:100%; margin-top:0.55rem; font-size:0.8rem;" onclick="imprimirAficheQRStop()">🖨️ Abrir Hoja Imprimible</button>
        </div>
      </div>

      <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px solid rgba(255,255,255,0.1);">
        <div style="font-family:'Oswald',sans-serif; text-transform:uppercase; color:var(--orange-main); margin-bottom:0.6rem;">
          Límite de Inscripciones (Cupos) y Parámetros por Categoría:
        </div>
        <div id="cfgCategoriasParamsGrid" class="form-grid"></div>
      </div>

      <div style="display:flex; gap:0.65rem; flex-wrap:wrap; margin-top:1rem;">
        <button class="btn-primary" onclick="guardarConfiguracionStop()">💾 Guardar y Activar Stop + Generar QR</button>
        <button class="btn-success" onclick="archivarStopEnHistorial()">🏆 Cerrar Stop y Archivar en Cuadro de Honor</button>
        ${esSuperAdmin ? `<button class="btn-danger" onclick="resetearStopOperativoAdmin()">⚠️ Limpiar / Nuevo Stop (Solo Admin)</button>` : ''}
      </div>
    </div>
    ` : ''}

    <!-- SUBPANEL 2: NOMINACIÓN Y ANUNCIO DE CHOSEN EN VIVO (GESTOR / GESTOR SUPER / ADMIN) -->
    <div id="panelChosenStaff" class="panel-box hidden" style="border-color:var(--gold-chosen);">
      <h3>
        <span style="color:var(--gold-chosen);">⭐ Elección de "El Chosen" e Invitados Especiales</span>
        <span class="badge-special-guest">Solo Jugadores Comunidad</span>
      </h3>
      <p style="font-size:0.83rem; color:var(--text-muted); margin-bottom:0.9rem;">
        Selecciona a los candidatos destacados del Stop (quedando marcados como <strong>Invitados Especiales</strong>) y elige al <strong>Chosen</strong> de la fecha.
      </p>
      <div class="form-grid">
        <div class="input-group">
          <label>Agregar Candidato / Invitado Especial (Comunidad)</label>
          <select id="selCandidatoChosen"></select>
        </div>
        <div class="input-group">
          <button class="btn-secondary" style="width:100%;" onclick="agregarCandidatoChosen()">➕ Marcar como Invitado Especial</button>
        </div>
      </div>

      <div id="listaCandidatosChosenBox" style="margin:0.8rem 0; display:flex; gap:0.5rem; flex-wrap:wrap;"></div>

      <div class="form-grid" style="margin-top:0.8rem; padding-top:0.8rem; border-top:1px solid rgba(255,255,255,0.1);">
        <div class="input-group">
          <label>Chosen Definitivo de este Stop</label>
          <select id="selChosenFinalStop"></select>
        </div>
        <div class="input-group" style="display:flex; flex-direction:row; gap:0.5rem;">
          <button class="btn-gold" style="flex:1;" onclick="guardarYAnunciarChosenTV(true)">📺 Anunciar Chosen en TV</button>
          <button class="btn-secondary" onclick="guardarYAnunciarChosenTV(false)">Ocultar TV</button>
        </div>
      </div>
    </div>

    <!-- SUBPANEL 3: GESTIÓN DE ROLES STAFF (SOLO SUPER ADMIN Y GESTOR CON SUPER PODERES) -->
    ${puedeCrearStopYRoles ? `
    <div id="panelStaffUsers" class="panel-box hidden">
      <h3><span>👥 Asignación de Roles de Staff (Super Admin / Gestor Super)</span></h3>
      <div class="form-grid">
        <div class="input-group">
          <label>Correo Google del Operador</label>
          <input type="email" id="newStaffEmail" placeholder="operador@gmail.com" />
        </div>
        <div class="input-group">
          <label>Rol Asignado</label>
          <select id="newStaffRole">
            <option value="scorer">Scorer (Operador de Marcadores)</option>
            <option value="gestor">Gestor Normal (Operación en Cancha / Chosen / Equipos)</option>
            ${esSuperAdmin ? `<option value="gestor_super">Gestor con Super Poderes (Crea Stops + Roles)</option>` : ''}
          </select>
        </div>
        <div class="input-group">
          <button class="btn-primary" onclick="guardarRolStaff()">➕ Asignar Rol</button>
        </div>
      </div>
      <div id="listaStaffRolesBox" style="margin-top:0.75rem;"></div>

      <div style="margin-top:1.1rem; padding-top:0.9rem; border-top:1px solid rgba(255,255,255,0.1);">
        <div style="font-family:'Oswald',sans-serif; text-transform:uppercase; color:var(--orange-main); margin-bottom:0.5rem;">
          Soporte a Jugadores (Envío de Correo de Restablecimiento de Clave):
        </div>
        <div class="form-grid">
          <div class="input-group">
            <label>Correo del Jugador</label>
            <input type="email" id="resetPlayerEmailInput" placeholder="jugador@correo.com" />
          </div>
          <div class="input-group">
            <button class="btn-secondary" onclick="gestorEnviarResetClaveJugador()">✉️ Enviar Enlace de Clave al Jugador</button>
          </div>
        </div>
      </div>
    </div>
    ` : ''}

    <!-- GRILLA DE COMPETENCIAS DEL STOP -->
    <div id="ctrlCatsOverview">
      <div class="section-label">
        <span>🏀 Competencias del Stop</span>
        <span style="font-size:0.84rem; color:var(--text-muted);" id="ctrlActiveStopBadge"></span>
      </div>
      <div class="categories-grid" id="ctrlCategoriesGrid"></div>
    </div>

    <!-- VISTA DETALLADA DE COMPETENCIA SELECCIONADA -->
    <div id="ctrlCompView" class="hidden">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.8rem; margin-bottom:1.1rem; padding-bottom:0.85rem; border-bottom:1px solid var(--border-subtle);">
        <div>
          <span style="font-size:0.74rem; color:var(--orange-main); font-weight:800; text-transform:uppercase;">Operación en Cancha</span>
          <h2 id="ctrlCompTitle" style="font-family:'Anton',sans-serif; font-size:2rem; text-transform:uppercase;"></h2>
        </div>
        <div style="display:flex; gap:0.55rem; flex-wrap:wrap;">
          <button id="btnToggleInscripcionesCat" class="btn-secondary hidden" onclick="toggleInscripcionesCategoriaActiva()"></button>
          <button class="btn-secondary" onclick="volverResumenCompetencias()">← Todas las Competencias</button>
        </div>
      </div>

      <div id="ctrlScoreboardDuel" class="scoreboard-box hidden"></div>
      <div id="ctrlScoreboardTriples" class="scoreboard-box hidden"></div>
      <div id="ctrlGestorToolsBox" class="panel-box hidden" style="border-color:rgba(56,189,248,0.45);"></div>
      <div id="ctrlQueueContainer"></div>
    </div>
  `;

  cargarDatosStaffEnUI();
  renderTarjetasCompetenciasStaff();
}

function toggleSubPanelStaff(panelId) {
  ['panelConfigStop', 'panelChosenStaff', 'panelStaffUsers'].forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (id === panelId) el.classList.toggle('hidden');
    else el.classList.add('hidden');
  });
  cargarDatosStaffEnUI();
}

function construirUrlQRStop(stopObj) {
  const token = stopObj?.qrToken || '';
  return `${window.location.origin}${window.location.pathname}?qr=1&token=${encodeURIComponent(token)}`;
}

function renderPreviewQRStaff(stopObj) {
  const box = document.getElementById('staffStopQrPreview');
  const codeLbl = document.getElementById('staffStopQrCodeLabel');
  if (!box || !codeLbl) return;

  box.innerHTML = '';
  if (!stopObj || !stopObj.qrToken) {
    codeLbl.textContent = 'Guarda el Stop primero';
    return;
  }

  codeLbl.textContent = stopObj.qrToken;
  const qrUrl = construirUrlQRStop(stopObj);
  if (typeof QRCode !== 'undefined') {
    new QRCode(box, {
      text: qrUrl,
      width: 128,
      height: 128,
      colorDark: '#09090b',
      colorLight: '#ffffff',
      correctLevel: QRCode.CorrectLevel.H
    });
  }
}

function cargarDatosStaffEnUI() {
  const stop = currentStopCache;
  if (document.getElementById('cfgStopNum')) {
    document.getElementById('cfgStopNum').value = stop.numeroStop || '';
    document.getElementById('cfgStopComuna').value = stop.comuna || '';
    document.getElementById('cfgStopRecinto').value = stop.recinto || '';
    document.getElementById('cfgStopFecha').value = stop.fecha || '';
    document.getElementById('cfgStopHora').value = stop.hora || '15:00';
    document.getElementById('cfgStopActivoSelect').value = stop.activo ? 'true' : 'false';

    const pill = document.getElementById('cfgStopActivePill');
    if (pill) {
      pill.textContent = stop.activo ? '🟢 ACTIVO EN CANCHA' : '⏸️ INACTIVO';
      pill.style.color = stop.activo ? '#4ade80' : '#fca5a5';
    }

    renderPreviewQRStaff(stop);

    const paramsGrid = document.getElementById('cfgCategoriasParamsGrid');
    paramsGrid.innerHTML = Object.keys(CAT_CONFIG).map(k => {
      const cfg = stop.categorias?.[k]?.config || {};
      const base = CAT_CONFIG[k];
      return `
        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); padding:0.75rem; border-radius:10px;">
          <div style="font-weight:800; font-size:0.86rem; color:#fff; margin-bottom:0.45rem;">${base.corto}</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.45rem; font-size:0.78rem;">
            <div>
              <label style="color:var(--gold-chosen); font-size:0.68rem;">Cupo Máx. (${base.unidadCupo})</label>
              <input type="number" min="2" max="128" id="cfgCupo_${k}" value="${cfg.cupoMax || base.cupoDefault}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(250,204,21,0.45); padding:0.35rem; border-radius:6px;" />
            </div>
            <div>
              <label style="color:var(--text-muted); font-size:0.68rem;">Tiempo (seg)</label>
              <input type="number" id="cfgSeg_${k}" value="${cfg.duracionSeg || base.duracionDefault}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:0.35rem; border-radius:6px;" />
            </div>
            ${base.tipo === 'triples' ? `
              <div>
                <label style="color:var(--text-muted); font-size:0.68rem;">Modo Triples</label>
                <select id="cfgMod_${k}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:0.35rem; border-radius:6px;">
                  <option value="balones" ${cfg.modalidad === 'balones' ? 'selected' : ''}>Por Balones</option>
                  <option value="time_attack" ${cfg.modalidad === 'time_attack' ? 'selected' : ''}>Time Attack</option>
                </select>
              </div>
              <div>
                <label style="color:var(--text-muted); font-size:0.68rem;">Cant. Balones</label>
                <input type="number" id="cfgBal_${k}" value="${cfg.balones || 6}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:0.35rem; border-radius:6px;" />
              </div>
            ` : `
              <div style="grid-column:1/-1;">
                <label style="color:var(--text-muted); font-size:0.68rem;">Puntaje Meta (Victoria)</label>
                <input type="number" id="cfgMeta_${k}" value="${cfg.metaPts || base.metaDefault}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:0.35rem; border-radius:6px;" />
              </div>
            `}
          </div>
        </div>
      `;
    }).join('');
  }

  const selCand = document.getElementById('selCandidatoChosen');
  const selFinal = document.getElementById('selChosenFinalStop');
  const boxCand = document.getElementById('listaCandidatosChosenBox');
  if (selCand && selFinal && boxCand) {
    const jugComunidad = Object.values(publicPlayersCache).filter(p => p.esComunidad !== false && !String(p.uid).startsWith('express_'));
    selCand.innerHTML = jugComunidad.map(p => `<option value="${p.uid}">${getDisplayName(p)} (${p.comuna || 'Chile'})</option>`).join('');

    const candIds = stop.chosen?.candidatos || [];
    boxCand.innerHTML = candIds.map(id => {
      const p = publicPlayersCache[id];
      return p ? `<span class="badge-special-guest">⭐ ${getDisplayName(p)}</span>` : '';
    }).join('');

    selFinal.innerHTML = `<option value="">-- Seleccionar Chosen del Stop --</option>` +
      candIds.map(id => {
        const p = publicPlayersCache[id];
        return p ? `<option value="${id}" ${stop.chosen?.elegidoId === id ? 'selected' : ''}>👑 ${getDisplayName(p)}</option>` : '';
      }).join('');
  }

  if (canConfigureStopsAndRoles(currentUserRole)) {
    REFS.STAFF_ROLES.once('value').then(snap => {
      staffRolesCache = snap.val() || {};
      const box = document.getElementById('listaStaffRolesBox');
      if (!box) return;
      box.innerHTML = Object.entries(staffRolesCache).map(([k, info]) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:0.45rem 0.7rem; background:rgba(255,255,255,0.04); border-radius:8px; margin-bottom:0.35rem; font-size:0.84rem;">
          <span><strong>${keyToEmail(k)}</strong> — <span style="color:var(--gold-chosen); text-transform:uppercase;">${info.role}</span></span>
          ${currentUserRole === 'super_admin' || info.role === 'scorer' || info.role === 'gestor' ? `<button class="btn-danger" style="padding:0.25rem 0.6rem; font-size:0.75rem;" onclick="quitarRolStaff('${k}')">Quitar</button>` : ''}
        </div>
      `).join('');
    });
  }
}

async function guardarConfiguracionStop() {
  if (!canConfigureStopsAndRoles(currentUserRole)) return;
  const numeroStop = document.getElementById('cfgStopNum').value.trim();
  const comuna = document.getElementById('cfgStopComuna').value.trim();
  const recinto = document.getElementById('cfgStopRecinto').value.trim();
  const fecha = document.getElementById('cfgStopFecha').value;
  const hora = document.getElementById('cfgStopHora').value;
  const activo = document.getElementById('cfgStopActivoSelect').value === 'true';

  if (!numeroStop || !comuna || !fecha) {
    alert('⚠️ Completa al menos N° de Stop, Comuna y Fecha.');
    return;
  }

  const snap = await REFS.STOP_ACTUAL.once('value');
  const stop = snap.val() || crearEstructuraStopVacia();
  const anio = Number(fecha.slice(0, 4)) || new Date().getFullYear();

  stop.id = stop.id || `stop_${slugify(numeroStop)}_${fecha}`;
  stop.anio = anio;
  stop.numeroStop = numeroStop;
  stop.comuna = comuna;
  stop.recinto = recinto;
  stop.fecha = fecha;
  stop.hora = hora;
  stop.activo = activo;
  stop.qrToken = stop.qrToken || generarTokenStop();

  Object.keys(CAT_CONFIG).forEach(k => {
    const base = CAT_CONFIG[k];
    const cfg = stop.categorias[k].config;
    cfg.cupoMax = parseInt(document.getElementById(`cfgCupo_${k}`).value, 10) || base.cupoDefault;
    cfg.duracionSeg = parseInt(document.getElementById(`cfgSeg_${k}`).value, 10) || base.duracionDefault;
    if (base.tipo === 'triples') {
      cfg.modalidad = document.getElementById(`cfgMod_${k}`).value;
      cfg.balones = parseInt(document.getElementById(`cfgBal_${k}`).value, 10) || 6;
    } else {
      cfg.metaPts = parseInt(document.getElementById(`cfgMeta_${k}`).value, 10) || base.metaDefault;
    }
  });

  await REFS.STOP_ACTUAL.set(stop);

  await REFS.PUBLIC_PORTAL.child('siguienteParada').set({
    numeroStop, comuna, recinto, fecha, hora, anio
  });
  await REFS.PUBLIC_PORTAL.child(`calendario/${stop.id}`).update({
    id: stop.id, anio, numeroStop, comuna, recinto, fecha, hora
  });

  renderPreviewQRStaff(stop);
  alert(`✅ ¡${numeroStop} guardado!\nEstado: ${activo ? 'ACTIVO EN CANCHA' : 'PROGRAMADO'}\nCódigo QR de Cancha: ${stop.qrToken}`);
}

/* ================= PÁGINA IMPRIMIBLE DEL AFICHE QR DEL STOP ================= */
function imprimirAficheQRStop() {
  const stop = currentStopCache;
  if (!stop || !stop.numeroStop || !stop.qrToken) {
    alert('⚠️ Primero crea y guarda el Stop para generar su QR único.');
    return;
  }

  const qrUrl = construirUrlQRStop(stop);
  const logoReyesUrl = new URL('logo-reyes.png', window.location.href).href;
  const logoTFUrl = new URL('logo-tiempofuera.png', window.location.href).href;

  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('⚠️ Tu navegador bloqueó la ventana emergente. Permite pop-ups para imprimir el afiche QR.');
    return;
  }

  win.document.write(`
    <!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8" />
      <title>Afiche QR - ${stop.numeroStop}</title>
      <link href="https://fonts.googleapis.com/css2?family=Anton&family=Oswald:wght@600;700&family=Inter:wght@400;700;900&display=swap" rel="stylesheet">
      <script src="https://cdnjs.cloudflare.com/ajax/libs/qrcodejs/1.0.0/qrcode.min.js"><\/script>
      <style>
        @page { size: letter portrait; margin: 12mm; }
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body {
          font-family: 'Inter', sans-serif;
          background: #fff;
          color: #09090b;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: space-between;
          min-height: 96vh;
          border: 8px solid #09090b;
          padding: 24px 28px;
          text-align: center;
        }
        .top-logos {
          width: 100%;
          display: flex;
          justify-content: space-between;
          align-items: center;
          border-bottom: 4px solid #ff4d00;
          padding-bottom: 14px;
        }
        .top-logos img { height: 78px; object-fit: contain; }
        .badge {
          background: #ff4d00;
          color: #fff;
          font-family: 'Oswald', sans-serif;
          font-size: 18px;
          font-weight: 700;
          padding: 6px 22px;
          border-radius: 999px;
          letter-spacing: 2px;
          text-transform: uppercase;
          margin-top: 12px;
        }
        h1 {
          font-family: 'Anton', sans-serif;
          font-size: 56px;
          line-height: 1.02;
          text-transform: uppercase;
          margin: 10px 0 6px;
          letter-spacing: 1px;
        }
        .sub-info {
          font-family: 'Oswald', sans-serif;
          font-size: 24px;
          color: #334155;
          text-transform: uppercase;
          margin-bottom: 18px;
        }
        .qr-frame {
          border: 6px solid #09090b;
          border-radius: 24px;
          padding: 22px;
          background: #fff;
          box-shadow: 0 10px 0 #ff4d00;
          margin: 8px 0 18px;
        }
        .code-box {
          background: #09090b;
          color: #fff;
          padding: 10px 28px;
          border-radius: 12px;
          font-family: 'Oswald', sans-serif;
          font-size: 22px;
          letter-spacing: 2px;
          margin-bottom: 18px;
        }
        .code-box span {
          color: #facc15;
          font-size: 32px;
          font-weight: 700;
          margin-left: 8px;
        }
        .steps {
          width: 100%;
          display: grid;
          grid-template-columns: repeat(3, 1fr);
          gap: 12px;
          text-align: left;
          margin-top: 6px;
        }
        .step-card {
          border: 2px solid #cbd5e1;
          border-radius: 12px;
          padding: 12px;
          font-size: 13px;
        }
        .step-num {
          font-family: 'Anton', sans-serif;
          font-size: 22px;
          color: #ff4d00;
        }
        .footer {
          width: 100%;
          border-top: 3px solid #09090b;
          padding-top: 10px;
          font-size: 13px;
          font-weight: 800;
          text-transform: uppercase;
          display: flex;
          justify-content: space-between;
        }
        @media print {
          .no-print { display: none !important; }
        }
      </style>
    </head>
    <body>
      <div class="no-print" style="background:#fef08a; padding:10px 18px; border-radius:8px; margin-bottom:10px; font-weight:800;">
        🖨️ Vista previa lista para imprimir o guardar en PDF — <button onclick="window.print()" style="padding:6px 14px; font-weight:800; cursor:pointer;">Imprimir Ahora</button>
      </div>

      <div class="top-logos">
        <img src="${logoReyesUrl}" alt="Reyes de la Kncha" onerror="this.style.display='none'" />
        <div style="text-align:center;">
          <div style="font-family:'Anton',sans-serif; font-size:28px; letter-spacing:1px;">REYES DE LA KNCHA</div>
          <div style="font-family:'Oswald',sans-serif; font-size:14px; color:#ff4d00; letter-spacing:2px;">DE LA PANTALLA A LA KNCHA</div>
        </div>
        <img src="${logoTFUrl}" alt="Tiempo Fuera" onerror="this.style.display='none'" />
      </div>

      <div class="badge">CHECK-IN OFICIAL EN CANCHA</div>
      <h1>${stop.numeroStop}</h1>
      <div class="sub-info">📍 ${stop.comuna}${stop.recinto ? ' — ' + stop.recinto : ''} • 📅 ${stop.fecha}</div>

      <div class="qr-frame">
        <div id="printQrCanvas"></div>
      </div>

      <div class="code-box">
        CÓDIGO DE CANCHA MANUAL: <span>${stop.qrToken}</span>
      </div>

      <div class="steps">
        <div class="step-card">
          <div class="step-num">1. ESCANEA EL QR</div>
          Apunta con la cámara de tu celular o entra a <strong>reyes.tiempofuera.cl</strong> e ingresa el código de arriba.
        </div>
        <div class="step-card">
          <div class="step-num">2. TU PERFIL</div>
          Inicia sesión con tu ficha de Comunidad (o créala en segundos) para sumar puntos rumbo a <strong>El Chosen</strong>.
        </div>
        <div class="step-card">
          <div class="step-num">3. ELIGE CATEGORÍA</div>
          Inscríbete en Triples, 1v1, 3v3 o 5v5 y espera tu llamado en la pantalla gigante.
        </div>
      </div>

      <div class="footer">
        <span>🏀 LIGA ANUAL STREETBALL CHILE</span>
        <span>PRODUCCIÓN OFICIAL: TIEMPO FUERA (@TIEMPOFUERA_CL)</span>
      </div>

      <script>
        window.onload = function() {
          new QRCode(document.getElementById('printQrCanvas'), {
            text: ${JSON.stringify(qrUrl)},
            width: 310,
            height: 310,
            colorDark: '#09090b',
            colorLight: '#ffffff',
            correctLevel: QRCode.CorrectLevel.H
          });
          setTimeout(function() { window.print(); }, 450);
        };
      <\/script>
    </body>
    </html>
  `);
  win.document.close();
}

async function toggleInscripcionesCategoriaActiva() {
  if (!isGestorOrAdmin(currentUserRole) || !activeCatKey) return;
  const catNode = currentStopCache.categorias?.[activeCatKey] || {};
  const estadoActual = catNode.config?.inscripcionesAbiertas !== false;
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/config/inscripcionesAbiertas`).set(!estadoActual);
  renderCompetenciaActiva();
}

async function agregarCandidatoChosen() {
  const uid = document.getElementById('selCandidatoChosen').value;
  if (!uid) return;
  const snap = await REFS.STOP_ACTUAL.once('value');
  const stop = snap.val() || crearEstructuraStopVacia();
  stop.chosen = stop.chosen || { candidatos: [], elegidoId: '', anunciadoEnTV: false };
  if (!stop.chosen.candidatos) stop.chosen.candidatos = [];
  if (!stop.chosen.candidatos.includes(uid)) {
    stop.chosen.candidatos.push(uid);
  }
  await REFS.STOP_ACTUAL.child('chosen').set(stop.chosen);
  await REFS.JUGADORES_PUBLIC.child(uid).update({ esInvitadoEspecial: true });
  cargarDatosStaffEnUI();
}

async function guardarYAnunciarChosenTV(mostrarEnTV) {
  const elegidoId = document.getElementById('selChosenFinalStop').value;
  if (mostrarEnTV && !elegidoId) {
    alert('⚠️ Selecciona primero al Chosen definitivo de este Stop.');
    return;
  }
  const p = publicPlayersCache[elegidoId] || {};
  const nombreChosen = getDisplayName(p);

  await REFS.STOP_ACTUAL.child('chosen').update({
    elegidoId,
    anunciadoEnTV: mostrarEnTV
  });

  if (elegidoId) {
    await REFS.JUGADORES_PUBLIC.child(elegidoId).update({
      esChosen: true,
      esInvitadoEspecial: true,
      vecesChosen: (p.vecesChosen || 0) + (mostrarEnTV ? 1 : 0)
    });

    if (currentStopCache.id && canConfigureStopsAndRoles(currentUserRole)) {
      await REFS.PUBLIC_PORTAL.child(`calendario/${currentStopCache.id}`).update({
        chosenNombre: nombreChosen
      });
    }
  }

  await REFS.PANTALLA_TV.child('chosenAlert').set({
    activo: mostrarEnTV,
    nombre: nombreChosen,
    comuna: p.comuna || '',
    stop: currentStopCache.numeroStop || 'REYES DE LA KNCHA'
  });

  alert(mostrarEnTV ? `📺 ¡${nombreChosen} está siendo anunciado como EL CHOSEN en la pantalla gigante!` : 'Anuncio ocultado de TV.');
}

async function guardarRolStaff() {
  if (!canConfigureStopsAndRoles(currentUserRole)) return;
  const email = document.getElementById('newStaffEmail').value.trim().toLowerCase();
  const role = document.getElementById('newStaffRole').value;
  if (!email) return;
  await REFS.STAFF_ROLES.child(emailToKey(email)).set({
    email,
    role,
    asignadoPor: currentUser.email
  });
  document.getElementById('newStaffEmail').value = '';
  cargarDatosStaffEnUI();
  alert(`✅ Rol ${role.toUpperCase()} asignado a ${email}.`);
}

async function quitarRolStaff(key) {
  if (!canConfigureStopsAndRoles(currentUserRole)) return;
  if (!confirm(`¿Quitar permisos de staff a ${keyToEmail(key)}?`)) return;
  await REFS.STAFF_ROLES.child(key).remove();
  cargarDatosStaffEnUI();
}

async function gestorEnviarResetClaveJugador() {
  const email = document.getElementById('resetPlayerEmailInput').value.trim();
  if (!email) return;
  try {
    await auth.sendPasswordResetEmail(email);
    alert(`✉️ Enlace de cambio de clave enviado a ${email}.`);
  } catch (e) {
    alert(`Error: ${e.message}`);
  }
}

/* ================= GRILLA DE COMPETENCIAS Y BLOQUEO DE SCORERS ================= */
function renderTarjetasCompetenciasStaff() {
  const grid = document.getElementById('ctrlCategoriesGrid');
  const badge = document.getElementById('ctrlActiveStopBadge');
  if (!grid) return;

  const stop = currentStopCache;
  badge.textContent = stop.numeroStop
    ? `${stop.numeroStop} • ${stop.comuna} (${stop.activo ? '🟢 ACTIVO' : '⏸️ INACTIVO'})`
    : 'Sin Stop creado aún';

  grid.innerHTML = Object.keys(CAT_CONFIG).map(k => {
    const base = CAT_CONFIG[k];
    const catData = stop.categorias?.[k] || {};
    const cfg = catData.config || {};
    const count = (catData.inscritos || []).length;
    const cupoMax = cfg.cupoMax || base.cupoDefault;
    const abierta = cfg.inscripcionesAbiertas !== false;
    const activeSessionsInCat = Object.values(liveSessionsCache).filter(s => s.catKey === k);

    const ruleDesc = base.tipo === 'triples'
      ? (cfg.modalidad === 'balones' ? `${cfg.balones || 6} lanzamientos sin reloj` : `Time Attack ${cfg.duracionSeg || 60}s`)
      : `${Math.round((cfg.duracionSeg || base.duracionDefault) / 60)} min o ${cfg.metaPts || base.metaDefault} pts`;

    return `
      <div class="cat-card" onclick="abrirCompetenciaStaff('${k}')">
        <div>
          <div class="cat-badge">${base.corto} • ${count}/${cupoMax} ${base.unidadCupo} ${!abierta ? '🔒' : ''}</div>
          <div class="cat-title">${base.titulo}</div>
          <div class="cat-rules">${ruleDesc}</div>
        </div>
        <div class="cat-footer">
          <span>${catData.ganador ? '🏆 ' + catData.ganador : (abierta ? '🟢 Cola Abierta' : '🔒 Cola Cerrada')}</span>
          <span style="color:${activeSessionsInCat.length > 0 ? '#38bdf8' : 'var(--orange-main)'};">
            ${activeSessionsInCat.length > 0 ? `🔴 ${activeSessionsInCat.length} Scorer activo` : 'Entrar →'}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

function abrirCompetenciaStaff(catKey) {
  activeCatKey = catKey;
  activeMatchIndex = null;
  activeTriplesPlayerId = null;
  document.getElementById('ctrlCatsOverview').classList.add('hidden');
  document.getElementById('ctrlCompView').classList.remove('hidden');
  document.getElementById('ctrlCompTitle').textContent = CAT_CONFIG[catKey].titulo;
  renderCompetenciaActiva();
}

function volverResumenCompetencias() {
  liberarMiSesionActiva();
  activeCatKey = null;
  document.getElementById('ctrlCompView').classList.add('hidden');
  document.getElementById('ctrlCatsOverview').classList.remove('hidden');
  renderTarjetasCompetenciasStaff();
}

function liberarMiSesionActiva() {
  if (timerInterval) clearInterval(timerInterval);
  activeMatchIndex = null;
  activeTriplesPlayerId = null;
  REFS.LIVE_SESSIONS.child(mySessionId).remove().catch(() => {});
}

/* ================= CRUCES AUTOMÁTICOS (PRIORIDAD EDAD EN 1V1) ================= */
function encolarCruceAutomatico1v1(catNode, newPlayerId, newNombre, newEdad) {
  if (!catNode.partidos) catNode.partidos = [];
  const pendientesEsperando = catNode.partidos
    .map((p, idx) => ({ p, idx }))
    .filter(item => item.p.estado === 'pendiente' && item.p.equipoBId === 'WAITING');

  if (pendientesEsperando.length > 0) {
    pendientesEsperando.sort((a, b) => {
      const diffA = Math.abs((a.p.edadA || 18) - (newEdad || 18));
      const diffB = Math.abs((b.p.edadB || a.p.edadA || 18) - (newEdad || 18));
      return diffA - diffB;
    });
    const elegido = pendientesEsperando[0].p;
    elegido.equipoBId = newPlayerId;
    elegido.equipoB = newNombre;
    elegido.edadB = newEdad || 18;
  } else {
    catNode.partidos.push({
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      ronda: catNode.rondaActual || 1,
      equipoAId: newPlayerId,
      equipoA: newNombre,
      edadA: newEdad || 18,
      equipoBId: 'WAITING',
      equipoB: 'ESPERANDO RIVAL',
      edadB: null,
      ptsA: 0,
      ptsB: 0,
      estado: 'pendiente',
      ganador: ''
    });
  }
}

/* ================= RENDER OPERATIVO DE LA COMPETENCIA ================= */
function renderCompetenciaActiva() {
  if (!activeCatKey) return;
  const base = CAT_CONFIG[activeCatKey];
  const catNode = currentStopCache.categorias?.[activeCatKey] || {};
  const esGestor = isGestorOrAdmin(currentUserRole);

  const btnToggleInsc = document.getElementById('btnToggleInscripcionesCat');
  if (btnToggleInsc) {
    if (esGestor) {
      const abierta = catNode.config?.inscripcionesAbiertas !== false;
      btnToggleInsc.classList.remove('hidden');
      btnToggleInsc.textContent = abierta ? '🔒 Cerrar Inscripciones Aquí' : '🟢 Reabrir Inscripciones';
    } else {
      btnToggleInsc.classList.add('hidden');
    }
  }

  const gestorBox = document.getElementById('ctrlGestorToolsBox');
  if (esGestor && (activeCatKey === '3v3' || activeCatKey === '5v5' || activeCatKey === 'libre')) {
    gestorBox.classList.remove('hidden');
    renderHerramientasGestorEquipos(gestorBox, activeCatKey, catNode);
  } else {
    gestorBox.classList.add('hidden');
  }

  if (base.tipo === 'triples') {
    document.getElementById('ctrlScoreboardDuel').classList.add('hidden');
    renderVistaTriples(catNode);
  } else {
    document.getElementById('ctrlScoreboardTriples').classList.add('hidden');
    renderVistaDuelos(catNode);
  }
}

function renderHerramientasGestorEquipos(container, catKey, catNode) {
  const equipos = Object.values(catNode.equipos || {});
  const reservas = catNode.reservaEquipos || [];

  if (catKey === 'libre') {
    container.innerHTML = `
      <h4 style="font-family:'Oswald',sans-serif; color:#38bdf8; text-transform:uppercase; margin-bottom:0.6rem;">
        ⚡ Crear Duelo en Modalidad Libre (Gestor)
      </h4>
      <div class="form-grid">
        <div class="input-group"><label>Equipo / Jugador A</label><input type="text" id="libreEqA" placeholder="Nombre Equipo A" /></div>
        <div class="input-group"><label>Equipo / Jugador B</label><input type="text" id="libreEqB" placeholder="Nombre Equipo B" /></div>
        <div class="input-group"><button class="btn-primary" onclick="crearPartidoLibreGestor()">➕ Agregar a Cola Libre</button></div>
      </div>
    `;
    return;
  }

  container.innerHTML = `
    <h4 style="font-family:'Oswald',sans-serif; color:#38bdf8; text-transform:uppercase; margin-bottom:0.6rem;">
      👥 Gestión de Equipos, Refuerzos y Cruces (${catKey.toUpperCase()})
    </h4>
    <p style="font-size:0.8rem; color:var(--text-muted); margin-bottom:0.75rem;">
      Los equipos completos tienen prioridad al generar los cruces. Los incompletos quedan al final hasta que asignes refuerzos o decidas incluirlos.
    </p>
    <div style="display:flex; gap:0.6rem; flex-wrap:wrap; margin-bottom:0.8rem;">
      <button class="btn-primary" onclick="generarCrucesEquiposGestor('${catKey}')">⚡ Generar Cruces con Equipos Listos</button>
      <button class="btn-gold" onclick="programarDesafioCasaGestor('${catKey}')">👑 Programar Duelo vs Reyes de la Kncha (Casa)</button>
    </div>

    ${reservas.length > 0 ? `
      <div style="background:rgba(250,204,21,0.1); border:1px solid rgba(250,204,21,0.35); padding:0.65rem; border-radius:8px; margin-bottom:0.75rem;">
        <strong style="font-size:0.8rem; color:var(--gold-chosen);">Jugadores en Bolsa de Refuerzos (${reservas.length}):</strong>
        <div style="display:flex; gap:0.45rem; flex-wrap:wrap; margin-top:0.4rem;">
          ${reservas.map(r => `<span class="badge-medal">${r.nombre} (${r.edad}a)</span>`).join('')}
        </div>
      </div>
    ` : ''}

    <div style="display:grid; grid-template-columns:repeat(auto-fit, minmax(220px, 1fr)); gap:0.65rem;">
      ${equipos.map(eq => `
        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.12); padding:0.65rem; border-radius:8px; font-size:0.82rem;">
          <div style="font-weight:800; color:#fff;">${eq.nombre} ${eq.completo ? '✅' : '⏳ Incompleto'}</div>
          <div style="color:var(--text-muted); font-size:0.76rem; margin:0.25rem 0;">${(eq.integrantesNombres || []).join(', ') || 'Equipo Casa'}</div>
          ${!eq.completo && !eq.esEquipoCasa ? `
            <div style="display:flex; gap:0.35rem; margin-top:0.4rem;">
              <button class="btn-secondary" style="padding:0.25rem 0.5rem; font-size:0.72rem;" onclick="marcarEquipoCompletoGestor('${catKey}', '${eq.id}')">Autorizar Jugar Así</button>
              ${reservas.length > 0 ? `<button class="btn-gold" style="padding:0.25rem 0.5rem; font-size:0.72rem;" onclick="asignarPrimerRefuerzoGestor('${catKey}', '${eq.id}')">+ Refuerzo</button>` : ''}
            </div>
          ` : ''}
        </div>
      `).join('')}
    </div>
  `;
}

async function crearPartidoLibreGestor() {
  const eqA = document.getElementById('libreEqA').value.trim();
  const eqB = document.getElementById('libreEqB').value.trim();
  if (!eqA || !eqB) return;
  const snap = await REFS.STOP_ACTUAL.child('categorias/libre/partidos').once('value');
  const partidos = snap.val() || [];
  partidos.push({
    id: `m_libre_${Date.now()}`,
    ronda: 1,
    equipoAId: slugify(eqA),
    equipoA: eqA,
    equipoBId: slugify(eqB),
    equipoB: eqB,
    ptsA: 0,
    ptsB: 0,
    estado: 'pendiente',
    ganador: ''
  });
  await REFS.STOP_ACTUAL.child('categorias/libre/partidos').set(partidos);
  document.getElementById('libreEqA').value = '';
  document.getElementById('libreEqB').value = '';
}

async function marcarEquipoCompletoGestor(catKey, teamId) {
  await REFS.STOP_ACTUAL.child(`categorias/${catKey}/equipos/${teamId}/completo`).set(true);
}

async function asignarPrimerRefuerzoGestor(catKey, teamId) {
  const snap = await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).once('value');
  const catNode = snap.val();
  if (!catNode || !catNode.reservaEquipos || catNode.reservaEquipos.length === 0) return;
  const refuerzo = catNode.reservaEquipos.shift();
  const eq = catNode.equipos[teamId];
  eq.integrantes = eq.integrantes || [];
  eq.integrantesNombres = eq.integrantesNombres || [];
  eq.integrantes.push(refuerzo.id);
  eq.integrantesNombres.push(refuerzo.nombre);
  const minReq = catKey === '3v3' ? 3 : 5;
  if (eq.integrantes.length >= minReq) eq.completo = true;
  await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).set(catNode);
}

async function generarCrucesEquiposGestor(catKey) {
  const snap = await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).once('value');
  const catNode = snap.val();
  const equipos = Object.values(catNode.equipos || {}).filter(e => !e.esEquipoCasa);
  equipos.sort((a, b) => (b.completo ? 1 : 0) - (a.completo ? 1 : 0));
  const listos = equipos.filter(e => e.completo);
  if (listos.length < 2) {
    alert('⚠️ Se necesitan al menos 2 equipos completos/autorizados para armar cruces.');
    return;
  }
  catNode.partidos = catNode.partidos || [];
  for (let i = 0; i < listos.length; i += 2) {
    const eqA = listos[i];
    const eqB = listos[i + 1];
    catNode.partidos.push({
      id: `m_${catKey}_${Date.now()}_${i}`,
      ronda: catNode.rondaActual || 1,
      equipoAId: eqA.id,
      equipoA: eqA.nombre,
      equipoBId: eqB ? eqB.id : 'BYE',
      equipoB: eqB ? eqB.nombre : 'PASE DIRECTO (BYE)',
      ptsA: 0,
      ptsB: 0,
      estado: eqB ? 'pendiente' : 'finalizado',
      ganador: eqB ? '' : eqA.nombre
    });
  }
  await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).set(catNode);
}

async function programarDesafioCasaGestor(catKey) {
  const snap = await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).once('value');
  const catNode = snap.val();
  const rival = prompt('Nombre del Equipo Campeón / Retador que enfrentará a REYES DE LA KNCHA:');
  if (!rival) return;
  catNode.partidos = catNode.partidos || [];
  catNode.partidos.push({
    id: `m_casa_${Date.now()}`,
    ronda: 99,
    equipoAId: 'team_reyes_casa',
    equipoA: '👑 REYES DE LA KNCHA (CASA)',
    equipoBId: slugify(rival),
    equipoB: rival,
    ptsA: 0,
    ptsB: 0,
    estado: 'pendiente',
    ganador: ''
  });
  await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).set(catNode);
}

/* ================= OPERACIÓN DE DUELOS ================= */
function renderVistaDuelos(catNode) {
  const sbBox = document.getElementById('ctrlScoreboardDuel');
  const queueBox = document.getElementById('ctrlQueueContainer');
  const partidos = catNode.partidos || [];
  const dqs = catNode.descalificados || [];
  const esGestor = isGestorOrAdmin(currentUserRole);

  if (activeMatchIndex !== null && partidos[activeMatchIndex]) {
    const m = partidos[activeMatchIndex];
    const mySess = liveSessionsCache[mySessionId] || {};
    const segs = mySess.segundosRestantes ?? (catNode.config?.duracionSeg || 120);
    const min = String(Math.floor(segs / 60)).padStart(2, '0');
    const sec = String(segs % 60).padStart(2, '0');

    sbBox.classList.remove('hidden');
    sbBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.8rem;">
        <div>
          <span style="font-size:0.75rem; font-weight:800; color:var(--orange-main); text-transform:uppercase;">🔴 EN CANCHA (CONTROLADO POR TI)</span>
          <div style="font-family:'Oswald',sans-serif; font-size:1.1rem; color:var(--text-muted);">Meta: ${catNode.config?.metaPts || 5} pts</div>
        </div>
        <div style="text-align:center;">
          <div id="ctrlTimerDigits" class="timer-digits ${segs <= 15 ? 'danger' : ''}">${min}:${sec}</div>
          <div style="display:flex; gap:0.45rem; justify-content:center; margin-top:0.5rem;">
            <button class="btn-primary" style="padding:0.45rem 0.85rem;" onclick="toggleRelojDuelo()">${mySess.corriendo ? '⏸️ Pausar' : '▶️ Iniciar Reloj'}</button>
            <button class="btn-secondary" style="padding:0.45rem 0.75rem;" onclick="reiniciarRelojDuelo()">🔄 Reset</button>
          </div>
        </div>
        <button class="btn-secondary" onclick="liberarMiSesionActiva(); renderCompetenciaActiva();">Soltar Partido</button>
      </div>

      <div class="versus-grid">
        <div class="team-score-card">
          <div class="team-name">${m.equipoA}</div>
          <div class="team-pts">${m.ptsA || 0}</div>
          <div style="display:flex; gap:0.4rem; justify-content:center; margin-bottom:0.75rem;">
            <button class="btn-pt btn-pt-1" onclick="sumarPuntosDuelo('A', 1)">+1</button>
            <button class="btn-pt btn-pt-2" onclick="sumarPuntosDuelo('A', 2)">+2</button>
            <button class="btn-pt btn-pt-minus" onclick="sumarPuntosDuelo('A', -1)">-1</button>
          </div>
          <button class="btn-danger" style="width:100%; font-size:0.76rem;" onclick="descalificarConConfirmacion('A')">⛔ Descalificar ${m.equipoA}</button>
        </div>

        <div style="text-align:center;">
          <div style="font-family:'Anton',sans-serif; font-size:1.8rem; color:var(--text-muted); margin-bottom:0.6rem;">VS</div>
          <button class="btn-danger" style="font-size:0.74rem;" onclick="descalificarConConfirmacion('BOTH')">⛔ DQ Ambos</button>
        </div>

        <div class="team-score-card">
          <div class="team-name">${m.equipoB}</div>
          <div class="team-pts">${m.ptsB || 0}</div>
          <div style="display:flex; gap:0.4rem; justify-content:center; margin-bottom:0.75rem;">
            <button class="btn-pt btn-pt-1" onclick="sumarPuntosDuelo('B', 1)">+1</button>
            <button class="btn-pt btn-pt-2" onclick="sumarPuntosDuelo('B', 2)">+2</button>
            <button class="btn-pt btn-pt-minus" onclick="sumarPuntosDuelo('B', -1)">-1</button>
          </div>
          <button class="btn-danger" style="width:100%; font-size:0.76rem;" onclick="descalificarConConfirmacion('B')">⛔ Descalificar ${m.equipoB}</button>
        </div>
      </div>

      <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap; margin-top:1.2rem; padding-top:1rem; border-top:1px solid rgba(255,255,255,0.1);">
        <button class="btn-success" onclick="finalizarDueloConGanador('A')">🏆 Gana ${m.equipoA}</button>
        <button class="btn-success" onclick="finalizarDueloConGanador('B')">🏆 Gana ${m.equipoB}</button>
      </div>
    `;
  } else {
    sbBox.classList.add('hidden');
  }

  const sessionsInCat = Object.values(liveSessionsCache).filter(s => s.catKey === activeCatKey);
  const maxScorersCat = CAT_CONFIG[activeCatKey].maxScorers || 2;

  let html = `<div class="panel-box"><h3><span>📋 Cola de Partidos — Ronda ${catNode.rondaActual || 1}</span><span>${partidos.length} cruces</span></h3>`;

  if (partidos.length === 0) {
    html += `<p style="color:var(--text-muted); font-size:0.86rem;">Aún no hay cruces en cola. Se generan automáticamente al hacer check-in los jugadores o al armar equipos.</p>`;
  } else {
    partidos.forEach((m, idx) => {
      const tomadoPorOtro = Object.values(liveSessionsCache).find(s => s.catKey === activeCatKey && s.matchIndex === idx && s.sessionId !== mySessionId);
      const tomadoPorMi = activeMatchIndex === idx;
      const bloqueoMaxScorers = !tomadoPorMi && sessionsInCat.length >= maxScorersCat;

      let actionBtn = '';
      if (m.estado === 'finalizado') {
        actionBtn = `<span style="color:var(--green-win); font-weight:800; font-size:0.84rem;">🏆 Ganó: ${m.ganador}</span>`;
      } else if (m.equipoBId === 'WAITING') {
        actionBtn = `<span style="color:var(--gold-chosen); font-size:0.8rem; font-weight:700;">⏳ Esperando rival de edad similar...</span>`;
      } else if (tomadoPorMi) {
        actionBtn = `<span class="status-pill">🟢 En tu mesa</span>`;
      } else if (tomadoPorOtro) {
        actionBtn = `<span style="color:#38bdf8; font-size:0.8rem; font-weight:800;">🔒 Tomado por ${tomadoPorOtro.scorerEmail}</span>`;
      } else if (bloqueoMaxScorers) {
        actionBtn = `<span style="color:var(--text-muted); font-size:0.78rem;">Cancha ocupada (Máx ${maxScorersCat} Scorer)</span>`;
      } else {
        actionBtn = `<button class="btn-primary" style="padding:0.45rem 0.9rem; font-size:0.84rem;" onclick="tomarPartidoEnCancha(${idx})">🏀 Tomar Partido</button>`;
      }

      html += `
        <div class="match-card ${tomadoPorMi ? 'active-match' : (tomadoPorOtro ? 'locked-match' : (m.estado === 'finalizado' ? 'done-match' : ''))}">
          <div>
            <div style="font-family:'Oswald',sans-serif; font-size:1.1rem; font-weight:700;">
              ${m.equipoA} <span style="color:var(--orange-main);">VS</span> ${m.equipoB}
            </div>
            <div style="font-size:0.78rem; color:var(--text-muted);">Marcador: ${m.ptsA || 0} - ${m.ptsB || 0}</div>
          </div>
          <div>${actionBtn}</div>
        </div>
      `;
    });
  }
  html += `</div>`;

  if (dqs.length > 0) {
    html += `
      <div class="panel-box" style="border-color:rgba(220,38,38,0.45); background:rgba(30,12,14,0.85);">
        <h3>
          <span style="color:#f87171;">⛔ Eliminados por Descalificación (${dqs.length})</span>
          <span style="font-size:0.76rem; color:var(--text-muted);">Rescatables solo por Gestor</span>
        </h3>
        ${dqs.map((dq, dqIdx) => `
          <div class="match-card dq-match">
            <div>
              <strong style="color:#fca5a5;">${dq.nombre}</strong>
              <div style="font-size:0.76rem; color:var(--text-muted);">Ronda ${dq.ronda || 1} • Motivo: ${dq.motivo || 'Descalificación en cancha'}</div>
            </div>
            ${esGestor ? `<button class="btn-rescue" onclick="rescatarDescalificadoGestor('${activeCatKey}', ${dqIdx})">⚡ Rescatar / Reincorporar</button>` : `<span style="font-size:0.75rem; color:#f87171;">Descalificado</span>`}
          </div>
        `).join('')}
      </div>
    `;
  }

  queueBox.innerHTML = html;
}

async function tomarPartidoEnCancha(idx) {
  const catNode = currentStopCache.categorias[activeCatKey];
  const m = catNode.partidos[idx];
  if (!m) return;

  activeMatchIndex = idx;
  const dur = catNode.config?.duracionSeg || CAT_CONFIG[activeCatKey].duracionDefault;

  if (activeCatKey === '3v3' || activeCatKey === '5v5') {
    if (catNode.equipos?.[m.equipoAId]) {
      await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/equipos/${m.equipoAId}/yaJugo`).set(true);
    }
    if (catNode.equipos?.[m.equipoBId]) {
      await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/equipos/${m.equipoBId}/yaJugo`).set(true);
    }
  }

  await REFS.LIVE_SESSIONS.child(mySessionId).set({
    sessionId: mySessionId,
    scorerEmail: currentUser.email,
    catKey: activeCatKey,
    catTitulo: CAT_CONFIG[activeCatKey].corto,
    tipo: 'duelo',
    matchIndex: idx,
    equipoA: m.equipoA,
    equipoB: m.equipoB,
    ptsA: m.ptsA || 0,
    ptsB: m.ptsB || 0,
    segundosRestantes: dur,
    corriendo: false,
    updatedAt: Date.now()
  });

  renderCompetenciaActiva();
}

function toggleRelojDuelo() {
  const mySess = liveSessionsCache[mySessionId];
  if (!mySess) return;
  const nuevoEstado = !mySess.corriendo;
  REFS.LIVE_SESSIONS.child(mySessionId).update({ corriendo: nuevoEstado });
  renderCompetenciaActiva();

  if (timerInterval) clearInterval(timerInterval);
  if (nuevoEstado) {
    timerInterval = setInterval(() => {
      const curr = liveSessionsCache[mySessionId];
      if (!curr || !curr.corriendo) {
        clearInterval(timerInterval);
        return;
      }
      if (curr.segundosRestantes > 0) {
        REFS.LIVE_SESSIONS.child(mySessionId).update({ segundosRestantes: curr.segundosRestantes - 1 });
      } else {
        REFS.LIVE_SESSIONS.child(mySessionId).update({ corriendo: false });
        clearInterval(timerInterval);
        renderCompetenciaActiva();
      }
    }, 1000);
  }
}

function reiniciarRelojDuelo() {
  if (timerInterval) clearInterval(timerInterval);
  const dur = currentStopCache.categorias?.[activeCatKey]?.config?.duracionSeg || 120;
  REFS.LIVE_SESSIONS.child(mySessionId).update({ corriendo: false, segundosRestantes: dur });
  renderCompetenciaActiva();
}

async function sumarPuntosDuelo(lado, delta) {
  if (activeMatchIndex === null) return;
  const m = currentStopCache.categorias[activeCatKey].partidos[activeMatchIndex];
  const key = lado === 'A' ? 'ptsA' : 'ptsB';
  const nuevoPts = Math.max(0, (m[key] || 0) + delta);
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/partidos/${activeMatchIndex}/${key}`).set(nuevoPts);
  await REFS.LIVE_SESSIONS.child(mySessionId).update({ [key]: nuevoPts });
  renderCompetenciaActiva();
}

async function finalizarDueloConGanador(ladoGanador) {
  if (activeMatchIndex === null) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  const m = catNode.partidos[activeMatchIndex];
  const nombreGanador = ladoGanador === 'A' ? m.equipoA : m.equipoB;
  const idGanador = ladoGanador === 'A' ? m.equipoAId : m.equipoBId;

  m.estado = 'finalizado';
  m.ganador = nombreGanador;

  const siguienteRonda = (m.ronda || 1) + 1;
  const esperandoSig = catNode.partidos.find(p => p.ronda === siguienteRonda && p.equipoBId === 'WAITING');
  if (esperandoSig) {
    esperandoSig.equipoBId = idGanador;
    esperandoSig.equipoB = nombreGanador;
  } else {
    catNode.partidos.push({
      id: `m_r${siguienteRonda}_${Date.now()}`,
      ronda: siguienteRonda,
      equipoAId: idGanador,
      equipoA: nombreGanador,
      equipoBId: 'WAITING',
      equipoB: 'ESPERANDO RIVAL',
      ptsA: 0,
      ptsB: 0,
      estado: 'pendiente',
      ganador: ''
    });
  }

  const pendientesReales = catNode.partidos.filter(p => p.estado === 'pendiente' && p.equipoBId !== 'WAITING');
  if (pendientesReales.length === 0 && catNode.partidos.filter(p => p.estado === 'pendiente').length === 1) {
    catNode.ganador = nombreGanador;
  }

  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}`).set(catNode);
  liberarMiSesionActiva();
  renderCompetenciaActiva();
}

async function descalificarConConfirmacion(lado) {
  if (activeMatchIndex === null) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  const m = catNode.partidos[activeMatchIndex];

  const objetivoTexto = lado === 'BOTH'
    ? `AMBOS EQUIPOS/JUGADORES (${m.equipoA} y ${m.equipoB})`
    : (lado === 'A' ? m.equipoA : m.equipoB);

  const confirmado = confirm(`⚠️ ATENCIÓN — CONFIRMAR DESCALIFICACIÓN\n\n¿Estás 100% seguro de descalificar de la ronda a:\n👉 ${objetivoTexto}?\n\nPasará al listado de eliminados al fondo (solo rescatable por un Gestor).`);
  if (!confirmado) return;

  catNode.descalificados = catNode.descalificados || [];

  if (lado === 'BOTH') {
    catNode.descalificados.push({ id: m.equipoAId, nombre: m.equipoA, ronda: m.ronda || 1, motivo: 'Doble Descalificación en cancha' });
    catNode.descalificados.push({ id: m.equipoBId, nombre: m.equipoB, ronda: m.ronda || 1, motivo: 'Doble Descalificación en cancha' });
    m.estado = 'finalizado';
    m.ganador = 'DESCALIFICADOS (DQ)';
  } else if (lado === 'A') {
    catNode.descalificados.push({ id: m.equipoAId, nombre: m.equipoA, ronda: m.ronda || 1, motivo: 'Descalificado en cancha' });
    m.estado = 'finalizado';
    m.ganador = `${m.equipoB} (Por DQ rival)`;
  } else {
    catNode.descalificados.push({ id: m.equipoBId, nombre: m.equipoB, ronda: m.ronda || 1, motivo: 'Descalificado en cancha' });
    m.estado = 'finalizado';
    m.ganador = `${m.equipoA} (Por DQ rival)`;
  }

  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}`).set(catNode);
  liberarMiSesionActiva();
  renderCompetenciaActiva();
}

async function rescatarDescalificadoGestor(catKey, dqIdx) {
  if (!isGestorOrAdmin(currentUserRole)) return;
  const catNode = currentStopCache.categorias[catKey];
  const dqItem = catNode.descalificados[dqIdx];
  if (!dqItem) return;

  if (!confirm(`⚡ ¿Rescatar y reincorporar a "${dqItem.nombre}" a la cola de competencia?`)) return;

  catNode.descalificados.splice(dqIdx, 1);

  if (CAT_CONFIG[catKey].tipo === 'triples') {
    if (catNode.puntajesTriples?.[dqItem.id]) {
      catNode.puntajesTriples[dqItem.id].estado = 'cola';
    }
  } else {
    encolarCruceAutomatico1v1(catNode, dqItem.id, dqItem.nombre, 18);
  }

  await REFS.STOP_ACTUAL.child(`categorias/${catKey}`).set(catNode);
  renderCompetenciaActiva();
}

/* ================= OPERACIÓN DE TRIPLES ================= */
function renderVistaTriples(catNode) {
  const sbBox = document.getElementById('ctrlScoreboardTriples');
  const queueBox = document.getElementById('ctrlQueueContainer');
  const cfg = catNode.config || {};
  const lanzadores = Object.values(catNode.puntajesTriples || {});
  const dqs = catNode.descalificados || [];
  const esGestor = isGestorOrAdmin(currentUserRole);

  const pendientesCount = lanzadores.filter(l => l.estado === 'cola').length;
  const colaCerrada = cfg.colaCerrada || catNode.enFinalTriples || (lanzadores.length > 4 && pendientesCount <= 4);

  if (activeTriplesPlayerId && catNode.puntajesTriples?.[activeTriplesPlayerId]) {
    const p = catNode.puntajesTriples[activeTriplesPlayerId];
    const mySess = liveSessionsCache[mySessionId] || {};
    const ptsActual = catNode.enFinalTriples ? (p.final || 0) : (p.qualy || 0);

    sbBox.classList.remove('hidden');
    sbBox.innerHTML = `
      <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:0.8rem;">
        <div>
          <span style="font-size:0.75rem; font-weight:800; color:var(--orange-main); text-transform:uppercase;">
            🎯 LANZANDO EN CANCHA (${catNode.enFinalTriples ? 'GRAN FINAL' : 'CLASIFICATORIA'})
          </span>
          <div style="font-family:'Anton',sans-serif; font-size:2rem; color:#fff;">${p.nombre}</div>
        </div>
        ${cfg.modalidad === 'time_attack' ? `
          <div style="text-align:center;">
            <div id="ctrlTimerDigits" class="timer-digits">${mySess.segundosRestantes ?? (cfg.duracionSeg || 60)}s</div>
            <button class="btn-primary" style="padding:0.4rem 0.8rem; margin-top:0.4rem;" onclick="toggleRelojDuelo()">${mySess.corriendo ? '⏸️ Pausar' : '▶️ Iniciar Reloj'}</button>
          </div>
        ` : `<div class="status-pill">Modalidad: ${cfg.balones || 6} Tiros sin reloj</div>`}
        <button class="btn-secondary" onclick="liberarMiSesionActiva(); renderCompetenciaActiva();">Soltar Lanzador</button>
      </div>

      <div style="text-align:center; margin:1.2rem 0;">
        <div style="font-family:'Anton',sans-serif; font-size:5rem; color:var(--orange-main); line-height:1;">${ptsActual}</div>
        <div style="font-size:0.82rem; color:var(--text-muted); text-transform:uppercase; margin-bottom:0.8rem;">Triples Convertidos</div>
        <div style="display:flex; gap:0.6rem; justify-content:center; flex-wrap:wrap;">
          <button class="btn-pt btn-pt-1" onclick="sumarTripleJugador(1)">+1 Triple</button>
          <button class="btn-pt btn-pt-2" onclick="sumarTripleJugador(2)">+2 Moneyball</button>
          <button class="btn-pt btn-pt-minus" onclick="sumarTripleJugador(-1)">-1</button>
        </div>
      </div>

      <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap; border-top:1px solid rgba(255,255,255,0.1); padding-top:1rem;">
        <button class="btn-success" onclick="terminarTurnoTriples()">✅ Registrar Puntaje y Siguiente</button>
        <button class="btn-danger" onclick="descalificarLanzadorTriples('${p.id}', '${p.nombre}')">⛔ Descalificar Lanzador</button>
      </div>
    `;
  } else {
    sbBox.classList.add('hidden');
  }

  let html = `
    <div class="panel-box">
      <h3>
        <span>🎯 Lanzadores en Cola (${lanzadores.length}/${cfg.cupoMax || 24})</span>
        <span class="status-pill" style="${colaCerrada ? 'color:#f87171; border-color:#ef4444; background:rgba(220,38,38,0.15);' : ''}">
          ${colaCerrada ? '🔒 Cola Cerrada (<=4 pendientes)' : '🟢 Cola Abierta'}
        </span>
      </h3>
      ${esGestor ? `
        <div style="display:flex; gap:0.5rem; margin-bottom:0.8rem;">
          <button class="btn-gold" onclick="pasarAFinalTriples()">🔥 Pasar Top 2 a Gran Final Triples</button>
        </div>
      ` : ''}
  `;

  lanzadores.forEach(p => {
    const tomadoOtro = Object.values(liveSessionsCache).find(s => s.catKey === activeCatKey && s.playerId === p.id && s.sessionId !== mySessionId);
    const tomadoMi = activeTriplesPlayerId === p.id;
    html += `
      <div class="match-card ${tomadoMi ? 'active-match' : (tomadoOtro ? 'locked-match' : (p.estado === 'listo' ? 'done-match' : ''))}">
        <div>
          <strong style="font-size:1rem;">${p.nombre}</strong>
          <div style="font-size:0.78rem; color:var(--text-muted);">Qualy: <strong>${p.qualy || 0}</strong> • Final: <strong>${p.final || 0}</strong></div>
        </div>
        <div>
          ${tomadoMi ? '<span class="status-pill">🟢 Lanzando contigo</span>'
            : (tomadoOtro ? `<span style="color:#38bdf8; font-size:0.8rem;">🔒 Con ${tomadoOtro.scorerEmail}</span>`
              : `<button class="btn-primary" style="padding:0.4rem 0.85rem; font-size:0.82rem;" onclick="tomarLanzadorTriples('${p.id}')">🎯 Llamar a Lanzar</button>`)}
        </div>
      </div>
    `;
  });

  html += `</div>`;

  if (dqs.length > 0) {
    html += `
      <div class="panel-box" style="border-color:rgba(220,38,38,0.45);">
        <h3 style="color:#f87171;">⛔ Lanzadores Descalificados (${dqs.length})</h3>
        ${dqs.map((dq, idx) => `
          <div class="match-card dq-match">
            <strong>${dq.nombre}</strong>
            ${esGestor ? `<button class="btn-rescue" onclick="rescatarDescalificadoGestor('${activeCatKey}', ${idx})">⚡ Rescatar</button>` : ''}
          </div>
        `).join('')}
      </div>
    `;
  }

  queueBox.innerHTML = html;
}

async function tomarLanzadorTriples(playerId) {
  const catNode = currentStopCache.categorias[activeCatKey];
  const p = catNode.puntajesTriples[playerId];
  if (!p) return;
  activeTriplesPlayerId = playerId;

  await REFS.LIVE_SESSIONS.child(mySessionId).set({
    sessionId: mySessionId,
    scorerEmail: currentUser.email,
    catKey: activeCatKey,
    catTitulo: CAT_CONFIG[activeCatKey].corto,
    tipo: 'triples',
    playerId,
    equipoA: p.nombre,
    ptsA: catNode.enFinalTriples ? (p.final || 0) : (p.qualy || 0),
    segundosRestantes: catNode.config?.duracionSeg || 60,
    corriendo: false,
    updatedAt: Date.now()
  });

  renderCompetenciaActiva();
}

async function sumarTripleJugador(delta) {
  if (!activeTriplesPlayerId) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  const campo = catNode.enFinalTriples ? 'final' : 'qualy';
  const valActual = catNode.puntajesTriples[activeTriplesPlayerId][campo] || 0;
  const nuevoVal = Math.max(0, valActual + delta);
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/puntajesTriples/${activeTriplesPlayerId}/${campo}`).set(nuevoVal);
  await REFS.LIVE_SESSIONS.child(mySessionId).update({ ptsA: nuevoVal });
  renderCompetenciaActiva();
}

async function terminarTurnoTriples() {
  if (!activeTriplesPlayerId) return;
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/puntajesTriples/${activeTriplesPlayerId}/estado`).set('listo');
  liberarMiSesionActiva();
  renderCompetenciaActiva();
}

async function descalificarLanzadorTriples(playerId, nombre) {
  if (!confirm(`⚠️ ¿Estás seguro de descalificar a ${nombre} de la competencia de Triples?`)) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  catNode.puntajesTriples[playerId].estado = 'dq';
  catNode.descalificados = catNode.descalificados || [];
  catNode.descalificados.push({ id: playerId, nombre, ronda: 1, motivo: 'Descalificado en Triples' });
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}`).set(catNode);
  liberarMiSesionActiva();
  renderCompetenciaActiva();
}

async function pasarAFinalTriples() {
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/enFinalTriples`).set(true);
  alert('🔥 ¡Modo Gran Final de Triples activado!');
}

/* ================= ARCHIVAR STOP Y ACTUALIZAR MEDALLAS ================= */
async function archivarStopEnHistorial() {
  if (!canConfigureStopsAndRoles(currentUserRole)) return;
  const stop = currentStopCache;
  if (!stop.numeroStop || !stop.id) {
    alert('⚠️ Configura primero el N° de Stop y Fecha antes de archivar.');
    return;
  }
  if (!confirm(`🏆 ¿Cerrar y archivar "${stop.numeroStop}" en el Cuadro de Honor Oficial?\nEsto cerrará el Stop actual y otorgará las medallas a los campeones en sus perfiles.`)) return;

  const chosenObj = publicPlayersCache[stop.chosen?.elegidoId] || {};
  const resumenCategorias = {};

  for (const [k, cat] of Object.entries(stop.categorias || {})) {
    resumenCategorias[k] = {
      titulo: CAT_CONFIG[k]?.corto || k,
      ganadorPublico: cat.ganador || 'Por definir'
    };

    const ganadorMatch = Object.values(publicPlayersCache).find(p => getDisplayName(p).toLowerCase() === (cat.ganador || '').toLowerCase());
    if (ganadorMatch && ganadorMatch.uid && !String(ganadorMatch.uid).startsWith('express_')) {
      const meds = ganadorMatch.medallas || [];
      meds.push({ stop: stop.numeroStop, categoria: CAT_CONFIG[k]?.corto || k, fecha: stop.fecha });
      await REFS.JUGADORES_PUBLIC.child(ganadorMatch.uid).update({ medallas: meds });
    }
  }

  await REFS.HISTORIAL_STOPS.child(stop.id).set({
    id: stop.id,
    anio: stop.anio || new Date().getFullYear(),
    numeroStop: stop.numeroStop,
    comuna: stop.comuna,
    fecha: stop.fecha,
    chosenPublico: getDisplayName(chosenObj),
    categorias: resumenCategorias
  });

  // Desactivar el Stop cerrado para que no sigan entrando inscripciones
  await REFS.STOP_ACTUAL.child('activo').set(false);
  alert('🏆 ¡Stop archivado en el Cuadro de Honor, medallas entregadas y Stop cerrado!');
}

async function resetearStopOperativoAdmin() {
  if (currentUserRole !== 'super_admin') return;
  if (!confirm('⚠️ SOLO SUPER ADMIN: ¿Limpiar por completo la mesa operativa para comenzar un nuevo Stop desde cero?')) return;
  await REFS.LIVE_SESSIONS.remove();
  await REFS.STOP_ACTUAL.set(crearEstructuraStopVacia());
  alert('✅ Mesa operativa limpia y en espera de activar el próximo Stop.');
}

function abrirPantallaTV() {
  window.open(`${window.location.origin}${window.location.pathname}?tv=1`, '_blank');
}

function copiarLinkProyector() {
  const url = `${window.location.origin}${window.location.pathname}?tv=1`;
  navigator.clipboard.writeText(url).then(() => alert(`📺 Link del Proyector TV copiado:\n${url}`));
}
