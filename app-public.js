/* =====================================================================
   APP PUBLIC — PORTAL, REGISTRO 24/7 (GOOGLE/CORREO) Y CHECK-IN QR
   ===================================================================== */

let publicPlayersCache = {};
let archivedStopsCache = {};
let currentStopCache = crearEstructuraStopVacia();
let publicPortalCache = {};
let registroModoActual = 'comunidad';
let qrCheckinValidado = false;

const URL_PARAMS = new URLSearchParams(window.location.search);
const IS_TV_MODE = URL_PARAMS.get('tv') === '1';
const IS_QR_MODE = URL_PARAMS.get('qr') === '1';
const URL_QR_TOKEN = (URL_PARAMS.get('token') || '').trim().toUpperCase();

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

window.addEventListener('DOMContentLoaded', () => {
  if (IS_TV_MODE) {
    if (typeof iniciarModoTV === 'function') iniciarModoTV();
    return;
  }

  suscribirDatosPublicos();

  auth.onAuthStateChanged(async (user) => {
    const role = await resolverRolUsuario(user);
    actualizarHeaderPorSesion(role);

    if (isStaffRole(role)) {
      if (typeof inicializarMesaControlStaff === 'function') {
        inicializarMesaControlStaff(role);
      }
    } else if (role === 'player' && user) {
      cargarFichaJugadorLogueado(user.uid);
    }
  });

  if (IS_QR_MODE) {
    setTimeout(() => abrirModalInscripcionQR(), 550);
  }
});

function actualizarHeaderPorSesion(role) {
  const btnAcceso = document.getElementById('btnHeaderAcceso');
  const btnLogout = document.getElementById('btnHeaderLogout');
  const staffNav = document.getElementById('staffQuickNav');

  if (role === 'public') {
    btnAcceso.innerHTML = '👑 Acceso de Reyes / Mi Perfil';
    btnAcceso.onclick = () => abrirModalAcceso();
    btnLogout.classList.add('hidden');
    staffNav.classList.add('hidden');
  } else if (role === 'player') {
    btnAcceso.innerHTML = '🏅 Mi Perfil de Jugador';
    btnAcceso.onclick = () => abrirVistaPerfilJugador();
    btnLogout.classList.remove('hidden');
    staffNav.classList.add('hidden');
  } else {
    const labels = {
      super_admin: 'Super Admin',
      gestor_super: 'Gestor Super',
      gestor_admin_users: 'Gestor Super',
      gestor: 'Gestor',
      scorer: 'Scorer'
    };
    btnAcceso.innerHTML = `🎛️ Panel ${labels[role] || 'Staff'}`;
    btnAcceso.onclick = () => irAMesaControl();
    btnLogout.classList.remove('hidden');
    staffNav.classList.remove('hidden');
  }
}

