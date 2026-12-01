/* =====================================================================
   APP PUBLIC — PORTAL DE BIENVENIDA, PERFIL JUGADOR E INSCRIPCIÓN QR
   ===================================================================== */

let publicPlayersCache = {};
let archivedStopsCache = {};
let currentStopCache = crearEstructuraStopVacia();
let publicPortalCache = {};
let registroModoActual = 'comunidad'; // 'comunidad' | 'express'

const IS_TV_MODE = new URLSearchParams(window.location.search).get('tv') === '1';
const IS_QR_MODE = new URLSearchParams(window.location.search).get('qr') === '1';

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
    setTimeout(() => abrirModalInscripcionQR(), 450);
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
    const labelRol = role === 'super_admin' ? 'Admin' : (role.startsWith('gestor') ? 'Gestor' : 'Scorer');
    btnAcceso.innerHTML = `🎛️ Panel ${labelRol}`;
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
    renderSiguienteParadaYCalendario();
    poblarSelectsEquiposQR();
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

function renderSiguienteParadaYCalendario() {
  const currentYear = new Date().getFullYear();
  document.getElementById('heroYearLabel').textContent = currentYear;
  document.getElementById('calendarYearTitle').textContent = currentYear;

  const next = publicPortalCache.siguienteParada || {};
  const stopActivo = currentStopCache;

  const numStop = next.numeroStop || stopActivo.numeroStop || 'PRÓXIMO STOP POR CONFIRMAR';
  const comuna = next.comuna || stopActivo.comuna || 'Comuna y Cancha por definir';
  const recinto = next.recinto || stopActivo.recinto || '';
  const fecha = next.fecha || stopActivo.fecha || 'Por definir';
  const hora = next.hora || stopActivo.hora || '--:--';

  document.getElementById('nextStopTitle').textContent = numStop;
  document.getElementById('nextStopComuna').textContent = `📍 ${comuna}${recinto ? ' — ' + recinto : ''}`;
  document.getElementById('nextStopDate').textContent = `📅 Fecha: ${fecha}`;
  document.getElementById('nextStopTime').textContent = `⏰ Hora: ${hora} hrs`;
  document.getElementById('qrModalStopTitle').textContent = `INSCRIPCIÓN: ${numStop}`;

  // Calendario anual (resetea automáticamente por año en curso)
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
    nombre: apodo ? '' : nombre, // Solo expone nombre públicamente si no tiene apodo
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

/* ================= INSCRIPCIÓN UNIFICADA (WEB Y QR DE CANCHA) ================= */
function abrirModalInscripcionQR() {
  poblarSelectsEquiposQR();
  document.getElementById('modalInscripcionQR').classList.remove('hidden');

  // Si el jugador ya tiene sesión iniciada, arrastrar sus datos y categorías habituales
  if (currentUser && currentUserRole === 'player') {
    REFS.JUGADORES_PUBLIC.child(currentUser.uid).once('value').then(snap => {
      const pub = snap.val() || {};
      document.getElementById('regApodo').value = pub.apodo || '';
      document.getElementById('regComuna').value = pub.comuna || '';
      const catsPrevias = pub.categoriasHabituales || [];
      document.getElementById('chkCatTriplesInf').checked = catsPrevias.includes('triples_infantil');
      document.getElementById('chkCatTriplesTC').checked = catsPrevias.includes('triples_tc');
      document.getElementById('chkCat1v1').checked = catsPrevias.includes('1v1');
      toggleOpcionesEquipoQR();
    });
    REFS.JUGADORES_PRIV.child(currentUser.uid).once('value').then(snap => {
      const priv = snap.val() || {};
      document.getElementById('regNombre').value = priv.nombre || '';
      document.getElementById('regEdad').value = priv.edad || '';
      document.getElementById('regEmail').value = priv.correo || currentUser.email || '';
      document.getElementById('regTelefono').value = priv.telefono || '';
      document.getElementById('regRRSS').value = priv.rrss || '';
      document.getElementById('groupRegPassword').classList.add('hidden');
    });
  } else {
    document.getElementById('groupRegPassword').classList.remove('hidden');
  }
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
  document.getElementById('regModeNotice').innerHTML = esComunidad
    ? '⭐ Al registrarte en la comunidad acumulas asistencia para el <strong>Ranking de Chosens</strong> y medallas en tu perfil.'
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
    const cats = match.categoriasHabituales || [];
    document.getElementById('chkCatTriplesInf').checked = cats.includes('triples_infantil');
    document.getElementById('chkCatTriplesTC').checked = cats.includes('triples_tc');
    document.getElementById('chkCat1v1').checked = cats.includes('1v1');
  }
}

