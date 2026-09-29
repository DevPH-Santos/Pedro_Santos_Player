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


// ======================================================
// CARREGAR LISTA DE MÚSICAS
// ======================================================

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

    trackCount.textContent =
        `${tracks.length} ${tracks.length === 1 ? 'faixa' : 'faixas'}`;

    playlistBody.innerHTML = '';

    tracks.forEach((track, index) => {

        const row = document.createElement('tr');

        row.className =
            index === currentTrackIndex
                ? 'active'
                : '';

        row.setAttribute('role', 'button');
        row.setAttribute('tabindex', '0');

        row.innerHTML = `
            <td>${index + 1}</td>

            <td class="track-name">
                ${escapeHtml(track.name)}
            </td>

            <td class="track-artist">
                ${escapeHtml(track.album)}
            </td>

            <td>
                ${new Date().toLocaleDateString('pt-BR')}
            </td>

            <td>
                <span id="duration-${index}">
                    --:--
                </span>
            </td>
        `;


        row.addEventListener('click', () => {

            currentTrackIndex = index;

            loadTrack(index);

            play();
        });


        row.addEventListener('keypress', (e) => {

            if (
                e.key === 'Enter' ||
                e.key === ' '
            ) {

                e.preventDefault();

                currentTrackIndex = index;

                loadTrack(index);

                play();
            }
        });


        playlistBody.appendChild(row);
    });
}


// ======================================================
// CACHE DE FAIXAS
// ======================================================

const blobCache = new Map();


async function preloadTrack(index) {

    if (
        blobCache.has(index) ||
        !tracks[index]
    ) {
        return;
    }

    try {

        const res =
            await fetch(
                tracks[index].path
            );

        if (!res.ok) {
            throw new Error(
                `HTTP ${res.status}`
            );
        }

        const blob =
            await res.blob();

        blobCache.set(
            index,
            URL.createObjectURL(blob)
        );

    } catch (err) {

        console.error(
            'Erro no preload:',
            err
        );
    }
}


function preloadAround() {

    if (tracks.length === 0) {
        return;
    }

    const next =
        (currentTrackIndex + 1) %
        tracks.length;

    const prev =
        (currentTrackIndex - 1 + tracks.length) %
        tracks.length;

    const keep = new Set([
        currentTrackIndex,
        next,
        prev
    ]);


    for (const [i, url] of blobCache) {

        if (!keep.has(i)) {

            URL.revokeObjectURL(url);

            blobCache.delete(i);
        }
    }


    preloadTrack(next);
    preloadTrack(prev);
}


// ======================================================
// CARREGAR FAIXA
// ======================================================

function loadTrack(index) {

    if (tracks.length === 0) {
        return;
    }

    currentTrackIndex =
        Math.max(
            0,
            Math.min(
                index,
                tracks.length - 1
            )
        );


    audio.src =
        blobCache.get(currentTrackIndex) ||
        tracks[currentTrackIndex].path;


    playerTrackName.textContent =
        tracks[currentTrackIndex].name;


    playerTrackArtist.textContent =
        tracks[currentTrackIndex].album;


    updateActiveRow();

    updateMediaSession();

    preloadAround();
}


// ======================================================
// ATUALIZAR LINHA ATIVA
// ======================================================

function updateActiveRow() {

    document
        .querySelectorAll(
            '.playlist-table tbody tr'
        )
        .forEach((row, index) => {

            row.classList.toggle(
                'active',
                index === currentTrackIndex
            );
        });
}


// ======================================================
// PLAY / PAUSE
// ======================================================

function play() {

    if (tracks.length === 0) {
        return;
    }


    audio.play().catch(err => {

        console.error(
            'Erro ao reproduzir:',
            err
        );


        if (
            err.name ===
            'NotAllowedError'
        ) {

            playerTrackArtist.textContent =
                'Toque na tela uma vez para liberar o áudio';

            return;
        }


        audio.addEventListener(
            'canplay',
            () => {

                audio
                    .play()
                    .catch(() => {});

            },
            { once: true }
        );
    });
}