function navegarPortalPublico() {
  document.getElementById('view-landing').classList.remove('hidden');
  document.getElementById('view-player-profile').classList.add('hidden');
  document.getElementById('view-staff-control').classList.add('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function irAMesaControl() {
  if (!isStaffRole(currentUserRole)) return;
  document.getElementById('view-landing').classList.add('hidden');
  document.getElementById('view-player-profile').classList.add('hidden');
  document.getElementById('view-staff-control').classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function abrirVistaPerfilJugador() {
  if (!currentUser) {
    abrirModalAcceso('player');
    return;
  }
  document.getElementById('view-landing').classList.add('hidden');
  document.getElementById('view-staff-control').classList.add('hidden');
  document.getElementById('view-player-profile').classList.remove('hidden');
  cargarFichaJugadorLogueado(currentUser.uid);
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ================= SUSCRIPCIONES EN TIEMPO REAL DEL PORTAL ================= */
function suscribirDatosPublicos() {
  REFS.PUBLIC_PORTAL.on('value', (snap) => {
    publicPortalCache = snap.val() || {};
    renderSiguienteParadaYCalendario();
  });

  REFS.STOP_ACTUAL.on('value', (snap) => {
    currentStopCache = snap.val() || crearEstructuraStopVacia();
    verificarTokenStopEnSesion();
    renderSiguienteParadaYCalendario();
    poblarSelectsEquiposQR();
    actualizarDisponibilidadCuposModal();
    if (isStaffRole(currentUserRole) && typeof renderTarjetasCompetenciasStaff === 'function') {
      renderTarjetasCompetenciasStaff();
    }
  });

  REFS.JUGADORES_PUBLIC.on('value', (snap) => {
    publicPlayersCache = snap.val() || {};
    renderRankingChosensPublico();
  });

  REFS.HISTORIAL_STOPS.on('value', (snap) => {
    archivedStopsCache = snap.val() || {};
    actualizarSelectorAniosHonor();
    renderCuadroHonorPublico();
    renderSiguienteParadaYCalendario();
  });
}

function hayStopActivoEnCancha() {
  return Boolean(currentStopCache && currentStopCache.activo === true && currentStopCache.numeroStop);
}

function verificarTokenStopEnSesion() {
  if (!hayStopActivoEnCancha()) {
    qrCheckinValidado = false;
    return;
  }
  const expectedToken = String(currentStopCache.qrToken || '').toUpperCase();
  const savedToken = sessionStorage.getItem(`rk_qr_${currentStopCache.id}`) || '';
  if (expectedToken && (URL_QR_TOKEN === expectedToken || savedToken === expectedToken)) {
    qrCheckinValidado = true;
    sessionStorage.setItem(`rk_qr_${currentStopCache.id}`, expectedToken);
  }
}

function renderSiguienteParadaYCalendario() {
  const currentYear = new Date().getFullYear();
  document.getElementById('heroYearLabel').textContent = currentYear;
  document.getElementById('calendarYearTitle').textContent = currentYear;

  const stopActivo = currentStopCache;
  const esActivo = hayStopActivoEnCancha();
  const next = publicPortalCache.siguienteParada || {};

  const numStop = esActivo ? stopActivo.numeroStop : (next.numeroStop || 'SIN STOP ACTIVO EN CANCHA');
  const comuna = esActivo ? stopActivo.comuna : (next.comuna || 'Próxima comuna por confirmar');
  const recinto = esActivo ? stopActivo.recinto : (next.recinto || '');
  const fecha = esActivo ? stopActivo.fecha : (next.fecha || 'Por definir');
  const hora = esActivo ? stopActivo.hora : (next.hora || '--:--');

  const statusTag = document.getElementById('nextStopStatusTag');
  if (statusTag) {
    statusTag.textContent = esActivo ? '🟢 STOP ACTIVO EN CANCHA AHORA' : '⏳ PRÓXIMA PARADA (CHECK-IN CERRADO)';
    statusTag.style.background = esActivo ? '#16a34a' : 'var(--orange-main)';
  }

  document.getElementById('nextStopTitle').textContent = numStop;
  document.getElementById('nextStopComuna').textContent = `📍 ${comuna}${recinto ? ' — ' + recinto : ''}`;
  document.getElementById('nextStopDate').textContent = `📅 Fecha: ${fecha}`;
  document.getElementById('nextStopTime').textContent = `⏰ Hora: ${hora} hrs`;
  document.getElementById('qrModalStopTitle').textContent = `CHECK-IN: ${numStop}`;

  const btnHero = document.getElementById('btnHeroCheckinStop');
  const btnProf = document.getElementById('btnProfileCheckinStop');
  if (btnHero) {
    btnHero.disabled = !esActivo;
    btnHero.style.opacity = esActivo ? '1' : '0.45';
    btnHero.style.cursor = esActivo ? 'pointer' : 'not-allowed';
    btnHero.textContent = esActivo ? '📲 Check-in en Cancha (QR)' : '🔒 Sin Stop Activo (Solo Perfil 24/7)';
  }
  if (btnProf) {
    btnProf.disabled = !esActivo;
    btnProf.style.opacity = esActivo ? '1' : '0.45';
    btnProf.textContent = esActivo ? '📲 Check-in en Cancha (QR)' : '🔒 Sin Stop Activo';
  }

  const calBody = document.getElementById('publicCalendarBody');
  const calendarioAnual = Object.values(publicPortalCache.calendario || {})
    .filter(ev => Number(ev.anio || currentYear) === currentYear)
    .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));

  document.getElementById('calendarCountPill').textContent = `${calendarioAnual.length} Stops ${currentYear}`;
  calBody.innerHTML = '';

  if (calendarioAnual.length === 0) {
    calBody.innerHTML = `<tr><td colspan="3" style="color:var(--text-muted); text-align:center; padding:1.2rem;">Calendario ${currentYear} en actualización.</td></tr>`;
    return;
  }

  calendarioAnual.forEach(ev => {
    const tr = document.createElement('tr');
    const chosenNombre = ev.chosenNombre && ev.chosenNombre !== '' ? `⭐ ${ev.chosenNombre}` : '<span style="color:var(--text-muted);">Por definir</span>';
    tr.innerHTML = `
      <td><strong>${ev.numeroStop}</strong><div style="font-size:0.75rem; color:var(--text-muted);">${ev.fecha} • ${ev.hora || ''}</div></td>
      <td>${ev.comuna}</td>
      <td>${chosenNombre}</td>
    `;
    calBody.appendChild(tr);
  });
}

function renderRankingChosensPublico() {
  const tbody = document.getElementById('publicChosenRankingBody');
  const candidatos = Object.values(publicPlayersCache)
    .filter(p => p.esChosen || p.esInvitadoEspecial)
    .sort((a, b) => {
      const asistA = (a.stopsAsistidos || []).length;
      const asistB = (b.stopsAsistidos || []).length;
      if (asistB !== asistA) return asistB - asistA;
      return (b.vecesChosen || 0) - (a.vecesChosen || 0);
    });

  tbody.innerHTML = '';
  if (candidatos.length === 0) {
    tbody.innerHTML = `<tr><td colspan="4" style="color:var(--text-muted); text-align:center; padding:1.3rem;">Aún no hay Chosens o Invitados Especiales registrados esta temporada.</td></tr>`;
    return;
  }

  candidatos.forEach((p, idx) => {
    const rankNum = idx + 1;
    const topClass = rankNum === 1 ? 'top-1' : (rankNum === 2 ? 'top-2' : (rankNum === 3 ? 'top-3' : ''));
    const displayName = getDisplayName(p);
    const stopsList = p.stopsAsistidos || [];
    const tagRol = p.esChosen
      ? `<span class="badge-special-guest">👑 CHOSEN #${rankNum}</span>`
      : `<span class="badge-medal">⭐ INVITADO ESPECIAL</span>`;

    const tr = document.createElement('tr');
    tr.innerHTML = `
      <td><span class="rank-badge ${topClass}">${rankNum}</span></td>
      <td>
        <div style="font-weight:800; font-size:0.98rem; color:#fff;">${displayName}</div>
        <div style="margin-top:0.2rem;">${tagRol}</div>
      </td>
      <td style="color:var(--text-muted); font-weight:600;">${p.comuna || 'Chile'}</td>
      <td>
        <strong style="color:var(--orange-main); font-size:1.05rem;">${stopsList.length}</strong> eventos
        <div style="font-size:0.74rem; color:var(--text-muted);">${stopsList.join(', ') || '-'}</div>
      </td>
    `;
    tbody.appendChild(tr);
  });
}

function actualizarSelectorAniosHonor() {
  const select = document.getElementById('filterHonorYear');
  const currentYear = String(new Date().getFullYear());
  const years = new Set([currentYear]);
  Object.values(archivedStopsCache).forEach(st => {
    if (st.anio) years.add(String(st.anio));
    else if (st.fecha) years.add(st.fecha.slice(0, 4));
  });
  const sorted = [...years].sort((a, b) => b.localeCompare(a));
  const prev = select.value || currentYear;
  select.innerHTML = sorted.map(y => `<option value="${y}">Temporada ${y}</option>`).join('');
  select.value = sorted.includes(prev) ? prev : currentYear;
}

function renderCuadroHonorPublico() {
  const grid = document.getElementById('publicHonorGrid');
  const selectedYear = document.getElementById('filterHonorYear').value;

  const stops = Object.values(archivedStopsCache)
    .filter(st => String(st.anio || (st.fecha || '').slice(0, 4)) === selectedYear)
    .sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));

  grid.innerHTML = '';
  if (stops.length === 0) {
    grid.innerHTML = `<div class="panel-box" style="grid-column:1/-1; text-align:center; color:var(--text-muted);">No hay Stops archivados en la temporada ${selectedYear}.</div>`;
    return;
  }

  stops.forEach(st => {
    const champsHtml = Object.values(st.categorias || {}).map(c => `
      <div style="display:flex; justify-content:space-between; font-size:0.82rem; padding:0.28rem 0; border-bottom:1px solid rgba(255,255,255,0.06);">
        <span style="color:var(--text-muted);">${c.titulo}:</span>
        <strong style="color:#fff;">${c.ganadorPublico || c.ganador || 'Por definir'}</strong>
      </div>
    `).join('');

    const chosenPublico = st.chosenPublico || (st.chosen && st.chosen.nombre) || 'Por definir';

    const card = document.createElement('div');
    card.className = 'cat-card';
    card.style.cursor = 'default';
    card.innerHTML = `
      <div>
        <div class="cat-badge">${st.fecha} • ${st.comuna}</div>
        <div class="cat-title" style="font-size:1.5rem;">${st.numeroStop || st.nombre}</div>
        <div style="background:rgba(250,204,21,0.14); border:1px solid rgba(250,204,21,0.45); color:var(--gold-chosen); padding:0.4rem 0.65rem; border-radius:8px; font-weight:800; font-size:0.84rem; margin-bottom:0.75rem;">
          ⭐ CHOSEN: ${chosenPublico}
        </div>
        ${champsHtml}
      </div>
    `;
    grid.appendChild(card);
  });
}

