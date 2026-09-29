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

let tracks = [];
let currentTrackIndex = 0;
let isPlaying = false;
let totalDurationSeconds = 0;

// Carregar lista de músicas
async function loadTracks() {
    try {
        const response = await fetch('musicas.json');
        const data = await response.json();
        tracks = data.map(track => ({
            name: track.name || 'Sem título',
            path: `musicas/${track.file}`,
            file: track.file,
            album: track.album || 'Sem álbum'
        }));
        updateUI();
    } catch (error) {
        console.error('Erro ao carregar músicas:', error);
        emptyState.style.display = 'flex';
        playlistTable.style.display = 'none';
    }
}

function updateUI() {
    if (tracks.length === 0) {
        emptyState.style.display = 'flex';
        playlistTable.style.display = 'none';
        return;
    }

    emptyState.style.display = 'none';
    playlistTable.style.display = 'table';
    trackCount.textContent = `${tracks.length} ${tracks.length === 1 ? 'faixa' : 'faixas'}`;

    playlistBody.innerHTML = '';
    tracks.forEach((track, index) => {
        const row = document.createElement('tr');
        row.className = index === currentTrackIndex ? 'active' : '';
        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');
        row.innerHTML = `
            <td>${index + 1}</td>
            <td class="track-name">${escapeHtml(track.name)}</td>
            <td class="track-artist">${escapeHtml(track.album)}</td>
            <td>${new Date().toLocaleDateString('pt-BR')}</td>
            <td><span id="duration-${index}">--:--</span></td>
        `;
        row.addEventListener('click', () => {
            currentTrackIndex = index;
            loadTrack(index);
            play();
        });
        row.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                currentTrackIndex = index;
                loadTrack(index);
                play();
            }
        });
        playlistBody.appendChild(row);
    });
}

// Cache de faixas em memória (blob) para trocar de música sem depender de rede
const blobCache = new Map();

async function preloadTrack(index) {
    if (blobCache.has(index) || !tracks[index]) return;
    try {
        const res = await fetch(tracks[index].path);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const blob = await res.blob();
        blobCache.set(index, URL.createObjectURL(blob));
    } catch (err) {
        console.error('Erro no preload:', err);
    }
}

function preloadAround() {
    if (tracks.length === 0) return;
    const next = (currentTrackIndex + 1) % tracks.length;
    const prev = (currentTrackIndex - 1 + tracks.length) % tracks.length;
    const keep = new Set([currentTrackIndex, next, prev]);

    // libera memória do que não é mais necessário
    for (const [i, url] of blobCache) {
        if (!keep.has(i)) {
            URL.revokeObjectURL(url);
            blobCache.delete(i);
        }
    }

    preloadTrack(next);
    preloadTrack(prev);
}

function loadTrack(index) {
    if (tracks.length === 0) return;
    currentTrackIndex = Math.max(0, Math.min(index, tracks.length - 1));
    audio.src = blobCache.get(currentTrackIndex) || tracks[currentTrackIndex].path;
    playerTrackName.textContent = tracks[currentTrackIndex].name;
    playerTrackArtist.textContent = tracks[currentTrackIndex].album;
    updateActiveRow();
    updateMediaSession();
    preloadAround();
}

function updateActiveRow() {
    document.querySelectorAll('.playlist-table tbody tr').forEach((row, index) => {
        row.classList.toggle('active', index === currentTrackIndex);
    });
}

function play() {
    if (tracks.length === 0) return;
    audio.play().catch(err => {
        console.error('Erro ao reproduzir:', err);
        if (err.name === 'NotAllowedError') {
            // O Chrome exige um toque na página antes de liberar o áudio
            playerTrackArtist.textContent = 'Toque na tela uma vez para liberar o áudio';
            return;
        }
        audio.addEventListener('canplay', () => audio.play().catch(() => {}), { once: true });
    });
}

function pause() {
    audio.pause();
}

function nextTrack() {
    if (tracks.length === 0) return;
    loadTrack((currentTrackIndex + 1) % tracks.length);
    play();
}

function prevTrack() {
    if (tracks.length === 0) return;
    loadTrack((currentTrackIndex - 1 + tracks.length) % tracks.length);
    play();
}