function toggleOpcionesEquipoQR() {
  const play3v3 = document.getElementById('chkCat3v3').checked;
  const play5v5 = document.getElementById('chkCat5v5').checked;
  document.getElementById('qrTeamOptionsBox').classList.toggle('hidden', !play3v3 && !play5v5);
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
  const apodo = document.getElementById('regApodo').value.trim();
  const nombre = document.getElementById('regNombre').value.trim();
  const comuna = document.getElementById('regComuna').value.trim();
  const edad = parseInt(document.getElementById('regEdad').value, 10) || 18;
  const email = document.getElementById('regEmail').value.trim().toLowerCase();
  const telefono = document.getElementById('regTelefono').value.trim();
  const rrss = document.getElementById('regRRSS').value.trim();
  const password = document.getElementById('regPassword').value;

  const catsSeleccionadas = [];
  if (document.getElementById('chkCatTriplesInf').checked) catsSeleccionadas.push('triples_infantil');
  if (document.getElementById('chkCatTriplesTC').checked) catsSeleccionadas.push('triples_tc');
  if (document.getElementById('chkCat1v1').checked) catsSeleccionadas.push('1v1');
  if (document.getElementById('chkCat3v3').checked) catsSeleccionadas.push('3v3');
  if (document.getElementById('chkCat5v5').checked) catsSeleccionadas.push('5v5');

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
  const stopLabel = currentStopCache.numeroStop || 'Stop Actual';

  // 1. Crear o vincular cuenta si es Jugador Comunidad
  if (registroModoActual === 'comunidad') {
    if (!email && !currentUser) {
      alert('⚠️ Para pertenecer a la comunidad debes ingresar tu correo electrónico.');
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
        alert(`⚠️ No se pudo crear la cuenta (${err.message}). Si ya tienes cuenta, inicia sesión desde "Acceso de Reyes / Mi Perfil".`);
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
      stopsAsistidos: [...stopsSet],
      categoriasHabituales: catsSeleccionadas.filter(c => ['triples_infantil', 'triples_tc', '1v1'].includes(c))
    });

    await REFS.JUGADORES_PRIV.child(playerId).update({
      uid: playerId,
      nombre,
      correo: email,
      telefono,
      edad,
      rrss
    });
  } else {
    // Modo Express (Solo Apodo - No elegible para Chosen)
    playerId = `express_${slugify(displayNombre)}_${Date.now().toString().slice(-4)}`;
    await REFS.JUGADORES_PUBLIC.child(playerId).set({
      uid: playerId,
      apodo: displayNombre,
      esComunidad: false,
      esChosen: false,
      esInvitadoEspecial: false
    });
  }

  // 2. Registrar en la cola operativa de cada competencia seleccionada
  await registrarJugadorEnStopOperativo({
    playerId,
    displayNombre,
    edad,
    esComunidad: registroModoActual === 'comunidad',
    catsSeleccionadas
  });

  cerrarModalInscripcionQR();
  alert(`🏀 ¡Inscripción confirmada para ${displayNombre}!\nYa estás en cola en las competencias seleccionadas.`);
}

async function registrarJugadorEnStopOperativo({ playerId, displayNombre, edad, esComunidad, catsSeleccionadas }) {
  const snap = await REFS.STOP_ACTUAL.once('value');
  const stop = snap.val() || crearEstructuraStopVacia();

  for (const cat of catsSeleccionadas) {
    const catNode = stop.categorias[cat];
    if (!catNode) continue;

    // Validar cierre de cola en Triples (cuando quedan <= 4 por lanzar o ya empezó final)
    if (cat === 'triples_infantil' || cat === 'triples_tc') {
      if (catNode.config?.colaCerrada || catNode.enFinalTriples) {
        alert(`⚠️ La cola de ${CAT_CONFIG[cat].corto} ya está cerrada. Pide a un Gestor en cancha si corresponde ingreso manual.`);
        continue;
      }
      if (!catNode.inscritos.includes(playerId)) {
        catNode.inscritos.push(playerId);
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
    }

    // 1 VS 1 (Cola con emparejamiento automático priorizando edades similares)
    if (cat === '1v1') {
      if (!catNode.inscritos.includes(playerId)) {
        catNode.inscritos.push(playerId);
        if (!catNode.jugadoresInfo) catNode.jugadoresInfo = {};
        catNode.jugadoresInfo[playerId] = { id: playerId, nombre: displayNombre, edad, esComunidad };
        if (typeof encolarCruceAutomatico1v1 === 'function') {
          encolarCruceAutomatico1v1(catNode, playerId, displayNombre, edad);
        }
      }
    }

    // 3 VS 3 y 5 VS 5 (Gestión de equipos y candado post-primer partido)
    if (cat === '3v3' || cat === '5v5') {
      const mode = document.getElementById(cat === '3v3' ? 'selTeamMode3v3' : 'selTeamMode5v5').value;
      const maxJug = cat === '3v3' ? 4 : 6; // Titulares + 1 reserva

      // Verificar si el jugador ya pertenece a un equipo que YA JUGÓ en esta categoría
      const equipoPrevio = Object.values(catNode.equipos || {}).find(eq => (eq.integrantes || []).includes(playerId));
      if (equipoPrevio && equipoPrevio.yaJugo) {
        alert(`⛔ Ya jugaste en ${cat.toUpperCase()} con el equipo "${equipoPrevio.nombre}". No puedes cambiarte de equipo libremente; solicita autorización a un Gestor.`);
        continue;
      }

      // Si estaba en un equipo que aún NO ha jugado, permitir cambio limpiándolo del anterior
      if (equipoPrevio && !equipoPrevio.yaJugo) {
        equipoPrevio.integrantes = equipoPrevio.integrantes.filter(id => id !== playerId);
      }

      if (mode === 'create') {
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
      } else if (mode === 'join') {
        const teamId = document.getElementById(cat === '3v3' ? 'selectExistingTeam3v3' : 'selectExistingTeam5v5').value;
        const eq = catNode.equipos[teamId];
        if (eq) {
          if (!eq.integrantes.includes(playerId)) {
            eq.integrantes.push(playerId);
            eq.integrantesNombres = eq.integrantesNombres || [];
            eq.integrantesNombres.push(displayNombre);
            const minRequerido = cat === '3v3' ? 3 : 5;
            eq.completo = eq.integrantes.length >= minRequerido;
          }
        }
      } else if (mode === 'auto') {
        // Queda en bolsa de refuerzos para que el Gestor complete equipos incompletos
        if (!catNode.reservaEquipos) catNode.reservaEquipos = [];
        if (!catNode.reservaEquipos.some(r => r.id === playerId)) {
          catNode.reservaEquipos.push({ id: playerId, nombre: displayNombre, edad });
        }
      }
    }
  }

  await REFS.STOP_ACTUAL.set(stop);
}