/* ================= MODAL DE ACCESO DUAL (JUGADOR / STAFF) ================= */
function abrirModalAcceso(tab = 'player') {
  document.getElementById('modalAccesoError').classList.add('hidden');
  cambiarTabAcceso(tab);
  document.getElementById('modalAccesoDual').classList.remove('hidden');
}

function cerrarModalAcceso() {
  document.getElementById('modalAccesoDual').classList.add('hidden');
}

function cambiarTabAcceso(tab) {
  const isPlayer = tab === 'player';
  document.getElementById('tabBtnPlayer').classList.toggle('active', isPlayer);
  document.getElementById('tabBtnStaff').classList.toggle('active', !isPlayer);
  document.getElementById('tabContentPlayer').classList.toggle('hidden', !isPlayer);
  document.getElementById('tabContentStaff').classList.toggle('hidden', isPlayer);
}

async function asegurarFichaJugadorGoogle(user, extraData = {}) {
  const uid = user.uid;
  const email = (user.email || '').toLowerCase();
  const googleName = (user.displayName || '').trim();

  const pubSnap = await REFS.JUGADORES_PUBLIC.child(uid).once('value');
  const privSnap = await REFS.JUGADORES_PRIV.child(uid).once('value');
  const pub = pubSnap.val() || {};
  const priv = privSnap.val() || {};

  const apodoFinal = extraData.apodo || pub.apodo || '';
  const nombreFinal = extraData.nombre || priv.nombre || pub.nombre || googleName || 'Jugador';
  const comunaFinal = extraData.comuna || pub.comuna || '';
  const edadFinal = extraData.edad || priv.edad || pub.edad || 18;
  const telefonoFinal = extraData.telefono || priv.telefono || '';
  const rrssFinal = extraData.rrss || priv.rrss || '';

  await REFS.JUGADORES_PUBLIC.child(uid).update({
    uid,
    apodo: apodoFinal,
    nombre: apodoFinal ? '' : nombreFinal,
    comuna: comunaFinal,
    edad: edadFinal,
    esComunidad: true,
    esChosen: pub.esChosen || false,
    esInvitadoEspecial: pub.esInvitadoEspecial || false,
    stopsAsistidos: pub.stopsAsistidos || [],
    medallas: pub.medallas || []
  });

  await REFS.JUGADORES_PRIV.child(uid).update({
    uid,
    nombre: nombreFinal,
    correo: email,
    telefono: telefonoFinal,
    edad: edadFinal,
    rrss: rrssFinal,
    actualizado: new Date().toISOString()
  });
}

async function iniciarSesionJugadorGoogle() {
  const errBox = document.getElementById('modalAccesoError');
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    const role = await resolverRolUsuario(res.user);

    if (isStaffRole(role)) {
      cerrarModalAcceso();
      irAMesaControl();
      return;
    }

    await asegurarFichaJugadorGoogle(res.user);
    cerrarModalAcceso();
    abrirVistaPerfilJugador();
  } catch (e) {
    errBox.textContent = `❌ Error al ingresar con Google: ${e.message}`;
    errBox.classList.remove('hidden');
  }
}