function updatePlayButton() {
    playBtn.textContent = isPlaying ? '⏸' : '▶';
    playBtn.setAttribute('title', isPlaying ? 'Pausar' : 'Reproduzir');
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function calculateTotalDuration() {
    // Soma as durações visíveis
    totalDurationSeconds = 0;
    document.querySelectorAll('[id^="duration-"]').forEach(el => {
        const text = el.textContent;
        if (text !== '--:--') {
            const parts = text.split(':');
            totalDurationSeconds += parseInt(parts[0]) * 60 + parseInt(parts[1]);
        }
    });
    totalDuration.textContent = formatTime(totalDurationSeconds);
}

// Event Listeners
playBtn.addEventListener('click', () => {
    if (tracks.length === 0) return;
    isPlaying ? pause() : play();
});

nextBtn.addEventListener('click', nextTrack);
prevBtn.addEventListener('click', prevTrack);

forwardBtn.addEventListener('click', () => {
    if (tracks.length === 0) return;
    audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
});

backBtn.addEventListener('click', () => {
    if (tracks.length === 0) return;
    audio.currentTime = Math.max(audio.currentTime - 5, 0);
});

audio.addEventListener('timeupdate', () => {
    const percent = (audio.currentTime / audio.duration) * 100 || 0;
    progress.style.width = percent + '%';
    currentTimeEl.textContent = formatTime(audio.currentTime);
});

audio.addEventListener('loadedmetadata', () => {
    durationEl.textContent = formatTime(audio.duration);
    const durationEl2 = document.getElementById(`duration-${currentTrackIndex}`);
    if (durationEl2) {
        durationEl2.textContent = formatTime(audio.duration);
        calculateTotalDuration();
    }
});

progressBar.addEventListener('click', (e) => {
    if (tracks.length === 0) return;
    const rect = progressBar.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    audio.currentTime = percent * audio.duration;
});

volumeSlider.addEventListener('input', (e) => {
    audio.volume = e.target.value / 100;
});

audio.addEventListener('ended', nextTrack);

// Estado real do player (também reflete os controles da tela bloqueada)
audio.addEventListener('play', () => {
    if (tracks[currentTrackIndex]) playerTrackArtist.textContent = tracks[currentTrackIndex].album;
    isPlaying = true;
    updatePlayButton();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
});

audio.addEventListener('pause', () => {
    isPlaying = false;
    updatePlayButton();
    if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
});

// Media Session API: mantém a reprodução ativa com a tela bloqueada
function updateMediaSession() {
    if (!('mediaSession' in navigator) || tracks.length === 0) return;
    const track = tracks[currentTrackIndex];
    navigator.mediaSession.metadata = new MediaMetadata({
        title: track.name,
        artist: 'NOCTA',
        album: track.album,
        artwork: [{ src: 'icon.png', sizes: '512x512', type: 'image/png' }]
    });
}

function setupMediaSession() {
    if (!('mediaSession' in navigator)) return;
    const ms = navigator.mediaSession;
    ms.setActionHandler('play', play);
    ms.setActionHandler('pause', pause);
    ms.setActionHandler('previoustrack', prevTrack);
    ms.setActionHandler('nexttrack', nextTrack);
    ms.setActionHandler('seekbackward', () => {
        audio.currentTime = Math.max(audio.currentTime - 5, 0);
    });
    ms.setActionHandler('seekforward', () => {
        audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
    });
    ms.setActionHandler('seekto', (d) => {
        audio.currentTime = d.seekTime;
    });
}
setupMediaSession();

function formatTime(seconds) {
    if (!seconds || isNaN(seconds)) return '0:00';
    const mins = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

// Inicializar
audio.volume = 0.8;
loadTracks();

// Keyboard Shortcuts
document.addEventListener('keydown', (e) => {
    if (tracks.length === 0) return;
    switch (e.key) {
        case ' ':
            if (e.target === document.body) {
                e.preventDefault();
                isPlaying ? pause() : play();
            }
            break;
        case 'ArrowRight':
            audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
            break;
        case 'ArrowLeft':
            audio.currentTime = Math.max(audio.currentTime - 5, 0);
            break;
        case 'n':
            nextTrack();
            break;
        case 'p':
            prevTrack();
            break;
    }
});


// ===== Comandos de voz: "nocta pular / voltar / pausar / tocar" =====
const micBtn = document.getElementById('micBtn');
const SpeechRecognitionAPI = window.SpeechRecognition || window.webkitSpeechRecognition;

let recognition = null;
let voiceEnabled = false;
let lastCommandAt = 0;
let gestureRetryDone = false;
let wakeLock = null;

function normalizeText(text) {
    return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
}

function handleVoiceCommand(raw) {
    const text = normalizeText(raw);
    console.log('[voz]', text);

    // O reconhecimento às vezes ouve "nocta" como "nota", "nokta" ou "octa"
    const match = text.match(/\b(nocta|nota|nokta|octa)\b\s*(.*)/);
    if (!match) return;

    const now = Date.now();
    if (now - lastCommandAt < 1500) return; // evita executar 2x o mesmo comando
    const command = match[2];

    if (/\b(pular|proxima|proximo|avancar)\b/.test(command)) {
        nextTrack();
    } else if (/\b(voltar|anterior)\b/.test(command)) {
        prevTrack();
    } else if (/\b(pausar|pause|parar|pare)\b/.test(command)) {
        pause();
    } else if (/\b(tocar|toca|play|continuar|retomar)\b/.test(command)) {
        play();
    } else {
        return;
    }
    lastCommandAt = now;
}

// Mantém a tela ligada enquanto o modo de voz está ativo (o Chrome
// não reconhece voz com a tela bloqueada)
async function requestWakeLock() {
    if (!('wakeLock' in navigator) || wakeLock) return;
    try {
        wakeLock = await navigator.wakeLock.request('screen');
        wakeLock.addEventListener('release', () => { wakeLock = null; });
    } catch (err) {
        console.warn('[wakeLock]', err);
    }
}

function releaseWakeLock() {
    if (wakeLock) wakeLock.release();
    wakeLock = null;
}

document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && voiceEnabled) {
        requestWakeLock();
        startRecognition();
    }
});