function pause() {

    audio.pause();
}


// ======================================================
// PRÓXIMA / ANTERIOR
// ======================================================

function nextTrack() {

    if (tracks.length === 0) {
        return;
    }

    loadTrack(
        (currentTrackIndex + 1) %
        tracks.length
    );

    play();
}


function prevTrack() {

    if (tracks.length === 0) {
        return;
    }

    loadTrack(
        (currentTrackIndex - 1 + tracks.length) %
        tracks.length
    );

    play();
}


// ======================================================
// BOTÃO PLAY
// ======================================================

function updatePlayButton() {

    playBtn.textContent =
        isPlaying
            ? '⏸'
            : '▶';


    playBtn.setAttribute(
        'title',
        isPlaying
            ? 'Pausar'
            : 'Reproduzir'
    );
}


// ======================================================
// ESCAPAR HTML
// ======================================================

function escapeHtml(text) {

    const div =
        document.createElement('div');

    div.textContent = text;

    return div.innerHTML;
}


// ======================================================
// DURAÇÃO TOTAL
// ======================================================

function calculateTotalDuration() {

    totalDurationSeconds = 0;


    document
        .querySelectorAll(
            '[id^="duration-"]'
        )
        .forEach(el => {

            const text =
                el.textContent;


            if (text !== '--:--') {

                const parts =
                    text.split(':');


                totalDurationSeconds +=
                    parseInt(parts[0]) * 60 +
                    parseInt(parts[1]);
            }
        });


    totalDuration.textContent =
        formatTime(
            totalDurationSeconds
        );
}


// ======================================================
// EVENT LISTENERS DO PLAYER
// ======================================================

playBtn.addEventListener(
    'click',
    () => {

        if (tracks.length === 0) {
            return;
        }

        isPlaying
            ? pause()
            : play();
    }
);


nextBtn.addEventListener(
    'click',
    nextTrack
);


prevBtn.addEventListener(
    'click',
    prevTrack
);


forwardBtn.addEventListener(
    'click',
    () => {

        if (tracks.length === 0) {
            return;
        }

        audio.currentTime =
            Math.min(
                audio.currentTime + 5,
                audio.duration
            );
    }
);


backBtn.addEventListener(
    'click',
    () => {

        if (tracks.length === 0) {
            return;
        }

        audio.currentTime =
            Math.max(
                audio.currentTime - 5,
                0
            );
    }
);


// ======================================================
// PROGRESSO
// ======================================================

audio.addEventListener(
    'timeupdate',
    () => {

        const percent =
            (
                audio.currentTime /
                audio.duration
            ) * 100 || 0;


        progress.style.width =
            percent + '%';


        currentTimeEl.textContent =
            formatTime(
                audio.currentTime
            );
    }
);


audio.addEventListener(
    'loadedmetadata',
    () => {

        durationEl.textContent =
            formatTime(
                audio.duration
            );


        const durationEl2 =
            document.getElementById(
                `duration-${currentTrackIndex}`
            );


        if (durationEl2) {

            durationEl2.textContent =
                formatTime(
                    audio.duration
                );

            calculateTotalDuration();
        }
    }
);


// ======================================================
// BARRA DE PROGRESSO
// ======================================================

progressBar.addEventListener(
    'click',
    (e) => {

        if (tracks.length === 0) {
            return;
        }


        const rect =
            progressBar.getBoundingClientRect();


        const percent =
            (
                e.clientX -
                rect.left
            ) / rect.width;


        audio.currentTime =
            percent *
            audio.duration;
    }
);


// ======================================================
// VOLUME
// ======================================================

volumeSlider.addEventListener(
    'input',
    (e) => {

        audio.volume =
            e.target.value / 100;
    }
);


// ======================================================
// QUANDO A MÚSICA TERMINA
// ======================================================

