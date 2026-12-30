(() => {
  const feed = document.getElementById('publication-feed');
  if (!feed) return;

  const api = window.Conecta && window.Conecta.api;
  const toast = message => window.Conecta && window.Conecta.toast(message);
  const composer = document.getElementById('publication-composer');
  const createEntry = document.getElementById('create-publication-entry');
  const openComposerButton = document.getElementById('open-publication-composer');
  const closeComposerButton = document.getElementById('close-publication-composer');
  const profileAvatar = document.getElementById('composer-profile-avatar');
  const photoPicker = document.getElementById('publication-photo-picker');
  const videoPicker = document.getElementById('publication-video-picker');
  const form = document.getElementById('publication-form');
  const descriptionInput = document.getElementById('publication-description');
  const titleInput = document.getElementById('publication-title');
  const editorLayout = document.getElementById('composer-editor-layout');
  const phoneMedia = document.getElementById('composer-phone-media');
  const phoneTitle = document.getElementById('composer-phone-title');
  const phoneDescription = document.getElementById('composer-phone-description');
  const mediaHeading = document.getElementById('composer-media-heading');
  const mediaCount = document.getElementById('composer-media-count');
  const mediaHelp = document.getElementById('composer-media-help');
  const addMediaButton = document.getElementById('composer-add-media');
  const titleCount = document.getElementById('publication-title-count');
  const descriptionCount = document.getElementById('publication-description-count');
  const descriptionField = document.getElementById('composer-description-field');
  const fileInput = document.getElementById('publication-files');
  const preview = document.getElementById('upload-preview');
  const dropzone = document.getElementById('composer-dropzone');
  const dropzoneTitle = document.getElementById('composer-dropzone-title');
  const dropzoneDescription = document.getElementById('composer-dropzone-description');
  const photoGuidelines = document.getElementById('composer-photo-guidelines');
  const videoGuidelines = document.getElementById('composer-video-guidelines');
  const publishButton = document.getElementById('publish-button');
  const progress = document.getElementById('upload-progress');
  const progressText = document.getElementById('upload-progress-text');
  const mediaFeedback = document.getElementById('composer-media-feedback');
  const loadSentinel = document.getElementById('feed-load-sentinel');
  const reportDialog = document.getElementById('report-dialog');
  const reportForm = document.getElementById('report-form');
  const reportReason = document.getElementById('report-reason');
  const reportDetail = document.getElementById('report-detail');
  const reportDetailLabel = document.getElementById('report-detail-label');
  let currentUser = null;
  let selectedFiles = [];
  let uploadedMedia = [];
  let cursor = 0;
  let reportTarget = null;
  let loading = false;
  const postsById = new Map();
  const postViewer = document.getElementById('publication-viewer');
  let viewerPostId = null;

  function ensureVideoSource(video) {
    if (!video || video.currentSrc || video.getAttribute('src')) return;
    const source = video.dataset.lazySrc;
    if (!source) return;
    video.src = source;
    video.removeAttribute('data-lazy-src');
    video.load();
  }

  function startFeedVideo(video) {
    if (!video || video.dataset.autoplayPending === 'true' || !video.paused) return;
    ensureVideoSource(video);
    if (!video.currentSrc && !video.getAttribute('src')) return;

    video.dataset.autoplayPending = 'true';
    const player = video.closest('.publication-video-player');
    const cleanup = () => {
      delete video.dataset.autoplayPending;
      video.removeEventListener('loadeddata', tryPlay);
      video.removeEventListener('canplay', tryPlay);
      video.removeEventListener('error', onError);
    };
    const onError = () => {
      cleanup();
      updateCustomVideoControls(video, player);
      console.warn('Não foi possível carregar o vídeo da publicação:', video.currentSrc || video.src);
    };
    const tryPlay = () => {
      if (video.readyState < 2) return;
      cleanup();
      video.play().catch(() => {
        // Se o navegador bloquear autoplay com som, tenta novamente sem áudio.
        if (!video.muted) {
          video.muted = true;
          updateCustomVideoControls(video, player);
          video.play().catch(error => console.warn('A reprodução automática foi bloqueada pelo navegador:', error));
        }
      });
    };

    video.addEventListener('loadeddata', tryPlay);
    video.addEventListener('canplay', tryPlay);
    video.addEventListener('error', onError);
    if (video.readyState >= 2) tryPlay();
  }

  const videoLoader = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          if (!entry.isIntersecting) return;
          const video = entry.target;
          videoLoader.unobserve(video);
          ensureVideoSource(video);
        });
      }, { rootMargin: '1000px 0px' })
    : null;

  let viewerVideoSession = null;
  let feedAudioPreference = false;
  let accountAudioPreferenceSaving = false;

  async function enableAccountAudioPreference() {
    if (feedAudioPreference || accountAudioPreferenceSaving || !currentUser) return;
    feedAudioPreference = true;
    accountAudioPreferenceSaving = true;
    try {
      const result = await api('/api/preferencias', {
        method: 'PUT',
        body: JSON.stringify({ videosComAudio: true })
      });
      feedAudioPreference = result.preferencias?.videosComAudio === true;
      window.dispatchEvent(new CustomEvent('conecta:preferences-change', {
        detail: result.preferencias || { videosComAudio: feedAudioPreference }
      }));
      if (!feedAudioPreference) throw new Error('A preferência de áudio não foi confirmada.');
    } catch (error) {
      feedAudioPreference = false;
      toast(error?.message || 'Não foi possível salvar a preferência de áudio na sua conta.');
      console.warn('Falha ao salvar a preferência de áudio:', error);
    } finally {
      accountAudioPreferenceSaving = false;
    }
  }

  const videoPlaybackObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        entries.forEach(entry => {
          const video = entry.target;
          if (postViewer?.open && !postViewer.contains(video)) {
            video.pause();
            return;
          }
          if (entry.isIntersecting && entry.intersectionRatio >= 0.65 && !postViewer?.open) {
            document.querySelectorAll('#publication-feed video').forEach(other => {
              if (other !== video) other.pause();
            });
            video.muted = !feedAudioPreference;
            ensureVideoSource(video);
            startFeedVideo(video);
          } else if (!entry.isIntersecting || entry.intersectionRatio < 0.25) {
            video.pause();
          }
        });
      }, { threshold: [0, 0.25, 0.65, 0.85] })
    : null;

  function updateCustomVideoControls(video, player) {
    if (!video || !player) return;
    const play = player.querySelector('[data-video-action="toggle"]');
    const icon = play?.querySelector('i');
    const sound = player.querySelector('[data-video-action="volume-panel"]');
    const soundIcon = sound?.querySelector('i');
    const seek = player.querySelector('[data-video-seek]');
    const time = player.querySelector('[data-video-time]');
    const duration = Number.isFinite(video.duration) ? video.duration : 0;
    const current = Number.isFinite(video.currentTime) ? video.currentTime : 0;
    const format = value => {
      const seconds = Math.max(0, Math.floor(value || 0));
      return Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
    };
    if (icon) icon.className = 'fa-solid ' + (video.paused || video.ended ? 'fa-play' : 'fa-pause');
    if (play) play.setAttribute('aria-label', video.paused || video.ended ? 'Reproduzir vídeo' : 'Pausar vídeo');
    const volume = video.muted ? 0 : video.volume;
    const volumeIcon = video.muted || volume === 0
      ? 'fa-volume-xmark'
      : volume < 0.34
        ? 'fa-volume-low'
        : volume < 0.67
          ? 'fa-volume-low'
          : 'fa-volume-high';
    if (soundIcon) soundIcon.className = 'fa-solid ' + volumeIcon;
    if (sound) sound.setAttribute('aria-label', 'Abrir controle de volume');
    const volumeSlider = player.querySelector('[data-video-volume]');
    if (volumeSlider) {
      volumeSlider.value = String(volume);
      volumeSlider.style.setProperty('--volume-level', (volume * 100) + '%');
    }
    const volumePopover = player.querySelector('.publication-video-volume-popover');
    const volumeButton = player.querySelector('[data-video-action="volume-panel"]');
    if (volumeButton) volumeButton.setAttribute('aria-expanded', String(Boolean(volumePopover && !volumePopover.hidden)));
    player.classList.toggle('is-muted', video.muted);
    player.classList.toggle('is-playing', !video.paused && !video.ended);
    if (seek) {
      seek.value = String(duration ? Math.round((current / duration) * 1000) : 0);
      seek.style.setProperty('--video-progress', (duration ? (current / duration) * 100 : 0) + '%');
    }
    if (time) time.textContent = format(current) + ' / ' + format(duration);
    const speed = player.querySelector('[data-video-speed]');
    if (speed && document.activeElement !== speed) speed.value = String(video.playbackRate || 1);
    const captions = player.querySelector('[data-video-action="captions"]');
    const hasCaptions = video.textTracks && Array.from(video.textTracks).length > 0;
    if (captions) {
      captions.disabled = !hasCaptions;
      captions.title = hasCaptions ? 'Ativar/desativar legendas' : 'Este vídeo não possui legendas';
      captions.setAttribute('aria-pressed', String(hasCaptions && Array.from(video.textTracks).some(track => track.mode === 'showing')));
    }
    const fullscreen = player.querySelector('[data-video-action="fullscreen"]');
    if (fullscreen) fullscreen.setAttribute('aria-label', document.fullscreenElement === player ? 'Sair da tela cheia' : 'Ativar tela cheia');
  }

  function handleCustomVideoControl(event, root) {
    const control = event.target.closest('[data-video-action], [data-video-speed], [data-video-seek], [data-video-volume]');
    if (!control || !root.contains(control)) return false;
    const player = control.closest('.publication-video-player');
    const video = player?.querySelector('video');
    if (!player || !video) return false;
    if (control.matches('[data-video-action="toggle"]')) {
      event.preventDefault();
      event.stopPropagation();
      if (video.paused) video.play().catch(() => {});
      else video.pause();
      return true;
    }
    if (control.matches('[data-video-action="volume-panel"]')) {
      event.preventDefault();
      event.stopPropagation();
      const popover = player.querySelector('.publication-video-volume-popover');
      if (popover) {
        const willOpen = popover.hidden;
        player.querySelectorAll('.publication-video-volume-popover').forEach(panel => { panel.hidden = true; });
        popover.hidden = !willOpen;
        updateCustomVideoControls(video, player);
      }
      return true;
    }
    if (control.matches('[data-video-volume]')) {
      const nextVolume = Math.max(0, Math.min(1, Number(control.value)));
      video.volume = nextVolume;
      video.muted = nextVolume === 0;
      if (nextVolume > 0) {
        // Remove também o estado muted inicial do elemento, para o áudio
        // voltar imediatamente após o usuário mover o controle.
        video.defaultMuted = false;
        video.removeAttribute('muted');
        video.muted = false;
        void enableAccountAudioPreference();
      }
      updateCustomVideoControls(video, player);
      updateCustomVideoControls(video, player);
      event.stopPropagation();
      return true;
    }
    if (control.matches('[data-video-action="captions"]')) {
      event.preventDefault();
      event.stopPropagation();
      const tracks = Array.from(video.textTracks || []);
      if (!tracks.length) return true;
      const show = !tracks.some(track => track.mode === 'showing');
      tracks.forEach(track => { track.mode = show ? 'showing' : 'disabled'; });
      updateCustomVideoControls(video, player);
      return true;
    }
    if (control.matches('[data-video-action="fullscreen"]')) {
      event.preventDefault();
      event.stopPropagation();
      if (document.fullscreenElement === player) {
        document.exitFullscreen?.().catch(() => {});
      } else if (player.requestFullscreen) {
        player.requestFullscreen().catch(() => {});
      } else if (video.webkitEnterFullscreen) {
        video.webkitEnterFullscreen();
      }
      return true;
    }
    if (control.matches('[data-video-speed]')) {
      video.playbackRate = Number(control.value) || 1;
      updateCustomVideoControls(video, player);
      event.stopPropagation();
      return true;
    }
    if (control.matches('[data-video-seek]')) {
      event.stopPropagation();
      if (Number.isFinite(video.duration) && video.duration > 0) {
        video.currentTime = (Number(control.value) / 1000) * video.duration;
        updateCustomVideoControls(video, player);
      }
      return true;
    }
    return false;
  }

  function attachCaptionTrack(video, url) {
    if (!video || !url || video.querySelector('track[data-auto-captions]')) return;
    const track = document.createElement('track');
    track.kind = 'captions';
    track.srclang = 'und';
    track.label = 'Legendas automáticas';
    track.src = url;
    track.dataset.autoCaptions = 'true';
    track.addEventListener('load', () => {
      track.track.mode = 'disabled';
      updateCustomVideoControls(video, video.closest('.publication-video-player'));
    }, { once: true });
    video.appendChild(track);
    video.textTracks?.addEventListener?.('addtrack', () => {
      updateCustomVideoControls(video, video.closest('.publication-video-player'));
    }, { once: true });
  }

  function pollVideoCaptions(video) {
    if (!video || video.dataset.captionPollStarted === 'true' || !video.dataset.mediaId) return;
    video.dataset.captionPollStarted = 'true';
    const mediaId = encodeURIComponent(video.dataset.mediaId);
    let attempts = 0;
    const check = async () => {
      attempts += 1;
      try {
        const result = await api('/api/publicacoes/midia/' + mediaId + '/legendas-status');
        video.dataset.captionStatus = result.status || 'erro';
        if (result.status === 'pronta' && result.url) {
          attachCaptionTrack(video, result.url);
          updateCustomVideoControls(video, video.closest('.publication-video-player'));
          return;
        }
        if (['sem_fala', 'erro'].includes(result.status)) return;
      } catch (error) {
        if (attempts >= 30) console.warn('Não foi possível consultar o status das legendas:', error);
      }
      if (attempts < 30) window.setTimeout(check, 4000);
    };
    if (video.dataset.captionStatus === 'pronta' && video.dataset.captionsUrl) {
      attachCaptionTrack(video, video.dataset.captionsUrl);
    } else if (['pendente', 'processando', 'nao_solicitada'].includes(video.dataset.captionStatus)) {
      window.setTimeout(check, 2500);
    }
  }

  function observeLazyVideos(root) {
    const videos = root.querySelectorAll('video[data-lazy-src]');
    videos.forEach(video => {
      if (videoLoader) videoLoader.observe(video);
      else {
        video.src = video.dataset.lazySrc;
        video.removeAttribute('data-lazy-src');
      }
    });
    root.querySelectorAll('.publication-video-player video').forEach(video => {
      pollVideoCaptions(video);
      if (video.dataset.controlsBound === 'true') return;
      video.dataset.controlsBound = 'true';
      const player = video.closest('.publication-video-player');
      const update = () => updateCustomVideoControls(video, player);
      ['loadedmetadata', 'timeupdate', 'durationchange', 'play', 'pause', 'ratechange', 'ended', 'seeking'].forEach(type => video.addEventListener(type, update));
      video.addEventListener('volumechange', update);
      update();
    });
    if (videoPlaybackObserver) {
      root.querySelectorAll('video').forEach(video => videoPlaybackObserver.observe(video));
    }
  }

  function pauseFeedVideos() {
    document.querySelectorAll('#publication-feed video').forEach(video => video.pause());
  }

  function captureFeedVideo(postId, media, preferredVideo) {
    const card = feed.querySelector('[data-post-id="' + CSS.escape(String(postId)) + '"]');
    if (!card) return null;
    const videos = [...card.querySelectorAll('video')];
    const active = (preferredVideo && card.contains(preferredVideo) ? preferredVideo : null) || videos.find(video => !video.paused) || videos.find(video => video.readyState > 0);
    if (!active) return null;
    const slide = active.closest('[data-media-slide]');
    const index = Number(slide?.dataset.mediaSlide || 0);
    const item = media[index];
    return {
      index,
      currentTime: Number.isFinite(active.currentTime) ? active.currentTime : 0,
      wasPlaying: !active.paused && !active.ended,
      muted: active.muted,
      playbackRate: active.playbackRate,
      url: item?.url || active.currentSrc || active.src
    };
  }

  function transferPlaybackToViewer() {
    if (!viewerVideoSession || !postViewer?.open) return;
    const video = postViewer.querySelector('video[data-media-index="' + viewerVideoSession.index + '"]');
    if (!video) return;
    video.muted = viewerVideoSession.muted;
    video.playbackRate = viewerVideoSession.playbackRate;
    const seekAndPlay = () => {
      try { video.currentTime = viewerVideoSession.currentTime; } catch {}
      if (viewerVideoSession.wasPlaying) video.play().catch(() => {});
    };
    if (video.readyState >= 1) seekAndPlay();
    else video.addEventListener('loadedmetadata', seekAndPlay, { once: true });
  }

  function restoreFeedPlayback() {
    if (!viewerVideoSession) return;
    const session = viewerVideoSession;
    const card = feed.querySelector('[data-post-id="' + CSS.escape(String(viewerPostId || '')) + '"]');
    const video = card?.querySelector('video[data-media-index="' + session.index + '"]');
    if (video) {
      try { video.currentTime = session.currentTime; } catch {}
      video.muted = session.muted;
      video.playbackRate = session.playbackRate;
      if (session.wasPlaying) video.play().catch(() => {});
    }
    viewerVideoSession = null;
  }

  const escapeHTML = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
  function hashtagDestination(tag) {
    const normalized = String(tag || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('pt-BR');
    const term = encodeURIComponent(tag);
    if (/^(vaga|vagas|emprego|empregos|oportunidade|oportunidades)$/.test(normalized)) {
      return '/pages/vagas.html?busca=' + term;
    }
    if (/^(publicacao|publicacoes|post|posts|feed)$/.test(normalized)) {
      return '/pages/publicacoes.html?q=' + term;
    }
    if (/^(empresa|empresas)$/.test(normalized)) {
      return '/pages/pesquisar.html?q=' + term + '&tipo=empresas';
    }
    if (/^(pessoa|pessoas|profissional|profissionais|candidato|candidatos)$/.test(normalized)) {
      return '/pages/pesquisar.html?q=' + term + '&tipo=pessoas';
    }
    return '/pages/pesquisar.html?q=' + term + '&tipo=todos';
  };

  function formatPublicationText(value) {
    const source = String(value || '');
    const tokenPattern = /(https?:\/\/[^\s]+|#[\p{L}\p{N}_]{2,})/giu;
    let output = '';
    let lastIndex = 0;
    for (const match of source.matchAll(tokenPattern)) {
      const start = match.index;
      const token = match[0];
      output += escapeHTML(source.slice(lastIndex, start));
      if (/^https?:\/\//i.test(token)) {
        const cleanUrl = token.replace(/[.,!?;:)]*$/, '');
        const trailing = token.slice(cleanUrl.length);
        let safeUrl = '';
        try {
          const parsed = new URL(cleanUrl);
          if (parsed.protocol === 'http:' || parsed.protocol === 'https:') safeUrl = parsed.href;
        } catch {}
        output += safeUrl
          ? '<a class="publication-rich-link" href="' + escapeHTML(safeUrl) + '" target="_blank" rel="noopener noreferrer">' + escapeHTML(cleanUrl) + '</a>' + escapeHTML(trailing)
          : escapeHTML(token);
      } else {
        const tag = token.slice(1);
        output += '<a class="publication-hashtag" href="' + escapeHTML(hashtagDestination(tag)) + '" aria-label="Pesquisar ' + escapeHTML(tag) + '">#' + escapeHTML(tag) + '</a>';
      }
      lastIndex = start + token.length;
    }
    output += escapeHTML(source.slice(lastIndex));
    return output.replace(/\r?\n/g, '<br>');
  }

  const initials = name => String(name || 'CT').trim().split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase();
  const formatDate = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium', timeStyle: 'short' }).format(date);
  };
  const formatCommentDate = value => {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: '2-digit' }).format(date);
  };
  const formatBytes = bytes => bytes >= 1024 * 1024
    ? (bytes / (1024 * 1024)).toFixed(1).replace('.', ',') + ' MB'
    : Math.ceil(bytes / 1024) + ' KB';

  let sidebarProfilePromise = Promise.resolve();

  function waitForProfileImages(root, timeoutMs = 3500) {
    if (!root) return Promise.resolve();
    const images = Array.from(root.querySelectorAll('img')).filter(img =>
      img.getAttribute('src') && !img.complete
    );
    if (!images.length) return Promise.resolve();
    return Promise.race([
      Promise.all(images.map(img => new Promise(resolve => {
        if (img.complete) return resolve();
        img.addEventListener('load', resolve, { once: true });
        img.addEventListener('error', resolve, { once: true });
      }))),
      new Promise(resolve => window.setTimeout(resolve, timeoutMs))
    ]);
  }

  async function loadSidebarProfile() {
    const sidebar = document.getElementById('feed-profile-sidebar');
    const card = document.getElementById('feed-profile-card');
    if (!sidebar || !card || !currentUser) return;

    const name = currentUser.nomeEmpresa || currentUser.nomeFantasia || currentUser.nome || 'Meu perfil';
    const city = [currentUser.cidade, currentUser.estado].filter(Boolean).join(', ');
    let profile = {};
    let profileUrl = currentUser.tipo === 'empresa'
      ? '/pages/empresa-perfil.html?id=' + encodeURIComponent(currentUser.id)
      : '/pages/candidato-perfil.html?id=' + encodeURIComponent(currentUser.id);

    try {
      if (currentUser.tipo === 'empresa') {
        const result = await api('/api/empresas/' + encodeURIComponent(currentUser.id));
        profile = result.empresa || {};
      } else {
        const result = await api('/api/candidatos/' + encodeURIComponent(currentUser.id) + '/publico');
        profile = result.perfil || {};
      }
    } catch (error) {
      console.warn('Não foi possível carregar os detalhes do perfil lateral:', error);
    }

    const photo = profile.foto_perfil || currentUser.fotoPerfil || '';
    const banner = profile.banner_perfil || profile.bannerPerfil || '';
    const location = profile.cidade || city;
    const safeName = escapeHTML(name);
    const avatar = photo
      ? '<img src="' + escapeHTML(photo) + '" alt="Foto do perfil de ' + safeName + '" loading="eager">'
      : '<span>' + escapeHTML(initials(name)) + '</span>';
    const cover = banner
      ? '<img src="' + escapeHTML(banner) + '" alt="" loading="eager">'
      : '<span class="feed-profile-cover-pattern" aria-hidden="true"></span>';

    card.innerHTML = '<a class="feed-profile-cover" href="' + profileUrl + '" aria-label="Abrir perfil">' + cover + '</a>' +
      '<a class="feed-profile-avatar" href="' + profileUrl + '" aria-label="Abrir perfil">' + avatar + '</a>' +
      '<div class="feed-profile-copy"><a class="feed-profile-name" href="' + profileUrl + '">' + safeName + '</a>' +
      (location ? '<span class="feed-profile-location"><i class="fa-solid fa-location-dot" aria-hidden="true"></i> ' + escapeHTML(location) + '</span>' : '') +
      '<a class="feed-profile-view" href="' + profileUrl + '">Ver meu perfil <i class="fa-solid fa-arrow-up-right-from-square" aria-hidden="true"></i></a></div>' +
      '<div class="feed-profile-stats"><span><i class="fa-solid fa-user-group" aria-hidden="true"></i> Perfil profissional</span></div>';

    const edit = document.getElementById('feed-profile-edit');
    if (edit) edit.href = currentUser.tipo === 'empresa'
      ? '/pages/empresa.html'
      : '/pages/candidato.html';

    // Só revela o cartão lateral depois que a foto e o banner terminarem
    // de carregar (ou após o limite de espera, caso uma imagem falhe).
    await waitForProfileImages(card);
    sidebar.hidden = false;
  }

  async function loadUser() {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
      const result = await api('/api/me', { signal: controller.signal });
      currentUser = result.usuario || null;
    } finally {
      clearTimeout(timeout);
    }
    if (currentUser) {
      // A preferência de áudio não bloqueia o carregamento do feed.
      // Ela é recuperada em paralelo enquanto as publicações são consultadas.
      api('/api/preferencias')
        .then(prefs => {
          feedAudioPreference = prefs.preferencias?.videosComAudio === true;
        })
        .catch(() => { feedAudioPreference = false; });
      createEntry.hidden = false;
      composer.hidden = true;
      const accountName = currentUser.nomeEmpresa || currentUser.nome || currentUser.nome_empresa || 'Minha conta';
      document.getElementById('composer-account').textContent = accountName;
      const avatarUrl = currentUser.fotoPerfil || currentUser.foto_perfil || currentUser.foto || currentUser.avatar || '';
      profileAvatar.innerHTML = avatarUrl ? '<img src="' + escapeHTML(avatarUrl) + '" alt="">' : '<span>' + escapeHTML(initials(accountName)) + '</span>';
      sidebarProfilePromise = loadSidebarProfile();
      void api('/api/publicacoes/moderacao/acesso').then(moderation => {
        if (!moderation.autorizado) return;
        const shortcut = document.createElement('a');
        shortcut.className = 'moderation-shortcut';
        shortcut.href = '/pages/moderacao-publicacoes.html';
        shortcut.textContent = 'Analisar denúncias';
        document.querySelector('.publicacoes-heading').appendChild(shortcut);
      }).catch(() => {});
    } else {
      createEntry.hidden = true;
      composer.hidden = true;
    }
  }

  function renderMedia(media, prioritizeFirstPost) {
    if (!media.length) return '';
    const slides = media.map((item, index) => {
      const prioritize = prioritizeFirstPost && index === 0;
      if (item.tipo === 'video') {
        return '<div class="publication-media-slide" data-media-slide="' + index + '"><div class="publication-video-player">' +
          '<video playsinline muted preload="metadata" data-media-index="' + index + '" data-media-id="' + escapeHTML(item.id) + '" data-caption-status="' + escapeHTML(item.legendasStatus || 'nao_solicitada') + '" ' +
          (item.legendasUrl ? 'data-captions-url="' + escapeHTML(item.legendasUrl) + '" ' : '') +
          (prioritize ? 'fetchpriority="high" ' : '') +
          'data-lazy-src="' + escapeHTML(item.url) + '" aria-label="Vídeo publicado">' +
          (item.legendasStatus === 'pronta' && item.legendasUrl ? '<track data-auto-captions="true" kind="captions" srclang="und" label="Legendas automáticas" src="' + escapeHTML(item.legendasUrl) + '">' : '') +
          '</video>' +
          '<div class="publication-video-controls" aria-label="Controles do vídeo">' +
            '<button type="button" class="publication-video-play" data-video-action="toggle" aria-label="Reproduzir vídeo"><i class="fa-solid fa-play" aria-hidden="true"></i></button>' +
            '<span class="publication-video-time" data-video-time>0:00 / 0:00</span>' +
            '<input class="publication-video-progress" data-video-seek type="range" min="0" max="1000" value="0" step="1" aria-label="Progresso do vídeo">' +
            '<label class="publication-video-speed-label"><select data-video-speed aria-label="Velocidade de reprodução"><option value="0.5">0,5x</option><option value="1" selected>1x</option><option value="1.25">1,25x</option><option value="1.5">1,5x</option><option value="2">2x</option></select></label>' +
            '<button type="button" class="publication-video-caption" data-video-action="captions" aria-label="Legendas" aria-pressed="false" disabled>CC</button>' +
            '<div class="publication-video-volume">' +
              '<button type="button" class="publication-video-sound" data-video-action="volume-panel" aria-label="Abrir controle de volume" aria-expanded="false"><i class="fa-solid fa-volume-xmark" aria-hidden="true"></i></button>' +
              '<div class="publication-video-volume-popover" hidden><input type="range" min="0" max="1" step="0.01" value="0" data-video-volume aria-label="Volume do vídeo"></div>' +
            '</div>' +
            '<button type="button" class="publication-video-fullscreen" data-video-action="fullscreen" aria-label="Ativar tela cheia"><i class="fa-solid fa-expand" aria-hidden="true"></i></button>' +
          '</div></div></div>';
      }
      return '<div class="publication-media-slide" data-media-slide="' + index + '"><img loading="' + (prioritize ? 'eager' : 'lazy') + '" ' +
        (prioritize ? 'fetchpriority="high" ' : '') +
        'src="' + escapeHTML(item.url) + '" alt="Foto ' + (index + 1) + ' da publicação"></div>';
    }).join('');
    const controls = media.length > 1
      ? '<button type="button" class="publication-carousel-arrow previous" data-carousel-step="-1" aria-label="Foto anterior" disabled><i class="fa-solid fa-chevron-left" aria-hidden="true"></i></button>' +
        '<button type="button" class="publication-carousel-arrow next" data-carousel-step="1" aria-label="Próxima foto"><i class="fa-solid fa-chevron-right" aria-hidden="true"></i></button>' +
        '<div class="publication-carousel-counter" aria-live="polite">1/' + media.length + '</div>' +
        '<div class="publication-carousel-dots" aria-label="Selecionar foto">' + media.map((item,index) =>
          '<button type="button" class="publication-carousel-dot' + (index === 0 ? ' is-active' : '') + '" data-carousel-go="' + index + '" aria-label="Ir para foto ' + (index + 1) + '" aria-current="' + (index === 0 ? 'true' : 'false') + '"></button>'
        ).join('') + '</div>'
      : '';
    return '<div class="publication-media' + (media.length === 1 ? ' single' : ' is-carousel') + '" data-publication-carousel data-media-count="' + media.length + '">' +
      '<div class="publication-media-viewport"><div class="publication-media-track">' + slides + '</div></div>' + controls + '</div>';
  }

  function renderCommentItem(comment, nested) {
    const avatar = comment.autor && comment.autor.foto ? '<img src="' + escapeHTML(comment.autor.foto) + '" alt="">' : '<span>' + escapeHTML(initials(comment.autor && comment.autor.nome || 'Usuário')) + '</span>';
    const text = comment.removido ? 'Este comentário foi removido.' : escapeHTML(comment.comentario || '');
    const actions = comment.removido ? '' : '<div class="publication-comment-actions">' + (!comment.podeEditar ? '<button type="button" data-action="comment-reply" data-comment-id="' + comment.id + '">Responder</button>' : '') + (comment.podeEditar ? '<button type="button" data-action="comment-edit" data-comment-id="' + comment.id + '">Editar</button>' : '') + (comment.podeExcluir ? '<button type="button" data-action="comment-delete" data-comment-id="' + comment.id + '">Excluir</button>' : '') + '</div>';
    return '<article class="publication-comment' + (nested ? ' is-reply' : '') + '" data-comment-id="' + comment.id + '"><div class="publication-comment-avatar">' + avatar + '</div><div class="publication-comment-content"><div class="publication-comment-bubble"><strong>' + escapeHTML(comment.autor && comment.autor.nome || 'Usuário') + '</strong><p>' + text + '</p><small>' + escapeHTML(formatCommentDate(comment.criadoEm)) + '</small></div>' + actions + '</div></article>';
  }
  function renderCommentsList(panel, comments) {
    const list = panel.querySelector('[data-comments-list]');
    // Filtra registros removidos mesmo se uma versão antiga da API ainda os retornar.
    const visibleComments = comments.filter(item => !item.removido);
    const roots = visibleComments.filter(item => !item.comentarioPaiId);
    const replies = new Map();
    visibleComments.filter(item => item.comentarioPaiId).forEach(item => { const key = String(item.comentarioPaiId); if (!replies.has(key)) replies.set(key, []); replies.get(key).push(item); });
    list.innerHTML = roots.map(item => renderCommentItem(item, false) + (replies.get(String(item.id)) || []).map(reply => renderCommentItem(reply, true)).join('')).join('') || '<p class="publication-comments-empty">Ainda não há comentários. Seja a primeira pessoa a comentar.</p>';
  }
  async function loadPostComments(card, force) {
    const panel = card.querySelector('[data-comments-panel]');
    if (!panel || (panel.dataset.loaded === 'true' && !force)) return;
    const list = panel.querySelector('[data-comments-list]'); list.innerHTML = '<p class="publication-comments-loading">Carregando comentários...</p>';
    try { const result = await api('/api/publicacoes/' + encodeURIComponent(card.dataset.postId) + '/comentarios'); renderCommentsList(panel, result.comentarios || []); panel.dataset.loaded = 'true'; }
    catch (error) { list.innerHTML = '<p class="publication-comments-error">' + escapeHTML(error.message || 'Não foi possível carregar os comentários.') + '</p>'; }
  }
  function renderReactions(post) {
    const total = (post.reacoes || []).reduce((sum, item) => sum + Number(item.total || 0), 0);
    const liked = Boolean(post.minhaCurtida);
    return '<div class="publication-actions">' +
      '<div class="reaction-control">' +
        '<button type="button" class="like-toggle-button' + (liked ? ' liked' : '') + '" data-action="like" data-efeito="icone-curtir" data-id="' + post.id + '" aria-pressed="' + liked + '" aria-label="' + (liked ? 'Remover curtida' : 'Curtir publicação') + '">' +
          '<svg class="like-icon" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>' +
          '<strong data-reaction-total>' + total.toLocaleString('pt-BR') + '</strong>' +
        '</button>' +
        '<button type="button" class="publication-comment-toggle" data-action="comments" data-id="' + post.id + '" aria-label="Comentários" title="Comentários" aria-expanded="false"><i class="fa-regular fa-comment" aria-hidden="true"></i><strong data-comment-total>' + Number(post.totalComentarios || 0).toLocaleString('pt-BR') + '</strong></button>' +
      '</div>' +
      '<button type="button" class="publication-save-toggle' + (post.minhaSalva ? ' is-saved' : '') + '" data-action="save-post" data-id="' + post.id + '" aria-label="' + (post.minhaSalva ? 'Remover dos salvos' : 'Salvar publicação') + '" title="' + (post.minhaSalva ? 'Remover dos salvos' : 'Salvar publicação') + '" aria-pressed="' + Boolean(post.minhaSalva) + '"><i class="fa-' + (post.minhaSalva ? 'solid' : 'regular') + ' fa-bookmark" aria-hidden="true"></i></button>' +
      (post.minha ? '<button type="button" class="report-button" data-action="delete" data-id="' + post.id + '">Excluir</button>' : '') +
      '</div>' +
      '<section class="publication-comments-panel" data-comments-panel hidden><div class="publication-comments-list" data-comments-list></div><form class="publication-comment-form" data-comment-form><textarea name="comentario" maxlength="2000" rows="2" placeholder="Escreva um comentário..." required></textarea><button type="submit" aria-label="Enviar comentário"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></button></form></section>';
  }

  function renderPost(post, postIndex) {
    const longDescription = (post.descricao || '').length > 260;
    const description = post.descricao
      ? '<div class="publication-description' + (longDescription ? ' is-collapsed' : '') + '" data-description>' + formatPublicationText(post.descricao) + '</div>' +
        (longDescription ? '<button type="button" class="description-toggle" data-action="expand">Ver mais...</button>' : '')
      : '';
    const avatar = post.autor.foto
      ? '<img src="' + escapeHTML(post.autor.foto) + '" alt="">'
      : escapeHTML(initials(post.autor.nome));
    const authorDetail = post.autor.tipo === 'empresa'
      ? '<span data-followers-count>' + Number(post.autor.totalSeguidores || 0).toLocaleString('pt-BR') + '</span> seguidores'
      : escapeHTML(post.autor.tituloProfissional || 'Título profissional não informado');
    const authorProfileUrl = post.autor.tipo === 'empresa'
      ? '/pages/empresa-perfil.html?id=' + encodeURIComponent(post.autor.id)
      : '/pages/candidato-perfil.html?id=' + encodeURIComponent(post.autor.id);
    const authorName = escapeHTML(post.autor.nome);
    return '<article class="publication-card" data-post-id="' + post.id + '">' +
      '<header class="publication-card-header"><a class="publication-avatar publication-author-link" href="' + escapeHTML(authorProfileUrl) + '" aria-label="Ver perfil de ' + authorName + '">' + avatar + '</a>' +
      '<div class="publication-author"><a class="publication-author-name-link" href="' + escapeHTML(authorProfileUrl) + '">' + authorName + '</a><small>' + authorDetail + ' · ' + escapeHTML(formatDate(post.criadaEm)) + '</small></div>' +
      (currentUser && currentUser.tipo === 'candidato' && post.autor.tipo === 'empresa' && !post.minha
        ? '<button type="button" class="follow-company-button' + (post.autor.seguindo ? ' is-following' : '') + '" data-action="follow-company" data-id="' + post.autor.id + '" aria-pressed="' + Boolean(post.autor.seguindo) + '">' + (post.autor.seguindo ? 'Seguindo' : 'Seguir') + '</button>'
        : '') +
      '</header>' + description + renderMedia(post.midias || [], postIndex === 0) +
      '<footer class="publication-card-footer">' + renderReactions(post) + '</footer></article>';
  }

  function updateLikeUI(card, liked, total) {
    const button = card.querySelector('[data-action="like"]');
    const totalElement = card.querySelector('[data-reaction-total]');
    if (!button || !totalElement) return;
    button.classList.toggle('liked', liked);
    button.setAttribute('aria-pressed', String(liked));
    button.setAttribute('aria-label', liked ? 'Remover curtida' : 'Curtir publicação');
    totalElement.textContent = Math.max(0, total).toLocaleString('pt-BR');
  }

  function renderFeedSkeleton() {
    return Array.from({ length: 3 }, (_, index) => `
      <article class="publication-skeleton" aria-hidden="true">
        <div class="skeleton-header">
          <div class="skeleton-avatar skeleton-pulse"></div>
          <div class="skeleton-author">
            <div class="skeleton-line skeleton-line-wide skeleton-pulse"></div>
            <div class="skeleton-line skeleton-line-short skeleton-pulse"></div>
          </div>
        </div>
        <div class="skeleton-description">
          <div class="skeleton-line skeleton-pulse" style="width:96%"></div>
          <div class="skeleton-line skeleton-pulse"></div>
          <div class="skeleton-line skeleton-pulse"></div>
        </div>
        ${index !== 1 ? '<div class="skeleton-media skeleton-pulse"></div>' : ''}
        <div class="skeleton-actions">
          <div class="skeleton-action skeleton-pulse"></div>
          <div class="skeleton-action skeleton-pulse"></div>
          <div class="skeleton-action skeleton-pulse"></div>
        </div>
      </article>
    `).join('');
  }

  let feedSkeletonTimer = null;
  const feedShell = document.getElementById('publication-feed-shell');
  const feedLoadingOverlay = document.getElementById('publication-feed-loading-overlay');

  function setFeedSkeletonVisible(visible) {
    if (!feedShell || !feedLoadingOverlay) return;
    feedShell.classList.toggle('is-loading', Boolean(visible));
    feedLoadingOverlay.hidden = !visible;
  }

  const publicationSearchTerm = new URLSearchParams(window.location.search).get('q') || '';
  function getPublicationCacheKey() {
    return 'conecta-publication-feed-v1:' +
      String(currentUser?.id || 'guest') + ':' + publicationSearchTerm.trim().toLowerCase();
  }
  const publicationCacheTtl = 24 * 60 * 60 * 1000;

  function readPublicationCache() {
    try {
      const cached = JSON.parse(sessionStorage.getItem(getPublicationCacheKey()) || 'null');
      if (!cached || !Array.isArray(cached.publicacoes) ||
          Date.now() - Number(cached.savedAt || 0) > publicationCacheTtl) return null;
      return cached;
    } catch {
      return null;
    }
  }

  function writePublicationCache(result) {
    try {
      sessionStorage.setItem(getPublicationCacheKey(), JSON.stringify({
        publicacoes: result.publicacoes || [],
        proximoCursor: result.proximoCursor ?? null,
        savedAt: Date.now()
      }));
    } catch {}
  }

  function displayPostsResult(result, reset) {
    const posts = Array.isArray(result.publicacoes) ? result.publicacoes : [];
    if (reset) {
      feed.innerHTML = '';
      postsById.clear();
    }
    if (!posts.length && reset) {
      feed.innerHTML = '<div class="feed-empty">Ainda não há publicações. Volte em breve para conferir as novidades.</div>';
    } else if (posts.length) {
      posts.forEach(post => postsById.set(String(post.id), post));
      feed.insertAdjacentHTML('beforeend', posts.map((post, index) => renderPost(post, index)).join(''));
      observeLazyVideos(feed);
    }
    cursor = result.proximoCursor ?? null;
    feed.setAttribute('aria-busy', 'false');
    const countLabel = document.getElementById('feed-count-label');
    if (countLabel) countLabel.textContent = posts.length
      ? (publicationSearchTerm ? 'Resultados para #' + publicationSearchTerm.replace(/^#/, '') : 'Novidades de candidatos e empresas')
      : (publicationSearchTerm ? 'Nenhuma publicação encontrada para essa hashtag' : 'Publicações da comunidade');
  }

  async function loadPosts(reset) {
    if (loading) return;
    loading = true;
    let hasCachedContent = false;
    if (reset) {
      cursor = 0;
      const cached = readPublicationCache();
      if (cached) {
        displayPostsResult(cached, true);
        hasCachedContent = true;
      } else {
        feed.setAttribute('aria-busy', 'true');
        feed.innerHTML = '';
        setFeedSkeletonVisible(false);
        feedSkeletonTimer = window.setTimeout(() => {
          if (loading && !hasCachedContent) setFeedSkeletonVisible(true);
        }, 1000);
      }
    }
    try {
      const params = new URLSearchParams({ limit: '10', cursor: String(reset ? 0 : (cursor || 0)) });
      if (publicationSearchTerm.trim()) params.set('q', publicationSearchTerm.trim().slice(0, 100));
      const result = await api('/api/publicacoes?' + params.toString());
      if (feedSkeletonTimer) {
        clearTimeout(feedSkeletonTimer);
        feedSkeletonTimer = null;
      }
      if (reset) writePublicationCache(result);
      displayPostsResult(result, reset);
      if (reset) {
        // Mantém o esqueleto sobre o feed até as fotos dos autores e o
        // cartão lateral (foto + banner) estarem prontos.
        await Promise.all([
          waitForProfileImages(feed),
          sidebarProfilePromise
        ]);
        await waitForProfileImages(feed);
        setFeedSkeletonVisible(false);
      }
    } catch (error) {
      if (reset && !hasCachedContent) {
        feed.setAttribute('aria-busy', 'false');
        feed.innerHTML = '<div class="feed-empty">Não foi possível carregar as publicações. Atualize a página para tentar novamente.</div>';
        setFeedSkeletonVisible(false);
      }
      if (!hasCachedContent) toast(error.message);
    } finally {
      if (feedSkeletonTimer) {
        clearTimeout(feedSkeletonTimer);
        feedSkeletonTimer = null;
      }
      if (reset && hasCachedContent) setFeedSkeletonVisible(false);
      loading = false;
    }
  }


  async function compressImage(file) {
    if (!window.createImageBitmap) return file;
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { return file; }
    const scale = Math.min(1, 2560 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext('2d', { alpha: true });
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const toBlob = quality => new Promise(resolve => canvas.toBlob(resolve, 'image/webp', quality));
    let blob = await toBlob(0.88);
    if (!blob) return file;
    if (blob.size > 20 * 1024 * 1024) blob = await toBlob(0.78);
    if (!blob || blob.size > 20 * 1024 * 1024) return file;
    if (blob.size >= file.size) return file;
    const name = file.name.replace(/\.[^.]+$/, '') + '.webp';
    return new File([blob], name, { type: 'image/webp', lastModified: Date.now() });
  }

  async function compressVideo(file) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) return file;
    const url = URL.createObjectURL(file);
    const video = document.createElement('video');
    let stream = null;
    let audioContext = null;
    let frameHandle = 0;
    video.preload = 'auto';
    video.playsInline = true;
    video.src = url;
    try {
      await new Promise((resolve, reject) => {
        video.onloadedmetadata = resolve;
        video.onerror = () => reject(new Error('Não foi possível preparar o vídeo.'));
      });
      const scale = Math.min(1, 1920 / video.videoWidth, 1080 / video.videoHeight);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
      canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
      const context = canvas.getContext('2d');
      const videoStream = canvas.captureStream(30);
      let audioTracks = [];
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (AudioContextClass) {
        audioContext = new AudioContextClass();
        const source = audioContext.createMediaElementSource(video);
        const destination = audioContext.createMediaStreamDestination();
        source.connect(destination);
        await audioContext.resume();
        audioTracks = destination.stream.getAudioTracks();
      } else if (typeof video.captureStream === 'function') {
        video.muted = true;
        audioTracks = video.captureStream().getAudioTracks();
      }
      stream = new MediaStream([...videoStream.getVideoTracks(), ...audioTracks]);
      const drawFrame = () => {
        if (video.readyState >= 2) context.drawImage(video, 0, 0, canvas.width, canvas.height);
        if (!video.ended) frameHandle = requestAnimationFrame(drawFrame);
      };
      drawFrame();

      const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
        .find(type => MediaRecorder.isTypeSupported(type));
      if (!mimeType) return file;
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 2200000,
        audioBitsPerSecond: 128000
      });
      const chunks = [];
      const finished = new Promise((resolve, reject) => {
        recorder.ondataavailable = event => { if (event.data && event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error('Não foi possível comprimir o vídeo neste navegador.'));
        recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
      });
      const playbackEnded = new Promise((resolve, reject) => {
        video.onended = resolve;
        video.onerror = () => reject(new Error('Falha durante a leitura do vídeo.'));
      });
      recorder.start(1000);
      await video.play();
      await playbackEnded;
      if (recorder.state !== 'inactive') recorder.stop();
      const blob = await finished;
      if (!blob.size || blob.size >= file.size) return file;
      return new File([blob], file.name.replace(/\.[^.]+$/, '') + '.webm', {
        type: 'video/webm',
        lastModified: Date.now()
      });
    } catch {
      return file;
    } finally {
      if (frameHandle) cancelAnimationFrame(frameHandle);
      if (stream) stream.getTracks().forEach(track => track.stop());
      if (audioContext) {
        try { await audioContext.close(); } catch {}
      }
      URL.revokeObjectURL(url);
      video.removeAttribute('src');
      video.load();
    }
  }

  function discardStagedMedia() {
    const staged = uploadedMedia.splice(0, uploadedMedia.length);
    if (!api) return;
    staged.forEach(media => {
      if (!media || !media.id) return;
      api('/api/publicacoes/upload/' + encodeURIComponent(media.id), { method: 'DELETE' }).catch(() => {});
    });
  }

  function clearPreview() {
    selectedFiles.forEach(item => { if (item.previewUrl) URL.revokeObjectURL(item.previewUrl); });
    selectedFiles = [];
    discardStagedMedia();
    preview.innerHTML = '';
    preview.hidden = true;
    editorLayout.hidden = true;
    photoGuidelines.hidden = false;
    videoGuidelines.hidden = true;
    composer.querySelector('.composer-media-tabs').hidden = false;
    titleInput.value = '';
    phoneMedia.innerHTML = '<i class="fa-regular fa-image"></i>';
    phoneTitle.textContent = 'Seu título aparecerá aqui';
    phoneDescription.textContent = 'Sua descrição aparecerá aqui.';
    titleCount.textContent = '0/90';
    descriptionCount.textContent = '0/4000';
    dropzone.hidden = false;
    descriptionField.hidden = true;
    publishButton.disabled = true;
    fileInput.value = '';
    photoPicker.value = '';
    videoPicker.value = '';
  }

  function renderPreview() {
    const isVideo = selectedFiles[0]?.kind === 'video';
    preview.innerHTML = selectedFiles.map((item, index) => {
      const media = item.kind === 'video'
        ? '<div class="upload-video-placeholder"><i class="fa-solid fa-film" aria-hidden="true"></i></div>'
        : '<img src="' + item.previewUrl + '" alt="">';
      return '<div class="upload-preview-item' + (index === 0 ? ' is-cover' : '') + '">' + media +
        (index === 0 ? '<strong class="upload-cover-label">Capa</strong>' : '') +
        '<button type="button" data-remove-file="' + index + '" aria-label="Remover arquivo">×</button></div>';
    }).join('') + (!isVideo && selectedFiles.length < 10 ? '<button type="button" class="upload-add-tile" data-add-media aria-label="Adicionar fotos"><i class="fa-solid fa-plus"></i></button>' : '');
    preview.hidden = !selectedFiles.length;
    dropzone.hidden = selectedFiles.length > 0;
    editorLayout.hidden = !selectedFiles.length;
    photoGuidelines.hidden = selectedFiles.length > 0;
    videoGuidelines.hidden = true;
    composer.querySelector('.composer-media-tabs').hidden = selectedFiles.length > 0;
    descriptionField.hidden = !selectedFiles.length;
    mediaHeading.textContent = isVideo ? 'Vídeo' : 'Fotos';
    mediaCount.textContent = isVideo ? '1 vídeo carregado' : selectedFiles.length + (selectedFiles.length === 1 ? ' foto carregada' : ' fotos carregadas');
    mediaHelp.textContent = isVideo ? 'Pré-visualização do vídeo selecionado.' : 'Arraste e solte para reordenar.';
    addMediaButton.hidden = isVideo || selectedFiles.length >= 10;
    phoneMedia.innerHTML = isVideo
      ? '<div class="composer-phone-video"><i class="fa-solid fa-play"></i><span>Prévia do vídeo</span></div>'
      : '<img src="' + selectedFiles[0].previewUrl + '" alt="Prévia da foto">';
    phoneTitle.textContent = titleInput.value || 'Seu título aparecerá aqui';
    phoneDescription.innerHTML = descriptionInput.value ? formatPublicationText(descriptionInput.value) : 'Sua descrição aparecerá aqui.';
    publishButton.disabled = !selectedFiles.length;
  }

  function getSupportedVideoFile(file) {
    const extension = String(file.name || '').split('.').pop().toLowerCase();
    const mimeByExtension = {
      mp4: 'video/mp4', mov: 'video/quicktime', webm: 'video/webm',
      mkv: 'video/x-matroska', avi: 'video/x-msvideo', wmv: 'video/x-ms-wmv',
      flv: 'video/x-flv', mpeg: 'video/mpeg', mpg: 'video/mpeg',
      m4v: 'video/x-m4v', '3gp': 'video/3gpp', ogv: 'video/ogg', ts: 'video/mp2t'
    };
    const mime = mimeByExtension[extension];
    if (!mime) return null;
    if (file.type === mime) return file;
    return new File([file], file.name, { type: mime, lastModified: file.lastModified || Date.now() });
  }

  async function processSelectedFiles(files) {
    clearPreview();
    mediaFeedback.hidden = true;
    mediaFeedback.textContent = '';
    if (!files.length) return;
    const original = files[0];
    const extension = String(original.name || '').split('.').pop().toLowerCase();
    const isVideo = original.type.startsWith('video/') || ['mp4', 'mov', 'webm', 'mkv', 'avi', 'wmv', 'flv', 'mpeg', 'mpg', 'm4v', '3gp', 'ogv', 'ts'].includes(extension);
    if (isVideo && files.length !== 1) {
      mediaFeedback.textContent = 'Escolha somente um vídeo por publicação.';
      mediaFeedback.hidden = false;
      return;
    }
    if (!isVideo && files.length > 10) {
      mediaFeedback.textContent = 'Você pode selecionar até 10 fotos por publicação.';
      mediaFeedback.hidden = false;
      return;
    }
    fileInput.disabled = true;
    progress.hidden = false;
    progressText.textContent = 'Preparando vídeo...';
    try {
      for (let index = 0; index < files.length; index++) {
        const source = files[index];
        const sourceExtension = String(source.name || '').split('.').pop().toLowerCase();
        const kind = source.type.startsWith('video/') || ['mp4', 'webm', 'mov', 'm4v', 'mkv', 'avi', 'wmv', 'flv', 'mpeg', 'mpg', '3gp', 'ogv', 'ts'].includes(sourceExtension) ? 'video' : 'image';
        let file = source;
        let duration = null;
        if (kind === 'image') {
          const allowed = ['image/jpeg', 'image/png', 'image/webp'];
          if (!allowed.includes(file.type)) throw new Error('Formato de foto não permitido. Use JPG, PNG ou WebP.');
          if (file.size > 20 * 1024 * 1024) throw new Error('Cada foto deve ter no máximo 20 MB.');
          file = await compressImage(file);
        } else {
          file = getSupportedVideoFile(file);
          if (!file) throw new Error('Formato de vídeo não permitido. Confira a lista de formatos aceitos.');
          if (file.size > 150 * 1024 * 1024) throw new Error('O vídeo deve ter no máximo 150 MB.');
          progressText.textContent = 'Vídeo pronto para conversão no servidor...';
          duration = null;
        }
        selectedFiles.push({ file, kind, duration, previewUrl: kind === 'image' ? URL.createObjectURL(file) : null });
      }
      renderPreview();
      mediaFeedback.hidden = true;
      mediaFeedback.textContent = '';
    } catch (error) {
      clearPreview();
      mediaFeedback.textContent = error && error.message ? error.message : 'Não foi possível carregar este arquivo.';
      mediaFeedback.hidden = false;
    } finally {
      fileInput.disabled = false;
      progress.hidden = true;
    }
  }

  fileInput.addEventListener('change', () => processSelectedFiles([...(fileInput.files || [])]));
  photoPicker.addEventListener('change', () => {
    const addedFiles = [...(photoPicker.files || [])];
    const existingFiles = selectedFiles.filter(item => item.kind === 'image').map(item => item.file);
    processSelectedFiles([...existingFiles, ...addedFiles]);
  });
  videoPicker.addEventListener('change', () => processSelectedFiles([...(videoPicker.files || [])]));
  composer.addEventListener('click', event => {
    const button = event.target.closest('[data-open-picker]');
    if (!button) return;

    if (button.classList.contains('composer-media-tab')) {
      const selectedType = button.dataset.openPicker;
      composer.querySelectorAll('.composer-media-tab').forEach(tab => {
        tab.classList.toggle('is-active', tab === button);
      });
      composer.querySelectorAll('.composer-dropzone-actions [data-open-picker]').forEach(option => {
        option.hidden = option.dataset.openPicker !== selectedType;
      });
      const selectingPhotos = selectedType === 'photos';
      photoGuidelines.hidden = !selectingPhotos;
      videoGuidelines.hidden = selectingPhotos;
      if (selectingPhotos) {
        dropzoneTitle.textContent = 'Selecione fotos para carregar';
        dropzoneDescription.textContent = 'Ou arraste e solte-as aqui. Carregue até 10 fotos por publicação.';
      } else {
        dropzoneTitle.textContent = 'Selecione o vídeo a enviar';
        dropzoneDescription.textContent = 'Ou arraste e solte aqui';
      }
      return;
    }

    if (button.dataset.openPicker === 'photos') photoPicker.click();
    if (button.dataset.openPicker === 'video') videoPicker.click();
  });

  let accountMenuOriginalParent = null;
  let accountMenuOriginalNextSibling = null;
  let accountMenuOriginalInlineStyle = null;
  let accountMenuTransferObserver = null;

  function moveAccountMenuIntoComposer() {
    if (!profileAvatar || profileAvatar.querySelector('.account-menu')) return true;
    const accountMenu = document.querySelector('.site-header .account-menu');
    if (!accountMenu) return false;

    accountMenuOriginalParent = accountMenu.parentNode;
    accountMenuOriginalNextSibling = accountMenu.nextSibling;
    accountMenuOriginalInlineStyle = accountMenu.getAttribute('style');

    // Captura a tipografia calculada no cabeçalho antes de mover o menu.
    // Assim, os itens que usam font: inherit mantêm exatamente a mesma fonte.
    const originalStyle = window.getComputedStyle(accountMenu);
    accountMenu.style.fontFamily = originalStyle.fontFamily;
    accountMenu.style.fontSize = originalStyle.fontSize;
    accountMenu.style.fontWeight = originalStyle.fontWeight;
    accountMenu.style.fontStyle = originalStyle.fontStyle;
    accountMenu.style.lineHeight = originalStyle.lineHeight;
    accountMenu.style.letterSpacing = originalStyle.letterSpacing;

    profileAvatar.replaceChildren(accountMenu);
    profileAvatar.classList.add('composer-account-menu-host');
    accountMenuTransferObserver?.disconnect();
    accountMenuTransferObserver = null;
    return true;
  }

  function waitForAccountMenuInHeader() {
    if (moveAccountMenuIntoComposer() || accountMenuTransferObserver) return;
    // O cabeçalho carrega a sessão de forma assíncrona. Se o menu ainda não
    // existir quando a pessoa clicar em Criar, movemos assim que ele for montado.
    accountMenuTransferObserver = new MutationObserver(() => {
      if (moveAccountMenuIntoComposer()) {
        accountMenuTransferObserver?.disconnect();
        accountMenuTransferObserver = null;
      }
    });
    accountMenuTransferObserver.observe(document.querySelector('.site-header') || document.body, {
      childList: true,
      subtree: true
    });
  }

  function restoreAccountMenuToHeader() {
    accountMenuTransferObserver?.disconnect();
    accountMenuTransferObserver = null;
    const accountMenu = profileAvatar?.querySelector('.account-menu');
    if (accountMenu && accountMenuOriginalParent) {
      accountMenuOriginalParent.insertBefore(accountMenu, accountMenuOriginalNextSibling);
      if (accountMenuOriginalInlineStyle === null) accountMenu.removeAttribute('style');
      else accountMenu.setAttribute('style', accountMenuOriginalInlineStyle);
    }
    profileAvatar?.classList.remove('composer-account-menu-host');
    accountMenuOriginalParent = null;
    accountMenuOriginalNextSibling = null;
    accountMenuOriginalInlineStyle = null;
  }

  function openComposer() {
    composer.hidden = false;
    document.body.classList.add('publication-composer-open');
    waitForAccountMenuInHeader();
    closeComposerButton.focus();
  }
  function closeComposer() {
    composer.hidden = true;
    document.body.classList.remove('publication-composer-open');
    restoreAccountMenuToHeader();
    if (!progress.hidden) return;
    clearPreview(); descriptionInput.value = ''; titleInput.value = ''; openComposerButton.focus();
  }
  openComposerButton.addEventListener('click', openComposer);
  closeComposerButton.addEventListener('click', closeComposer);
  composer.addEventListener('keydown', event => { if (event.key === 'Escape' && progress.hidden) closeComposer(); });

  preview.addEventListener('click', event => {
    if (event.target.closest('[data-add-media]')) { photoPicker.click(); return; }
    const button = event.target.closest('[data-remove-file]');
    if (!button) return;
    const index = Number(button.dataset.removeFile);
    const item = selectedFiles[index];
    if (item && item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    selectedFiles.splice(index, 1);
    if (!selectedFiles.length) clearPreview(); else renderPreview();
  });

  addMediaButton.addEventListener('click', () => photoPicker.click());
  titleInput.addEventListener('input', () => {
    titleCount.textContent = titleInput.value.length + '/90';
    phoneTitle.textContent = titleInput.value || 'Seu título aparecerá aqui';
  });
  descriptionInput.addEventListener('input', () => {
    descriptionCount.textContent = descriptionInput.value.length + '/4000';
    phoneDescription.textContent = descriptionInput.value || 'Sua descrição aparecerá aqui.';
  });
  composer.addEventListener('click', event => {
    const tokenButton = event.target.closest('[data-insert-token]');
    if (tokenButton) {
      const token = tokenButton.dataset.insertToken;
      descriptionInput.setRangeText(token, descriptionInput.selectionStart, descriptionInput.selectionEnd, 'end');
      descriptionInput.dispatchEvent(new Event('input', { bubbles: true }));
      descriptionInput.focus();
    }
    const previewTab = event.target.closest('[data-preview-mode]');
    if (previewTab) {
      composer.querySelectorAll('[data-preview-mode]').forEach(tab => tab.classList.toggle('is-active', tab === previewTab));
      composer.querySelector('.composer-phone').dataset.previewMode = previewTab.dataset.previewMode;
    }
  });

  async function uploadOne(item) {
    const response = await fetch('/api/publicacoes/upload', {
      method: 'POST',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/octet-stream',
        'X-Media-Kind': item.kind,
        'X-Media-Mime': item.file.type,
        ...(item.duration ? { 'X-Media-Duration': String(item.duration) } : {})
      },
      body: item.file
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.erro || 'Não foi possível enviar um dos arquivos.');
    return data.midia;
  }

  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (!currentUser || !selectedFiles.length || publishButton.disabled) return;
    publishButton.disabled = true;
    fileInput.disabled = true;
    progress.hidden = false;
    const mediaIds = [];
    try {
      for (let index = 0; index < selectedFiles.length; index++) {
        progressText.textContent = 'Enviando arquivo ' + (index + 1) + ' de ' + selectedFiles.length + '...';
        const media = await uploadOne(selectedFiles[index]);
        uploadedMedia.push(media);
        mediaIds.push(media.id);
      }
      progressText.textContent = 'Publicando...';
      await api('/api/publicacoes', {
        method: 'POST',
        body: JSON.stringify({
          descricao: [titleInput.value.trim(), descriptionInput.value.trim()].filter(Boolean).join('\n'),
          midias: mediaIds
        })
      });
      descriptionInput.value = '';
      uploadedMedia = [];
      clearPreview();
      toast('Publicação criada com sucesso.');
      closeComposer();
      await loadPosts(true);
    } catch (error) {
      discardStagedMedia();
      toast(error.message);
      publishButton.disabled = false;
    } finally {
      fileInput.disabled = false;
      progress.hidden = true;
    }
  });

  if (loadSentinel && 'IntersectionObserver' in window) {
    const feedObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && cursor !== null && !loading) loadPosts(false);
    }, { rootMargin: '650px 0px' });
    feedObserver.observe(loadSentinel);
  }

  feed.addEventListener('scroll', event => {
    const viewport = event.target;
    if (!viewport.matches?.('.publication-media-viewport')) return;
    const carousel = viewport.closest('[data-publication-carousel]');
    if (!carousel) return;
    const total = Number(carousel.dataset.mediaCount) || 1;
    const index = Math.max(0, Math.min(total - 1, Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth))));
    const counter = carousel.querySelector('.publication-carousel-counter');
    if (counter) counter.textContent = (index + 1) + '/' + total;
    carousel.querySelectorAll('.publication-carousel-dot').forEach((dot,dotIndex) => {
      const active = dotIndex === index;
      dot.classList.toggle('is-active', active);
      dot.setAttribute('aria-current', String(active));
    });
    carousel.querySelectorAll('[data-carousel-step]').forEach(button => {
      button.disabled = (button.dataset.carouselStep === '-1' && index === 0) ||
        (button.dataset.carouselStep === '1' && index === total - 1);
    });
  }, true);

  if (postViewer) {
    postViewer.addEventListener('input', event => handleCustomVideoControl(event, postViewer));
    postViewer.addEventListener('change', event => handleCustomVideoControl(event, postViewer));
    postViewer.addEventListener('scroll', event => {
      const viewport = event.target;
      if (!viewport.matches?.('.publication-media-viewport')) return;
      const carousel = viewport.closest('[data-publication-carousel]');
      if (!carousel) return;
      const total = Number(carousel.dataset.mediaCount) || 1;
      const index = Math.max(0, Math.min(total - 1, Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth))));
      const counter = carousel.querySelector('.publication-carousel-counter');
      if (counter) counter.textContent = (index + 1) + '/' + total;
      carousel.querySelectorAll('.publication-carousel-dot').forEach((dot, dotIndex) => {
        const active = dotIndex === index;
        dot.classList.toggle('is-active', active);
        dot.setAttribute('aria-current', String(active));
      });
      carousel.querySelectorAll('[data-carousel-step]').forEach(button => {
        button.disabled = (button.dataset.carouselStep === '-1' && index === 0) ||
          (button.dataset.carouselStep === '1' && index === total - 1);
      });
    }, true);
  }

  
  function renderViewer(post, clickedVideo) {
    if (!postViewer) return;
    viewerPostId = String(post.id);
    const media = post.midias || [];
    viewerVideoSession = captureFeedVideo(post.id, media, clickedVideo);
    pauseFeedVideos();
    const activeSaved = Boolean(post.minhaSalva);
    const authorUrl = post.autor.tipo === 'empresa'
      ? '/pages/empresa-perfil.html?id=' + encodeURIComponent(post.autor.id)
      : '/pages/candidato-perfil.html?id=' + encodeURIComponent(post.autor.id);
    const avatar = post.autor.foto
      ? '<img src="' + escapeHTML(post.autor.foto) + '" alt="">'
      : '<span>' + escapeHTML(initials(post.autor.nome)) + '</span>';
    const description = formatPublicationText(post.descricao || '');
    const count = (post.reacoes || []).reduce((sum, item) => sum + Number(item.total || 0), 0);
    const mediaMarkup = media.length
      ? renderMedia(media, true)
      : '<div class="publication-viewer-no-media"><i class="fa-regular fa-file-lines" aria-hidden="true"></i></div>';
    postViewer.querySelector('.publication-viewer-media').innerHTML = mediaMarkup;
    postViewer.querySelector('.publication-viewer-author').innerHTML =
      '<a class="publication-viewer-avatar" href="' + escapeHTML(authorUrl) + '">' + avatar + '</a>' +
      '<div><a class="publication-viewer-author-name" href="' + escapeHTML(authorUrl) + '">' + escapeHTML(post.autor.nome) + '</a>' +
      '<small>' + escapeHTML(post.autor.tituloProfissional || (post.autor.tipo === 'empresa' ? 'Empresa' : 'Profissional')) + ' · ' + escapeHTML(formatDate(post.criadaEm)) + '</small></div>';
    const descriptionBox = postViewer.querySelector('.publication-viewer-description');
    descriptionBox.innerHTML = description || '<span class="publication-viewer-empty">Esta publicação não possui descrição.</span>';
    descriptionBox.classList.toggle('is-collapsed', description.length > 260);
    const more = postViewer.querySelector('[data-viewer-more]');
    more.hidden = description.length <= 260;
    more.textContent = '...mais';
    const like = postViewer.querySelector('[data-viewer-like]');
    like.classList.toggle('liked', Boolean(post.minhaCurtida));
    like.setAttribute('aria-pressed', String(Boolean(post.minhaCurtida)));
    like.querySelector('[data-viewer-like-count]').textContent = count.toLocaleString('pt-BR');
    const save = postViewer.querySelector('[data-viewer-save]');
    save.classList.toggle('is-saved', activeSaved);
    save.setAttribute('aria-pressed', String(activeSaved));
    save.innerHTML = '<i class="fa-' + (activeSaved ? 'solid' : 'regular') + ' fa-bookmark" aria-hidden="true"></i>';
    observeLazyVideos(postViewer);
    if (!postViewer.open) postViewer.showModal();
    document.body.classList.add('publication-viewer-open');
    requestAnimationFrame(transferPlaybackToViewer);
  }

  function closeViewer() {
    if (postViewer?.open) postViewer.close();
    document.body.classList.remove('publication-viewer-open');
    restoreFeedPlayback();
    viewerPostId = null;
  }

  if (postViewer) {
    postViewer.querySelector('[data-viewer-close]').addEventListener('click', closeViewer);
    postViewer.addEventListener('click', event => {
      if (handleCustomVideoControl(event, postViewer)) return;
      if (event.target === postViewer) closeViewer();
      const carouselControl = event.target.closest('[data-carousel-step], [data-carousel-go]');
      if (carouselControl) {
        const carousel = carouselControl.closest('[data-publication-carousel]');
        const viewport = carousel?.querySelector('.publication-media-viewport');
        if (!carousel || !viewport) return;
        const total = Number(carousel.dataset.mediaCount) || 1;
        const current = Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth));
        const requested = carouselControl.hasAttribute('data-carousel-go')
          ? Number(carouselControl.dataset.carouselGo)
          : current + Number(carouselControl.dataset.carouselStep);
        const next = Math.max(0, Math.min(total - 1, requested));
        viewport.scrollTo({ left: next * viewport.clientWidth, behavior: 'smooth' });
        return;
      }
      const more = event.target.closest('[data-viewer-more]');
      if (more) {
        const description = postViewer.querySelector('.publication-viewer-description');
        const expanded = description.classList.toggle('is-collapsed') === false;
        more.textContent = expanded ? 'Ver menos' : '...mais';
        return;
      }
      if (event.target.closest('[data-viewer-like]')) {
        const viewerLike = postViewer.querySelector('[data-viewer-like]');
        const card = feed.querySelector('[data-post-id="' + CSS.escape(viewerPostId || '') + '"]');
        const originalLike = card?.querySelector('[data-action="like"]');
        if (!originalLike || !viewerLike) return;
        const wasLiked = viewerLike.getAttribute('aria-pressed') === 'true';
        const cardTotal = Number((card.querySelector('[data-reaction-total]')?.textContent || '0').replace(/\D/g, '')) || 0;
        viewerLike.classList.toggle('liked', !wasLiked);
        viewerLike.setAttribute('aria-pressed', String(!wasLiked));
        viewerLike.setAttribute('aria-label', wasLiked ? 'Curtir publicação' : 'Remover curtida');
        viewerLike.querySelector('[data-viewer-like-count]').textContent = Math.max(0, cardTotal + (wasLiked ? -1 : 1)).toLocaleString('pt-BR');
        originalLike.click();
        window.setTimeout(() => {
          const post = postsById.get(viewerPostId);
          if (!post || !card) return;
          const button = card.querySelector('[data-action="like"]');
          const total = Number((card.querySelector('[data-reaction-total]')?.textContent || '0').replace(/\D/g, '')) || 0;
          post.minhaCurtida = button?.getAttribute('aria-pressed') === 'true';
          post.reacoes = total ? [{ emoji: '❤️', total }] : [];
          const like = postViewer.querySelector('[data-viewer-like]');
          like.classList.toggle('liked', post.minhaCurtida);
          like.setAttribute('aria-pressed', String(post.minhaCurtida));
          like.querySelector('[data-viewer-like-count]').textContent = total.toLocaleString('pt-BR');
        }, 80);
        return;
      }
      if (event.target.closest('[data-viewer-save]')) {
        const post = postsById.get(viewerPostId);
        const save = postViewer.querySelector('[data-viewer-save]');
        if (!post || save.disabled) return;
        save.disabled = true;
        api('/api/publicacoes/' + encodeURIComponent(viewerPostId) + '/salvar', {
          method: post.minhaSalva ? 'DELETE' : 'POST'
        }).then(result => {
          post.minhaSalva = Boolean(result.salva);
          save.classList.toggle('is-saved', post.minhaSalva);
          save.setAttribute('aria-pressed', String(post.minhaSalva));
          save.innerHTML = '<i class="fa-' + (post.minhaSalva ? 'solid' : 'regular') + ' fa-bookmark" aria-hidden="true"></i>';
          toast(post.minhaSalva ? 'Publicação salva.' : 'Publicação removida dos salvos.');
        }).catch(error => toast(error.message)).finally(() => { save.disabled = false; });
      }
    });
    postViewer.addEventListener('close', () => {
      document.body.classList.remove('publication-viewer-open');
      restoreFeedPlayback();
      viewerPostId = null;
      postViewer.querySelector('.publication-viewer-media').innerHTML = '';
    });
  }

  feed.addEventListener('submit', async event => {
    const form = event.target.closest('[data-comment-form]'); if (!form) return; event.preventDefault();
    const card = form.closest('.publication-card'); const field = form.querySelector('textarea[name="comentario"]'); const value = field.value.trim(); if (!card || !value || form.dataset.sending === 'true') return;
    form.dataset.sending = 'true'; const send = form.querySelector('button[type="submit"]'); if (send) send.disabled = true;
    try { await api('/api/publicacoes/' + encodeURIComponent(card.dataset.postId) + '/comentarios', { method: 'POST', body: JSON.stringify({ comentario: value }) }); field.value = ''; const post = postsById.get(String(card.dataset.postId)); if (post) post.totalComentarios = Number(post.totalComentarios || 0) + 1; const count = card.querySelector('[data-comment-total]'); if (count && post) count.textContent = post.totalComentarios.toLocaleString('pt-BR'); await loadPostComments(card, true); toast('Comentário publicado.'); }
    catch (error) { toast(error.message || 'Não foi possível publicar o comentário.'); } finally { delete form.dataset.sending; if (send) send.disabled = false; }
  });
  feed.addEventListener('input', event => handleCustomVideoControl(event, feed));
  feed.addEventListener('change', event => handleCustomVideoControl(event, feed));
  function pausePublicationMedia(card) {
    card.querySelectorAll('video').forEach(video => {
      if (!video.paused) video.pause();
    });
  }

  function showPublicationLikeEffect(card) {
    const media = card.querySelector('.publication-video-player, .publication-media-slide, .publication-media') || card;
    const effect = document.createElement('div');
    effect.className = 'publication-like-burst';
    effect.setAttribute('aria-hidden', 'true');
    effect.innerHTML = '<svg viewBox="0 0 100 100"><path d="M50 88 15 54C-7 31 9 5 31 8c9 1 15 7 19 14C56 15 63 9 73 8c22-3 34 23 12 46Z"/></svg>';
    media.appendChild(effect);
    effect.addEventListener('animationend', () => effect.remove(), { once: true });
  }

  feed.addEventListener('click', async event => {
    const clickedCard = event.target.closest('.publication-card');
    const interactiveTarget = event.target.closest('button, a, input, textarea, select, label, audio, [contenteditable="true"], .publication-comments-panel, .publication-card-menu');
    if (clickedCard && !interactiveTarget) pausePublicationMedia(clickedCard);
    if (handleCustomVideoControl(event, feed)) return;
    const carouselControl = event.target.closest('[data-carousel-step], [data-carousel-go]');
    if (carouselControl) {
      const carousel = carouselControl.closest('[data-publication-carousel]');
      const viewport = carousel?.querySelector('.publication-media-viewport');
      if (!carousel || !viewport) return;
      const total = Number(carousel.dataset.mediaCount) || 1;
      const current = Math.round(viewport.scrollLeft / Math.max(1, viewport.clientWidth));
      const requested = carouselControl.hasAttribute('data-carousel-go')
        ? Number(carouselControl.dataset.carouselGo)
        : current + Number(carouselControl.dataset.carouselStep);
      const next = Math.max(0, Math.min(total - 1, requested));
      viewport.scrollTo({ left: next * viewport.clientWidth, behavior: 'smooth' });
      return;
    }
    const expandButton = event.target.closest('[data-action="expand"]');
    if (expandButton) {
      const description = expandButton.parentElement.querySelector('[data-description]');
      const expanded = description.classList.toggle('is-collapsed') === false;
      expandButton.textContent = expanded ? 'Ver menos' : 'Ver mais...';
      return;
    }
    const button = event.target.closest('[data-action]');
    if (!button) return;
    const action = button.dataset.action;
    const id = button.dataset.id;
    if (action === 'comments') {
      const card = button.closest('.publication-card'); const panel = card && card.querySelector('[data-comments-panel]');
      if (!card || !panel) return; const opening = panel.hidden; panel.hidden = !opening; button.setAttribute('aria-expanded', String(opening)); if (opening) void loadPostComments(card, false); return;
    }
    if (action === 'save-post') {
      const card = button.closest('.publication-card'); const post = postsById.get(String(id)); if (!card || !post || button.disabled) return; button.disabled = true;
      try { const result = await api('/api/publicacoes/' + encodeURIComponent(id) + '/salvar', { method: post.minhaSalva ? 'DELETE' : 'POST' }); post.minhaSalva = Boolean(result.salva); button.classList.toggle('is-saved', post.minhaSalva); button.setAttribute('aria-pressed', String(post.minhaSalva)); button.setAttribute('aria-label', post.minhaSalva ? 'Remover dos salvos' : 'Salvar publicação'); button.title = post.minhaSalva ? 'Remover dos salvos' : 'Salvar publicação'; button.innerHTML = '<i class="fa-' + (post.minhaSalva ? 'solid' : 'regular') + ' fa-bookmark" aria-hidden="true"></i>'; if (post.minhaSalva) { button.classList.remove('is-saving'); void button.offsetWidth; button.classList.add('is-saving'); button.addEventListener('animationend', () => button.classList.remove('is-saving'), { once: true }); } toast(post.minhaSalva ? 'Publicação salva.' : 'Publicação removida dos salvos.'); } catch (error) { toast(error.message); } finally { button.disabled = false; } return;
    }
    if (action === 'comment-reply' || action === 'comment-edit' || action === 'comment-delete') {
      const comment = button.closest('[data-comment-id]'); const card = button.closest('.publication-card'); const commentId = comment && comment.dataset.commentId; if (!commentId || !card) return;
      if (action === 'comment-reply') {
        if (comment.querySelector('[data-inline-comment-form]')) return; const form = document.createElement('form'); form.className = 'publication-comment-form publication-comment-reply-form'; form.dataset.inlineCommentForm = 'true';
        form.innerHTML = '<textarea name="comentario" maxlength="2000" rows="2" placeholder="Escreva uma resposta..." required></textarea><button type="submit" aria-label="Enviar resposta"><i class="fa-solid fa-paper-plane" aria-hidden="true"></i></button>'; comment.querySelector('.publication-comment-content').appendChild(form); form.querySelector('textarea').focus();
        form.addEventListener('submit', async ev => { ev.preventDefault(); const field = form.querySelector('textarea'); const value = field.value.trim(); if (!value) return; const send = form.querySelector('button'); send.disabled = true; try { await api('/api/publicacoes/' + encodeURIComponent(card.dataset.postId) + '/comentarios', { method: 'POST', body: JSON.stringify({ comentario: value, comentarioPaiId: commentId }) }); const post = postsById.get(String(card.dataset.postId)); if (post) post.totalComentarios = Number(post.totalComentarios || 0) + 1; const count = card.querySelector('[data-comment-total]'); if (count && post) count.textContent = post.totalComentarios.toLocaleString('pt-BR'); await loadPostComments(card, true); toast('Resposta publicada.'); } catch (error) { toast(error.message); } finally { send.disabled = false; } }); return;
      }
      if (action === 'comment-edit') {
        const content = comment.querySelector('.publication-comment-content');
        const bubble = content?.querySelector('.publication-comment-bubble');
        const oldText = bubble?.querySelector('p')?.textContent || '';
        if (!content || !bubble || content.querySelector('[data-inline-edit-form]')) return;
        const form = document.createElement('form');
        form.className = 'publication-comment-form publication-comment-edit-form';
        form.dataset.inlineEditForm = 'true';
        form.innerHTML = '<textarea name="comentario" maxlength="2000" rows="2" required></textarea><button type="submit" aria-label="Salvar edição"><i class="fa-solid fa-check" aria-hidden="true"></i></button><button type="button" class="publication-comment-edit-cancel">Cancelar</button>';
        form.querySelector('textarea').value = oldText;
        bubble.hidden = true;
        const actions = content.querySelector('.publication-comment-actions');
        if (actions) actions.hidden = true;
        content.appendChild(form);
        const field = form.querySelector('textarea');
        field.focus();
        field.setSelectionRange(field.value.length, field.value.length);
        form.querySelector('.publication-comment-edit-cancel').addEventListener('click', () => {
          form.remove();
          bubble.hidden = false;
          if (actions) actions.hidden = false;
        });
        form.addEventListener('submit', async ev => {
          ev.preventDefault();
          const value = field.value.trim();
          if (!value || value === oldText || form.dataset.saving === 'true') return;
          form.dataset.saving = 'true';
          const save = form.querySelector('[type="submit"]');
          save.disabled = true;
          try {
            await api('/api/publicacoes/' + encodeURIComponent(card.dataset.postId) + '/comentarios/' + encodeURIComponent(commentId), {
              method: 'PUT',
              body: JSON.stringify({ comentario: value })
            });
            await loadPostComments(card, true);
            toast('Comentário atualizado.');
          } catch (error) {
            toast(error.message || 'Não foi possível editar o comentário.');
            delete form.dataset.saving;
            save.disabled = false;
          }
        });
        return;
      }
      if (!window.confirm('Deseja excluir este comentário permanentemente? As respostas vinculadas também serão excluídas.')) return; try { const result = await api('/api/publicacoes/' + encodeURIComponent(card.dataset.postId) + '/comentarios/' + encodeURIComponent(commentId), { method: 'DELETE' }); const post = postsById.get(String(card.dataset.postId)); if (post) post.totalComentarios = Math.max(0, Number(post.totalComentarios || 0) - Number(result.removidos || 1)); const count = card.querySelector('[data-comment-total]'); if (count && post) count.textContent = post.totalComentarios.toLocaleString('pt-BR'); await loadPostComments(card, true); toast('Comentário excluído.'); } catch (error) { toast(error.message); } return;
    }
    if (action === 'follow-company') {
      if (!currentUser || currentUser.tipo !== 'candidato') {
        window.location.href = '/pages/login.html';
        return;
      }
      const card = button.closest('.publication-card');
      if (!card || button.disabled) return;
      const wasFollowing = button.getAttribute('aria-pressed') === 'true';
      const followerCount = card.querySelector('[data-followers-count]');
      const previousCount = Number((followerCount?.textContent || '0').replace(/\\D/g, '')) || 0;
      button.disabled = true;
      button.textContent = wasFollowing ? 'Seguindo...' : 'Seguindo';
      try {
        const result = await api('/api/empresas/' + encodeURIComponent(id) + '/seguir', {
          method: wasFollowing ? 'DELETE' : 'POST'
        });
        const following = Boolean(result.seguindo);
        button.classList.toggle('is-following', following);
        button.setAttribute('aria-pressed', String(following));
        button.textContent = following ? 'Seguindo' : 'Seguir';
        if (followerCount) followerCount.textContent = Number(result.total_seguidores ?? previousCount + (following ? 1 : -1)).toLocaleString('pt-BR');
      } catch (error) {
        button.textContent = wasFollowing ? 'Seguindo' : 'Seguir';
        toast(error.message);
      } finally {
        button.disabled = false;
      }
      return;
    }
    if (action === 'like') {
      if (!currentUser) {
        window.location.href = '/pages/login.html';
        return;
      }
      const card = button.closest('.publication-card');
      if (!card) return;
      const totalElement = card.querySelector('[data-reaction-total]');
      const currentTotal = Number((totalElement?.textContent || '0').replace(/\\D/g, '')) || 0;
      const wasLiked = button.getAttribute('aria-pressed') === 'true';

      if (card.dataset.reacting === 'true') {
        const confirmedLiked = card.dataset.likeConfirmed === 'true';
        const desiredLiked = ! (card.dataset.likeDesired === 'true');
        card.dataset.likeDesired = String(desiredLiked);
        const confirmedTotal = Number(card.dataset.likeConfirmedTotal || currentTotal);
        updateLikeUI(card, desiredLiked, Math.max(0, confirmedTotal + (desiredLiked === confirmedLiked ? 0 : desiredLiked ? 1 : -1)));
        return;
      }

      card.dataset.reacting = 'true';
      card.dataset.likeConfirmed = String(wasLiked);
      card.dataset.likeDesired = String(!wasLiked);
      card.dataset.likeConfirmedTotal = String(currentTotal);

      const syncLike = async () => {
        try {
          while (card.dataset.likeDesired !== card.dataset.likeConfirmed) {
            const targetLiked = card.dataset.likeDesired === 'true';
            if (targetLiked) {
              await api('/api/publicacoes/' + id + '/reacao', {
                method: 'PUT',
                body: JSON.stringify({ emoji: '❤️' })
              });
            } else {
              await api('/api/publicacoes/' + id + '/reacao', { method: 'DELETE' });
            }
            const previousConfirmed = card.dataset.likeConfirmed === 'true';
            let confirmedTotal = Number(card.dataset.likeConfirmedTotal || 0);
            if (targetLiked !== previousConfirmed) confirmedTotal = Math.max(0, confirmedTotal + (targetLiked ? 1 : -1));
            card.dataset.likeConfirmed = String(targetLiked);
            card.dataset.likeConfirmedTotal = String(confirmedTotal);
            const desiredLiked = card.dataset.likeDesired === 'true';
            updateLikeUI(card, desiredLiked, Math.max(0, confirmedTotal + (desiredLiked === targetLiked ? 0 : desiredLiked ? 1 : -1)));
          }
        } catch (error) {
          const confirmedLiked = card.dataset.likeConfirmed === 'true';
          const confirmedTotal = Number(card.dataset.likeConfirmedTotal || 0);
          card.dataset.likeDesired = String(confirmedLiked);
          updateLikeUI(card, confirmedLiked, confirmedTotal);
          toast(error.message);
        } finally {
          delete card.dataset.reacting;
          delete card.dataset.likeConfirmed;
          delete card.dataset.likeDesired;
          delete card.dataset.likeConfirmedTotal;
        }
      };
      updateLikeUI(card, !wasLiked, Math.max(0, currentTotal + (wasLiked ? -1 : 1)));
      void syncLike();
      return;
    }
    if (action === 'delete') {
      if (!window.confirm('Deseja excluir esta publicação? As fotos ou o vídeo e todas as reações também serão excluídos.')) return;
      try {
        await api('/api/publicacoes/' + id, { method: 'DELETE' });
        toast('Publicação excluída.');
        await loadPosts(true);
      } catch (error) { toast(error.message); }
    }
    if (action === 'report') {
      if (!currentUser) {
        window.location.href = '/pages/login.html';
        return;
      }
      reportTarget = id;
      reportForm.reset();
      reportDetail.hidden = true;
      reportDetail.required = false;
      reportDetailLabel.hidden = true;
      reportDialog.showModal();
    }
  });



  feed.addEventListener('dblclick', event => {
    const card = event.target.closest('.publication-card');
    const interactiveTarget = event.target.closest('button, a, input, textarea, select, label, audio, [contenteditable="true"], .publication-comments-panel, .publication-card-menu');
    if (!card || interactiveTarget) return;
    event.preventDefault();
    pausePublicationMedia(card);
    showPublicationLikeEffect(card);
    const likeButton = card.querySelector('[data-action="like"]');
    if (likeButton && likeButton.getAttribute('aria-pressed') !== 'true') likeButton.click();
  });




  reportReason.addEventListener('change', () => {
    const show = reportReason.value === 'Outro motivo';
    reportDetail.hidden = !show;
    reportDetailLabel.hidden = !show;
    reportDetail.required = show;
  });
  const closeReport = () => {
    reportDialog.close();
    reportTarget = null;
  };
  document.getElementById('report-close').addEventListener('click', closeReport);
  document.getElementById('report-cancel').addEventListener('click', closeReport);
  reportForm.addEventListener('submit', async event => {
    event.preventDefault();
    if (!reportTarget) return;
    const submit = reportForm.querySelector('[type="submit"]');
    submit.disabled = true;
    try {
      const result = await api('/api/publicacoes/' + reportTarget + '/denuncias', {
        method: 'POST',
        body: JSON.stringify({
          motivo: reportReason.value,
          detalhe: reportDetail.value
        })
      });
      closeReport();
      toast(result.mensagem || 'Denúncia enviada.');
    } catch (error) {
      toast(error.message);
    } finally {
      submit.disabled = false;
    }
  });

  const sessionSkeletonTimer = window.setTimeout(() => {
    document.body.classList.add('publicacoes-skeleton-visible');
  }, 400);

  (async () => {
    try {
      if (!api) {
        feed.innerHTML = '<div class="feed-empty">Não foi possível iniciar a página. Atualize para tentar novamente.</div>';
        return;
      }
      await loadUser();
      document.documentElement.classList.remove('publicacoes-session-pending');
      if (!currentUser || !['candidato', 'empresa'].includes(currentUser.tipo)) {
        document.body.classList.add('publicacoes-access-denied');
        const accessMessage = document.getElementById('publicacoes-access-message');
        const backLink = document.getElementById('publicacoes-back-link');
        if (accessMessage) accessMessage.hidden = false;
        if (backLink) {
          let previousPage = '/';
          try {
            const referrer = new URL(document.referrer);
            if (referrer.origin === window.location.origin && !/\/pages\/publicacoes\.html$/i.test(referrer.pathname)) {
              previousPage = referrer.pathname + referrer.search + referrer.hash;
            }
          } catch {}
          backLink.href = previousPage;
        }
        return;
      }
      const accessMessage = document.getElementById('publicacoes-access-message');
      if (accessMessage) accessMessage.hidden = true;
      if (new URLSearchParams(location.search).get('criar') === '1') openComposer();
      await loadPosts(true);
    } catch (error) {
      document.documentElement.classList.remove('publicacoes-session-pending');
      console.error('Falha ao validar a sessão da página de publicações:', error);
      createEntry.hidden = true;
      composer.hidden = true;
      document.body.classList.add('publicacoes-access-denied');
      const accessMessage = document.getElementById('publicacoes-access-message');
      if (accessMessage) {
        accessMessage.hidden = false;
        const title = accessMessage.querySelector('h1');
        const description = accessMessage.querySelector('p');
        if (title) title.textContent = 'Não foi possível verificar sua sessão';
        if (description) description.textContent = 'Confira sua conexão e atualize a página para tentar novamente.';
        const registerLink = accessMessage.querySelector('.publicacoes-access-actions .button-primary');
        if (registerLink) registerLink.hidden = true;
      }
    } finally {
      window.clearTimeout(sessionSkeletonTimer);
      document.body.classList.remove('publicacoes-skeleton-visible');
      document.body.classList.remove('publicacoes-auth-pending');
    }
  })();
})();
