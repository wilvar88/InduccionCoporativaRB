// =============================================================================
// GUÍAS (RECORRIDO + AUDIO), VIDEO/AUDIO DE BIENVENIDA Y EVALUACIÓN FINAL (MOODLE)
// -----------------------------------------------------------------------------
// Este archivo se carga DESPUÉS de script.js y usa sus funciones globales
// (normalizeStr, cleanCedula, currentUser, isSuperAdmin, modulosPorCargoData, etc.).
//
// Funcionalidades:
//   1. Audio / video de bienvenida en el modal de ingreso (visible/oculto, con link).
//   2. Recorrido guiado (tour) + audio explicativo por apartado (con link configurable).
//   3. Recorrido general al ingresar, con opción "No volver a mostrar".
//   4. Evaluación final única (General / Administrativos / Técnicos) con link de Moodle,
//      habilitada según las "X" del Google Sheet o por colaborador desde el administrador.
// =============================================================================

const MOODLE_URL_POR_DEFECTO = 'https://moodle.rbsas.co/login/';
const CONFIG_APP_LS_KEY = 'rb_config_app_v1';

// Las 3 evaluaciones. `colIndex` 82, 83 y 84 corresponden a las columnas
// "Evaluación General", "Evaluación Administrativos" y "Evaluación Técnicos"
// que se agregan al final de la hoja "Módulos por cargo".
const EVALUACIONES_TIPOS = [
    {
        key: 'general', colIndex: 82, titulo: 'Evaluación General', icono: 'fas fa-clipboard-check', color: '#0088cc',
        patron: ['GENERAL']
    },
    {
        key: 'administrativos', colIndex: 83, titulo: 'Evaluación Administrativos', icono: 'fas fa-briefcase', color: '#7c3aed',
        patron: ['ADMIN']
    },
    {
        key: 'tecnicos', colIndex: 84, titulo: 'Evaluación Técnicos', icono: 'fas fa-tools', color: '#ea580c',
        patron: ['TECNIC']
    }
];
const EVALUACION_COLS = EVALUACIONES_TIPOS.map(e => e.colIndex);

// Apartados (bloques) de la herramienta que tienen recorrido + audio explicativo
const GUIA_BLOQUES = {
    general: {
        titulo: 'Recorrido general de la herramienta',
        icono: 'fas fa-route',
        pasos: [
            { sel: '#userProfileBadge', t: 'Tu perfil', d: 'Aquí aparecen tu nombre, cargo y área. Desde este encabezado también consultas tu organigrama y cierras sesión.' },
            { sel: '#btnGuiaGeneral', t: 'Recorrido y ayuda', d: 'Este botón siempre está disponible: vuelve a ver este recorrido o escucha el audio explicativo cuando lo necesites. Además, cada apartado tiene su propio botón "Ayuda".' },
            { sel: '.busqueda-box', t: 'Buscador', d: 'Escribe una palabra para encontrar rápidamente un módulo o tema.' },
            { sel: '.columna-categorias', t: 'Módulos habilitados', d: 'Es el menú de los módulos que tu cargo debe realizar. Selecciona uno para ver solo ese módulo.', audioKey: 'categorias' },
            { sel: '.welcome-user-banner', t: 'Tu avance', d: 'Resume cuántos módulos y temas tienes habilitados y qué porcentaje de la inducción has completado.', audioKey: 'banner' },
            { sel: '#modulosGrid', t: 'Tus módulos', d: 'Cada tarjeta es un módulo. Ingresa a cada uno y revisa sus temas: se marcan como vistos al avanzar más del 50 %.', audioKey: 'modulos' },
            { sel: '#seccionEvaluaciones', t: 'Evaluación final', d: 'Al final de la inducción encontrarás la evaluación que corresponde a tu cargo, con recomendaciones y el enlace a Moodle.', audioKey: 'evaluacion' }
        ]
    },
    categorias: {
        titulo: 'Menú de módulos',
        icono: 'fas fa-layer-group',
        pasos: [
            { sel: '.columna-categorias', t: 'Módulos habilitados', d: 'Solo ves los módulos y temas que corresponden a tu cargo.' },
            { sel: '#carruselTrack .categoria-item-vertical:first-child', t: 'Todos los módulos', d: 'Muestra todas las tarjetas de módulos a la vez.' },
            { sel: '#carruselTrack .categoria-item-vertical:nth-child(2)', t: 'Un módulo específico', d: 'Selecciónalo para ver solo ese módulo. El check verde indica que ya lo completaste.' },
            { sel: '#carruselTrack .categoria-eval', t: 'Evaluación final', d: 'Te lleva directamente a la evaluación que tienes habilitada.' }
        ]
    },
    banner: {
        titulo: 'Bienvenida y avance',
        icono: 'fas fa-chart-pie',
        pasos: [
            { sel: '.welcome-banner-content', t: 'Resumen de tu inducción', d: 'Indica cuántos módulos y temas tienes habilitados para tu cargo.' },
            { sel: '#bannerProgressCircleWidget', t: 'Porcentaje de avance', d: 'El círculo se llena a medida que ves los temas. Al llegar al 100 % habrás completado tu inducción.' }
        ]
    },
    modulos: {
        titulo: 'Tarjetas de módulos',
        icono: 'fas fa-th-large',
        pasos: [
            { sel: '#modulosGrid', t: 'Tus módulos', d: 'Cada tarjeta representa un módulo de la inducción con sus temas.' },
            { sel: '#modulosGrid .modulo-card', t: 'Detalle del módulo', d: 'Verás el número de temas vistos y una lista de los primeros temas. Los marcados en verde ya fueron vistos.' },
            { sel: '#modulosGrid .btn-open-modulo', t: 'Ingresar al módulo', d: 'Ábrelo para ver los videos, documentos y presentaciones de cada tema.' }
        ]
    },
    visor: {
        titulo: 'Visor de temas',
        icono: 'fas fa-play-circle',
        pasos: [
            { sel: '#subtemasTabs', t: 'Temas del módulo', d: 'Cada pestaña es un tema. Puedes pasar de uno a otro en el orden que prefieras.' },
            { sel: '#temaMultimediaBar', t: 'Audio y complementos', d: 'Si el tema tiene audio explicativo o información adicional, aparecerá aquí.' },
            { sel: '#visorContainer', t: 'Contenido del tema', d: 'Aquí se reproduce el video, el documento o la presentación.' },
            { sel: '.viewer-progress-status', t: 'Avance del tema', d: 'Cuando superas el 50 % del contenido, el tema se marca como visto automáticamente.' },
            { sel: '#btnCompletarTema', t: 'Marcar como visto', d: 'También puedes marcar el tema como visto manualmente.' }
        ]
    },
    evaluacion: {
        titulo: 'Evaluación final',
        icono: 'fas fa-graduation-cap',
        pasos: [
            { sel: '#seccionEvaluaciones', t: 'Evaluación final', d: 'Aquí aparece solo la evaluación que corresponde a tu cargo.' },
            { sel: '#seccionEvaluaciones .evaluacion-reco-texto', t: 'Recomendaciones', d: 'Lee las recomendaciones antes de presentar la evaluación.' },
            { sel: '#seccionEvaluaciones .btn-eval-audio', t: 'Audio explicativo', d: 'Escucha las indicaciones de la evaluación.' },
            { sel: '#seccionEvaluaciones .btn-eval-moodle', t: 'Ir a Moodle', d: 'Abre la plataforma Moodle en una nueva pestaña para presentar la evaluación.' }
        ]
    }
};