audio.addEventListener(
    'ended',
    nextTrack
);


// ======================================================
// ESTADO REAL DO PLAYER
// ======================================================

audio.addEventListener(
    'play',
    () => {

        if (
            tracks[currentTrackIndex]
        ) {

            playerTrackArtist.textContent =
                tracks[currentTrackIndex].album;
        }


        isPlaying = true;

        updatePlayButton();


        if (
            'mediaSession' in navigator
        ) {

            navigator
                .mediaSession
                .playbackState =
                    'playing';
        }
    }
);


audio.addEventListener(
    'pause',
    () => {

        isPlaying = false;

        updatePlayButton();


        if (
            'mediaSession' in navigator
        ) {

            navigator
                .mediaSession
                .playbackState =
                    'paused';
        }
    }
);


// ======================================================
// MEDIA SESSION
// ======================================================

function updateMediaSession() {

    if (
        !('mediaSession' in navigator) ||
        tracks.length === 0
    ) {
        return;
    }


    const track =
        tracks[currentTrackIndex];


    navigator.mediaSession.metadata =
        new MediaMetadata({

            title:
                track.name,

            artist:
                'NOCTA',

            album:
                track.album,

            artwork: [{
                src:
                    'icon.png',

                sizes:
                    '512x512',

                type:
                    'image/png'
            }]
        });
}


function setupMediaSession() {

    if (
        !('mediaSession' in navigator)
    ) {
        return;
    }


    const ms =
        navigator.mediaSession;


    ms.setActionHandler(
        'play',
        play
    );


    ms.setActionHandler(
        'pause',
        pause
    );


    ms.setActionHandler(
        'previoustrack',
        prevTrack
    );


    ms.setActionHandler(
        'nexttrack',
        nextTrack
    );


    ms.setActionHandler(
        'seekbackward',
        () => {

            audio.currentTime =
                Math.max(
                    audio.currentTime - 5,
                    0
                );
        }
    );


    ms.setActionHandler(
        'seekforward',
        () => {

            audio.currentTime =
                Math.min(
                    audio.currentTime + 5,
                    audio.duration
                );
        }
    );


    ms.setActionHandler(
        'seekto',
        (d) => {

            audio.currentTime =
                d.seekTime;
        }
    );
}


setupMediaSession();


// ======================================================
// FORMATAR TEMPO
// ======================================================

function formatTime(seconds) {

    if (
        !seconds ||
        isNaN(seconds)
    ) {
        return '0:00';
    }


    const mins =
        Math.floor(
            seconds / 60
        );


    const secs =
        Math.floor(
            seconds % 60
        );


    return `${mins}:${secs
        .toString()
        .padStart(2, '0')}`;
}


// ======================================================
// INICIALIZAR
// ======================================================

audio.volume = 0.8;

loadTracks();


// ======================================================
// ATALHOS DO TECLADO
// ======================================================

document.addEventListener(
    'keydown',
    (e) => {

        if (tracks.length === 0) {
            return;
        }


        switch (e.key) {

            case ' ':

                if (
                    e.target ===
                    document.body
                ) {

                    e.preventDefault();

                    isPlaying
                        ? pause()
                        : play();
                }

                break;


            case 'ArrowRight':

                audio.currentTime =
                    Math.min(
                        audio.currentTime + 5,
                        audio.duration
                    );

                break;


            case 'ArrowLeft':

                audio.currentTime =
                    Math.max(
                        audio.currentTime - 5,
                        0
                    );

                break;


            case 'n':

                nextTrack();

                break;


            case 'p':

                prevTrack();

                break;
        }
    }
);


// ======================================================
// CONTROLE DE VOZ
// ======================================================
//
// FUNCIONAMENTO:
//
// 1. Clica no botão 🎙️
// 2. Chrome começa a ouvir
// 3. Fala "Nocta tocar"
// 4. Comando é executado
// 5. MICROFONE PARA
//
// Para dar outro comando, clique novamente.
//
// Isso impede que o áudio da própria música
// seja interpretado como comando.
// ======================================================


