const audio = document.getElementById('audio');
const playBtn = document.getElementById('playBtn');
const prevBtn = document.getElementById('prevBtn');
const nextBtn = document.getElementById('nextBtn');
const backBtn = document.getElementById('backBtn');
const forwardBtn = document.getElementById('forwardBtn');
const progress = document.getElementById('progress');
const progressBar = document.getElementById('progressBar');
const currentTimeEl = document.getElementById('currentTime');
const durationEl = document.getElementById('duration');
const volumeSlider = document.getElementById('volumeSlider');
const playlistBody = document.getElementById('playlistBody');
const playlistTable = document.getElementById('playlistTable');
const emptyState = document.getElementById('emptyState');
const playerTrackName = document.getElementById('playerTrackName');
const playerTrackArtist = document.getElementById('playerTrackArtist');
const trackCount = document.getElementById('trackCount');
const totalDuration = document.getElementById('totalDuration');
const clearQueueBtn = document.getElementById('clearQueueBtn');
const queueInfo = document.getElementById('queueInfo');

const ARTWORK = [
    { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icon-192.png', sizes: '192x192', type: 'image/png' }
];

let tracks = [];
let currentTrackIndex = 0;
let isPlaying = false;
let hasLoadedTrack = false;
let consecutiveErrors = 0;

/* ------------------------------------------------------------------ */
/* Dados                                                               */
/* ------------------------------------------------------------------ */

async function loadTracks() {
    try {
        const response = await fetch('musicas.json');
        const data = await response.json();

        tracks = data.map((track, idx) => ({
            id: idx,
            name: track.name || 'Sem título',
            // encodeURIComponent evita quebrar com #, ?, % etc. no nome do arquivo
            path: `musicas/${encodeURIComponent(track.file)}`,
            file: track.file,
            album: track.album || 'Sem álbum',
            inQueue: false
        }));

        updateUI();
    } catch (error) {
        console.error('Erro ao carregar músicas:', error);
        emptyState.style.display = 'flex';
        playlistTable.style.display = 'none';
    }
}

/* ------------------------------------------------------------------ */
/* Fila                                                                */
/* ------------------------------------------------------------------ */

function queueIndices() {
    const list = [];
    tracks.forEach((t, i) => { if (t.inQueue) list.push(i); });
    return list;
}

// step = 1 (próxima) ou -1 (anterior). Circular.
// Se só houver uma faixa na fila, ela repete (antes o app simplesmente parava).
function getAdjacentInQueue(step) {
    const list = queueIndices();
    if (list.length === 0) return -1;

    const pos = list.indexOf(currentTrackIndex);

    if (pos === -1) {
        if (step > 0) {
            const next = list.find(i => i > currentTrackIndex);
            return next !== undefined ? next : list[0];
        }
        const prev = [...list].reverse().find(i => i < currentTrackIndex);
        return prev !== undefined ? prev : list[list.length - 1];
    }

    return list[(pos + step + list.length) % list.length];
}

function toggleQueueTrack(trackId) {
    const track = tracks.find(t => t.id === trackId);
    if (!track) return;

    track.inQueue = !track.inQueue;

    if (!track.inQueue && hasLoadedTrack && currentTrackIndex === trackId) {
        const wasPlaying = isPlaying;
        const next = getAdjacentInQueue(1);

        if (next === -1) {
            resetPlayer();
        } else if (wasPlaying) {
            playTrack(next);
        } else {
            loadTrack(next);
        }
    }

    updateUI();
}

function clearQueue() {
    tracks.forEach(t => (t.inQueue = false));
    resetPlayer();
    updateUI();
}

function resetPlayer() {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();

    hasLoadedTrack = false;
    isPlaying = false;
    currentTrackIndex = 0;

    progress.style.width = '0%';
    currentTimeEl.textContent = '0:00';
    durationEl.textContent = '0:00';
    playerTrackName.textContent = 'Nenhuma música na fila';
    playerTrackArtist.textContent = 'Selecione faixas para começar';

    updatePlayButton();

    if ('mediaSession' in navigator) {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = 'none';
    }
}

/* ------------------------------------------------------------------ */
/* Interface                                                           */
/* ------------------------------------------------------------------ */

function updateUI() {
    if (tracks.length === 0) {
        emptyState.style.display = 'flex';
        playlistTable.style.display = 'none';
        return;
    }

    emptyState.style.display = 'none';
    playlistTable.style.display = 'table';

    trackCount.textContent = `${tracks.length} ${tracks.length === 1 ? 'faixa' : 'faixas'}`;
    queueInfo.textContent = `${queueIndices().length} na fila`;

    playlistBody.innerHTML = '';

    tracks.forEach((track, index) => {
        const isInQueue = track.inQueue;
        const row = document.createElement('tr');

        row.className =
            (hasLoadedTrack && index === currentTrackIndex ? 'active' : '') +
            (isInQueue ? ' in-queue' : '');
        row.setAttribute('tabindex', '0');

        const checkboxCell = document.createElement('td');
        const checkbox = document.createElement('div');
        checkbox.className = `queue-checkbox ${isInQueue ? 'checked' : ''}`;
        checkbox.innerHTML = isInQueue ? '✓' : '';
        checkbox.addEventListener('click', (e) => {
            e.stopPropagation();
            toggleQueueTrack(track.id);
        });
        checkboxCell.appendChild(checkbox);

        const trackNumCell = document.createElement('td');
        trackNumCell.textContent = index + 1;

        const nameCell = document.createElement('td');
        nameCell.className = 'track-name';
        nameCell.textContent = track.name;

        const albumCell = document.createElement('td');
        albumCell.className = 'track-artist';
        albumCell.textContent = track.album;

        const dateCell = document.createElement('td');
        dateCell.textContent = new Date().toLocaleDateString('pt-BR');

        const durationCell = document.createElement('td');
        const durationSpan = document.createElement('span');
        durationSpan.id = `duration-${index}`;
        durationSpan.textContent = track.durationText || '--:--';
        durationCell.appendChild(durationSpan);

        row.append(checkboxCell, trackNumCell, nameCell, albumCell, dateCell, durationCell);

        const activate = () => {
            if (isInQueue) playTrack(index);
        };

        row.addEventListener('click', activate);
        row.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                activate();
            }
        });

        playlistBody.appendChild(row);
    });

    calculateTotalDuration();
}