// =============================================================================
// UTILIDADES
// =============================================================================
function escHtml(s) {
    return String(s === undefined || s === null ? '' : s)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function textoAHtml(s) {
    return escHtml(s).replace(/\r?\n/g, '<br>');
}

// Evita enlaces peligrosos (javascript:, vbscript:, etc.)
function sanitizarUrlGuia(url) {
    const u = String(url || '').trim();
    if (!u) return '';
    if (/^\s*(javascript|vbscript|data:text|data:application)/i.test(u)) return '';
    return u;
}

function mostrarToastGuia(msg) {
    let t = document.getElementById('guiaToast');
    if (!t) {
        t = document.createElement('div');
        t.id = 'guiaToast';
        t.className = 'guia-toast';
        document.body.appendChild(t);
    }
    t.textContent = msg;
    t.classList.add('visible');
    clearTimeout(mostrarToastGuia._timer);
    mostrarToastGuia._timer = setTimeout(() => t.classList.remove('visible'), 3500);
}

// =============================================================================
// CONFIGURACIÓN (se guarda en memoria-progreso.json -> configuracionApp)
// =============================================================================
function crearConfigPorDefecto() {
    const guias = {};
    Object.keys(GUIA_BLOQUES).forEach(k => { guias[k] = { audio: '', tour: '' }; });
    const evaluaciones = {};
    EVALUACIONES_TIPOS.forEach(e => {
        evaluaciones[e.key] = { texto: '', audio: '', moodle: MOODLE_URL_POR_DEFECTO };
    });
    return {
        updatedAt: null,
        bienvenida: { visible: false, tipo: 'video', url: '', titulo: '' },
        guias,
        evaluaciones,
        // { "<cedula>": { general: true|false, administrativos: ..., tecnicos: ... } }
        // Solo guarda las diferencias frente a lo definido por cargo en Google Sheets.
        evaluacionesColaborador: {}
    };
}

function normalizarConfigApp(raw) {
    const base = crearConfigPorDefecto();
    if (!raw || typeof raw !== 'object') return base;

    base.updatedAt = raw.updatedAt || null;

    if (raw.bienvenida && typeof raw.bienvenida === 'object') {
        base.bienvenida.visible = raw.bienvenida.visible === true;
        base.bienvenida.tipo = raw.bienvenida.tipo === 'audio' ? 'audio' : 'video';
        base.bienvenida.url = String(raw.bienvenida.url || '');
        base.bienvenida.titulo = String(raw.bienvenida.titulo || '');
    }

    if (raw.guias && typeof raw.guias === 'object') {
        Object.keys(base.guias).forEach(k => {
            const g = raw.guias[k];
            if (g && typeof g === 'object') {
                base.guias[k].audio = String(g.audio || '');
                base.guias[k].tour = String(g.tour || '');
            }
        });
    }

    if (raw.evaluaciones && typeof raw.evaluaciones === 'object') {
        EVALUACIONES_TIPOS.forEach(e => {
            const ev = raw.evaluaciones[e.key];
            if (ev && typeof ev === 'object') {
                base.evaluaciones[e.key].texto = String(ev.texto || '');
                base.evaluaciones[e.key].audio = String(ev.audio || '');
                base.evaluaciones[e.key].moodle = ev.moodle !== undefined ? String(ev.moodle || '') : MOODLE_URL_POR_DEFECTO;
            }
        });
    }

    if (raw.evaluacionesColaborador && typeof raw.evaluacionesColaborador === 'object') {
        Object.keys(raw.evaluacionesColaborador).forEach(ced => {
            const item = raw.evaluacionesColaborador[ced];
            if (!item || typeof item !== 'object') return;
            const limpio = {};
            EVALUACIONES_TIPOS.forEach(e => {
                if (typeof item[e.key] === 'boolean') limpio[e.key] = item[e.key];
            });
            if (Object.keys(limpio).length > 0) base.evaluacionesColaborador[cleanCedula(ced)] = limpio;
        });
    }

    return base;
}

function cargarConfigLocalApp() {
    try {
        const raw = JSON.parse(localStorage.getItem(CONFIG_APP_LS_KEY) || 'null');
        if (raw) return normalizarConfigApp(raw);
    } catch (e) {}
    return crearConfigPorDefecto();
}

let configuracionApp = cargarConfigLocalApp();

function persistirConfigLocalApp() {
    try {
        localStorage.setItem(CONFIG_APP_LS_KEY, JSON.stringify(configuracionApp));
    } catch (e) {}
}

// Aplica la configuración que viene de memoria-progreso.json / nube SOLO si es más reciente que la local
function aplicarConfiguracionExterna(cfg) {
    if (!cfg || typeof cfg !== 'object' || !cfg.updatedAt) return false;
    const entrante = normalizarConfigApp(cfg);
    const actualTs = configuracionApp.updatedAt ? new Date(configuracionApp.updatedAt).getTime() : 0;
    const entranteTs = new Date(entrante.updatedAt).getTime() || 0;
    if (entranteTs > actualTs) {
        configuracionApp = entrante;
        persistirConfigLocalApp();
        return true;
    }
    return false;
}

function refrescarVistaPorConfiguracion() {
    actualizarMediaBienvenidaAuth();
    if (currentUser) {
        renderizarCategoriasLaterales();
    }
}

async function guardarConfiguracionApp(opts = {}) {
    configuracionApp.updatedAt = new Date().toISOString();
    persistirConfigLocalApp();
    refrescarVistaPorConfiguracion();
    return await sincronizarMemoriaJSONPersistente(!!opts.explicito, !!opts.syncJs);
}

// =============================================================================
// REPRODUCTOR UNIVERSAL DE AUDIO / VIDEO POR LINK
// (YouTube, Google Drive, Vimeo, Spotify o archivos directos .mp3 / .mp4)
// =============================================================================
function normalizarUrlMedia(raw) {
    if (!raw) return '';
    if (/^https?:\/\//i.test(raw) && /[\s\u0080-\uFFFF]/.test(raw) && !/%[0-9A-Fa-f]{2}/.test(raw)) {
        try { return encodeURI(raw); } catch (e) { return raw; }
    }
    return raw;
}

function resolverMediaLink(url, tipo = '') {
    const rawOriginal = sanitizarUrlGuia(url);
    if (!rawOriginal) return null;
    const raw = normalizarUrlMedia(rawOriginal);

    // Google Drive
    let m = raw.match(/drive\.google\.com\/file\/d\/([^\/\?&#]+)/) ||
        raw.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([^&#]+)/);
    if (m && m[1]) {
        return { kind: 'iframe', src: `https://drive.google.com/file/d/${m[1]}/preview`, original: rawOriginal };
    }

    // YouTube
    if (/youtu\.?be/i.test(raw)) {
        let ytId = null;
        try { ytId = extractYouTubeId(raw); } catch (e) { ytId = null; }
        if (ytId) {
            let src = buildViewerMediaUrl(raw);
            if (window.location.protocol.startsWith('http') && src.indexOf('youtube.com/embed') !== -1) {
                src += (src.indexOf('?') === -1 ? '?' : '&') + 'autoplay=1';
            }
            return { kind: 'iframe', src, original: rawOriginal };
        }
    }

    // Vimeo
    m = raw.match(/vimeo\.com\/(?:video\/)?(\d+)/i);
    if (m && m[1]) {
        return { kind: 'iframe', src: `https://player.vimeo.com/video/${m[1]}`, original: rawOriginal };
    }

    // Spotify (episodios, canciones, podcasts)
    m = raw.match(/open\.spotify\.com\/(?:intl-[a-z]+\/)?(episode|track|show|playlist|album)\/([A-Za-z0-9]+)/i);
    if (m) {
        return { kind: 'iframe', src: `https://open.spotify.com/embed/${m[1]}/${m[2]}`, original: rawOriginal, alto: 232 };
    }

    // Archivos directos
    const limpio = raw.split('#')[0].split('?')[0];
    if (/\.(mp3|wav|ogg|oga|m4a|aac|flac|opus)$/i.test(limpio) || /^data:audio\//i.test(raw) || tipo === 'audio') {
        return { kind: 'audio', src: raw, original: rawOriginal };
    }
    if (/\.(mp4|webm|ogv|mov|m4v)$/i.test(limpio) || /^data:video\//i.test(raw)) {
        return { kind: 'video', src: raw, original: rawOriginal };
    }

    // Cualquier otro enlace: intentar incrustarlo
    return { kind: 'iframe', src: raw, original: rawOriginal };
}

function htmlReproductorMedia(url, tipo) {
    const media = resolverMediaLink(url, tipo);
    if (!media) {
        return '<div class="media-vacio"><i class="fas fa-link-slash"></i> No hay un enlace configurado.</div>';
    }
    const esAudio = tipo === 'audio';
    let html = '';
    if (media.kind === 'audio') {
        html = `<div class="media-audio-wrap"><i class="fas fa-headphones-alt"></i><audio controls autoplay src="${escHtml(media.src)}"></audio></div>`;
    } else if (media.kind === 'video') {
        html = `<video class="media-video-el" controls autoplay playsinline src="${escHtml(media.src)}"></video>`;
    } else {
        const claseAlto = (esAudio || media.alto) ? 'media-iframe-audio' : 'media-iframe-video';
        const estilo = media.alto ? ` style="height:${media.alto}px"` : '';
        html = `<iframe class="${claseAlto}"${estilo} src="${escHtml(media.src)}" frameborder="0" allowfullscreen allow="autoplay; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
    }
    html += `<div class="media-abrir-externo"><a href="${escHtml(media.original)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-external-link-alt"></i> Abrir en una pestaña nueva</a></div>`;
    return html;
}

function abrirReproductorMedia(url, titulo, tipo = 'video') {
    const modal = document.getElementById('mediaPlayerModal');
    if (!modal) return;
    if (!sanitizarUrlGuia(url)) {
        mostrarToastGuia('Aún no hay un enlace configurado para esta opción.');
        return;
    }
    const icono = tipo === 'audio' ? 'fa-volume-up' : 'fa-play-circle';
    document.getElementById('mediaPlayerTitle').innerHTML = `<i class="fas ${icono}"></i> ${escHtml(titulo || (tipo === 'audio' ? 'Audio' : 'Video'))}`;
    document.getElementById('mediaPlayerBody').innerHTML = htmlReproductorMedia(url, tipo);
    modal.classList.add('active');
}

function cerrarReproductorMedia() {
    const modal = document.getElementById('mediaPlayerModal');
    if (!modal) return;
    modal.classList.remove('active');
    const body = document.getElementById('mediaPlayerBody');
    if (body) body.innerHTML = ''; // detiene la reproducción
}

// =============================================================================
// 1. VIDEO / AUDIO DE BIENVENIDA EN EL MODAL DE INGRESO
// =============================================================================
function actualizarMediaBienvenidaAuth() {
    const box = document.getElementById('authMediaBox');
    if (!box) return;
    const c = configuracionApp.bienvenida || {};
    const url = sanitizarUrlGuia(c.url);

    if (!c.visible || !url) {
        box.style.display = 'none';
        detenerMediaBienvenidaAuth();
        return;
    }

    box.style.display = 'block';
    const player = document.getElementById('authMediaPlayer');
    const activo = player && player.dataset.activo === '1';
    const etiqueta = c.titulo || (c.tipo === 'audio' ? 'Escuchar audio de bienvenida' : 'Ver video de bienvenida');
    const icono = c.tipo === 'audio' ? 'fa-volume-up' : 'fa-play-circle';
    const btn = document.getElementById('btnAuthMedia');
    if (btn) {
        btn.innerHTML = activo
            ? '<i class="fas fa-stop-circle"></i> <span>Cerrar</span>'
            : `<i class="fas ${icono}"></i> <span>${escHtml(etiqueta)}</span>`;
        btn.classList.toggle('activo', activo);
    }
}

function alternarMediaBienvenidaAuth() {
    const player = document.getElementById('authMediaPlayer');
    if (!player) return;
    if (player.dataset.activo === '1') {
        detenerMediaBienvenidaAuth();
        actualizarMediaBienvenidaAuth();
        return;
    }
    const c = configuracionApp.bienvenida || {};
    player.innerHTML = htmlReproductorMedia(c.url, c.tipo);
    player.style.display = 'block';
    player.dataset.activo = '1';
    actualizarMediaBienvenidaAuth();
}

function detenerMediaBienvenidaAuth() {
    const player = document.getElementById('authMediaPlayer');
    if (!player) return;
    player.innerHTML = '';
    player.style.display = 'none';
    player.dataset.activo = '0';
}

// =============================================================================
// 2. AYUDA POR APARTADO: MENÚ (RECORRIDO / AUDIO / VIDEO) Y TOUR
// =============================================================================
function cerrarMenuGuia() {
    const menu = document.getElementById('guiaMenuPop');
    if (menu) menu.remove();
    document.removeEventListener('click', cerrarMenuGuiaFuera, true);
}

function cerrarMenuGuiaFuera(e) {
    const menu = document.getElementById('guiaMenuPop');
    if (menu && !menu.contains(e.target)) cerrarMenuGuia();
}

function abrirMenuGuia(key, btn) {
    const def = GUIA_BLOQUES[key];
    if (!def) return;
    const yaAbierto = document.getElementById('guiaMenuPop');
    cerrarMenuGuia();
    if (yaAbierto && yaAbierto.dataset.key === key && btn && yaAbierto.dataset.btn === (btn.id || '')) return;

    const cfg = (configuracionApp.guias && configuracionApp.guias[key]) || {};
    const audio = sanitizarUrlGuia(cfg.audio);
    const tour = sanitizarUrlGuia(cfg.tour);

    let items = `
        <button type="button" class="guia-menu-item" onclick="iniciarTour('${key}')">
            <i class="fas fa-route"></i> <span>Recorrido guiado de este apartado</span>
        </button>`;
    if (audio) {
        items += `
        <button type="button" class="guia-menu-item" onclick="abrirMediaGuia('${key}', 'audio')">
            <i class="fas fa-volume-up"></i> <span>Audio explicativo</span>
        </button>`;
    }
    if (tour) {
        items += `
        <button type="button" class="guia-menu-item" onclick="abrirMediaGuia('${key}', 'tour')">
            <i class="fas fa-film"></i> <span>Ver tour / video guía</span>
        </button>`;
    }
    if (key === 'general') {
        const oculto = tourGeneralOculto(currentUser);
        items += oculto
            ? `<button type="button" class="guia-menu-item" onclick="restablecerTourGeneral()">
                    <i class="fas fa-bell"></i> <span>Volver a mostrar el recorrido al ingresar</span>
               </button>`
            : '';
    }

    const menu = document.createElement('div');
    menu.id = 'guiaMenuPop';
    menu.className = 'guia-menu';
    menu.dataset.key = key;
    menu.dataset.btn = (btn && btn.id) || '';
    menu.innerHTML = `<div class="guia-menu-titulo"><i class="${def.icono}"></i> ${escHtml(def.titulo)}</div>${items}`;
    document.body.appendChild(menu);

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const mw = menu.offsetWidth;
    const mh = menu.offsetHeight;
    if (btn) {
        const r = btn.getBoundingClientRect();
        let top = r.bottom + 8;
        if (top + mh > vh - 8) top = Math.max(8, r.top - mh - 8);
        let left = r.right - mw;
        left = Math.min(Math.max(8, left), vw - mw - 8);
        menu.style.top = `${top}px`;
        menu.style.left = `${left}px`;
    } else {
        menu.style.top = '80px';
        menu.style.left = `${Math.max(8, vw - mw - 20)}px`;
    }

    setTimeout(() => document.addEventListener('click', cerrarMenuGuiaFuera, true), 0);
}

function abrirMediaGuia(key, que) {
    cerrarMenuGuia();
    const def = GUIA_BLOQUES[key];
    const cfg = (configuracionApp.guias && configuracionApp.guias[key]) || {};
    if (que === 'audio') {
        abrirReproductorMedia(cfg.audio, `Audio explicativo · ${def ? def.titulo : ''}`, 'audio');
    } else {
        abrirReproductorMedia(cfg.tour, `Tour / video guía · ${def ? def.titulo : ''}`, 'video');
    }
}

// ---------- Preferencia "No volver a mostrar" del recorrido general ----------
function claveTourGeneral(user) {
    const ced = user && user.cedula ? cleanCedula(user.cedula) : 'anonimo';
    return `rb_tour_general_oculto_${ced}`;
}

function tourGeneralOculto(user) {
    try {
        return localStorage.getItem(claveTourGeneral(user)) === '1';
    } catch (e) {
        return false;
    }
}

function guardarPreferenciaTourGeneral(ocultar) {
    try {
        if (ocultar) localStorage.setItem(claveTourGeneral(currentUser), '1');
        else localStorage.removeItem(claveTourGeneral(currentUser));
    } catch (e) {}
}

function restablecerTourGeneral() {
    cerrarMenuGuia();
    guardarPreferenciaTourGeneral(false);
    mostrarToastGuia('Listo: el recorrido se mostrará nuevamente cuando ingreses.');
}

function programarTourGeneralAutomatico(user) {
    if (!user || tourGeneralOculto(user)) return;
    const flag = `rb_tour_auto_${cleanCedula(user.cedula)}`;
    if (sessionStorage.getItem(flag)) return;
    sessionStorage.setItem(flag, '1');
    setTimeout(() => {
        if (!currentUser || cleanCedula(currentUser.cedula) !== cleanCedula(user.cedula)) return;
        const auth = document.getElementById('authModal');
        if (auth && auth.style.display !== 'none') return;
        iniciarTour('general', { auto: true });
    }, 1000);
}

function limpiarMarcaTourAutomatico(user) {
    if (!user) return;
    try { sessionStorage.removeItem(`rb_tour_auto_${cleanCedula(user.cedula)}`); } catch (e) {}
}

// ---------- Motor del recorrido guiado ----------
let tourEstado = null;
let tourRafPendiente = false;

function elementoVisibleTour(el) {
    if (!el) return false;
    const rects = el.getClientRects();
    if (!rects || rects.length === 0) return false;
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
}

function obtenerPasosVisiblesTour(key) {
    const def = GUIA_BLOQUES[key];
    if (!def) return [];
    return def.pasos.filter(p => elementoVisibleTour(document.querySelector(p.sel)));
}

function asegurarDomTour() {
    if (document.getElementById('tourOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'tourOverlay';
    overlay.className = 'tour-overlay';
    overlay.innerHTML = `
        <div class="tour-spot" id="tourSpot"></div>
        <div class="tour-card" id="tourCard" role="dialog" aria-live="polite"></div>
    `;
    document.body.appendChild(overlay);
}

function iniciarTour(key, opts = {}) {
    cerrarMenuGuia();
    const def = GUIA_BLOQUES[key];
    if (!def) return;

    const pasos = obtenerPasosVisiblesTour(key);
    if (pasos.length === 0) {
        mostrarToastGuia(key === 'visor'
            ? 'Abre un módulo para ver el recorrido del visor.'
            : 'Este apartado todavía no tiene elementos para mostrar.');
        return;
    }

    cerrarTour(false);
    asegurarDomTour();
    tourEstado = { key, pasos, idx: 0, opts };
    document.getElementById('tourOverlay').classList.add('active');
    mostrarPasoTour(0);
}

function mostrarPasoTour(idx) {
    if (!tourEstado) return;
    // saltar pasos cuyo elemento ya no esté visible
    while (idx < tourEstado.pasos.length && !elementoVisibleTour(document.querySelector(tourEstado.pasos[idx].sel))) {
        idx++;
    }
    if (idx >= tourEstado.pasos.length) {
        cerrarTour(true);
        return;
    }
    tourEstado.idx = idx;

    const paso = tourEstado.pasos[idx];
    const total = tourEstado.pasos.length;
    const def = GUIA_BLOQUES[tourEstado.key];
    const guiasCfg = configuracionApp.guias || {};
    const cfgPaso = (paso.audioKey && guiasCfg[paso.audioKey]) || {};
    const audioPaso = sanitizarUrlGuia(cfgPaso.audio);
    const tourPaso = sanitizarUrlGuia(cfgPaso.tour);
    const mediaKey = (audioPaso || tourPaso) ? paso.audioKey : tourEstado.key;
    const cfg = guiasCfg[mediaKey] || {};
    const audio = sanitizarUrlGuia(cfg.audio);
    const tourLink = sanitizarUrlGuia(cfg.tour);
    const esUltimo = idx === total - 1;

    let extras = '';
    if (audio) extras += `<button type="button" class="tour-link" onclick="abrirMediaGuia('${mediaKey}', 'audio')"><i class="fas fa-volume-up"></i> Audio explicativo</button>`;
    if (tourLink) extras += `<button type="button" class="tour-link" onclick="abrirMediaGuia('${mediaKey}', 'tour')"><i class="fas fa-film"></i> Ver tour / video</button>`;

    let noMostrar = '';
    if (tourEstado.key === 'general') {
        const marcado = tourGeneralOculto(currentUser) ? 'checked' : '';
        noMostrar = `
            <label class="tour-no-mostrar">
                <input type="checkbox" id="tourNoMostrar" ${marcado}>
                <span>No volver a mostrar este recorrido al ingresar</span>
            </label>
            <small class="tour-no-mostrar-nota">Siempre podrás repetirlo con el botón "Recorrido" del encabezado.</small>`;
    }

    const card = document.getElementById('tourCard');
    card.innerHTML = `
        <div class="tour-card-head">
            <span class="tour-card-paso"><i class="${def.icono}"></i> ${escHtml(def.titulo)} · ${idx + 1}/${total}</span>
            <button type="button" class="tour-card-x" onclick="cerrarTour(true)" title="Cerrar recorrido" aria-label="Cerrar recorrido"><i class="fas fa-times"></i></button>
        </div>
        <h4>${escHtml(paso.t)}</h4>
        <p>${escHtml(paso.d)}</p>
        ${extras ? `<div class="tour-card-extras">${extras}</div>` : ''}
        ${noMostrar}
        <div class="tour-card-actions">
            <button type="button" class="tour-btn tour-btn-sec" onclick="cerrarTour(true)">Salir</button>
            <span style="flex:1"></span>
            ${idx > 0 ? '<button type="button" class="tour-btn tour-btn-sec" onclick="pasoTour(-1)"><i class="fas fa-chevron-left"></i> Anterior</button>' : ''}
            <button type="button" class="tour-btn tour-btn-pri" onclick="pasoTour(1)">${esUltimo ? 'Finalizar <i class="fas fa-check"></i>' : 'Siguiente <i class="fas fa-chevron-right"></i>'}</button>
        </div>
    `;

    const el = document.querySelector(paso.sel);
    const alto = el.getBoundingClientRect().height;
    try {
        el.scrollIntoView({ block: alto > window.innerHeight * 0.6 ? 'start' : 'center', inline: 'nearest', behavior: 'auto' });
    } catch (e) {}
    posicionarTour();
    setTimeout(posicionarTour, 120);
}

function pasoTour(delta) {
    if (!tourEstado) return;
    const siguiente = tourEstado.idx + delta;
    if (siguiente >= tourEstado.pasos.length) {
        cerrarTour(true);
        return;
    }
    if (siguiente < 0) return;
    mostrarPasoTour(siguiente);
}

function posicionarTour() {
    if (!tourEstado) return;
    const paso = tourEstado.pasos[tourEstado.idx];
    const el = paso && document.querySelector(paso.sel);
    const spot = document.getElementById('tourSpot');
    const card = document.getElementById('tourCard');
    if (!el || !spot || !card) return;

    const pad = 6;
    const r = el.getBoundingClientRect();
    spot.style.top = `${r.top - pad}px`;
    spot.style.left = `${r.left - pad}px`;
    spot.style.width = `${r.width + pad * 2}px`;
    spot.style.height = `${r.height + pad * 2}px`;

    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const cw = card.offsetWidth;
    const ch = card.offsetHeight;
    const gap = 14;
    const clamp = (v, min, max) => Math.max(min, Math.min(v, max));

    let top;
    let left;
    if (r.bottom + gap + ch <= vh - 8) {
        top = r.bottom + pad + gap;
        left = clamp(r.left, 12, vw - cw - 12);
    } else if (r.top - gap - ch >= 8) {
        top = r.top - pad - gap - ch;
        left = clamp(r.left, 12, vw - cw - 12);
    } else if (r.right + gap + cw <= vw - 8) {
        top = clamp(r.top, 12, vh - ch - 12);
        left = r.right + pad + gap;
    } else if (r.left - gap - cw >= 8) {
        top = clamp(r.top, 12, vh - ch - 12);
        left = r.left - pad - gap - cw;
    } else {
        top = vh - ch - 16;
        left = (vw - cw) / 2;
    }
    card.style.top = `${Math.max(8, top)}px`;
    card.style.left = `${Math.max(8, left)}px`;
}

function programarPosicionTour() {
    if (!tourEstado || tourRafPendiente) return;
    tourRafPendiente = true;
    requestAnimationFrame(() => {
        tourRafPendiente = false;
        posicionarTour();
    });
}

function cerrarTour(guardarPreferencia = true) {
    const overlay = document.getElementById('tourOverlay');
    if (tourEstado && tourEstado.key === 'general' && guardarPreferencia) {
        const chk = document.getElementById('tourNoMostrar');
        if (chk) guardarPreferenciaTourGeneral(chk.checked);
    }
    tourEstado = null;
    if (overlay) overlay.classList.remove('active');
}

window.addEventListener('resize', programarPosicionTour);
window.addEventListener('scroll', programarPosicionTour, true);
document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
        if (document.getElementById('mediaPlayerModal') && document.getElementById('mediaPlayerModal').classList.contains('active')) {
            cerrarReproductorMedia();
            return;
        }
        if (tourEstado) { cerrarTour(true); return; }
        cerrarMenuGuia();
        return;
    }
    if (!tourEstado) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); pasoTour(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); pasoTour(-1); }
});

// =============================================================================
// 3. EVALUACIÓN FINAL ÚNICA (GENERAL / ADMINISTRATIVOS / TÉCNICOS)
// =============================================================================

// Evaluaciones que el cargo tiene marcadas con "X" (hoja "Módulos por cargo" o permisos del administrador)
function evaluacionesPorCargo(cargo) {
    const res = {};
    EVALUACIONES_TIPOS.forEach(e => { res[e.key] = false; });
    const norm = normalizeStr(cargo || '');
    const perms = (modulosPorCargoData || []).find(m => normalizeStr(m.cargo) === norm);
    if (perms && perms.enabledCols) {
        EVALUACIONES_TIPOS.forEach(e => {
            if (perms.enabledCols[e.colIndex]) res[e.key] = true;
        });
    }
    return res;
}

// Evaluaciones efectivas de un colaborador = las del cargo + excepciones por persona definidas por el administrador
function evaluacionesHabilitadasDe(user) {
    const base = evaluacionesPorCargo(user ? user.cargo : '');
    const extra = (configuracionApp.evaluacionesColaborador || {})[cleanCedula(user ? user.cedula : '')] || {};
    const res = {};
    EVALUACIONES_TIPOS.forEach(e => {
        res[e.key] = typeof extra[e.key] === 'boolean' ? extra[e.key] : base[e.key];
    });
    return res;
}

function listaEvaluacionesVisiblesUsuarioActual() {
    if (!currentUser) return [];
    // El Super Admin en "Ver todos" ve las 3 evaluaciones (para verificarlas)
    if (superAdminVerTodosModulos && isSuperAdmin(currentUser)) return EVALUACIONES_TIPOS.slice();
    const hab = evaluacionesHabilitadasDe(currentUser);
    return EVALUACIONES_TIPOS.filter(e => hab[e.key]);
}

function renderizarEvaluacionesUsuario() {
    const sec = document.getElementById('seccionEvaluaciones');
    const grid = document.getElementById('evaluacionesGrid');
    const lista = listaEvaluacionesVisiblesUsuarioActual();
    if (!sec || !grid) return lista;

    if (lista.length === 0) {
        sec.style.display = 'none';
        grid.innerHTML = '';
        return lista;
    }

    sec.style.display = 'block';
    grid.innerHTML = lista.map(ev => {
        const cfg = configuracionApp.evaluaciones[ev.key] || {};
        const moodle = sanitizarUrlGuia(cfg.moodle);
        const audio = sanitizarUrlGuia(cfg.audio);
        const texto = (cfg.texto || '').trim();

        return `
            <article class="evaluacion-card" style="--eval-color:${ev.color};">
                <div class="evaluacion-card-head">
                    <span class="evaluacion-icono"><i class="${ev.icono}"></i></span>
                    <div>
                        <small>Evaluación final</small>
                        <h4>${escHtml(ev.titulo)}</h4>
                    </div>
                </div>
                <div class="evaluacion-card-body">
                    <div class="evaluacion-reco-titulo"><i class="fas fa-lightbulb"></i> Recomendaciones</div>
                    <div class="evaluacion-reco-texto">${texto ? textoAHtml(texto) : '<em>Pronto encontrarás aquí las recomendaciones para presentar tu evaluación.</em>'}</div>
                </div>
                <div class="evaluacion-card-actions">
                    ${audio ? `<button type="button" class="btn-eval-audio" onclick="reproducirAudioEvaluacion('${ev.key}')"><i class="fas fa-volume-up"></i> Escuchar audio</button>` : ''}
                    ${moodle
                        ? `<a class="btn-eval-moodle" href="${escHtml(moodle)}" target="_blank" rel="noopener noreferrer"><i class="fas fa-graduation-cap"></i> Ir a la evaluación en Moodle</a>`
                        : `<span class="btn-eval-moodle deshabilitado" title="El administrador aún no ha configurado el enlace"><i class="fas fa-hourglass-half"></i> Enlace de Moodle pendiente</span>`}
                </div>
            </article>
        `;
    }).join('');

    const stat = document.getElementById('statModulosCount');
    if (stat) {
        stat.textContent += ` · ${lista.length} ${lista.length === 1 ? 'Evaluación' : 'Evaluaciones'}`;
    }
    return lista;
}

function htmlItemEvaluacionSidebar() {
    const n = listaEvaluacionesVisiblesUsuarioActual().length;
    if (n === 0) return '';
    return `
        <div class="categoria-item-vertical categoria-eval" onclick="irAEvaluacionFinal()">
            <i class="fas fa-graduation-cap"></i>
            <span style="flex:1;">Evaluación final (${n})</span>
        </div>`;
}

function irAEvaluacionFinal() {
    const sec = document.getElementById('seccionEvaluaciones');
    if (!sec || sec.style.display === 'none') return;
    sec.scrollIntoView({ behavior: 'smooth', block: 'start' });
    sec.classList.remove('resaltar');
    void sec.offsetWidth;
    sec.classList.add('resaltar');
}

function reproducirAudioEvaluacion(key) {
    const ev = EVALUACIONES_TIPOS.find(e => e.key === key);
    const cfg = configuracionApp.evaluaciones[key] || {};
    abrirReproductorMedia(cfg.audio, `Audio · ${ev ? ev.titulo : 'Evaluación'}`, 'audio');
}

// Mantiene las columnas de evaluación al reconstruir los permisos de un cargo
function preservarColsEvaluacion(colsAnteriores, colsNuevas) {
    EVALUACION_COLS.forEach(c => {
        if (colsAnteriores && colsAnteriores[c]) colsNuevas[c] = true;
    });
    return colsNuevas;
}

// Detecta si el encabezado de una columna de la hoja es una evaluación. Retorna el tipo o null.
function detectarEvaluacionPorEncabezado(titulo) {
    const t = normalizeStr(titulo || '');
    if (!t.startsWith('EVALUACION')) return null;
    for (const ev of EVALUACIONES_TIPOS) {
        if (ev.patron.some(p => t.includes(p))) return ev;
    }
    return null;
}

// ---------- Editor de cargos (Temas por Cargo): tarjeta de Evaluación final ----------
function htmlEvaluacionesCargoSA(cargoObj) {
    const cols = (cargoObj && cargoObj.enabledCols) || {};
    const habilitadas = EVALUACIONES_TIPOS.filter(e => cols[e.colIndex]).length;
    const estado = habilitadas === EVALUACIONES_TIPOS.length ? 'mod-all-enabled' : (habilitadas > 0 ? 'mod-part-enabled' : '');

    const items = EVALUACIONES_TIPOS.map(e => {
        const checked = !!cols[e.colIndex];
        return `
            <label class="sa-cargo-topic-item ${checked ? 'topic-checked' : ''}">
                <input type="checkbox" ${checked ? 'checked' : ''} onchange="onToggleEvaluacionCargoSA('${e.key}', this.checked)">
                <span>${escHtml(e.titulo)}</span>
            </label>`;
    }).join('');

    return `
        <div class="sa-cargo-mod-card ${estado}">
            <div class="sa-cargo-mod-header">
                <span class="sa-cargo-mod-title-label"><i class="fas fa-graduation-cap" style="margin-right:6px;"></i><span>Evaluación final (Moodle)</span></span>
                <span class="sa-cargo-mod-count-pill">${habilitadas}/${EVALUACIONES_TIPOS.length}</span>
            </div>
            <div class="sa-cargo-topics-list">${items}</div>
        </div>`;
}

function onToggleEvaluacionCargoSA(key, checked) {
    const cargoObj = obtenerObjetoPermisosCargo(saCurrentCargoSelected);
    const ev = EVALUACIONES_TIPOS.find(e => e.key === key);
    if (!cargoObj || !ev) return;

    sincronizarEstadoExplicitoCargo(cargoObj);
    if (checked) cargoObj.enabledCols[ev.colIndex] = true;
    else delete cargoObj.enabledCols[ev.colIndex];

    guardarPermisosCargoActualSA(false);
}

function contarEvaluacionesDeCargo(cargoObj) {
    const cols = (cargoObj && cargoObj.enabledCols) || {};
    return EVALUACIONES_TIPOS.filter(e => cols[e.colIndex]).length;
}

// ---------- Tabla de Status de Colaboradores: evaluaciones por persona ----------
function celdaEvaluacionesAdmin(colab) {
    const ced = cleanCedula(colab.cedula);
    const base = evaluacionesPorCargo(colab.cargo);
    const efectivas = evaluacionesHabilitadasDe(colab);
    const siglas = { general: 'G', administrativos: 'A', tecnicos: 'T' };

    const chips = EVALUACIONES_TIPOS.map(e => {
        const on = efectivas[e.key];
        const especial = on !== base[e.key];
        const origen = especial ? 'definido manualmente para esta persona' : 'según el cargo';
        return `
            <label class="eval-chip ${on ? 'on' : ''} ${especial ? 'manual' : ''}" title="${escHtml(e.titulo)}: ${on ? 'habilitada' : 'no habilitada'} (${origen})">
                <input type="checkbox" ${on ? 'checked' : ''} onchange="onToggleEvaluacionColaborador('${ced}', '${e.key}', this.checked)">
                <span>${siglas[e.key]}</span>
            </label>`;
    }).join('');

    return `<td class="cell-evals"><div class="eval-chips">${chips}</div></td>`;
}

function onToggleEvaluacionColaborador(cedulaLimpia, key, checked) {
    const colab = colaboradoresData.find(c => cleanCedula(c.cedula) === cedulaLimpia);
    if (!colab) return;
    const base = evaluacionesPorCargo(colab.cargo)[key];

    const mapa = configuracionApp.evaluacionesColaborador = configuracionApp.evaluacionesColaborador || {};
    const entrada = mapa[cedulaLimpia] || {};
    if (checked === base) delete entrada[key];
    else entrada[key] = checked;

    if (Object.keys(entrada).length > 0) mapa[cedulaLimpia] = entrada;
    else delete mapa[cedulaLimpia];

    guardarConfiguracionApp({ explicito: false, syncJs: false });
    const input = document.getElementById('adminSearchInput');
    renderizarTablaAdmin(input ? input.value : '');
}

// =============================================================================
// 4. PANEL ADMINISTRADOR: PESTAÑA "EVALUACIÓN, GUÍAS Y BIENVENIDA"
// =============================================================================
function renderizarConfigAdminSA() {
    const cont = document.getElementById('adminTabConfig');
    if (!cont) return;
    const c = configuracionApp;

    const evalHtml = EVALUACIONES_TIPOS.map(e => {
        const cfg = c.evaluaciones[e.key] || {};
        return `
            <div class="cfg-eval-card" style="--eval-color:${e.color};">
                <div class="cfg-eval-head"><i class="${e.icono}"></i> ${escHtml(e.titulo)}</div>
                <div class="sa-field-group">
                    <label class="sa-label"><i class="fas fa-lightbulb"></i> Recomendaciones (texto):</label>
                    <textarea id="cfgEval_${e.key}_texto" class="sa-textarea" rows="4" placeholder="Escribe aquí las recomendaciones para presentar esta evaluación...">${escHtml(cfg.texto)}</textarea>
                </div>
                <div class="sa-field-group">
                    <label class="sa-label"><i class="fas fa-volume-up"></i> Audio (link):</label>
                    <div class="cfg-input-row">
                        <input type="text" id="cfgEval_${e.key}_audio" class="sa-input" value="${escHtml(cfg.audio)}" placeholder="Link de Drive, YouTube o archivo .mp3 (opcional)">
                        <button type="button" class="btn-sa-outline" onclick="probarEnlaceMediaCfg('cfgEval_${e.key}_audio', 'audio')" title="Probar el enlace"><i class="fas fa-play"></i></button>
                    </div>
                </div>
                <div class="sa-field-group">
                    <label class="sa-label"><i class="fas fa-graduation-cap"></i> Link de la evaluación en Moodle:</label>
                    <input type="text" id="cfgEval_${e.key}_moodle" class="sa-input" value="${escHtml(cfg.moodle)}" placeholder="${MOODLE_URL_POR_DEFECTO}">
                </div>
            </div>`;
    }).join('');

    const guiasHtml = Object.keys(GUIA_BLOQUES).map(k => {
        const def = GUIA_BLOQUES[k];
        const g = c.guias[k] || {};
        return `
            <div class="cfg-guia-row">
                <div class="cfg-guia-nombre"><i class="${def.icono}"></i> ${escHtml(def.titulo)}</div>
                <div class="cfg-input-row">
                    <input type="text" id="cfgGuia_${k}_audio" class="sa-input" value="${escHtml(g.audio)}" placeholder="Link del audio explicativo">
                    <button type="button" class="btn-sa-outline" onclick="probarEnlaceMediaCfg('cfgGuia_${k}_audio', 'audio')" title="Probar audio"><i class="fas fa-play"></i></button>
                </div>
                <div class="cfg-input-row">
                    <input type="text" id="cfgGuia_${k}_tour" class="sa-input" value="${escHtml(g.tour)}" placeholder="Link de tour / video guía (opcional)">
                    <button type="button" class="btn-sa-outline" onclick="probarEnlaceMediaCfg('cfgGuia_${k}_tour', 'video')" title="Probar tour"><i class="fas fa-play"></i></button>
                </div>
            </div>`;
    }).join('');

    cont.innerHTML = `
        <div class="cfg-scroll">
            <div class="cfg-card">
                <h3><i class="fas fa-door-open"></i> 1. Audio / video en la pantalla de ingreso</h3>
                <p class="cfg-ayuda">Se muestra en el modal donde el colaborador escribe su "Número de Cédula / Identificación". Puede ser un link de audio o de video.</p>
                <label class="cfg-switch">
                    <input type="checkbox" id="cfgBienvenidaVisible" ${c.bienvenida.visible ? 'checked' : ''}>
                    <span>Mostrar esta opción en la pantalla de ingreso (desmarca para ocultarla)</span>
                </label>
                <div class="cfg-grid-3">
                    <div class="sa-field-group">
                        <label class="sa-label">Tipo de contenido:</label>
                        <select id="cfgBienvenidaTipo" class="sa-select">
                            <option value="video" ${c.bienvenida.tipo === 'video' ? 'selected' : ''}>Video</option>
                            <option value="audio" ${c.bienvenida.tipo === 'audio' ? 'selected' : ''}>Audio</option>
                        </select>
                    </div>
                    <div class="sa-field-group">
                        <label class="sa-label">Texto del botón (opcional):</label>
                        <input type="text" id="cfgBienvenidaTitulo" class="sa-input" value="${escHtml(c.bienvenida.titulo)}" placeholder="Ej: Mira este mensaje de bienvenida">
                    </div>
                    <div class="sa-field-group">
                        <label class="sa-label"><i class="fas fa-link"></i> Link:</label>
                        <div class="cfg-input-row">
                            <input type="text" id="cfgBienvenidaUrl" class="sa-input" value="${escHtml(c.bienvenida.url)}" placeholder="YouTube, Google Drive, .mp3, .mp4...">
                            <button type="button" class="btn-sa-outline" onclick="probarEnlaceMediaCfg('cfgBienvenidaUrl', document.getElementById('cfgBienvenidaTipo').value)" title="Probar enlace"><i class="fas fa-play"></i></button>
                        </div>
                    </div>
                </div>
            </div>

            <div class="cfg-card">
                <h3><i class="fas fa-graduation-cap"></i> 2. Evaluación final (un solo apartado al final)</h3>
                <p class="cfg-ayuda">Cada colaborador verá únicamente las evaluaciones habilitadas para su cargo: se marcan con <strong>X</strong> en las columnas
                "Evaluación General", "Evaluación Administrativos" y "Evaluación Técnicos" de la hoja <em>Módulos por cargo</em> (o en la pestaña "Temas por Cargo").
                Si una persona necesita presentar otra evaluación, actívala en <em>Status de Colaboradores</em> (columna "Evaluaciones": G, A, T).</p>
                <div class="cfg-eval-grid">${evalHtml}</div>
            </div>

            <div class="cfg-card">
                <h3><i class="fas fa-route"></i> 3. Recorrido y audio explicativo por apartado</h3>
                <p class="cfg-ayuda">El recorrido guiado (tour) viene incluido en cada apartado. Aquí puedes agregar un <strong>link de audio explicativo</strong> y, si lo deseas, un
                <strong>link de tour o video guía</strong>. Si dejas el link vacío, esa opción no se muestra al colaborador.</p>
                <div class="cfg-guia-header"><span>Apartado</span><span>Audio explicativo (link)</span><span>Tour / video guía (link)</span></div>
                ${guiasHtml}
            </div>
        </div>
        <div class="sa-editor-footer">
            <span id="cfgSaveFeedback" class="sa-save-feedback"></span>
            <div class="sa-footer-btns">
                <button type="button" class="btn-sa-save" onclick="guardarConfigDesdeFormularioSA()">
                    <i class="fas fa-save"></i> Guardar configuración
                </button>
            </div>
        </div>
    `;
}

function probarEnlaceMediaCfg(inputId, tipo) {
    const el = document.getElementById(inputId);
    abrirReproductorMedia(el ? el.value : '', 'Prueba de enlace', tipo === 'audio' ? 'audio' : 'video');
}

async function guardarConfigDesdeFormularioSA() {
    if (!currentUser || !isSuperAdmin(currentUser)) return;
    const val = (id) => {
        const el = document.getElementById(id);
        return el ? el.value.trim() : '';
    };
    const chk = document.getElementById('cfgBienvenidaVisible');

    configuracionApp.bienvenida = {
        visible: !!(chk && chk.checked),
        tipo: val('cfgBienvenidaTipo') === 'audio' ? 'audio' : 'video',
        titulo: val('cfgBienvenidaTitulo'),
        url: sanitizarUrlGuia(val('cfgBienvenidaUrl'))
    };

    EVALUACIONES_TIPOS.forEach(e => {
        const textoEl = document.getElementById(`cfgEval_${e.key}_texto`);
        configuracionApp.evaluaciones[e.key] = {
            texto: textoEl ? textoEl.value.trim() : '',
            audio: sanitizarUrlGuia(val(`cfgEval_${e.key}_audio`)),
            moodle: sanitizarUrlGuia(val(`cfgEval_${e.key}_moodle`))
        };
    });

    Object.keys(GUIA_BLOQUES).forEach(k => {
        configuracionApp.guias[k] = {
            audio: sanitizarUrlGuia(val(`cfgGuia_${k}_audio`)),
            tour: sanitizarUrlGuia(val(`cfgGuia_${k}_tour`))
        };
    });

    const feedback = document.getElementById('cfgSaveFeedback');
    if (feedback) feedback.innerHTML = '<i class="fas fa-sync fa-spin"></i> Guardando configuración en memoria-progreso.json...';

    const res = await guardarConfiguracionApp({ explicito: true, syncJs: true });
    if (feedback) {
        feedback.innerHTML = (res && res.guardadoEnNube)
            ? '<i class="fas fa-check-circle"></i> ¡Configuración guardada y sincronizada en GitHub / Vercel!'
            : '<i class="fas fa-check-circle"></i> Configuración guardada en este navegador y en memoria-progreso.json.';
    }
}