async function iniciarSesionJugador() {
  const email = document.getElementById('loginPlayerEmail').value.trim();
  const pass = document.getElementById('loginPlayerPass').value;
  const errBox = document.getElementById('modalAccesoError');

  if (!email || !pass) {
    errBox.textContent = '⚠️ Ingresa tu correo y contraseña.';
    errBox.classList.remove('hidden');
    return;
  }

  try {
    await auth.signInWithEmailAndPassword(email, pass);
    cerrarModalAcceso();
    abrirVistaPerfilJugador();
  } catch (e) {
    errBox.textContent = '❌ Correo o contraseña incorrectos. Si olvidaste tu clave, presiona "Enviar enlace al correo".';
    errBox.classList.remove('hidden');
  }
}

async function recuperarClaveJugador() {
  const email = document.getElementById('loginPlayerEmail').value.trim();
  const errBox = document.getElementById('modalAccesoError');
  if (!email) {
    errBox.textContent = '⚠️ Escribe tu correo electrónico arriba para enviarte el enlace de validación/clave.';
    errBox.classList.remove('hidden');
    return;
  }
  try {
    await auth.sendPasswordResetEmail(email);
    alert(`✉️ ¡Listo! Te enviamos un correo a ${email} con el enlace para crear o restablecer tu contraseña.`);
  } catch (e) {
    errBox.textContent = `❌ No pudimos enviar el correo: ${e.message}`;
    errBox.classList.remove('hidden');
  }
}

async function iniciarSesionStaffGoogle() {
  const errBox = document.getElementById('modalAccesoError');
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    const role = await resolverRolUsuario(res.user);
    if (!isStaffRole(role)) {
      await auth.signOut();
      errBox.textContent = `⛔ El correo ${res.user.email} no tiene permisos de Staff (Scorer/Gestor/Admin).`;
      errBox.classList.remove('hidden');
      return;
    }
    cerrarModalAcceso();
    irAMesaControl();
  } catch (e) {
    errBox.textContent = `❌ Error al iniciar con Google: ${e.message}`;
    errBox.classList.remove('hidden');
  }
}

function cerrarSesionGlobal() {
  auth.signOut().then(() => navegarPortalPublico());
}

/* ================= CREAR PERFIL COMUNIDAD 24/7 (SIN STOP ACTIVO) ================= */
function abrirModalCrearPerfil247() {
  if (currentUser && currentUserRole === 'player') {
    abrirVistaPerfilJugador();
    return;
  }
  document.getElementById('modalCrearPerfil247').classList.remove('hidden');
}

function cerrarModalCrearPerfil247() {
  document.getElementById('modalCrearPerfil247').classList.add('hidden');
}

async function registrarPerfilComunidadGoogle() {
  const apodo = document.getElementById('newProfApodo').value.trim();
  const nombre = document.getElementById('newProfNombre').value.trim();
  const comuna = document.getElementById('newProfComuna').value.trim();
  const edad = parseInt(document.getElementById('newProfEdad').value, 10) || 18;
  const telefono = document.getElementById('newProfTelefono').value.trim();
  const rrss = document.getElementById('newProfRRSS').value.trim();

  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    await asegurarFichaJugadorGoogle(res.user, { apodo, nombre, comuna, edad, telefono, rrss });
    cerrarModalCrearPerfil247();
    abrirVistaPerfilJugador();
    alert('🏅 ¡Ficha de comunidad creada con Google! Revisa y completa tu Apodo o Comuna si lo deseas.');
  } catch (err) {
    alert(`⚠️ No se pudo conectar con Google: ${err.message}`);
  }
}

async function registrarSoloPerfilComunidad() {
  const apodo = document.getElementById('newProfApodo').value.trim();
  const nombre = document.getElementById('newProfNombre').value.trim();
  const comuna = document.getElementById('newProfComuna').value.trim();
  const edad = parseInt(document.getElementById('newProfEdad').value, 10) || 18;
  const email = document.getElementById('newProfEmail').value.trim().toLowerCase();
  const telefono = document.getElementById('newProfTelefono').value.trim();
  const rrss = document.getElementById('newProfRRSS').value.trim();
  const password = document.getElementById('newProfPassword').value;

  if (!apodo && !nombre) {
    alert('⚠️ Ingresa tu Apodo o tu Nombre.');
    return;
  }
  if (!email || !password || password.length < 6) {
    alert('⚠️ Ingresa un correo válido y una contraseña de al menos 6 caracteres.');
    return;
  }

  try {
    const cred = await auth.createUserWithEmailAndPassword(email, password);
    const uid = cred.user.uid;

    await REFS.JUGADORES_PUBLIC.child(uid).set({
      uid,
      apodo,
      nombre: apodo ? '' : nombre,
      comuna,
      edad,
      esComunidad: true,
      esChosen: false,
      esInvitadoEspecial: false,
      stopsAsistidos: [],
      medallas: []
    });

    await REFS.JUGADORES_PRIV.child(uid).set({
      uid,
      nombre,
      correo: email,
      telefono,
      edad,
      rrss,
      creado: new Date().toISOString()
    });

    cerrarModalCrearPerfil247();
    abrirVistaPerfilJugador();
    alert('🏅 ¡Bienvenido a la comunidad de Reyes de la Kncha! Tu perfil quedó creado. Cuando llegues a un Stop, solo escanea el QR en la cancha para competir.');
  } catch (err) {
    alert(`⚠️ No se pudo crear el perfil: ${err.message}`);
  }
}