const micBtn =
    document.getElementById('micBtn');


const SpeechRecognitionAPI =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;


let recognition = null;

let voiceEnabled = false;

let recognitionRunning = false;

let lastCommandAt = 0;


// ======================================================
// ÁREA DE STATUS DA VOZ
// ======================================================
//
// Se o HTML não tiver voiceStatus/voiceTranscript,
// eles são criados automaticamente.
// ======================================================

let voiceStatus =
    document.getElementById(
        'voiceStatus'
    );


let voiceTranscript =
    document.getElementById(
        'voiceTranscript'
    );


function createVoiceDebugUI() {

    if (
        document.getElementById(
            'voiceDebug'
        )
    ) {
        return;
    }


    const container =
        document.createElement('div');


    container.id =
        'voiceDebug';


    container.setAttribute(
        'aria-live',
        'polite'
    );


    container.style.cssText = [
        'position:fixed',
        'left:16px',
        'right:16px',
        'bottom:16px',
        'z-index:9999',
        'padding:12px 14px',
        'border-radius:10px',
        'background:rgba(0,0,0,.88)',
        'color:#fff',
        'font:14px/1.4 system-ui,sans-serif',
        'box-shadow:0 4px 18px rgba(0,0,0,.3)'
    ].join(';');


    container.innerHTML = `
        <div id="voiceStatus">
            🎙️ Clique no microfone para falar
        </div>

        <div
            id="voiceTranscript"
            style="opacity:.75;margin-top:4px"
        ></div>
    `;


    document.body.appendChild(
        container
    );


    voiceStatus =
        document.getElementById(
            'voiceStatus'
        );


    voiceTranscript =
        document.getElementById(
            'voiceTranscript'
        );
}


if (document.body) {

    createVoiceDebugUI();

} else {

    document.addEventListener(
        'DOMContentLoaded',
        createVoiceDebugUI,
        { once: true }
    );
}


// ======================================================
// NORMALIZAR TEXTO
// ======================================================

function normalizeText(text) {

    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(
            /[\u0300-\u036f]/g,
            ''
        )
        .trim();
}


// ======================================================
// STATUS
// ======================================================

function updateVoiceStatus(
    message,
    type = ''
) {

    if (voiceStatus) {

        voiceStatus.textContent =
            message;

        voiceStatus.className =
            `voice-status ${type}`.trim();
    }


    console.log(
        '[voz]',
        message
    );
}


function showTranscript(text) {

    if (voiceTranscript) {

        voiceTranscript.textContent =
            text
                ? `Você disse: "${text}"`
                : '';
    }
}


// ======================================================
// EXECUTAR COMANDO
// ======================================================

function handleVoiceCommand(raw) {

    const text =
        normalizeText(raw);


    showTranscript(raw);


    console.log(
        '[voz] reconhecido:',
        raw
    );


    // Aceita variações de "Nocta"
    //
    // Nocta
    // Nota
    // Nokta
    // Octa

    const match =
        text.match(
            /\b(nocta|nota|nokta|octa)\b\s*(.*)/
        );


    if (!match) {

        updateVoiceStatus(
            '⚠️ Ouvi sua voz, mas não encontrei "Nocta".',
            'warning'
        );

        return false;
    }


    const now =
        Date.now();


    // Evita comando duplicado

    if (
        now - lastCommandAt <
        1500
    ) {
        return false;
    }


    const command =
        match[2];


    // ==================================================
    // PRÓXIMA
    // ==================================================

    if (
        /\b(pular|proxima|proximo|avancar)\b/
            .test(command)
    ) {

        updateVoiceStatus(
            '▶️ Comando: próxima música',
            'success'
        );


        lastCommandAt =
            now;


        nextTrack();

        return true;
    }


    // ==================================================
    // ANTERIOR
    // ==================================================

    if (
        /\b(voltar|anterior)\b/
            .test(command)
    ) {

        updateVoiceStatus(
            '⏮️ Comando: música anterior',
            'success'
        );


        lastCommandAt =
            now;


        prevTrack();

        return true;
    }


    // ==================================================
    // PAUSAR
    // ==================================================

    if (
        /\b(pausar|pause|parar|pare)\b/
            .test(command)
    ) {

        updateVoiceStatus(
            '⏸️ Comando: pausar',
            'success'
        );


        lastCommandAt =
            now;


        pause();

        return true;
    }


    // ==================================================
    // TOCAR
    // ==================================================

    if (
        /\b(tocar|toca|play|continuar|retomar)\b/
            .test(command)
    ) {

        updateVoiceStatus(
            '▶️ Comando: tocar',
            'success'
        );


        lastCommandAt =
            now;


        play();

        return true;
    }


    // ==================================================
    // NÃO RECONHECIDO
    // ==================================================

    updateVoiceStatus(
        `⚠️ Ouvi "${raw}", mas não reconheci o comando.`,
        'warning'
    );


    return false;
}