function updateActiveRow() {
    document
        .querySelectorAll('.playlist-table tbody tr')
        .forEach((row, index) => {
            row.classList.toggle('active', index === currentTrackIndex);
        });
}

function updatePlayButton() {
    playBtn.textContent = isPlaying ? '⏸' : '▶';
    playBtn.setAttribute('title', isPlaying ? 'Pausar' : 'Reproduzir');
}

function calculateTotalDuration() {
    const total = tracks.reduce((sum, t) => sum + (t.durationSeconds || 0), 0);
    totalDuration.textContent = formatTime(total);
}

function formatTime(seconds) {
    if (!seconds || isNaN(seconds) || !isFinite(seconds)) return '0:00';

    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);

    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

/* ------------------------------------------------------------------ */
/* Reprodução                                                          */
/* ------------------------------------------------------------------ */

function loadTrack(index) {
    if (tracks.length === 0) return;

    currentTrackIndex = Math.max(0, Math.min(index, tracks.length - 1));
    const track = tracks[currentTrackIndex];

    // Reutiliza SEMPRE o mesmo elemento <audio>. É isso que mantém a sessão
    // de mídia do navegador viva em segundo plano / tela bloqueada.
    audio.src = track.path;
    hasLoadedTrack = true;

    playerTrackName.textContent = track.name;
    playerTrackArtist.textContent = track.album;

    updateActiveRow();
    updateMediaMetadata();
}

async function playTrack(index) {
    loadTrack(index);

    try {
        await audio.play();
    } catch (error) {
        // AbortError acontece quando uma troca rápida de faixa interrompe a anterior
        if (error.name !== 'AbortError') {
            console.warn('Falha ao reproduzir:', error);
        }
    }
}

function playNext() {
    const next = getAdjacentInQueue(1);
    if (next === -1) return;
    playTrack(next);
}

function playPrev() {
    // Padrão dos players: se já passou de 3s, volta ao início da faixa
    if (hasLoadedTrack && audio.currentTime > 3) {
        audio.currentTime = 0;
        return;
    }

    const prev = getAdjacentInQueue(-1);
    if (prev === -1) return;
    playTrack(prev);
}

function togglePlay() {
    if (queueIndices().length === 0) return;

    if (!hasLoadedTrack || !tracks[currentTrackIndex]?.inQueue) {
        playTrack(getAdjacentInQueue(1));
        return;
    }

    if (audio.paused) {
        audio.play().catch(() => {});
    } else {
        audio.pause();
    }
}

function seekBy(seconds) {
    if (!hasLoadedTrack || !isFinite(audio.duration)) return;

    audio.currentTime = Math.min(
        Math.max(audio.currentTime + seconds, 0),
        audio.duration
    );
}

/* ------------------------------------------------------------------ */
/* Media Session (controles da tela de bloqueio / notificação)         */
/* ------------------------------------------------------------------ */

function updateMediaMetadata() {
    if (!('mediaSession' in navigator)) return;

    const track = tracks[currentTrackIndex];
    if (!track) return;

    navigator.mediaSession.metadata = new MediaMetadata({
        title: track.name,
        artist: track.album,
        album: track.album,
        artwork: ARTWORK
    });
}