/* ================= PERFIL DEL JUGADOR (COMUNIDAD) ================= */
async function cargarFichaJugadorLogueado(uid) {
  const pubSnap = await REFS.JUGADORES_PUBLIC.child(uid).once('value');
  const privSnap = await REFS.JUGADORES_PRIV.child(uid).once('value');
  const pub = pubSnap.val() || {};
  const priv = privSnap.val() || {};

  document.getElementById('profApodo').value = pub.apodo || '';
  document.getElementById('profNombre').value = priv.nombre || pub.nombre || '';
  document.getElementById('profComuna').value = pub.comuna || '';
  document.getElementById('profEdad').value = priv.edad || '';
  document.getElementById('profTelefono').value = priv.telefono || '';
  document.getElementById('profRRSS').value = priv.rrss || '';

  const stops = pub.stopsAsistidos || [];
  const medallas = pub.medallas || [];
  document.getElementById('profileStopsCount').textContent = stops.length;
  document.getElementById('profileMedalsCount').textContent = medallas.length;

  const chosenBadge = document.getElementById('profileChosenBadge');
  chosenBadge.classList.toggle('hidden', !(pub.esChosen || pub.esInvitadoEspecial));

  const medalsListEl = document.getElementById('profileMedalsList');
  if (medallas.length === 0) {
    medalsListEl.innerHTML = `<span style="font-size:0.84rem; color:var(--text-muted);">Aún no tienes medallas registradas.</span>`;
  } else {
    medalsListEl.innerHTML = medallas.map(m => `<span class="badge-medal">🏅 ${m.categoria} — ${m.stop}</span>`).join('');
  }

  const histEl = document.getElementById('profileStopsHistoryList');
  histEl.innerHTML = stops.length
    ? stops.map(s => `<li>📍 <strong>${s}</strong></li>`).join('')
    : `<li style="color:var(--text-muted);">Aún no registras asistencia a Stops.</li>`;
}

async function guardarCambiosPerfilJugador() {
  if (!currentUser) return;
  const uid = currentUser.uid;
  const apodo = document.getElementById('profApodo').value.trim();
  const nombre = document.getElementById('profNombre').value.trim();
  const comuna = document.getElementById('profComuna').value.trim();
  const edad = parseInt(document.getElementById('profEdad').value, 10) || null;
  const telefono = document.getElementById('profTelefono').value.trim();
  const rrss = document.getElementById('profRRSS').value.trim();

  if (!apodo && !nombre) {
    alert('⚠️ Debes ingresar al menos tu Apodo o tu Nombre.');
    return;
  }

  await REFS.JUGADORES_PUBLIC.child(uid).update({
    uid,
    apodo,
    nombre: apodo ? '' : nombre,
    comuna
  });

  await REFS.JUGADORES_PRIV.child(uid).update({
    uid,
    nombre,
    correo: currentUser.email || '',
    edad,
    telefono,
    rrss,
    actualizado: new Date().toISOString()
  });

  alert('✅ ¡Tu ficha personal ha sido actualizada!');
}

async function enviarCorreoValidacionYClave() {
  if (!currentUser || !currentUser.email) return;
  try {
    await auth.sendPasswordResetEmail(currentUser.email);
    alert(`✉️ Te enviamos un enlace a ${currentUser.email} para validar tu correo y cambiar tu contraseña.`);
  } catch (e) {
    alert(`Error: ${e.message}`);
  }
}

/* ================= CHECK-IN PRESENCIAL EN STOP ACTIVO (VALIDACIÓN QR) ================= */
function obtenerEstadoCupoCategoria(catKey) {
  const base = CAT_CONFIG[catKey];
  const catNode = currentStopCache.categorias?.[catKey] || {};
  const cfg = catNode.config || {};
  const cupoMax = cfg.cupoMax || base.cupoDefault || 32;
  const inscritos = catNode.inscritos || [];
  const inscritosCount = inscritos.length;
  const cerradaManual = cfg.inscripcionesAbiertas === false || cfg.colaCerrada === true || catNode.enFinalTriples === true;
  const llena = inscritosCount >= cupoMax;

  return {
    cupoMax,
    inscritosCount,
    unidad: base.unidadCupo,
    cerrada: cerradaManual || llena,
    llena,
    cerradaManual
  };
}

function actualizarDisponibilidadCuposModal() {
  const mapIds = {
    triples_infantil: 'chkCatTriplesInf',
    triples_tc: 'chkCatTriplesTC',
    '1v1': 'chkCat1v1',
    '3v3': 'chkCat3v3',
    '5v5': 'chkCat5v5'
  };

  Object.entries(mapIds).forEach(([catKey, chkId]) => {
    const chk = document.getElementById(chkId);
    if (!chk) return;
    const pill = chk.closest('.check-pill');
    const st = obtenerEstadoCupoCategoria(catKey);
    const baseName = CAT_CONFIG[catKey].corto;

    const bloquearCheckbox = (catKey === '3v3' || catKey === '5v5')
      ? st.cerradaManual
      : st.cerrada;

    chk.disabled = bloquearCheckbox;
    if (bloquearCheckbox) chk.checked = false;
    if (pill) pill.classList.toggle('full-disabled', bloquearCheckbox);

    const etiquetaCupo = st.cerradaManual
      ? '🔒 CERRADO'
      : (st.llena
          ? (catKey === '3v3' || catKey === '5v5' ? 'Solo refuerzos' : '🔒 LLENO')
          : `${st.inscritosCount}/${st.cupoMax}`);

    if (pill) {
      pill.innerHTML = `
        <span style="display:flex; align-items:center; gap:0.45rem;">
          <input type="checkbox" id="${chkId}" value="${catKey}" ${chk.checked ? 'checked' : ''} ${bloquearCheckbox ? 'disabled' : ''} ${catKey === '3v3' || catKey === '5v5' ? 'onchange="toggleOpcionesEquipoQR()"' : ''} />
          ${baseName}
        </span>
        <span style="font-size:0.72rem; color:${bloquearCheckbox ? '#f87171' : 'var(--orange-main)'};">${etiquetaCupo}</span>
      `;
    }
  });

  toggleOpcionesEquipoQR();
}

