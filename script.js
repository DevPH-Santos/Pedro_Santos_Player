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

let tracks = [];
let queue = []; // Fila de reprodução
let currentTrackIndex = 0;
let isPlaying = false;
let totalDurationSeconds = 0;
let touchStartX = 0; // Para detecção de swipe
const SWIPE_THRESHOLD = 50; // Mínimo de pixels para registrar swipe

// Carregar lista de músicas
async function loadTracks() {
    try {
        const response = await fetch('musicas.json');
        const data = await response.json();
        tracks = data.map((track, idx) => ({
            id: idx,
            name: track.name || 'Sem título',
            path: `musicas/${track.file}`,
            file: track.file,
            album: track.album || 'Sem álbum',
            inQueue: false
        }));
        queue = [...tracks]; // Inicia com todos na fila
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
    trackCount.textContent = `${queue.length} ${queue.length === 1 ? 'faixa' : 'faixas'}`;
    updateQueueInfo();

    playlistBody.innerHTML = '';
    tracks.forEach((track, index) => {
        const isInQueue = track.inQueue;
        const row = document.createElement('tr');
        row.className = (index === currentTrackIndex ? 'active' : '') + (isInQueue ? ' in-queue' : '');
        row.setAttribute('tabindex', '0');
        row.setAttribute('data-track-id', track.id);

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
        durationSpan.textContent = '--:--';
        durationCell.appendChild(durationSpan);

        row.appendChild(checkboxCell);
        row.appendChild(trackNumCell);
        row.appendChild(nameCell);
        row.appendChild(albumCell);
        row.appendChild(dateCell);
        row.appendChild(durationCell);

        // Clique: toca a música independente de estar na fila
        row.addEventListener('click', () => {
            if (!isInQueue) {
                toggleQueueTrack(track.id);
            }
            currentTrackIndex = index;
            loadTrack(index);
            play();
        });

        // Keyboard navigation
        row.addEventListener('keypress', (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (!isInQueue) {
                    toggleQueueTrack(track.id);
                }
                currentTrackIndex = index;
                loadTrack(index);
                play();
            }
        });

        // Touch events para swipe com acompanhamento em tempo real
        row.addEventListener('touchstart', (e) => {
            touchStartX = e.touches[0].clientX;
            row.classList.add('swipe-active');
        });

        row.addEventListener('touchmove', (e) => {
            if (!touchStartX) return;
            const currentX = e.touches[0].clientX;
            const diff = currentX - touchStartX;

            // Só move se for para direita
            if (diff > 0) {
                const opacity = Math.min(1, diff / 150); // Opacity cresce até 150px
                row.style.setProperty('--swipe-opacity', opacity);
                row.style.transform = `translateX(${diff}px)`;
                row.style.opacity = Math.max(0.6, 1 - (diff / 300));
            }
        });

        row.addEventListener('touchend', (e) => {
            const touchEndX = e.changedTouches[0].clientX;
            const diff = touchEndX - touchStartX;

            // Swipe para direita (adiciona à fila)
            if (diff > SWIPE_THRESHOLD) {
                if (!track.inQueue) {
                    toggleQueueTrack(track.id);
                }
                row.classList.add('swipe-added');
                row.style.transform = 'translateX(0)';
                row.style.opacity = '1';
                row.style.setProperty('--swipe-opacity', '0');
                setTimeout(() => {
                    row.classList.remove('swipe-active', 'swipe-added');
                }, 600);
            } else {
                // Volta à posição original com animação
                row.classList.add('swipe-reset');
                row.style.setProperty('--swipe-distance', `${diff}px`);
                setTimeout(() => {
                    row.classList.remove('swipe-reset', 'swipe-active');
                    row.style.transform = '';
                    row.style.opacity = '';
                    row.style.setProperty('--swipe-opacity', '0');
                }, 400);
            }
        });

        playlistBody.appendChild(row);
    });
}

function toggleQueueTrack(trackId) {
    const track = tracks.find(t => t.id === trackId);
    if (track) {
        track.inQueue = !track.inQueue;
        if (!track.inQueue && currentTrackIndex === trackId) {
            findNextInQueue();
        }
        queue = tracks.filter(t => t.inQueue);
        updateUI();
    }
}

function findNextInQueue() {
    for (let i = currentTrackIndex + 1; i < tracks.length; i++) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            return;
        }
    }
    for (let i = 0; i < currentTrackIndex; i++) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            return;
        }
    }
    currentTrackIndex = 0;
}

function updateQueueInfo() {
    const totalInQueue = tracks.filter(t => t.inQueue).length;
    queueInfo.textContent = `${totalInQueue} na fila`;
}

function clearQueue() {
    tracks.forEach(t => t.inQueue = false);
    queue = [];
    currentTrackIndex = 0;
    updateUI();
    pause();
    playerTrackName.textContent = 'Nenhuma música na fila';
    playerTrackArtist.textContent = 'Selecione faixas para começar';
}

function loadTrack(index) {
    if (tracks.length === 0) return;
    currentTrackIndex = Math.max(0, Math.min(index, tracks.length - 1));
    audio.src = tracks[currentTrackIndex].path;
    playerTrackName.textContent = tracks[currentTrackIndex].name;
    playerTrackArtist.textContent = tracks[currentTrackIndex].album;
    updateActiveRow();
}

function updateActiveRow() {
    document.querySelectorAll('.playlist-table tbody tr').forEach((row, index) => {
        row.classList.toggle('active', index === currentTrackIndex);
    });
}

function play() {
    if (tracks.length === 0) return;
    audio.play();
    isPlaying = true;
    updatePlayButton();
}

function pause() {
    audio.pause();
    isPlaying = false;
    updatePlayButton();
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

nextBtn.addEventListener('click', () => {
    if (queue.length === 0) return;
    for (let i = currentTrackIndex + 1; i < tracks.length; i++) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            loadTrack(i);
            play();
            return;
        }
    }
    for (let i = 0; i < currentTrackIndex; i++) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            loadTrack(i);
            play();
            return;
        }
    }
});

prevBtn.addEventListener('click', () => {
    if (queue.length === 0) return;
    for (let i = currentTrackIndex - 1; i >= 0; i--) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            loadTrack(i);
            play();
            return;
        }
    }
    for (let i = tracks.length - 1; i > currentTrackIndex; i--) {
        if (tracks[i].inQueue) {
            currentTrackIndex = i;
            loadTrack(i);
            play();
            return;
        }
    }
});

forwardBtn.addEventListener('click', () => {
    if (queue.length === 0) return;
    audio.currentTime = Math.min(audio.currentTime + 5, audio.duration);
});

backBtn.addEventListener('click', () => {
    if (queue.length === 0) return;
    audio.currentTime = Math.max(audio.currentTime - 5, 0);
});

clearQueueBtn.addEventListener('click', clearQueue);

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
    if (queue.length === 0) return;
    const rect = progressBar.getBoundingClientRect();
    const percent = (e.clientX - rect.left) / rect.width;
    audio.currentTime = percent * audio.duration;
});

volumeSlider.addEventListener('input', (e) => {
    audio.volume = e.target.value / 100;
});

audio.addEventListener('ended', () => {
    nextBtn.click();
});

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
    if (queue.length === 0) return;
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
            nextBtn.click();
            break;
        case 'p':
            prevBtn.click();
            break;
    }
});
