(() => {
  'use strict';
  const list = document.getElementById('saved-publications-list');
  const loadSentinel = document.getElementById('saved-load-sentinel');
  const tabs = Array.from(document.querySelectorAll('[data-category]'));
  const backLink = document.getElementById('saved-back-link');
  if (!list || !window.Conecta) return;
  let category = 'tudo', cursor = 0, loading = false;

  const esc = value => String(value == null ? '' : value).replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const initials = value => String(value || '?').trim().split(/\\s+/).slice(0,2).map(part => part[0] || '').join('').toUpperCase();
  const dateText = value => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? '' : new Intl.DateTimeFormat('pt-BR',{dateStyle:'medium',timeStyle:'short'}).format(date);
  };
  const profileUrl = author => (author.tipo === 'empresa' ? '/pages/empresa-perfil.html?id=' : '/pages/candidato-perfil.html?id=') + encodeURIComponent(author.id);
  const renderMedia = media => {
    if (!media || !media.length) return '';
    const slides = media.map((item,index) => {
      const url = esc(item.url);
      if (item.tipo === 'video') return '<div class="publication-media-slide" data-media-slide="' + index + '"><div class="publication-video-player"><video controls playsinline preload="metadata" src="' + url + '" aria-label="Vídeo publicado"></video></div></div>';
      return '<div class="publication-media-slide" data-media-slide="' + index + '"><img loading="lazy" src="' + url + '" alt="Foto ' + (index + 1) + ' da publicação"></div>';
    }).join('');
    const controls = media.length > 1
      ? '<button type="button" class="publication-carousel-arrow previous" data-carousel-step="-1" aria-label="Foto anterior" disabled><svg class="saved-carousel-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m15 18-6-6 6-6"/></svg></button>' +
        '<button type="button" class="publication-carousel-arrow next" data-carousel-step="1" aria-label="Próxima foto"><svg class="saved-carousel-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 18 6-6-6-6"/></svg></button>' +
        '<div class="publication-carousel-counter" aria-live="polite">1/' + media.length + '</div>' +
        '<div class="publication-carousel-dots" aria-label="Selecionar foto">' + media.map((item,index) =>
          '<button type="button" class="publication-carousel-dot' + (index === 0 ? ' is-active' : '') + '" data-carousel-go="' + index + '" aria-label="Ir para foto ' + (index + 1) + '" aria-current="' + (index === 0 ? 'true' : 'false') + '"></button>'
        ).join('') + '</div>' : '';
    return '<div class="publication-media' + (media.length === 1 ? ' single' : ' is-carousel') + '" data-publication-carousel data-media-count="' + media.length + '">' +
      '<div class="publication-media-viewport"><div class="publication-media-track">' + slides + '</div></div>' + controls + '</div>';
  };
  const renderPost = post => {
    const author = post.autor || {};
    const avatar = author.foto ? '<img src="' + esc(author.foto) + '" alt="">' : '<span>' + esc(initials(author.nome)) + '</span>';
    const detail = author.tipo === 'empresa' ? 'Empresa' : (author.tituloProfissional || 'Perfil profissional');
    const isVideo = (post.midias || []).some(item => item.tipo === 'video');
    const description = post.descricao ? '<p class="saved-post-description">' + esc(post.descricao).replace(/\\n/g,'<br>') + '</p>' : '';
    return '<article class="saved-post-card" data-saved-post-id="' + esc(post.id) + '">' +
      '<header class="saved-post-header"><a class="saved-post-author-avatar" href="' + esc(profileUrl(author)) + '">' + avatar + '</a>' +
      '<div class="saved-post-author-copy"><a href="' + esc(profileUrl(author)) + '">' + esc(author.nome || 'Usuário') + '</a><small>' + esc(detail) + ' · ' + esc(dateText(post.criadaEm)) + '</small></div>' +
      '<span class="saved-post-kind">' + (isVideo ? 'Vídeo' : 'Post') + '</span></header>' +
      description + '<div class="saved-post-media">' + renderMedia(post.midias) + '</div>' +
      '<footer class="saved-post-footer"><span><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.7L6 21V4.75Z"/></svg> Salvo em ' + esc(dateText(post.salvaEm)) + '</span>' +
      '<button type="button" class="saved-remove-button" data-remove-saved="' + esc(post.id) + '">Remover dos salvos</button></footer></article>';
  };
  const showEmpty = () => {
    const messages = {
      tudo:['Sua biblioteca está vazia','Quando você salvar uma publicação, foto ou vídeo, ela aparecerá aqui.'],
      posts:['Nenhum post salvo','As publicações sem vídeo que você salvar aparecerão nesta categoria.'],
      videos:['Nenhum vídeo salvo','Os vídeos que você salvar aparecerão nesta categoria.']
    };
    const message = messages[category];
    list.innerHTML = '<div class="saved-empty-state"><div class="saved-empty-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.7L6 21V4.75Z"/></svg></div><h2>' + message[0] + '</h2><p>' + message[1] + '</p><a href="/pages/publicacoes.html">Explorar publicações</a></div>';
  };
  async function load(reset) {
    if (loading) return;
    loading = true;
    if (reset) {
      cursor = 0;
      list.setAttribute('aria-busy','true');
      list.innerHTML = '<div class="saved-loading-card"><span></span><span></span><span></span></div>';
    }
    try {
      const params = new URLSearchParams({categoria:category,limit:'12',cursor:String(cursor)});
      const result = await Conecta.api('/api/publicacoes/salvas?' + params.toString());
      const posts = result.publicacoes || [];
      if (reset) list.innerHTML = '';
      if (!list.querySelector('.saved-post-card') && posts.length === 0) showEmpty();
      else posts.forEach(post => list.insertAdjacentHTML('beforeend',renderPost(post)));
      cursor = result.proximoCursor;
      list.setAttribute('aria-busy','false');
    } catch (error) {
      if (reset) list.innerHTML = '<div class="saved-error-state"><h2>Não foi possível carregar seus salvos</h2><p>' + esc(error.message || 'Verifique sua conexão e tente novamente.') + '</p><button type="button" data-retry-saved>Tentar novamente</button></div>';
      Conecta.toast(error.message || 'Não foi possível carregar as publicações salvas.');
      list.setAttribute('aria-busy','false');
    } finally {
      loading = false;
    }
  }

  tabs.forEach(tab => tab.addEventListener('click',() => {
    if (tab.dataset.category === category) return;
    category = tab.dataset.category;
    tabs.forEach(item => {
      const active = item === tab;
      item.classList.toggle('is-active',active);
      item.setAttribute('aria-selected',String(active));
    });
    load(true);
  }));
  list.addEventListener('click', event => {
    const control = event.target.closest('[data-carousel-step], [data-carousel-go]');
    if (!control) return;
    const carousel = control.closest('[data-publication-carousel]');
    const viewport = carousel && carousel.querySelector('.publication-media-viewport');
    if (!viewport) return;
    const total = Number(carousel.dataset.mediaCount) || 1;
    const current = Math.round(viewport.scrollLeft / viewport.clientWidth);
    const next = control.hasAttribute('data-carousel-go')
      ? Number(control.dataset.carouselGo)
      : current + Number(control.dataset.carouselStep);
    viewport.scrollTo({left: Math.max(0,Math.min(total - 1,next)) * viewport.clientWidth,behavior:'smooth'});
  });
  list.addEventListener('scroll', event => {
    const viewport = event.target;
    if (!viewport.matches?.('.publication-media-viewport')) return;
    const carousel = viewport.closest('[data-publication-carousel]');
    if (!carousel || !viewport.clientWidth) return;
    const total = Number(carousel.dataset.mediaCount) || 1;
    const index = Math.max(0, Math.min(total - 1, Math.round(viewport.scrollLeft / viewport.clientWidth)));
    const counter = carousel.querySelector('.publication-carousel-counter');
    if (counter) counter.textContent = (index + 1) + '/' + total;
    carousel.querySelectorAll('.publication-carousel-dot').forEach((dot,i) => {
      dot.classList.toggle('is-active', i === index);
      dot.setAttribute('aria-current', String(i === index));
    });
    carousel.querySelectorAll('[data-carousel-step]').forEach(button => {
      button.disabled = (button.dataset.carouselStep === '-1' && index === 0) ||
        (button.dataset.carouselStep === '1' && index === total - 1);
    });
  }, true);
  list.addEventListener('click',async event => {
    if (event.target.closest('[data-retry-saved]')) return load(true);
    const button = event.target.closest('[data-remove-saved]');
    if (!button || button.disabled) return;
    const id = button.dataset.removeSaved;
    button.disabled = true;
    try {
      await Conecta.api('/api/publicacoes/' + encodeURIComponent(id) + '/salvar',{method:'DELETE'});
      const card = button.closest('[data-saved-post-id]');
      if (card) {
        card.classList.add('is-removing');
        window.setTimeout(() => {
          card.remove();
          if (!list.querySelector('.saved-post-card')) {
            if (cursor !== null) load(false);
            else showEmpty();
          }
        },180);
      }
      Conecta.toast('Publicação removida dos salvos.');
    } catch (error) {
      button.disabled = false;
      Conecta.toast(error.message || 'Não foi possível remover a publicação.');
    }
  });

  if (loadSentinel && 'IntersectionObserver' in window) {
    const savedObserver = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting) && cursor !== null && !loading) load(false);
    }, { rootMargin: '500px 0px' });
    savedObserver.observe(loadSentinel);
  }

  (async () => {
    try {
      const session = await Conecta.api('/api/me');
      if (!session.usuario) return window.location.replace('/pages/login.html');
      backLink.href = session.usuario.tipo === 'empresa' ? '/pages/empresa.html' : '/pages/candidato.html';
      await load(true);
    } catch (error) {
      list.innerHTML = '<div class="saved-error-state"><h2>Não foi possível verificar sua conta</h2><p>' + esc(error.message || 'Atualize a página para tentar novamente.') + '</p><button type="button" data-retry-saved>Tentar novamente</button></div>';
      list.setAttribute('aria-busy','false');
    }
  })();
})();