function rellenarCamposCheckinConUsuario(user) {
  REFS.JUGADORES_PUBLIC.child(user.uid).once('value').then(snap => {
    const pub = snap.val() || {};
    document.getElementById('regApodo').value = pub.apodo || '';
    document.getElementById('regComuna').value = pub.comuna || '';
    document.getElementById('qrLoggedPlayerLabel').textContent = `${getDisplayName(pub)} (${pub.comuna || 'Comunidad'})`;
    document.getElementById('qrAlreadyLoggedBanner').classList.remove('hidden');
  });
  REFS.JUGADORES_PRIV.child(user.uid).once('value').then(snap => {
    const priv = snap.val() || {};
    document.getElementById('regNombre').value = priv.nombre || user.displayName || '';
    document.getElementById('regEdad').value = priv.edad || '';
    document.getElementById('regEmail').value = priv.correo || user.email || '';
    document.getElementById('regTelefono').value = priv.telefono || '';
    document.getElementById('regRRSS').value = priv.rrss || '';
    document.getElementById('groupRegPassword').classList.add('hidden');
  });
  const gBox = document.getElementById('qrGoogleQuickAuthBox');
  if (gBox) gBox.classList.add('hidden');
}

async function checkinConGoogleJugador() {
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    const res = await auth.signInWithPopup(provider);
    await asegurarFichaJugadorGoogle(res.user);
    cambiarModoRegistro('comunidad');
    rellenarCamposCheckinConUsuario(res.user);
  } catch (err) {
    alert(`⚠️ No se pudo vincular con Google: ${err.message}`);
  }
}

function abrirModalInscripcionQR() {
  if (!hayStopActivoEnCancha()) {
    alert('⏳ En este momento no hay un Stop activo en cancha.\nPuedes crear tu Perfil de Comunidad 24/7 y validar tu asistencia cuando llegues al próximo evento.');
    return;
  }

  verificarTokenStopEnSesion();
  ['chkCatTriplesInf', 'chkCatTriplesTC', 'chkCat1v1', 'chkCat3v3', 'chkCat5v5'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.checked = false;
  });

  poblarSelectsEquiposQR();
  actualizarDisponibilidadCuposModal();

  const gateBox = document.getElementById('qrValidationGateBox');
  const formBody = document.getElementById('qrValidatedFormBody');

  if (qrCheckinValidado) {
    gateBox.classList.add('hidden');
    formBody.classList.remove('hidden');
  } else {
    gateBox.classList.remove('hidden');
    formBody.classList.add('hidden');
  }

  document.getElementById('modalInscripcionQR').classList.remove('hidden');

  if (currentUser && currentUserRole === 'player') {
    rellenarCamposCheckinConUsuario(currentUser);
  } else {
    document.getElementById('qrAlreadyLoggedBanner').classList.add('hidden');
    document.getElementById('groupRegPassword').classList.remove('hidden');
    const gBox = document.getElementById('qrGoogleQuickAuthBox');
    if (gBox) gBox.classList.remove('hidden');
  }
}

function validarCodigoCanchaManual() {
  const code = document.getElementById('inputStopCheckinCode').value.trim().toUpperCase();
  const expected = String(currentStopCache.qrToken || '').toUpperCase();
  if (!expected || code !== expected) {
    alert('❌ Código incorrecto. Revisa el código impreso debajo del QR en el afiche de la cancha.');
    return;
  }
  qrCheckinValidado = true;
  sessionStorage.setItem(`rk_qr_${currentStopCache.id}`, expected);
  document.getElementById('qrValidationGateBox').classList.add('hidden');
  document.getElementById('qrValidatedFormBody').classList.remove('hidden');
}

function cerrarModalInscripcionQR() {
  document.getElementById('modalInscripcionQR').classList.add('hidden');
}

function cambiarModoRegistro(modo) {
  registroModoActual = modo;
  const esComunidad = modo === 'comunidad';
  document.getElementById('regModeComunidadBtn').classList.toggle('active', esComunidad);
  document.getElementById('regModeExpressBtn').classList.toggle('active', !esComunidad);
  document.getElementById('regComunidadFields').classList.toggle('hidden', !esComunidad);
  document.getElementById('groupRegNombre').classList.toggle('hidden', !esComunidad);
  const gBox = document.getElementById('qrGoogleQuickAuthBox');
  if (gBox) gBox.classList.toggle('hidden', !esComunidad || Boolean(currentUser));
  document.getElementById('regModeNotice').innerHTML = esComunidad
    ? '⭐ Al participar con tu perfil de comunidad acumulas asistencia para el <strong>Ranking de Chosens</strong> y medallas.'
    : '⚠️ <strong>Modo Express (Solo Apodo):</strong> Participas en este Stop puntual, pero <strong>no eres elegible</strong> para El Chosen ni Invitado Especial.';
}

function autocompletarPorApodoONombre(texto) {
  const q = texto.trim().toLowerCase();
  if (q.length < 3 || currentUser) return;
  const match = Object.values(publicPlayersCache).find(p =>
    (p.apodo && p.apodo.toLowerCase() === q) || (p.nombre && p.nombre.toLowerCase() === q)
  );
  if (match) {
    document.getElementById('regComuna').value = match.comuna || '';
  }
}

