// fezkong sound - Main Application Logic

const generateId = () => Math.random().toString(36).substring(2, 9);

function formatTime(seconds) {
    if (isNaN(seconds)) return "0:00";
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    return `${minutes}:${secs < 10 ? '0' : ''}${secs}`;
}

document.addEventListener('DOMContentLoaded', async () => {
    // Nav Elements
    const navLinks = document.querySelectorAll('.nav-links li');
    const viewSections = document.querySelectorAll('.view-section');
    const headerTitle = document.getElementById('main-title');
    
    // DB & State
    let db;
    let albumsState = [];
    let currentViewAlbumId = null;
    let tracklist = []; // currently loaded playing playlist
    let currentTrackIndex = -1;
    let activeObjectUrls = []; // Keep track of URLs to revoke

    // Player Elements
    const audioPlayer = document.getElementById('audio-player');
    const btnPlayPause = document.getElementById('btn-play-pause');
    const btnNext = document.getElementById('btn-next');
    const btnPrev = document.getElementById('btn-prev');
    const progressBg = document.getElementById('progress-bg');
    const progressFill = document.getElementById('progress-fill');
    const timeCurrent = document.getElementById('time-current');
    const timeTotal = document.getElementById('time-total');
    const volumeBg = document.getElementById('volume-bg');
    const volumeFill = document.getElementById('volume-fill');
    const volumeIcon = document.querySelector('.extra-controls i');
    
    // UI Elements
    const albumsContainer = document.getElementById('albums-container');
    const recentAlbumsContainer = document.getElementById('recent-albums-container');
    const albumSongsContainer = document.getElementById('album-songs-container');

    // --- Custom UI Notifications ---
    const toastContainer = document.getElementById('toast-container');
    
    function showToast(message, type = 'success') {
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;
        
        let icon = type === 'success' 
            ? '<i class="fa-solid fa-circle-check" style="color:#10b981;"></i>' 
            : '<i class="fa-solid fa-circle-exclamation" style="color:#ef4444;"></i>';
                                      
        toast.innerHTML = `${icon} <span style="font-weight:600">${message}</span>`;
        if (toastContainer) toastContainer.appendChild(toast);
        
        requestAnimationFrame(() => toast.classList.add('show'));
        
        setTimeout(() => {
            toast.classList.remove('show');
            toast.classList.add('hide');
            setTimeout(() => { if(toast.parentNode) toast.parentNode.removeChild(toast); }, 400);
        }, 3000);
    }

    function showConfirm(title, message) {
        return new Promise((resolve) => {
            const modal = document.getElementById('custom-modal');
            if (!modal) {
                // Fallback gracefully if HTML not loaded yet
                resolve(confirm(message));
                return;
            }
            
            document.getElementById('modal-title').innerHTML = title;
            document.getElementById('modal-message').innerHTML = message;
            
            const btnConfirm = document.getElementById('modal-confirm');
            const btnCancel = document.getElementById('modal-cancel');
            
            const newBtnConfirm = btnConfirm.cloneNode(true);
            const newBtnCancel = btnCancel.cloneNode(true);
            btnConfirm.parentNode.replaceChild(newBtnConfirm, btnConfirm);
            btnCancel.parentNode.replaceChild(newBtnCancel, btnCancel);
            
            modal.classList.add('active');
            
            newBtnConfirm.addEventListener('click', () => {
                modal.classList.remove('active');
                resolve(true);
            });
            
            newBtnCancel.addEventListener('click', () => {
                modal.classList.remove('active');
                resolve(false);
            });
        });
    }

    // --- Setup Navigation ---
    function switchView(viewId) {
        navLinks.forEach(link => {
            link.classList.remove('active');
            if (link.dataset.view === viewId) link.classList.add('active');
        });
        
        if (viewId === 'home') headerTitle.textContent = 'Home';
        if (viewId === 'albums') headerTitle.textContent = 'Albums';
        if (viewId === 'upload') headerTitle.textContent = 'Upload Music';

        viewSections.forEach(section => section.classList.remove('active'));
        document.getElementById(`view-${viewId}`).classList.add('active');
    }

    navLinks.forEach(link => {
        link.addEventListener('click', () => switchView(link.dataset.view));
    });

    document.getElementById('back-to-albums').addEventListener('click', () => {
        switchView('albums');
        headerTitle.textContent = 'Albums';
        currentViewAlbumId = null;
    });

    // --- Database Setup ---
    function initDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('FezkongSoundDB', 1);
            request.onerror = e => reject(e.target.error);
            request.onsuccess = e => { db = e.target.result; resolve(); };
            request.onupgradeneeded = e => {
                const tempDb = e.target.result;
                if (!tempDb.objectStoreNames.contains('albums')) tempDb.createObjectStore('albums', { keyPath: 'id' });
                if (!tempDb.objectStoreNames.contains('songs')) {
                    const songStore = tempDb.createObjectStore('songs', { keyPath: 'id' });
                    songStore.createIndex('albumId', 'albumId', { unique: false });
                }
            };
        });
    }

    // --- Data Operations ---
    function saveAlbum(album, songs) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction(['albums', 'songs'], 'readwrite');
            tx.oncomplete = () => resolve();
            tx.onerror = e => reject(e.target.error);
            
            tx.objectStore('albums').add(album);
            const songStore = tx.objectStore('songs');
            songs.forEach(song => songStore.add(song));
        });
    }

    function getAlbums() {
        return new Promise((resolve, reject) => {
            const tx = db.transaction('albums', 'readonly');
            const request = tx.objectStore('albums').getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = e => reject(e.target.error);
        });
    }

    function getSongsByAlbum(albumId) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction('songs', 'readonly');
            const index = tx.objectStore('songs').index('albumId');
            const request = index.getAll(albumId);
            request.onsuccess = () => {
                const songs = request.result.sort((a,b) => a.index - b.index);
                resolve(songs);
            }
            request.onerror = e => reject(e.target.error);
        });
    }

    function deleteAlbum(albumId) {
        return new Promise(async (resolve, reject) => {
            try {
                const songs = await getSongsByAlbum(albumId);
                const tx = db.transaction(['albums', 'songs'], 'readwrite');
                tx.oncomplete = () => resolve();
                tx.onerror = e => reject(e.target.error);

                tx.objectStore('albums').delete(albumId);
                songs.forEach(song => tx.objectStore('songs').delete(song.id));
            } catch (err) {
                reject(err);
            }
        });
    }

    function deleteSong(songId) {
        return new Promise((resolve, reject) => {
            const tx = db.transaction('songs', 'readwrite');
            tx.oncomplete = () => resolve();
            tx.onerror = e => reject(e.target.error);
            tx.objectStore('songs').delete(songId);
        });
    }

    // --- Audio Duration Helper ---
    function getAudioDuration(file) {
        return new Promise(resolve => {
            const url = URL.createObjectURL(file);
            const audio = new Audio(url);
            audio.onloadedmetadata = () => {
                resolve(audio.duration);
                URL.revokeObjectURL(url);
            };
            audio.onerror = () => {
                resolve(0);
                URL.revokeObjectURL(url);
            };
        });
    }

    // --- Upload Logic ---
    const uploadForm = document.getElementById('upload-form');
    const submitBtn = document.getElementById('upload-submit-btn');
    
    uploadForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        submitBtn.disabled = true;
        submitBtn.textContent = 'Processing...';

        const name = document.getElementById('upload-album-name').value;
        const artist = document.getElementById('upload-artist').value;
        const coverInput = document.getElementById('upload-cover');
        const audioInput = document.getElementById('upload-audio');

        let coverBlob = null;
        if (coverInput.files.length > 0) {
            coverBlob = coverInput.files[0];
        }

        const albumId = generateId();
        const album = { id: albumId, name, artist, coverBlob, createdAt: Date.now() };

        const songs = [];
        for (let i = 0; i < audioInput.files.length; i++) {
            const file = audioInput.files[i];
            const title = file.name.replace(/\.[^/.]+$/, ""); // remove extension
            const duration = await getAudioDuration(file);
            songs.push({
                id: generateId(),
                albumId,
                title,
                fileBlob: file,
                duration,
                index: i
            });
        }

        try {
            await saveAlbum(album, songs);
            uploadForm.reset();
            showToast('Album created successfully!', 'success');
            await loadAllAlbums();
            switchView('albums');
        } catch (err) {
            console.error(err);
            showToast('Failed to save album', 'error');
        } finally {
            submitBtn.disabled = false;
            submitBtn.textContent = 'Create Album';
        }
    });

    // --- UI Rendering ---
    async function loadAllAlbums() {
        albumsState = await getAlbums();
        albumsState.sort((a, b) => b.createdAt - a.createdAt); // newest first
        
        renderAlbumsGrid(albumsState.slice(0, 4), recentAlbumsContainer);
        renderAlbumsGrid(albumsState, albumsContainer);
    }

    function renderAlbumsGrid(albums, container) {
        container.innerHTML = '';
        if (albums.length === 0) {
            container.innerHTML = '<p class="text-muted" style="color:var(--text-muted)">No albums yet.</p>';
            return;
        }

        albums.forEach(album => {
            const card = document.createElement('div');
            card.className = 'album-card';
            
            let coverUrl = '';
            if (album.coverBlob) {
                coverUrl = URL.createObjectURL(album.coverBlob);
                activeObjectUrls.push(coverUrl);
            }

            card.innerHTML = `
                <div class="cover" style="${coverUrl ? `background-image: url('${coverUrl}')` : ''}"></div>
                <h4>${album.name}</h4>
                <p>${album.artist}</p>
            `;
            
            card.addEventListener('click', () => openAlbumDetail(album, coverUrl));
            container.appendChild(card);
        });
    }

    async function openAlbumDetail(album, coverUrl) {
        currentViewAlbumId = album.id;
        
        document.getElementById('detail-title').textContent = album.name;
        document.getElementById('detail-artist').textContent = album.artist;
        document.getElementById('detail-cover').style.backgroundImage = coverUrl ? `url('${coverUrl}')` : '';

        // Load songs
        const songs = await getSongsByAlbum(album.id);
        
        albumSongsContainer.innerHTML = '';
        songs.forEach((song, index) => {
            const el = document.createElement('div');
            el.className = 'song-item';
            if (album.id === currentAlbumMeta?.id && index === currentTrackIndex) {
                el.classList.add('playing');
            }
            el.innerHTML = `
                <div class="song-item-info">
                    <span class="song-index">${index + 1}</span>
                    <span class="song-title">${song.title}</span>
                </div>
                <div class="song-actions">
                    <span class="song-duration" style="color:var(--text-muted); font-size: 0.85rem">${formatTime(song.duration)}</span>
                    <button class="delete-song-btn"><i class="fa-solid fa-trash"></i></button>
                </div>
            `;
            
            const delBtn = el.querySelector('.delete-song-btn');
            delBtn.addEventListener('click', async (e) => {
                e.stopPropagation(); // prevent clicking from playing the song
                const isConfirmed = await showConfirm('<i class="fa-solid fa-triangle-exclamation" style="color:#ef4444"></i> Delete Song', `Are you sure you want to delete "${song.title}"?`);
                if(isConfirmed) {
                    try {
                        await deleteSong(song.id);
                        showToast('Song deleted successfully', 'success');
                        openAlbumDetail(album, coverUrl); // Reload song list
                    } catch(err) {
                        showToast('Could not delete song', 'error');
                    }
                }
            });

            el.addEventListener('click', () => {
                playTrack(songs, index, album);
                highlightCurrentPlayingUI();
            });
            albumSongsContainer.appendChild(el);
        });

        // Set up "Play Album" button
        const playBtn = document.getElementById('play-album-btn');
        const newPlayBtn = playBtn.cloneNode(true);
        playBtn.parentNode.replaceChild(newPlayBtn, playBtn);
        
        if (songs.length > 0) {
            newPlayBtn.addEventListener('click', () => {
                playTrack(songs, 0, album);
                highlightCurrentPlayingUI();
            });
        }
        
        // Set up "Delete Album" button
        const delAlbumBtn = document.getElementById('delete-album-btn');
        if (delAlbumBtn) {
            const newDelAlbumBtn = delAlbumBtn.cloneNode(true);
            delAlbumBtn.parentNode.replaceChild(newDelAlbumBtn, delAlbumBtn);
            
            newDelAlbumBtn.addEventListener('click', async () => {
                const isConfirmed = await showConfirm('<i class="fa-solid fa-triangle-exclamation" style="color:#ef4444"></i> Delete Album', `Are you sure you want to completely delete "${album.name}"?`);
                if(isConfirmed) {
                    try {
                        await deleteAlbum(album.id);
                        showToast('Album deleted successfully', 'success');
                        await loadAllAlbums();
                        switchView('albums');
                    } catch(err) {
                        showToast('Could not delete album', 'error');
                    }
                }
            });
        }

        switchView('album-detail');
        headerTitle.textContent = album.name;
    }

    function highlightCurrentPlayingUI() {
        if (currentViewAlbumId === currentAlbumMeta?.id) {
            const items = albumSongsContainer.querySelectorAll('.song-item');
            items.forEach((item, idx) => {
                if (idx === currentTrackIndex) item.classList.add('playing');
                else item.classList.remove('playing');
            });
        } else {
            const items = albumSongsContainer.querySelectorAll('.song-item');
            items.forEach((item) => item.classList.remove('playing'));
        }
    }

    // --- Player Logic ---
    let currentObjectUrl = null;
    let currentAlbumMeta = null;

    function playTrack(playlist, startIndex, albumMeta) {
        tracklist = playlist;
        currentTrackIndex = startIndex;
        currentAlbumMeta = albumMeta;
        loadTrackIntoPlayer();
    }

    function loadTrackIntoPlayer() {
        if (currentTrackIndex < 0 || currentTrackIndex >= tracklist.length) return;
        
        const song = tracklist[currentTrackIndex];
        
        // Cleanup old url
        if (currentObjectUrl) URL.revokeObjectURL(currentObjectUrl);
        currentObjectUrl = URL.createObjectURL(song.fileBlob);
        
        audioPlayer.src = currentObjectUrl;
        
        // Update UI
        document.getElementById('player-title').textContent = song.title;
        document.getElementById('player-artist').textContent = currentAlbumMeta.artist;
        
        let coverUrl = '';
        if (currentAlbumMeta.coverBlob) {
            coverUrl = URL.createObjectURL(currentAlbumMeta.coverBlob);
        }
        document.getElementById('player-art').style.backgroundImage = coverUrl ? `url('${coverUrl}')` : '';

        // Play
        audioPlayer.play();
        btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i>';
        
        highlightCurrentPlayingUI();
        setupMediaSession(song, currentAlbumMeta, coverUrl);
    }

    function togglePlay() {
        if (!audioPlayer.src) return;
        if (audioPlayer.paused) {
            audioPlayer.play();
            btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i>';
        } else {
            audioPlayer.pause();
            btnPlayPause.innerHTML = '<i class="fa-solid fa-play"></i>';
        }
    }

    function playNext() {
        if (tracklist.length === 0) return;
        if (currentTrackIndex < tracklist.length - 1) {
            currentTrackIndex++;
        } else {
            currentTrackIndex = 0; // Loop back to start
        }
        loadTrackIntoPlayer();
    }

    function playPrev() {
        if (currentTrackIndex > 0) {
            // If playing for > 3 seconds, just restart track instead of going to prev
            if (audioPlayer.currentTime > 3) {
                audioPlayer.currentTime = 0;
            } else {
                currentTrackIndex--;
                loadTrackIntoPlayer();
            }
        } else {
            audioPlayer.currentTime = 0;
        }
    }

    // Events
    btnPlayPause.addEventListener('click', togglePlay);
    btnNext.addEventListener('click', playNext);
    btnPrev.addEventListener('click', playPrev);
    
    audioPlayer.addEventListener('timeupdate', () => {
        const c = audioPlayer.currentTime;
        const d = audioPlayer.duration;
        timeCurrent.textContent = formatTime(c);
        if (!isNaN(d)) timeTotal.textContent = formatTime(d);
        
        if (!isNaN(d) && d > 0) {
            progressFill.style.width = `${(c / d) * 100}%`;
        }
    });

    audioPlayer.addEventListener('ended', playNext);

    progressBg.addEventListener('click', (e) => {
        if (!audioPlayer.duration) return;
        const rect = progressBg.getBoundingClientRect();
        const percent = (e.clientX - rect.left) / rect.width;
        audioPlayer.currentTime = percent * audioPlayer.duration;
    });

    // Volume Control Logic
    audioPlayer.volume = 1;
    if (volumeBg) {
        let isDraggingVolume = false;

        const updateVolume = (e) => {
            const rect = volumeBg.getBoundingClientRect();
            let percent = (e.clientX - rect.left) / rect.width;
            percent = Math.max(0, Math.min(1, percent));
            audioPlayer.volume = percent;
            volumeFill.style.width = `${percent * 100}%`;
            
            if (percent === 0) volumeIcon.className = 'fa-solid fa-volume-xmark';
            else if (percent < 0.5) volumeIcon.className = 'fa-solid fa-volume-low';
            else volumeIcon.className = 'fa-solid fa-volume-high';
        };

        volumeBg.addEventListener('mousedown', (e) => {
            isDraggingVolume = true;
            updateVolume(e);
        });
        
        document.addEventListener('mousemove', (e) => {
            if (isDraggingVolume) updateVolume(e);
        });

        document.addEventListener('mouseup', () => {
            isDraggingVolume = false;
        });
    }

    // Handle generic play/pause UI updates when controlled from lock screen
    audioPlayer.addEventListener('play', () => {
        btnPlayPause.innerHTML = '<i class="fa-solid fa-pause"></i>';
        document.getElementById('player-art').classList.add('playing');
    });
    audioPlayer.addEventListener('pause', () => {
        btnPlayPause.innerHTML = '<i class="fa-solid fa-play"></i>';
        document.getElementById('player-art').classList.remove('playing');
    });

    // --- MediaSession API (Background Play) ---
    function setupMediaSession(song, album, coverUrl) {
        if ('mediaSession' in navigator) {
            navigator.mediaSession.metadata = new MediaMetadata({
                title: song.title,
                artist: album.artist,
                album: album.name,
                artwork: coverUrl ? [
                    { src: coverUrl, sizes: '512x512', type: 'image/png' },
                    { src: coverUrl, sizes: '512x512', type: 'image/jpeg' }
                ] : []
            });

            navigator.mediaSession.setActionHandler('play', () => audioPlayer.play());
            navigator.mediaSession.setActionHandler('pause', () => audioPlayer.pause());
            navigator.mediaSession.setActionHandler('previoustrack', playPrev);
            navigator.mediaSession.setActionHandler('nexttrack', playNext);
        }
    }

    // Initialize UI on load
    await initDB();
    await loadAllAlbums();
    console.log("fezkong sound init complete. Albums loaded:", albumsState.length);
});
