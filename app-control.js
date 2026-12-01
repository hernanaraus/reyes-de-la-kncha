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
let privatePlayersCache = {};

// Escuchar sesiones en vivo para bloqueo entre Scorers
REFS.LIVE_SESSIONS.on('value', (snap) => {
  liveSessionsCache = snap.val() || {};
  if (activeCatKey && document.getElementById('ctrlCompView') && !document.getElementById('ctrlCompView').classList.contains('hidden')) {
    renderCompetenciaActiva();
  }
});

// Limpiar mi sesión activa si cierro la pestaña del navegador
window.addEventListener('beforeunload', () => {
  if (mySessionId) {
    REFS.LIVE_SESSIONS.child(mySessionId).remove().catch(() => {});
  }
});

function inicializarMesaControlStaff(role) {
  const container = document.getElementById('view-staff-control');
  const esGestor = isGestorOrAdmin(role);
  const esSuperAdmin = role === 'super_admin';
  const puedeGestionarUsuarios = canManageUsers(role);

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
        ${esGestor ? `<button class="btn-secondary" onclick="toggleSubPanelStaff('panelConfigStop')">⚙️ Configurar Stop y Reglas</button>` : ''}
        ${esGestor ? `<button class="btn-gold" onclick="toggleSubPanelStaff('panelChosenStaff')">⭐ Nominar / Anunciar Chosen</button>` : ''}
        ${puedeGestionarUsuarios ? `<button class="btn-secondary" onclick="toggleSubPanelStaff('panelStaffUsers')">👥 Staff y Jugadores</button>` : ''}
        <button class="btn-secondary" onclick="navegarPortalPublico()">🌐 Ver Portal Público</button>
      </div>
    </div>

    <!-- SUBPANEL 1: CONFIGURACIÓN DEL STOP Y PARÁMETROS DE COMPETENCIA (SOLO GESTOR/ADMIN) -->
    <div id="panelConfigStop" class="panel-box hidden" style="border-color:var(--orange-main);">
      <h3>
        <span>⚙️ Configuración de Parada Actual y Reglas</span>
        <span class="status-pill">Sincronizado con Portal Público</span>
      </h3>
      <div class="form-grid">
        <div class="input-group">
          <label>N° de Stop / Título</label>
          <input type="text" id="cfgStopNum" placeholder="Ej: STOP #1 - QUILICURA" />
        </div>
        <div class="input-group">
          <label>Comuna</label>
          <input type="text" id="cfgStopComuna" placeholder="Ej: Quilicura" />
        </div>
        <div class="input-group">
          <label>Recinto / Cancha</label>
          <input type="text" id="cfgStopRecinto" placeholder="Ej: Multicancha Parque Central" />
        </div>
        <div class="input-group">
          <label>Fecha</label>
          <input type="date" id="cfgStopFecha" />
        </div>
        <div class="input-group">
          <label>Hora de Inicio</label>
          <input type="time" id="cfgStopHora" />
        </div>
      </div>

      <div style="margin-top:0.75rem; padding-top:0.75rem; border-top:1px solid rgba(255,255,255,0.1);">
        <div style="font-family:'Oswald',sans-serif; text-transform:uppercase; color:var(--orange-main); margin-bottom:0.6rem;">
          Parámetros Técnicos por Categoría (Modificables antes o durante el evento):
        </div>
        <div id="cfgCategoriasParamsGrid" class="form-grid"></div>
      </div>

      <div style="display:flex; gap:0.65rem; flex-wrap:wrap; margin-top:1rem;">
        <button class="btn-primary" onclick="guardarConfiguracionStop()">💾 Guardar y Publicar en Portal</button>
        <button class="btn-success" onclick="archivarStopEnHistorial()">🏆 Cerrar Stop y Archivar en Cuadro de Honor</button>
        ${esSuperAdmin ? `<button class="btn-danger" onclick="resetearStopOperativoAdmin()">⚠️ Limpiar / Nuevo Stop (Solo Admin)</button>` : ''}
      </div>
    </div>

    <!-- SUBPANEL 2: NOMINACIÓN Y ANUNCIO DE CHOSEN EN VIVO (GESTOR/ADMIN) -->
    <div id="panelChosenStaff" class="panel-box hidden" style="border-color:var(--gold-chosen);">
      <h3>
        <span style="color:var(--gold-chosen);">⭐ Elección de "El Chosen" e Invitados Especiales</span>
        <span class="badge-special-guest">Solo Jugadores Comunidad</span>
      </h3>
      <p style="font-size:0.83rem; color:var(--text-muted); margin-bottom:0.9rem;">
        Selecciona a los candidatos destacados del Stop (quedando marcados como <strong>Invitados Especiales</strong>) y elige al <strong>Chosen</strong> de la fecha. Puedes proyectarlo en TV incluso antes de terminar todas las categorías.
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

    <!-- SUBPANEL 3: GESTIÓN DE ROLES STAFF Y JUGADORES (ADMIN / GESTOR AUTORIZADO) -->
    <div id="panelStaffUsers" class="panel-box hidden">
      <h3><span>👥 Gestión de Staff (Scorers / Gestores) y Jugadores</span></h3>
      <div class="form-grid">
        <div class="input-group">
          <label>Correo Google del Operador</label>
          <input type="email" id="newStaffEmail" placeholder="scorer@gmail.com" />
        </div>
        <div class="input-group">
          <label>Rol Asignado</label>
          <select id="newStaffRole">
            <option value="scorer">Scorer (Operador de Cancha)</option>
            ${esSuperAdmin ? `<option value="gestor">Gestor (Configura Stops, Equipos y Chosen)</option>` : ''}
            ${esSuperAdmin ? `<option value="gestor_admin_users">Gestor + Alta de Scorers</option>` : ''}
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

    <!-- GRILLA DE COMPETENCIAS DEL STOP -->
    <div id="ctrlCatsOverview">
      <div class="section-label">
        <span>🏀 Competencias Activas del Stop</span>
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
          <button class="btn-secondary" onclick="volverResumenCompetencias()">← Todas las Competencias</button>
        </div>
      </div>

      <!-- MARCADOR ACTIVO (DUELOS 1V1 / 3V3 / 5V5 / LIBRE) -->
      <div id="ctrlScoreboardDuel" class="scoreboard-box hidden"></div>

      <!-- MARCADOR ACTIVO (TRIPLES) -->
      <div id="ctrlScoreboardTriples" class="scoreboard-box hidden"></div>

      <!-- PANEL ESPECIAL DE GESTIÓN DE EQUIPOS / MODALIDAD LIBRE (SOLO GESTOR) -->
      <div id="ctrlGestorToolsBox" class="panel-box hidden" style="border-color:rgba(56,189,248,0.45);"></div>

      <!-- COLA DE PARTIDOS / LANZADORES Y LISTA DE DESCALIFICADOS AL FONDO -->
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

function cargarDatosStaffEnUI() {
  const stop = currentStopCache;
  if (document.getElementById('cfgStopNum')) {
    document.getElementById('cfgStopNum').value = stop.numeroStop || '';
    document.getElementById('cfgStopComuna').value = stop.comuna || '';
    document.getElementById('cfgStopRecinto').value = stop.recinto || '';
    document.getElementById('cfgStopFecha').value = stop.fecha || '';
    document.getElementById('cfgStopHora').value = stop.hora || '15:00';

    const paramsGrid = document.getElementById('cfgCategoriasParamsGrid');
    paramsGrid.innerHTML = Object.keys(CAT_CONFIG).map(k => {
      const cfg = stop.categorias?.[k]?.config || {};
      const base = CAT_CONFIG[k];
      return `
        <div style="background:rgba(255,255,255,0.04); border:1px solid rgba(255,255,255,0.1); padding:0.75rem; border-radius:10px;">
          <div style="font-weight:800; font-size:0.86rem; color:#fff; margin-bottom:0.45rem;">${base.corto}</div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.45rem; font-size:0.78rem;">
            <div>
              <label style="color:var(--text-muted); font-size:0.68rem;">Cupo Máx.</label>
              <input type="number" id="cfgCupo_${k}" value="${cfg.cupoMax || 32}" style="width:100%; background:#09090b; color:#fff; border:1px solid rgba(255,255,255,0.2); padding:0.35rem; border-radius:6px;" />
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

  // Poblar candidatos de Chosen (solo jugadores de la comunidad)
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

  // Poblar lista de Staff Roles
  if (canManageUsers(currentUserRole)) {
    REFS.STAFF_ROLES.once('value').then(snap => {
      staffRolesCache = snap.val() || {};
      const box = document.getElementById('listaStaffRolesBox');
      if (!box) return;
      box.innerHTML = Object.entries(staffRolesCache).map(([k, info]) => `
        <div style="display:flex; justify-content:space-between; align-items:center; padding:0.45rem 0.7rem; background:rgba(255,255,255,0.04); border-radius:8px; margin-bottom:0.35rem; font-size:0.84rem;">
          <span><strong>${keyToEmail(k)}</strong> — <span style="color:var(--gold-chosen); text-transform:uppercase;">${info.role}</span></span>
          ${currentUserRole === 'super_admin' || info.role === 'scorer' ? `<button class="btn-danger" style="padding:0.25rem 0.6rem; font-size:0.75rem;" onclick="quitarRolStaff('${k}')">Quitar</button>` : ''}
        </div>
      `).join('');
    });
  }
}

async function guardarConfiguracionStop() {
  if (!isGestorOrAdmin(currentUserRole)) return;
  const numeroStop = document.getElementById('cfgStopNum').value.trim();
  const comuna = document.getElementById('cfgStopComuna').value.trim();
  const recinto = document.getElementById('cfgStopRecinto').value.trim();
  const fecha = document.getElementById('cfgStopFecha').value;
  const hora = document.getElementById('cfgStopHora').value;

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
  stop.activo = true;

  Object.keys(CAT_CONFIG).forEach(k => {
    const base = CAT_CONFIG[k];
    const cfg = stop.categorias[k].config;
    cfg.cupoMax = parseInt(document.getElementById(`cfgCupo_${k}`).value, 10) || 32;
    cfg.duracionSeg = parseInt(document.getElementById(`cfgSeg_${k}`).value, 10) || base.duracionDefault;
    if (base.tipo === 'triples') {
      cfg.modalidad = document.getElementById(`cfgMod_${k}`).value;
      cfg.balones = parseInt(document.getElementById(`cfgBal_${k}`).value, 10) || 6;
    } else {
      cfg.metaPts = parseInt(document.getElementById(`cfgMeta_${k}`).value, 10) || base.metaDefault;
    }
  });

  await REFS.STOP_ACTUAL.set(stop);

  // Actualizar portal público (Siguiente Parada y Calendario Anual)
  await REFS.PUBLIC_PORTAL.child('siguienteParada').set({
    numeroStop, comuna, recinto, fecha, hora, anio
  });
  await REFS.PUBLIC_PORTAL.child(`calendario/${stop.id}`).update({
    id: stop.id, anio, numeroStop, comuna, recinto, fecha, hora
  });

  alert('✅ ¡Parada actualizada y publicada en el Portal Oficial!');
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

    if (currentStopCache.id) {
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
  badge.textContent = stop.numeroStop ? `${stop.numeroStop} • ${stop.comuna}` : 'Stop sin configurar';

  grid.innerHTML = Object.keys(CAT_CONFIG).map(k => {
    const base = CAT_CONFIG[k];
    const catData = stop.categorias?.[k] || {};
    const cfg = catData.config || {};
    const count = (catData.inscritos || []).length;
    const activeSessionsInCat = Object.values(liveSessionsCache).filter(s => s.catKey === k);

    const ruleDesc = base.tipo === 'triples'
      ? (cfg.modalidad === 'balones' ? `${cfg.balones || 6} lanzamientos sin reloj` : `Time Attack ${cfg.duracionSeg || 60}s`)
      : `${Math.round((cfg.duracionSeg || base.duracionDefault) / 60)} min o ${cfg.metaPts || base.metaDefault} pts`;

    return `
      <div class="cat-card" onclick="abrirCompetenciaStaff('${k}')">
        <div>
          <div class="cat-badge">${base.corto} • Cupo ${count}/${cfg.cupoMax || 32}</div>
          <div class="cat-title">${base.titulo}</div>
          <div class="cat-rules">${ruleDesc}</div>
        </div>
        <div class="cat-footer">
          <span>${catData.ganador ? '🏆 ' + catData.ganador : 'En curso'}</span>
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
  // Buscar si existe un partido pendiente esperando rival (equipoB === 'ESPERANDO RIVAL')
  const pendientesEsperando = catNode.partidos
    .map((p, idx) => ({ p, idx }))
    .filter(item => item.p.estado === 'pendiente' && item.p.equipoBId === 'WAITING');

  if (pendientesEsperando.length > 0) {
    // Priorizar el rival con edad más cercana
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

  // Herramientas de Gestor (Armar partidos de equipos completos / Refuerzos / Modalidad Libre)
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
  // Prioridad: equipos completos primero, incompletos al final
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

/* ================= OPERACIÓN DE DUELOS (CON BLOQUEO Y DESCALIFICACIÓN) ================= */
function renderVistaDuelos(catNode) {
  const sbBox = document.getElementById('ctrlScoreboardDuel');
  const queueBox = document.getElementById('ctrlQueueContainer');
  const partidos = catNode.partidos || [];
  const dqs = catNode.descalificados || [];
  const esGestor = isGestorOrAdmin(currentUserRole);

  // Verificar si tengo un partido tomado actualmente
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
          <div class="timer-digits ${segs <= 15 ? 'danger' : ''}">${min}:${sec}</div>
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

  // Render Cola de Partidos y Sección de Descalificados al Fondo
  const sessionsInCat = Object.values(liveSessionsCache).filter(s => s.catKey === activeCatKey);
  const maxScorersCat = CAT_CONFIG[activeCatKey].maxScorers || 2;

  let html = `<div class="panel-box"><h3><span>📋 Cola de Partidos — Ronda ${catNode.rondaActual || 1}</span><span>${partidos.length} cruces</span></h3>`;

  if (partidos.length === 0) {
    html += `<p style="color:var(--text-muted); font-size:0.86rem;">Aún no hay cruces en cola. Se generan automáticamente al inscribirse jugadores o al armar equipos.</p>`;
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

  // SECCIÓN AL FONDO: DESCALIFICADOS / ELIMINADOS (CON OPCIÓN DE RESCATE POR GESTOR)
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

  // Bloquear equipos si es 3v3 o 5v5 (candado post-primer partido)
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
      }
    }, 1000);
  }
}

function reiniciarRelojDuelo() {
  if (timerInterval) clearInterval(timerInterval);
  const dur = currentStopCache.categorias?.[activeCatKey]?.config?.duracionSeg || 120;
  REFS.LIVE_SESSIONS.child(mySessionId).update({ corriendo: false, segundosRestantes: dur });
}

async function sumarPuntosDuelo(lado, delta) {
  if (activeMatchIndex === null) return;
  const m = currentStopCache.categorias[activeCatKey].partidos[activeMatchIndex];
  const key = lado === 'A' ? 'ptsA' : 'ptsB';
  const nuevoPts = Math.max(0, (m[key] || 0) + delta);
  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}/partidos/${activeMatchIndex}/${key}`).set(nuevoPts);
  await REFS.LIVE_SESSIONS.child(mySessionId).update({ [key]: nuevoPts });
}

async function finalizarDueloConGanador(ladoGanador) {
  if (activeMatchIndex === null) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  const m = catNode.partidos[activeMatchIndex];
  const nombreGanador = ladoGanador === 'A' ? m.equipoA : m.equipoB;
  const idGanador = ladoGanador === 'A' ? m.equipoAId : m.equipoBId;

  m.estado = 'finalizado';
  m.ganador = nombreGanador;

  // Avanzar ganador a la siguiente ronda automáticamente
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

  // Si es el último partido de la categoría, marcar campeón
  const pendientesReales = catNode.partidos.filter(p => p.estado === 'pendiente' && p.equipoBId !== 'WAITING');
  if (pendientesReales.length === 0 && catNode.partidos.filter(p => p.estado === 'pendiente').length === 1) {
    catNode.ganador = nombreGanador;
  }

  await REFS.STOP_ACTUAL.child(`categorias/${activeCatKey}`).set(catNode);
  liberarMiSesionActiva();
  renderCompetenciaActiva();
}

/* ================= DESCALIFICACIÓN CON VALIDACIÓN Y RESCATE ================= */
async function descalificarConConfirmacion(lado) {
  if (activeMatchIndex === null) return;
  const catNode = currentStopCache.categorias[activeCatKey];
  const m = catNode.partidos[activeMatchIndex];

  const objetivoTexto = lado === 'BOTH'
    ? `AMBOS EQUIPOS/JUGADORES (${m.equipoA} y ${m.equipoB})`
    : (lado === 'A' ? m.equipoA : m.equipoB);

  // VALIDACIÓN OBLIGATORIA PARA EVITAR TOCAR POR ERROR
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

/* ================= OPERACIÓN DE TRIPLES (BALONES O TIME ATTACK) ================= */
function renderVistaTriples(catNode) {
  const sbBox = document.getElementById('ctrlScoreboardTriples');
  const queueBox = document.getElementById('ctrlQueueContainer');
  const cfg = catNode.config || {};
  const lanzadores = Object.values(catNode.puntajesTriples || {});
  const dqs = catNode.descalificados || [];
  const esGestor = isGestorOrAdmin(currentUserRole);

  // Cierre automático de cola cuando quedan <= 4 por lanzar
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
            <div class="timer-digits">${mySess.segundosRestantes ?? (cfg.duracionSeg || 60)}s</div>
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
        <span>🎯 Lanzadores en Cola (${lanzadores.length})</span>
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
  if (!isGestorOrAdmin(currentUserRole)) return;
  const stop = currentStopCache;
  if (!stop.numeroStop || !stop.id) {
    alert('⚠️ Configura primero el N° de Stop y Fecha antes de archivar.');
    return;
  }
  if (!confirm(`🏆 ¿Cerrar y archivar "${stop.numeroStop}" en el Cuadro de Honor Oficial?\nEsto otorgará las medallas a los campeones en sus perfiles.`)) return;

  const chosenObj = publicPlayersCache[stop.chosen?.elegidoId] || {};
  const resumenCategorias = {};

  for (const [k, cat] of Object.entries(stop.categorias || {})) {
    resumenCategorias[k] = {
      titulo: CAT_CONFIG[k]?.corto || k,
      ganadorPublico: cat.ganador || 'Por definir'
    };

    // Si el campeón tiene UID de comunidad, agregar medalla a su perfil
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

  alert('🏆 ¡Stop archivado en el Cuadro de Honor y medallas entregadas!');
}

async function resetearStopOperativoAdmin() {
  if (currentUserRole !== 'super_admin') return;
  if (!confirm('⚠️ SOLO SUPER ADMIN: ¿Reiniciar por completo la mesa operativa para comenzar un nuevo Stop desde cero?')) return;
  await REFS.LIVE_SESSIONS.remove();
  await REFS.STOP_ACTUAL.set(crearEstructuraStopVacia());
  alert('✅ Mesa operativa lista para un nuevo Stop.');
}

function abrirPantallaTV() {
  window.open(`${window.location.origin}${window.location.pathname}?tv=1`, '_blank');
}

function copiarLinkProyector() {
  const url = `${window.location.origin}${window.location.pathname}?tv=1`;
  navigator.clipboard.writeText(url).then(() => alert(`📺 Link del Proyector TV copiado:\n${url}`));
}