function toggleOpcionesEquipoQR() {
  const play3v3 = document.getElementById('chkCat3v3')?.checked;
  const play5v5 = document.getElementById('chkCat5v5')?.checked;
  const box = document.getElementById('qrTeamOptionsBox');
  if (!box) return;
  box.classList.toggle('hidden', !play3v3 && !play5v5);
  document.getElementById('qrTeam3v3Block').classList.toggle('hidden', !play3v3);
  document.getElementById('qrTeam5v5Block').classList.toggle('hidden', !play5v5);
}

function actualizarInputsEquipo(cat) {
  const mode = document.getElementById(cat === '3v3' ? 'selTeamMode3v3' : 'selTeamMode5v5').value;
  const inpNew = document.getElementById(cat === '3v3' ? 'inputNewTeam3v3' : 'inputNewTeam5v5');
  const selEx = document.getElementById(cat === '3v3' ? 'selectExistingTeam3v3' : 'selectExistingTeam5v5');
  inpNew.classList.toggle('hidden', mode !== 'create');
  selEx.classList.toggle('hidden', mode !== 'join');
}

function poblarSelectsEquiposQR() {
  ['3v3', '5v5'].forEach(cat => {
    const sel = document.getElementById(cat === '3v3' ? 'selectExistingTeam3v3' : 'selectExistingTeam5v5');
    if (!sel) return;
    const equipos = Object.values((currentStopCache.categorias?.[cat]?.equipos) || {}).filter(e => !e.esEquipoCasa);
    sel.innerHTML = equipos.length
      ? equipos.map(e => `<option value="${e.id}">${e.nombre} (${(e.integrantes || []).length} jug.)</option>`).join('')
      : `<option value="">(Aún no hay equipos creados en ${cat})</option>`;
  });
}

async function procesarInscripcionUnificada() {
  if (!hayStopActivoEnCancha() || !qrCheckinValidado) {
    alert('⛔ Debes validar tu presencia escaneando el QR del Stop activo en la cancha.');
    return;
  }

  const apodo = document.getElementById('regApodo').value.trim();
  const nombre = document.getElementById('regNombre').value.trim();
  const comuna = document.getElementById('regComuna').value.trim();
  const edad = parseInt(document.getElementById('regEdad').value, 10) || 18;
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const telefono = document.getElementById('regTelefono').value.trim();
  const rrss = document.getElementById('regRRSS').value.trim();
  const password = document.getElementById('regPassword').value;

  const catsSeleccionadas = [];
  if (document.getElementById('chkCatTriplesInf')?.checked) catsSeleccionadas.push('triples_infantil');
  if (document.getElementById('chkCatTriplesTC')?.checked) catsSeleccionadas.push('triples_tc');
  if (document.getElementById('chkCat1v1')?.checked) catsSeleccionadas.push('1v1');
  if (document.getElementById('chkCat3v3')?.checked) catsSeleccionadas.push('3v3');
  if (document.getElementById('chkCat5v5')?.checked) catsSeleccionadas.push('5v5');

  if (!apodo && !nombre) {
    alert('⚠️ Debes ingresar tu Apodo o Nombre.');
    return;
  }
  if (catsSeleccionadas.length === 0) {
    alert('⚠️ Selecciona al menos una competencia para participar.');
    return;
  }
  if (catsSeleccionadas.includes('triples_infantil') && edad > 14) {
    alert('⛔ Triples Infantil es exclusivamente para jugadores hasta 14 años.');
    return;
  }

  let playerId = '';
  const displayNombre = apodo || nombre;
  const stopLabel = currentStopCache.numeroStop;

  if (registroModoActual === 'comunidad') {
    if (!email && !currentUser) {
      alert('⚠️ Para pertenecer a la comunidad debes ingresar tu correo o vincular con Google.');
      return;
    }

    if (currentUser) {
      playerId = currentUser.uid;
    } else {
      if (!password || password.length < 6) {
        alert('⚠️ Crea una contraseña de al menos 6 caracteres para tu perfil.');
        return;
      }
      try {
        const cred = await auth.createUserWithEmailAndPassword(email, password);
        playerId = cred.user.uid;
      } catch (err) {
        alert(`⚠️ No se pudo crear la cuenta (${err.message}). Si ya tienes cuenta, inicia sesión con Google o desde "Acceso de Reyes / Mi Perfil".`);
        return;
      }
    }

    const prevPub = (await REFS.JUGADORES_PUBLIC.child(playerId).once('value')).val() || {};
    const stopsSet = new Set(prevPub.stopsAsistidos || []);
    if (stopLabel) stopsSet.add(stopLabel);

    await REFS.JUGADORES_PUBLIC.child(playerId).update({
      uid: playerId,
      apodo,
      nombre: apodo ? '' : nombre,
      comuna,
      edad,
      esComunidad: true,
      stopsAsistidos: [...stopsSet]
    });

    await REFS.JUGADORES_PRIV.child(playerId).update({
      uid: playerId,
      nombre,
      correo: email || (currentUser && currentUser.email) || '',
      telefono,
      edad,
      rrss
    });
  } else {
    playerId = `express_${slugify(displayNombre)}_${Date.now().toString().slice(-4)}`;
    await REFS.JUGADORES_PUBLIC.child(playerId).set({
      uid: playerId,
      apodo: displayNombre,
      esComunidad: false,
      esChosen: false,
      esInvitadoEspecial: false
    });
  }

  const exitos = await registrarJugadorEnStopOperativo({
    playerId,
    displayNombre,
    edad,
    esComunidad: registroModoActual === 'comunidad',
    catsSeleccionadas
  });

  cerrarModalInscripcionQR();
  if (exitos.length > 0) {
    alert(`🏀 ¡Check-in confirmado para ${displayNombre} en ${stopLabel}!\nCompetencias:\n• ${exitos.join('\n• ')}`);
  }
}