// ======================================================
// CONFIGURAR RECONHECIMENTO
// ======================================================

function setupRecognition() {

    recognition =
        new SpeechRecognitionAPI();


    recognition.lang =
        'pt-BR';


    // IMPORTANTE:
    //
    // false = ouve UM comando e termina.
    //
    // Não usamos continuous=true porque
    // queremos impedir que a música seja
    // captada pelo microfone.

    recognition.continuous =
        false;


    recognition.interimResults =
        false;


    recognition.maxAlternatives =
        3;


    // ==================================================
    // COMEÇOU A OUVIR
    // ==================================================

    recognition.onstart =
        () => {

            recognitionRunning =
                true;


            updateVoiceStatus(
                '🎙️ Ouvindo... fale "Nocta" + comando',
                'listening'
            );
        };


    // ==================================================
    // DETECTOU ÁUDIO
    // ==================================================

    recognition.onaudiostart =
        () => {

            updateVoiceStatus(
                '🎙️ Microfone ativo — pode falar',
                'listening'
            );
        };


    // ==================================================
    // DETECTOU FALA
    // ==================================================

    recognition.onspeechstart =
        () => {

            updateVoiceStatus(
                '👂 Detectei sua voz...',
                'speaking'
            );
        };


    // ==================================================
    // RESULTADO
    // ==================================================

    recognition.onresult =
        (event) => {

            for (
                let i =
                    event.resultIndex;

                i <
                    event.results.length;

                i++
            ) {

                if (
                    event.results[i]
                        .isFinal
                ) {

                    const transcript =
                        event.results[i][0]
                            .transcript;


                    const executed =
                        handleVoiceCommand(
                            transcript
                        );


                    // Depois que houver um
                    // resultado final, para
                    // imediatamente.

                    if (executed) {

                        setTimeout(
                            () => {

                                setVoiceEnabled(
                                    false
                                );

                            },
                            150
                        );

                    } else {

                        setTimeout(
                            () => {

                                stopRecognition();

                                updateMicUI(
                                    false
                                );

                            },
                            150
                        );
                    }


                    return;
                }
            }
        };


    // ==================================================
    // ERROS
    // ==================================================

    recognition.onerror =
        (event) => {

            recognitionRunning =
                false;


            console.warn(
                '[voz] erro:',
                event.error
            );


            // Permissão negada

            if (
                event.error ===
                    'not-allowed' ||

                event.error ===
                    'service-not-allowed'
            ) {

                updateVoiceStatus(
                    '🚫 Microfone bloqueado. Permita o microfone no Chrome.',
                    'error'
                );


                voiceEnabled =
                    false;


                updateMicUI(
                    false
                );


                return;
            }


            // Nenhum microfone

            if (
                event.error ===
                'audio-capture'
            ) {

                updateVoiceStatus(
                    '🚫 O Chrome não encontrou um microfone disponível.',
                    'error'
                );


                updateMicUI(
                    false
                );


                return;
            }


            // Nenhuma fala

            if (
                event.error ===
                'no-speech'
            ) {

                updateVoiceStatus(
                    '⚠️ Não detectei nenhuma fala.',
                    'warning'
                );


                voiceEnabled =
                    false;


                updateMicUI(
                    false
                );


                return;
            }


            // Usuário interrompeu

            if (
                event.error ===
                'aborted'
            ) {

                return;
            }


            updateVoiceStatus(
                `⚠️ Erro do reconhecimento: ${event.error}`,
                'error'
            );


            updateMicUI(
                false
            );
        };


    // ==================================================
    // RECONHECIMENTO TERMINOU
    // ==================================================

    recognition.onend =
        () => {

            recognitionRunning =
                false;


            if (
                !voiceEnabled
            ) {

                updateVoiceStatus(
                    '🎙️ Clique no microfone para falar'
                );

            } else {

                // Não reinicia automaticamente.
                //
                // Isso é proposital:
                // queremos UM comando por vez.

                updateVoiceStatus(
                    '🎙️ Pronto para outro comando'
                );
            }
        };
}