// Se o Chrome exigir um gesto para liberar o microfone, tenta de novo no primeiro toque
function armGestureRetry() {
    const retry = () => {
        gestureRetryDone = true;
        setVoiceEnabled(true);
    };
    document.addEventListener('pointerdown', retry, { once: true });
    document.addEventListener('keydown', retry, { once: true });
}

function setupRecognition() {
    recognition = new SpeechRecognitionAPI();
    recognition.lang = 'pt-BR';
    recognition.continuous = true;
    recognition.interimResults = false;

    recognition.onresult = (e) => {
        for (let i = e.resultIndex; i < e.results.length; i++) {
            if (e.results[i].isFinal) {
                handleVoiceCommand(e.results[i][0].transcript);
            }
        }
    };

    recognition.onerror = (e) => {
        console.warn('[voz] erro:', e.error);
        if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
            updateMicUI(false);
            if (!gestureRetryDone) {
                armGestureRetry();
            } else {
                setVoiceEnabled(false);
                alert('Permita o acesso ao microfone para usar comandos de voz.');
            }
        }
    };

    // O Chrome encerra o reconhecimento sozinho de tempos em tempos: reinicia
    recognition.onend = () => {
        if (voiceEnabled) setTimeout(startRecognition, 300);
    };
}

function startRecognition() {
    try {
        recognition.start();
    } catch (err) {
        // já estava rodando
    }
}

function updateMicUI(enabled) {
    voiceEnabled = enabled;
    micBtn.classList.toggle('listening', enabled);
    micBtn.setAttribute('aria-pressed', String(enabled));
    micBtn.title = enabled ? 'Comandos de voz ativos (toque para desativar)' : 'Ativar comandos de voz';
}

function setVoiceEnabled(enabled) {
    updateMicUI(enabled);
    localStorage.setItem('noctaVoice', enabled ? 'on' : 'off');
    if (enabled) {
        startRecognition();
        requestWakeLock();
    } else {
        if (recognition) recognition.stop();
        releaseWakeLock();
    }
}

if (SpeechRecognitionAPI) {
    setupRecognition();
    micBtn.addEventListener('click', () => setVoiceEnabled(!voiceEnabled));

    // Ligado por padrão; só fica desligado se você desativar pelo botão
    if (localStorage.getItem('noctaVoice') !== 'off') {
        updateMicUI(true);
        startRecognition();
        requestWakeLock();
    }
} else {
    micBtn.style.display = 'none'; // navegador sem suporte
}