function updatePositionState() {
    if (!('mediaSession' in navigator) || !navigator.mediaSession.setPositionState) return;
    if (!isFinite(audio.duration) || audio.duration <= 0) return;

    try {
        navigator.mediaSession.setPositionState({
            duration: audio.duration,
            playbackRate: audio.playbackRate || 1,
            position: Math.min(audio.currentTime, audio.duration)
        });
    } catch (_) { /* valores inválidos momentâneos */ }
}

function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;

    const actions = {
        play: () => {
            if (hasLoadedTrack) audio.play().catch(() => {});
            else togglePlay();
        },
        pause: () => audio.pause(),
        previoustrack: playPrev,
        nexttrack: playNext,
        seekto: (details) => {
            if (!hasLoadedTrack || details.seekTime == null) return;
            audio.currentTime = details.seekTime;
            updatePositionState();
        },
        stop: () => audio.pause()
    };

    // Registrados UMA vez, na inicialização, e nunca removidos.
    for (const [action, handler] of Object.entries(actions)) {
        try {
            navigator.mediaSession.setActionHandler(action, handler);
        } catch (_) { /* ação não suportada neste navegador */ }
    }
}

/* ------------------------------------------------------------------ */
/* Eventos do <audio>                                                  */
/* ------------------------------------------------------------------ */

audio.addEventListener('play', () => {
    isPlaying = true;
    updatePlayButton();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
});

audio.addEventListener('pause', () => {
    isPlaying = false;
    updatePlayButton();
    if ('mediaSession' in navigator && hasLoadedTrack) {
        navigator.mediaSession.playbackState = 'paused';
    }
});

audio.addEventListener('playing', () => {
    consecutiveErrors = 0;
});

// Quando a faixa termina, chama a próxima DIRETAMENTE e de forma síncrona,
// sem passar por click() nem setTimeout (que o navegador pode congelar
// com a tela bloqueada).
audio.addEventListener('ended', playNext);

// Arquivo ausente/corrompido: pula para a próxima sem travar a fila
audio.addEventListener('error', () => {
    if (!hasLoadedTrack) return;

    console.warn('Erro ao carregar:', tracks[currentTrackIndex]?.file);
    consecutiveErrors++;

    if (consecutiveErrors < queueIndices().length) {
        playNext();
    } else {
        consecutiveErrors = 0;
        pauseAfterFailure();
    }
});

function pauseAfterFailure() {
    isPlaying = false;
    updatePlayButton();
}

audio.addEventListener('timeupdate', () => {
    const percent = (audio.currentTime / audio.duration) * 100 || 0;
    progress.style.width = percent + '%';
    currentTimeEl.textContent = formatTime(audio.currentTime);
});

audio.addEventListener('loadedmetadata', () => {
    durationEl.textContent = formatTime(audio.duration);

    const track = tracks[currentTrackIndex];
    if (track) {
        track.durationSeconds = audio.duration;
        track.durationText = formatTime(audio.duration);

        const el = document.getElementById(`duration-${currentTrackIndex}`);
        if (el) el.textContent = track.durationText;

        calculateTotalDuration();
    }

    updatePositionState();
});

audio.addEventListener('seeked', updatePositionState);
audio.addEventListener('ratechange', updatePositionState);

/* ------------------------------------------------------------------ */
/* Controles da interface                                              */
/* ------------------------------------------------------------------ */

playBtn.addEventListener('click', togglePlay);
nextBtn.addEventListener('click', playNext);
prevBtn.addEventListener('click', playPrev);
forwardBtn.addEventListener('click', () => seekBy(5));
backBtn.addEventListener('click', () => seekBy(-5));
clearQueueBtn.addEventListener('click', clearQueue);

progressBar.addEventListener('click', (e) => {
    if (!hasLoadedTrack || !isFinite(audio.duration)) return;

    const rect = progressBar.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;

    audio.currentTime = percent * audio.duration;
});

volumeSlider.addEventListener('input', (e) => {
    audio.volume = e.target.value / 100;
});

document.addEventListener('keydown', (e) => {
    if (queueIndices().length === 0) return;
    if (e.target.tagName === 'INPUT') return;

    switch (e.key) {
        case ' ':
            if (e.target === document.body) {
                e.preventDefault();
                togglePlay();
            }
            break;
        case 'ArrowRight':
            seekBy(5);
            break;
        case 'ArrowLeft':
            seekBy(-5);
            break;
        case 'n':
            playNext();
            break;
        case 'p':
            playPrev();
            break;
    }
});

/* ------------------------------------------------------------------ */
/* Inicialização                                                       */
/* ------------------------------------------------------------------ */

audio.volume = 0.8;
audio.preload = 'auto';

setupMediaSession();
loadTracks();

// PWA: service worker (exige HTTPS ou localhost)
if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    });
}