// ======================================================
// INICIAR RECONHECIMENTO
// ======================================================

function startRecognition() {

    if (
        !recognition ||
        recognitionRunning
    ) {
        return;
    }


    try {

        recognition.start();

    } catch (error) {

        console.warn(
            '[voz] Não foi possível iniciar:',
            error
        );
    }
}


// ======================================================
// PARAR RECONHECIMENTO
// ======================================================

function stopRecognition() {

    if (!recognition) {
        return;
    }


    try {

        recognition.stop();

    } catch (error) {

        console.warn(
            '[voz] Não foi possível parar:',
            error
        );
    }


    recognitionRunning =
        false;
}


// ======================================================
// ATUALIZAR BOTÃO DO MICROFONE
// ======================================================

function updateMicUI(enabled) {

    voiceEnabled =
        enabled;


    if (!micBtn) {
        return;
    }


    micBtn.classList.toggle(
        'listening',
        enabled
    );


    micBtn.setAttribute(
        'aria-pressed',
        String(enabled)
    );


    micBtn.title =
        enabled
            ? 'Ouvindo comando...'
            : 'Clique para falar';
}


// ======================================================
// LIGAR / DESLIGAR
// ======================================================

function setVoiceEnabled(
    enabled
) {

    updateMicUI(
        enabled
    );


    if (enabled) {

        updateVoiceStatus(
            '🔐 Ativando microfone...',
            'loading'
        );


        startRecognition();

    } else {

        stopRecognition();


        updateVoiceStatus(
            '🎙️ Clique no microfone para falar'
        );
    }
}


// ======================================================
// BOTÃO DO MICROFONE
// ======================================================

function toggleVoice() {

    // Se já estiver ouvindo,
    // para.

    if (
        recognitionRunning
    ) {

        setVoiceEnabled(
            false
        );

        return;
    }


    // Começa uma nova sessão
    // de UM comando.

    setVoiceEnabled(
        true
    );
}


// ======================================================
// INICIALIZAÇÃO DA VOZ
// ======================================================

if (
    SpeechRecognitionAPI
) {

    setupRecognition();


    if (micBtn) {

        micBtn.addEventListener(
            'click',
            toggleVoice
        );
    }


    // NÃO inicia automaticamente.
    //
    // O usuário precisa clicar no
    // botão do microfone.
    //
    // Isso também ajuda o Chrome
    // a liberar a permissão.

    updateMicUI(
        false
    );


    updateVoiceStatus(
        '🎙️ Clique no microfone para falar'
    );

} else {

    if (micBtn) {

        micBtn.style.display =
            'none';
    }


    updateVoiceStatus(
        '❌ Seu navegador não suporta reconhecimento de voz.',
        'error'
    );
}
