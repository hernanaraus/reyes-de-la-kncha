/* =====================================================================
   FIREBASE CORE — CONFIGURACIÓN, ROLES ESTRICTOS Y ESTRUCTURAS BASE
   ===================================================================== */

const firebaseConfig = {
  apiKey: "AIzaSyCHiOwiYyUitWcoE9OUiAjVTbJf42woSPw",
  authDomain: "reyes-de-la-kncha.firebaseapp.com",
  databaseURL: "https://reyes-de-la-kncha-default-rtdb.firebaseio.com",
  projectId: "reyes-de-la-kncha",
  storageBucket: "reyes-de-la-kncha.firebasestorage.app",
  messagingSenderId: "390235200096",
  appId: "1:390235200096:web:87bb51078a3735b9c44105",
  measurementId: "G-6VHKH2P0SH"
};

if (!firebase.apps.length) {
  firebase.initializeApp(firebaseConfig);
}

const auth = firebase.auth();
const db = firebase.database();

const SUPER_ADMINS = [
  'hernan.araus@gmail.com',
  'contacto@tiempofuera.cl'
];

const REFS = {
  PUBLIC_PORTAL: db.ref('public_portal'),
  PANTALLA_TV: db.ref('pantalla_tv'),
  LIVE_SESSIONS: db.ref('live_sessions'),
  STOP_ACTUAL: db.ref('stop_actual'),
  INSCRIPCIONES_QR: db.ref('inscripciones_qr'),
  JUGADORES_PUBLIC: db.ref('jugadores_public'),
  JUGADORES_PRIV: db.ref('jugadores_privado'),
  HISTORIAL_STOPS: db.ref('historial_stops'),
  STAFF_ROLES: db.ref('staff_roles'),
  OPERADORES: db.ref('operadores_autorizados')
};

const CAT_CONFIG = {
  triples_infantil: {
    titulo: 'Triples Infantil (Sub-14)',
    corto: 'Triples Sub-14',
    tipo: 'triples',
    unidadCupo: 'jugadores',
    cupoDefault: 20,
    duracionDefault: 60,
    balonesDefault: 6,
    maxScorers: 1
  },
  triples_tc: {
    titulo: 'Triples Todo Competidor',
    corto: 'Triples TC',
    tipo: 'triples',
    unidadCupo: 'jugadores',
    cupoDefault: 24,
    duracionDefault: 60,
    balonesDefault: 6,
    maxScorers: 1
  },
  '1v1': {
    titulo: 'Duelos 1 VS 1',
    corto: '1 VS 1',
    tipo: 'duelo',
    unidadCupo: 'jugadores',
    cupoDefault: 16,
    duracionDefault: 120,
    metaDefault: 5,
    maxScorers: 2
  },
  '3v3': {
    titulo: 'Torneo 3 VS 3',
    corto: '3 VS 3',
    tipo: 'duelo',
    unidadCupo: 'equipos',
    cupoDefault: 8,
    duracionDefault: 300,
    metaDefault: 11,
    maxScorers: 2
  },
  '5v5': {
    titulo: 'Desafío 5 VS 5',
    corto: '5 VS 5',
    tipo: 'duelo',
    unidadCupo: 'equipos',
    cupoDefault: 6,
    duracionDefault: 480,
    metaDefault: 15,
    maxScorers: 1
  },
  libre: {
    titulo: 'Modalidad Libre / Exhibición',
    corto: 'Libre',
    tipo: 'duelo',
    unidadCupo: 'equipos',
    cupoDefault: 8,
    duracionDefault: 300,
    metaDefault: 11,
    maxScorers: 2
  }
};

let currentUser = null;
let currentUserRole = 'public'; // 'public' | 'player' | 'scorer' | 'gestor' | 'gestor_super' | 'super_admin'

function emailToKey(email) {
  return String(email || '').trim().toLowerCase().replace(/\./g, ',');
}

function keyToEmail(key) {
  return String(key || '').replace(/,/g, '.');
}

function slugify(str) {
  return String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '') || 'item';
}

function generarTokenStop() {
  return String(Math.floor(1000 + Math.random() * 9000));
}

function getDisplayName(playerObj) {
  if (!playerObj) return 'Jugador';
  if (playerObj.apodo && playerObj.apodo.trim() !== '') return playerObj.apodo.trim();
  if (playerObj.nombre && playerObj.nombre.trim() !== '') return playerObj.nombre.trim();
  return 'Jugador Kncha';
}

function isStaffRole(role) {
  return ['scorer', 'gestor', 'gestor_super', 'gestor_admin_users', 'super_admin'].includes(role);
}

function isGestorOrAdmin(role) {
  return ['gestor', 'gestor_super', 'gestor_admin_users', 'super_admin'].includes(role);
}

function canConfigureStopsAndRoles(role) {
  return ['gestor_super', 'gestor_admin_users', 'super_admin'].includes(role);
}

async function resolverRolUsuario(user) {
  currentUser = user || null;
  if (!user) {
    currentUserRole = 'public';
    return currentUserRole;
  }

  const email = (user.email || '').toLowerCase();
  if (SUPER_ADMINS.includes(email)) {
    currentUserRole = 'super_admin';
    return currentUserRole;
  }

  if (email) {
    try {
      const staffSnap = await REFS.STAFF_ROLES.child(emailToKey(email)).once('value');
      if (staffSnap.exists() && staffSnap.val().role) {
        currentUserRole = staffSnap.val().role;
        return currentUserRole;
      }
    } catch (e) {
      console.warn('Error leyendo rol staff:', e);
    }
  }

  currentUserRole = 'player';
  return currentUserRole;
}

function crearEstructuraStopVacia() {
  const categorias = {};
  Object.keys(CAT_CONFIG).forEach((k) => {
    const base = CAT_CONFIG[k];
    categorias[k] = {
      config: {
        cupoMax: base.cupoDefault,
        inscripcionesAbiertas: true,
        colaCerrada: false,
        duracionSeg: base.duracionDefault,
        modalidad: base.tipo === 'triples' ? 'balones' : 'duelo',
        balones: base.balonesDefault || 6,
        metaPts: base.metaDefault || 5
      },
      inscritos: [],
      partidos: [],
      puntajesTriples: {},
      equipos: {},
      reservaEquipos: [],
      jugadoresInfo: {},
      descalificados: [],
      rondaActual: 1,
      enFinalTriples: false,
      ganador: ''
    };
  });

  return {
    id: '',
    anio: new Date().getFullYear(),
    numeroStop: '',
    comuna: '',
    recinto: '',
    fecha: '',
    hora: '15:00',
    activo: false,
    qrToken: '',
    chosen: {
      candidatos: [],
      elegidoId: '',
      anunciadoEnTV: false
    },
    categorias
  };
}