async function registrarJugadorEnStopOperativo({ playerId, displayNombre, edad, esComunidad, catsSeleccionadas }) {
  const snap = await REFS.STOP_ACTUAL.once('value');
  const stop = snap.val() || crearEstructuraStopVacia();
  const exitos = [];

  for (const cat of catsSeleccionadas) {
    const catNode = stop.categorias[cat];
    if (!catNode) continue;

    catNode.inscritos = catNode.inscritos || [];
    catNode.config = catNode.config || {};
    const cupoMax = catNode.config.cupoMax || CAT_CONFIG[cat].cupoDefault || 32;

    if (catNode.config.inscripcionesAbiertas === false) {
      alert(`🔒 Las inscripciones para ${CAT_CONFIG[cat].corto} están cerradas por la organización.`);
      continue;
    }

    if (cat === 'triples_infantil' || cat === 'triples_tc') {
      if (catNode.config.colaCerrada || catNode.enFinalTriples) {
        alert(`⚠️ La cola de ${CAT_CONFIG[cat].corto} ya está cerrada.`);
        continue;
      }
      if (!catNode.inscritos.includes(playerId)) {
        if (catNode.inscritos.length >= cupoMax) {
          alert(`🔒 Cupo máximo alcanzado en ${CAT_CONFIG[cat].corto} (${cupoMax} lanzadores).`);
          continue;
        }
        catNode.inscritos.push(playerId);
        catNode.puntajesTriples = catNode.puntajesTriples || {};
        catNode.puntajesTriples[playerId] = {
          id: playerId,
          nombre: displayNombre,
          edad,
          esComunidad,
          qualy: 0,
          final: 0,
          estado: 'cola'
        };
      }
      exitos.push(CAT_CONFIG[cat].corto);
    }

    if (cat === '1v1') {
      if (!catNode.inscritos.includes(playerId)) {
        if (catNode.inscritos.length >= cupoMax) {
          alert(`🔒 Cupo máximo alcanzado en 1 VS 1 (${cupoMax} jugadores).`);
          continue;
        }
        catNode.inscritos.push(playerId);
        catNode.jugadoresInfo = catNode.jugadoresInfo || {};
        catNode.jugadoresInfo[playerId] = { id: playerId, nombre: displayNombre, edad, esComunidad };
        if (typeof encolarCruceAutomatico1v1 === 'function') {
          encolarCruceAutomatico1v1(catNode, playerId, displayNombre, edad);
        }
      }
      exitos.push(CAT_CONFIG[cat].corto);
    }

    if (cat === '3v3' || cat === '5v5') {
      const mode = document.getElementById(cat === '3v3' ? 'selTeamMode3v3' : 'selTeamMode5v5').value;
      catNode.equipos = catNode.equipos || {};

      const equipoPrevio = Object.values(catNode.equipos).find(eq => (eq.integrantes || []).includes(playerId));
      if (equipoPrevio && equipoPrevio.yaJugo) {
        alert(`⛔ Ya jugaste en ${cat.toUpperCase()} con "${equipoPrevio.nombre}". Pide autorización a un Gestor.`);
        continue;
      }
      if (equipoPrevio && !equipoPrevio.yaJugo) {
        equipoPrevio.integrantes = equipoPrevio.integrantes.filter(id => id !== playerId);
      }

      if (mode === 'create') {
        if (catNode.inscritos.length >= cupoMax) {
          alert(`🔒 Cupo máximo de equipos alcanzado en ${cat.toUpperCase()} (${cupoMax} equipos). Puedes unirte a un equipo existente o entrar como refuerzo.`);
          continue;
        }
        const teamName = document.getElementById(cat === '3v3' ? 'inputNewTeam3v3' : 'inputNewTeam5v5').value.trim();
        if (!teamName) {
          alert(`⚠️ Escribe el nombre de tu nuevo equipo para ${cat.toUpperCase()}.`);
          continue;
        }
        const teamId = `team_${slugify(teamName)}_${Date.now().toString().slice(-4)}`;
        catNode.equipos[teamId] = {
          id: teamId,
          nombre: teamName,
          integrantes: [playerId],
          integrantesNombres: [displayNombre],
          capitanId: playerId,
          buscaRefuerzos: true,
          yaJugo: false,
          completo: false
        };
        if (!catNode.inscritos.includes(teamId)) catNode.inscritos.push(teamId);
        exitos.push(`${CAT_CONFIG[cat].corto} (Equipo: ${teamName})`);
      } else if (mode === 'join') {
        const teamId = document.getElementById(cat === '3v3' ? 'selectExistingTeam3v3' : 'selectExistingTeam5v5').value;
        const eq = catNode.equipos[teamId];
        if (!eq) {
          alert(`⚠️ No hay equipos disponibles para unirte en ${cat.toUpperCase()}.`);
          continue;
        }
        if (!eq.integrantes.includes(playerId)) {
          eq.integrantes.push(playerId);
          eq.integrantesNombres = eq.integrantesNombres || [];
          eq.integrantesNombres.push(displayNombre);
          const minRequerido = cat === '3v3' ? 3 : 5;
          eq.completo = eq.integrantes.length >= minRequerido;
        }
        exitos.push(`${CAT_CONFIG[cat].corto} (Unido a ${eq.nombre})`);
      } else if (mode === 'auto') {
        catNode.reservaEquipos = catNode.reservaEquipos || [];
        if (!catNode.reservaEquipos.some(r => r.id === playerId)) {
          catNode.reservaEquipos.push({ id: playerId, nombre: displayNombre, edad });
        }
        exitos.push(`${CAT_CONFIG[cat].corto} (Refuerzo)`);
      }
    }
  }

  await REFS.STOP_ACTUAL.set(stop);
  return exitos;
}
