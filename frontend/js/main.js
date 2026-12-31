(() => {
  // Tela de carregamento padronizada para todas as páginas.
  (function telaDeCarregamento() {
    const NOMES_DE_PAGINA = {
      '': 'Início', 'index.html': 'Início', 'vagas.html': 'Vagas', 'vaga-detalhes.html': 'Vaga',
      'empresa-vagas.html': 'Vagas', 'publicacoes.html': 'Publicações', 'publicacoes-salvas.html': 'Salvos',
      'moderacao-publicacoes.html': 'Moderação', 'pesquisar.html': 'Comunidade', 'como-funciona.html': 'Como funciona',
      'sobre.html': 'Sobre', 'login.html': 'Login', 'cadastro.html': 'Cadastro', 'candidato.html': 'Painel',
      'empresa.html': 'Painel', 'configuracoes.html': 'Ajustes', 'candidato-perfil.html': 'Perfil',
      'empresa-perfil.html': 'Empresa', 'central-ajuda.html': 'Ajuda', 'termos-privacidade.html': 'Termos',
      'publicidade.html': 'Publicidade', 'solucoes-corporativas.html': 'Empresas', 'aplicativo.html': 'Aplicativo',
      'mais.html': 'Mais', 'acessibilidade.html': 'Acessibilidade'
    };
    const nomeDaPagina = caminho => {
      const arquivo = String(caminho || '').split('/').pop() || '';
      return NOMES_DE_PAGINA[arquivo] || 'Conecta';
    };
    const escapar = texto => String(texto || '').replace(/[&<>"']/g, c => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
    // Distingue a entrada no site das navegações entre páginas.
    let navegacaoInterna = false;
    try {
      navegacaoInterna = sessionStorage.getItem('ct-navegacao-interna') === '1';
      sessionStorage.removeItem('ct-navegacao-interna');
    } catch {}

    const mostrar = (opcoes = {}) => {
      const entrada = Boolean(opcoes.entrada);
      const painel = Boolean(opcoes.painel);
      const navegando = Boolean(opcoes.navegando);
      const nome = escapar(opcoes.nome || nomeDaPagina(location.pathname));
      window.__ctPreloaderInitialized = true;
      const tela = document.getElementById('ct-preloader') || document.createElement('div');
      tela.id = 'ct-preloader';
      tela.setAttribute('role', 'status');
      tela.setAttribute('aria-live', 'polite');
      const marca = '<img class="ct-pre-logo" src="/img/logo-conectatrabalho.svg" alt="" width="56" height="56" fetchpriority="high">' +
        '<p class="ct-pre-name" aria-hidden="true"><span>Conecta Trabalho</span></p>' +
        '<p class="ct-pre-sub" aria-hidden="true">Conectando talentos e oportunidades</p>';
      const pagina = '<p class="ct-pre-page" aria-hidden="true"><span>' + nome + '</span></p>' +
        '<p class="ct-pre-sub" aria-hidden="true">Conectando talentos e oportunidades</p>';
      tela.innerHTML = '<div class="ct-pre-inner">' + (entrada ? marca : pagina) +
        '<div class="ct-pre-bar"><i></i></div>' +
        '<div class="ct-pre-foot"><span class="ct-pre-status">' +
        (painel ? 'Preparando seu painel' : entrada ? 'Conectando ao Conecta Trabalho' : 'Abrindo ' + nome) +
        '</span><span class="ct-pre-pct">0%</span></div>' +
        '<span class="ct-sr-only">Carregando a página</span></div>';
      document.documentElement.classList.add('ct-loading');
      if (tela.parentNode !== document.documentElement) document.documentElement.appendChild(tela);
      document.documentElement.classList.remove('ct-pending');
      const barra = tela.querySelector('.ct-pre-bar i');
      const pct = tela.querySelector('.ct-pre-pct');
      const status = tela.querySelector('.ct-pre-status');
      const inicio = Date.now();
      const minimo = entrada ? 2600 : 1800;
      let valor = 0;
      const atualizar = v => {
        valor = v; barra.style.width = v + '%'; pct.textContent = Math.round(v) + '%';
        status.textContent = entrada
          ? (v < 35 ? 'Preparando' : v < 75 ? 'Conectando' : 'Quase lá')
          : (v < 35 ? 'Preparando' : v < 75 ? 'Carregando ' + nome : 'Quase lá');
      };
      const timer = setInterval(() => { if (valor < 90) atualizar(Math.min(90, valor + 6)); }, 120);
      if (navegando) {
        setTimeout(() => {
          if (document.getElementById('ct-preloader')) {
            try { sessionStorage.removeItem('ct-navegacao-interna'); } catch {}
            clearInterval(timer);
            tela.remove(); document.documentElement.classList.remove('ct-loading');
          }
        }, 8000);
        return;
      }
      let pronto = false, saiu = false;
      const painelPronto = painel
        ? new Promise(resolve => window.addEventListener('ct:painel-pronto', resolve, { once: true }))
        : Promise.resolve();
      const sair = () => {
        if (saiu) return;
        saiu = true; clearInterval(timer); atualizar(100);
        setTimeout(() => {
          tela.classList.add('is-leaving');
          document.documentElement.classList.remove('ct-loading');
          setTimeout(() => tela.remove(), 900);
        }, 250);
      };
      const tentarSair = () => {
        if (!pronto) return;
        const falta = minimo - (Date.now() - inicio);
        if (falta > 0) setTimeout(sair, falta); else sair();
      };
      const prontoDeVerdade = () => {
        const imagens = [...document.images].filter(img => !img.complete);
        const espera = Promise.all(imagens.map(img => new Promise(resolve => {
          img.addEventListener('load', resolve, { once: true });
          img.addEventListener('error', resolve, { once: true });
        })));
        const fontes = document.fonts?.ready || Promise.resolve();
        Promise.race([
          Promise.all([espera, fontes, painelPronto]),
          new Promise(resolve => setTimeout(resolve, painel ? 5800 : entrada ? 4000 : 2500))
        ]).then(() => { pronto = true; tentarSair(); }, () => { pronto = true; tentarSair(); });
      };
      if (document.readyState === 'complete') prontoDeVerdade();
      else window.addEventListener('load', prontoDeVerdade, { once: true });
      setTimeout(() => { pronto = true; sair(); }, entrada ? 6000 : 4500);
    };

    let painel = false;
    try { painel = sessionStorage.getItem('ct-entrou-no-painel') === '1'; sessionStorage.removeItem('ct-entrou-no-painel'); } catch {}
    mostrar({ entrada: !navegacaoInterna, painel, nome: nomeDaPagina(location.pathname) });

    document.addEventListener('click', event => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest && event.target.closest('a[href]');
      if (!link || link.target === '_blank' || link.hasAttribute('download')) return;
      let destino;
      try { destino = new URL(link.href, location.href); } catch { return; }
      if (destino.origin !== location.origin || (destino.pathname === location.pathname && destino.hash)) return;
      try { sessionStorage.setItem('ct-navegacao-interna', '1'); } catch {}
      mostrar({ navegando: true, nome: nomeDaPagina(destino.pathname) });
    }, false);

    const TEMPO_AUSENCIA_LONGA_MS = 5 * 60 * 1000;
    let ocultoDesde = 0;
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { ocultoDesde = Date.now(); return; }
      // Só reapresenta o carregamento se o usuário ficou pelo menos 5 minutos fora da aba.
      const tempoFora = ocultoDesde ? Date.now() - ocultoDesde : 0;
      if (tempoFora >= TEMPO_AUSENCIA_LONGA_MS) {
        mostrar({ entrada: true, nome: nomeDaPagina(location.pathname) });
      }
      ocultoDesde = 0;
    });
  })();
  // Skeletons aparecem dentro do conteúdo que está aguardando dados, sem cobrir a página.
  const skeletonTemplates = {
    jobDetail: `
      <div class="ct-skeleton-job-layout" aria-hidden="true">
        <div class="ct-skeleton-stack">
          <section class="ct-skeleton-panel">
            <div class="ct-skeleton-row"><i class="ct-skeleton-block ct-skeleton-company-mark"></i><div class="ct-skeleton-copy"><i class="ct-skeleton-line ct-w-55"></i><i class="ct-skeleton-line ct-w-35"></i></div></div>
            <i class="ct-skeleton-line ct-skeleton-heading ct-w-80"></i><i class="ct-skeleton-line ct-w-65"></i>
            <div class="ct-skeleton-actions"><i></i><i></i></div>
          </section>
          <section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-45"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-75"></i><i class="ct-skeleton-line ct-w-90"></i></section>
          <section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-35"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-70"></i></section>
          <section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-45"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-80"></i></section>
          <section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-40"></i><div class="ct-skeleton-media-grid"><i></i><i></i><i></i></div></section>
        </div>
        <aside class="ct-skeleton-panel ct-skeleton-facts"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-75"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-70"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-60"></i><i class="ct-skeleton-line"></i></aside>
      </div>`,
    jobCards: `<div class="ct-skeleton-job-grid" aria-hidden="true">${Array.from({length:6},()=>'<article class="ct-skeleton-panel ct-skeleton-job-card"><div class="ct-skeleton-job-top"><div class="ct-skeleton-job-company"><i class="ct-skeleton-block ct-skeleton-small-mark"></i><i class="ct-skeleton-line ct-w-45"></i></div><i class="ct-skeleton-job-tag"></i></div><i class="ct-skeleton-line ct-skeleton-job-title ct-w-80"></i><div class="ct-skeleton-job-description"><i></i><i></i></div><div class="ct-skeleton-job-meta"><div><i></i><i></i></div><div><i></i><i></i></div><div><i></i><i></i></div></div><div class="ct-skeleton-job-bottom"><div><i></i><i></i></div><i class="ct-skeleton-job-button"></i></div></article>').join('')}</div>`,
    companyProfile: `<div class="ct-skeleton-profile" aria-hidden="true"><section class="ct-skeleton-panel"><i class="ct-skeleton-cover"></i><div class="ct-skeleton-profile-identity"><i class="ct-skeleton-block ct-skeleton-profile-logo"></i><div class="ct-skeleton-copy"><i class="ct-skeleton-line ct-w-55"></i><i class="ct-skeleton-line ct-w-35"></i><i class="ct-skeleton-line ct-w-45"></i></div></div></section><div class="ct-skeleton-tabs"><i></i><i></i><i></i><i></i></div><section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-35"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-85"></i><i class="ct-skeleton-line ct-w-65"></i></section><section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-40"></i><div class="ct-skeleton-media-grid"><i></i><i></i><i></i></div></section></div>`,
    candidateProfile: `<div class="ct-skeleton-candidate" aria-hidden="true"><section class="ct-skeleton-panel"><div class="ct-skeleton-row"><i class="ct-skeleton-block ct-skeleton-candidate-avatar"></i><div class="ct-skeleton-copy"><i class="ct-skeleton-line ct-w-55"></i><i class="ct-skeleton-line ct-w-35"></i><i class="ct-skeleton-line ct-w-45"></i></div></div><div class="ct-skeleton-tags"><i></i><i></i><i></i></div><section class="ct-skeleton-inner-section"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-30"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-85"></i></section><section class="ct-skeleton-inner-section"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-40"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-70"></i></section><section class="ct-skeleton-inner-section"><i class="ct-skeleton-line ct-skeleton-subheading ct-w-35"></i><i class="ct-skeleton-line"></i></section></section></div>`,
    directory: `<div class="ct-skeleton-directory" aria-hidden="true">${Array.from({length:5},()=>'<div class="ct-skeleton-panel ct-skeleton-directory-row"><i class="ct-skeleton-block ct-skeleton-directory-avatar"></i><div class="ct-skeleton-copy"><i class="ct-skeleton-line ct-w-35"></i><i class="ct-skeleton-line ct-w-65"></i><i class="ct-skeleton-line ct-w-45"></i></div></div>').join('')}</div>`,
    companyJobs: `<div class="ct-skeleton-company-jobs" aria-hidden="true"><aside class="ct-skeleton-panel"><i class="ct-skeleton-line ct-w-70"></i>${Array.from({length:4},()=>'<div class="ct-skeleton-job-list-item"><i class="ct-skeleton-line ct-w-80"></i><i class="ct-skeleton-line ct-w-55"></i></div>').join('')}</aside><section class="ct-skeleton-panel"><i class="ct-skeleton-line ct-skeleton-heading ct-w-75"></i><i class="ct-skeleton-line ct-w-45"></i><div class="ct-skeleton-actions"><i></i><i></i></div><i class="ct-skeleton-line ct-skeleton-subheading ct-w-35"></i><i class="ct-skeleton-line"></i><i class="ct-skeleton-line ct-w-85"></i><i class="ct-skeleton-line ct-w-65"></i></section></div>`,
    reports: `<div class="ct-skeleton-directory" aria-hidden="true">${Array.from({length:4},()=>'<div class="ct-skeleton-panel ct-skeleton-report"><i class="ct-skeleton-line ct-w-35"></i><i class="ct-skeleton-line ct-w-80"></i><i class="ct-skeleton-line ct-w-65"></i><div class="ct-skeleton-actions"><i></i><i></i></div></div>').join('')}</div>`,
    line: `<i class="ct-skeleton-line ct-w-65" aria-hidden="true"></i>`
  };

  const skeletonStates = new WeakMap();
  const renderSkeleton = (target, type) => {
    const element = typeof target === 'string' ? document.querySelector(target) : target;
    if (!element || !skeletonTemplates[type]) return;

    const previous = skeletonStates.get(element);
    if (previous) {
      window.clearTimeout(previous.timer);
      previous.observer?.disconnect();
    }

    const state = { timer: null, observer: null };
    state.observer = new MutationObserver(() => {
      window.clearTimeout(state.timer);
      state.observer?.disconnect();
      skeletonStates.delete(element);
    });
    state.observer.observe(element, { childList: true });

    state.timer = window.setTimeout(() => {
      state.observer?.disconnect();
      element.classList.remove('empty-state');
      element.classList.add('ct-skeleton-container');
      element.setAttribute('aria-busy', 'true');
      element.innerHTML = skeletonTemplates[type];

      state.observer = new MutationObserver(() => {
        state.observer?.disconnect();
        element.classList.remove('ct-skeleton-container');
        element.removeAttribute('aria-busy');
        skeletonStates.delete(element);
      });
      state.observer.observe(element, { childList: true });
    }, 1000);

    skeletonStates.set(element, state);
  };

  [
    ['#job-detail-content', 'jobDetail'],
    ['#company-public-content', 'companyProfile'],
    ['#public-candidate-content', 'candidateProfile'],
    // Vagas controla seu próprio skeleton junto ao ciclo real da consulta.
    ['#company-jobs-content', 'companyJobs'],
    ['#directory-results', 'directory'],
    ['#moderation-list', 'reports'],
    ['#candidate-saved-jobs', 'directory'],
    ['#candidate-followed-companies', 'directory'],
    ['#candidate-company-notifications', 'directory'],
    ['#candidate-applications', 'directory'],
    ['#candidate-public-profile-status', 'line']
  ].forEach(([selector, type]) => {
    const target = document.querySelector(selector);
    if (target && /carregando|buscando/i.test(target.textContent || '')) renderSkeleton(target, type);
  });

  // Padroniza o cabeçalho da página inicial em todas as páginas públicas e autenticadas.
  const currentPath = window.location.pathname.replace(/\/+$/, '') || '/';
  const isAuthPage = /\/(login|cadastro)\.html$/i.test(currentPath);
  const isHomePage = currentPath === '/' || /\/index\.html$/i.test(currentPath);

  if (!isAuthPage && !isHomePage) {
    const currentHeader = document.querySelector('.site-header');
    if (currentHeader) {
      const template = document.createElement('template');
      template.innerHTML = `
        <header class="site-header">
          <a class="brand" href="/" aria-label="ConectaTrabalho - início">
            <img class="brand-mark-image" src="/img/logo-conectatrabalho.svg" alt="" width="38" height="38">
            <span>Conecta<span class="brand-light">Trabalho</span></span>
          </a>
          <button class="menu-toggle" id="menu-toggle" aria-label="Abrir menu" aria-expanded="false">
            <span></span><span></span><span></span>
          </button>
          <nav class="main-nav" id="main-nav" aria-label="Navegação principal">
            <a href="/">Início</a>
            <a href="/pages/vagas.html">Vagas</a>
            <a href="/pages/publicacoes.html">Publicações</a>
            <a href="/pages/como-funciona.html">Como funciona</a>
            <a href="/pages/sobre.html">Sobre</a>
            <a class="mobile-login-link" href="/pages/login.html">Entrar</a>
            <a class="mobile-register-link" href="/pages/cadastro.html">Cadastrar</a>
          </nav>
          <div class="header-actions">
            <a class="button button-outline button-small" href="/pages/login.html">Entrar</a>
            <a class="button button-primary button-small" href="/pages/cadastro.html">Cadastrar</a>
          </div>
        </header>`;
      currentHeader.replaceWith(template.content.firstElementChild);
    }
  }


  // Destaca o item de navegação correspondente à página atual.
  // A classe .active já possui a barra laranja definida no CSS compartilhado.
  const normalizeNavPath = value => {
    const path = new URL(value, window.location.origin).pathname.replace(/\/+$/, '') || '/';
    return path.toLowerCase();
  };
  const currentNavPath = normalizeNavPath(window.location.pathname);
  const navAliases = [
    { matches: path => path === '/' || path === '/index.html', target: '/' },
    { matches: path => /\/(vagas|vaga-detalhes)\.html$/.test(path), target: '/pages/vagas.html' },
    { matches: path => /\/(publicacoes|publicacoes-salvas)\.html$/.test(path), target: '/pages/publicacoes.html' },
    { matches: path => /\/como-funciona\.html$/.test(path), target: '/pages/como-funciona.html' },
    { matches: path => /\/sobre\.html$/.test(path), target: '/pages/sobre.html' }
  ];
  const activeNavAlias = navAliases.find(alias => alias.matches(currentNavPath));
  document.querySelectorAll('.site-header .main-nav a').forEach(link => {
    const isCurrent = Boolean(activeNavAlias) &&
      normalizeNavPath(link.getAttribute('href') || link.href) === activeNavAlias.target;
    link.classList.toggle('active', isCurrent);
    if (isCurrent) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });

  const api = async (url, options = {}) => {
    const response = await fetch(url, {
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
      ...options
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.erro || 'Não foi possível concluir a solicitação.');
    return data;
  };

  // Inicia a validação da sessão assim que o script é executado, com limite de espera.
  const headerSessionRequest = document.querySelector('.site-header .header-actions')
    ? (() => {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 12000);
        return api('/api/me', { signal: controller.signal })
          .then(session => ({ ok: true, session }))
          .catch(error => ({ ok: false, error }))
          .finally(() => clearTimeout(timeout));
      })()
    : null;

  // Restaura o cabeçalho autenticado imediatamente quando a última sessão foi confirmada.
  // A API continua sendo a autoridade: se a sessão expirou, o cabeçalho de visitante é restaurado.
  const headerAuthCacheKey = 'conecta-header-authenticated';
  const cachedHeaderAuthState = localStorage.getItem(headerAuthCacheKey);
  const cachedHeaderIsAuthenticated = cachedHeaderAuthState === '1';
  const cachedHeaderActions = document.querySelector('.site-header .header-actions');

  // Visitantes já identificados não precisam esperar outra consulta à API
  // para mostrar Entrar/Cadastrar em cada navegação.
  if (!cachedHeaderIsAuthenticated) {
    const header = document.querySelector('.site-header');
    header?.setAttribute('data-auth-state', 'ready');
    header?.querySelectorAll('.mobile-login-link, .mobile-register-link, a[href*="login.html"], a[href*="cadastro.html"]').forEach(link => {
      link.hidden = false;
    });
    if (cachedHeaderActions) cachedHeaderActions.style.visibility = '';
  }

  if (cachedHeaderIsAuthenticated && cachedHeaderActions) {
    const cachedHeader = cachedHeaderActions.closest('.site-header');
    cachedHeader?.querySelectorAll('.mobile-login-link, .mobile-register-link, a[href*="login.html"], a[href*="cadastro.html"]').forEach(link => { link.hidden = true; });
    cachedHeaderActions.style.visibility = 'hidden';

    const cachedSearch = document.createElement('form');
    cachedSearch.className = 'site-header-search site-header-search-pending';
    cachedSearch.setAttribute('role', 'search');
    cachedSearch.setAttribute('aria-label', 'Pesquisar pessoas e empresas');
    cachedSearch.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" name="q" maxlength="100" placeholder="Pesquisar" aria-label="Pesquisar pessoas e empresas" autocomplete="off">';
    cachedHeader?.insertBefore(cachedSearch, cachedHeaderActions);

    let cachedProfile = {};
    try { cachedProfile = JSON.parse(localStorage.getItem('conecta-header-profile-cache') || '{}'); } catch {}
    const cachedMenu = document.createElement('div');
    cachedMenu.className = 'account-menu account-menu-pending';
    const cachedTrigger = document.createElement('button');
    cachedTrigger.type = 'button';
    cachedTrigger.className = 'account-menu-trigger';
    cachedTrigger.setAttribute('aria-label', 'Carregando menu da conta');
    cachedTrigger.setAttribute('aria-haspopup', 'true');
    cachedTrigger.setAttribute('aria-expanded', 'false');
    if (typeof cachedProfile.fotoPerfil === 'string' && cachedProfile.fotoPerfil) {
      const avatar = document.createElement('img');
      avatar.src = cachedProfile.fotoPerfil;
      avatar.alt = '';
      avatar.decoding = 'async';
      cachedTrigger.appendChild(avatar);
    } else {
      cachedTrigger.textContent = String(cachedProfile.nome || 'CT').trim().split(/\\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'CT';
    }
    const cachedChevron = document.createElement('span');
    cachedChevron.className = 'account-menu-chevron';
    cachedChevron.setAttribute('aria-hidden', 'true');
    cachedChevron.innerHTML = '<svg viewBox="0 0 16 16" focusable="false"><path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    cachedTrigger.appendChild(cachedChevron);
    cachedMenu.appendChild(cachedTrigger);
    cachedHeaderActions.prepend(cachedMenu);
    cachedHeaderActions.style.visibility = 'visible';
  }

  // Mantém as notificações existentes e temporárias; apenas a posição visual é centralizada.
  let toastTimer;
  let toastDrainTimer;
  const dismissToast = () => {
    const element = document.getElementById('toast');
    if (!element || !element.classList.contains('show') || element.classList.contains('is-draining')) return;
    clearTimeout(toastTimer);
    element.classList.add('is-draining');
    toastDrainTimer = setTimeout(() => {
      element.classList.remove('show', 'is-draining');
    }, 620);
  };

  // Qualquer clique inicia o efeito de sucção do aviso para cima.
  // O listener em captura evita interferir na ação do próprio botão clicado.
  document.addEventListener('click', dismissToast, true);

  const toast = message => {
    const element = document.getElementById('toast');
    if (!element || message === undefined || message === null || String(message).trim() === '') return;
    clearTimeout(toastTimer);
    clearTimeout(toastDrainTimer);
    element.classList.remove('is-draining');
    element.textContent = String(message);
    element.classList.add('show');
    toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
  };

  const redirectByUser = user => {
    if (!user) return;
    try { sessionStorage.setItem('ct-entrou-no-painel', '1'); } catch {}
    window.location.href = user.tipo === 'empresa' ? '/pages/empresa.html' : '/pages/candidato.html';
  };

  document.addEventListener('DOMContentLoaded', () => {
    document.querySelectorAll('input[type="password"]').forEach(input => {
      const wrapper = document.createElement('span');
      wrapper.className = 'password-field';
      input.parentNode.insertBefore(wrapper, input);
      wrapper.appendChild(input);

      const toggleButton = document.createElement('button');
      toggleButton.type = 'button';
      toggleButton.className = 'password-toggle';
      toggleButton.setAttribute('aria-label', 'Mostrar senha');
      toggleButton.setAttribute('aria-pressed', 'false');
      const eyeIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
      toggleButton.innerHTML = eyeIcon;
      const hiddenIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"/></svg>';
      toggleButton.addEventListener('click', () => {
        const visible = input.type === 'password';
        input.type = visible ? 'text' : 'password';
        toggleButton.innerHTML = visible ? hiddenIcon : eyeIcon;
        toggleButton.setAttribute('aria-label', visible ? 'Ocultar senha' : 'Mostrar senha');
        toggleButton.setAttribute('aria-pressed', String(visible));
      });
      wrapper.appendChild(toggleButton);
    });

    const year = document.getElementById('current-year');
    if (year) year.textContent = new Date().getFullYear();

    // Tema claro/escuro compartilhado entre todas as páginas
    const authThemeSlot = document.querySelector('.auth-topbar .auth-theme-slot');
    const isMobileAuth = Boolean(authThemeSlot && window.matchMedia('(max-width: 760px)').matches);
    const themeButtonHost = document.body.classList.contains('auth-page') ? null : (isMobileAuth ? authThemeSlot : document.querySelector('.header-actions, .dashboard-user, .auth-intro'));
    const savedTheme = localStorage.getItem('conecta-theme') || 'light';
    const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
    const resolveTheme = preference => preference === 'system' ? (systemTheme.matches ? 'dark' : 'light') : preference;
    const applyTheme = preference => {
      const theme = resolveTheme(preference);
      document.documentElement.dataset.theme = theme;
      document.querySelectorAll('img[data-theme-light][data-theme-dark]').forEach(image => {
        image.src = theme === 'dark' ? image.dataset.themeDark : image.dataset.themeLight;
      });
      if (!themeButton) return;
      const dark = theme === 'dark';
      themeButton.setAttribute('aria-label', dark ? 'Ativar tema claro' : 'Ativar tema escuro');
      themeButton.setAttribute('aria-pressed', String(dark));
      themeButton.innerHTML = dark
        ? '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"></path></svg>'
        : '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.5 14.2A8.5 8.5 0 0 1 9.8 3.5 8.5 8.5 0 1 0 20.5 14.2Z"></path></svg>';
    };
    let themeButton = null;
    if (themeButtonHost) {
      themeButton = document.createElement('button');
      themeButton.type = 'button';
      themeButton.className = 'theme-toggle';
      if (themeButtonHost.classList.contains('auth-theme-slot')) {
        themeButtonHost.appendChild(themeButton);
      } else if (themeButtonHost.classList.contains('auth-intro')) {
        themeButtonHost.insertBefore(themeButton, themeButtonHost.children[1] || null);
      } else {
        themeButtonHost.insertBefore(themeButton, themeButtonHost.firstElementChild);
      }
      themeButton.addEventListener('click', () => {
        const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
        localStorage.setItem('conecta-theme', nextTheme);
        applyTheme(nextTheme);
        guardarCoresOriginais();
      });
    }
    applyTheme(savedTheme);
    systemTheme.addEventListener('change', () => {
      if ((localStorage.getItem('conecta-theme') || 'light') === 'system') applyTheme('system');
    });
    window.addEventListener('conecta:theme-change', event => applyTheme(event.detail?.preference || localStorage.getItem('conecta-theme') || 'light'));


    // Acessibilidade removida do site: limpa efeitos salvos antes da remoção.
    try { localStorage.removeItem('conecta-accessibility'); } catch {}
    ['a11y-contrast','a11y-links','a11y-readable','a11y-spacing','a11y-motion','a11y-focus'].forEach(c => document.body.classList.remove(c));
    delete document.body.dataset.a11yFont;


    // Botão global de voltar ao topo: existe em todas as páginas que carregam main.js.
    let backToTop = document.getElementById('back-to-top');

    if (!backToTop) {
      backToTop = document.createElement('button');
      backToTop.type = 'button';
      backToTop.id = 'back-to-top';
      backToTop.className = 'back-to-top';
      backToTop.setAttribute('aria-label', 'Voltar ao topo');
      backToTop.title = 'Voltar ao topo';
      backToTop.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 14 6-6 6 6"></path></svg>';
      document.body.appendChild(backToTop);
    }

    // A página precisa permitir pelo menos 300 px de rolagem.
    // A seta só aparece depois que o usuário desce aproximadamente três etapas.
    const scrollThreshold = 300;
    const pageCanScroll = () =>
      document.documentElement.scrollHeight > window.innerHeight + scrollThreshold;

    const updateBackToTop = () => {
      const canScroll = pageCanScroll();
      const shouldShow = canScroll && window.scrollY >= scrollThreshold;
      backToTop.classList.toggle('is-visible', shouldShow);
      backToTop.setAttribute('aria-hidden', String(!shouldShow));
      backToTop.tabIndex = shouldShow ? 0 : -1;
    };

    window.addEventListener('scroll', updateBackToTop, { passive: true });
    window.addEventListener('resize', updateBackToTop);
    updateBackToTop();

    backToTop.addEventListener('click', () => {
      const reduceMotion = document.body.classList.contains('a11y-motion') ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      window.scrollTo({
        top: 0,
        behavior: reduceMotion ? 'auto' : 'smooth'
      });
    });

    // Troca as cores de hover usando a cor original guardada antes da interação.
    const buttonSelector = 'button:not(.menu-toggle):not(.accessibility-launcher):not(.password-toggle), .button:not(.menu-toggle):not(.accessibility-launcher):not(.password-toggle), input[type="submit"], input[type="button"], input[type="reset"]';
    const originalButtonBackgrounds = new WeakMap();

    function guardarCorOriginal(button) {
      const background = window.getComputedStyle(button).backgroundColor;
      const rgb = background.match(/[\d.]+/g);
      if (!rgb || rgb.length < 3 || Number(rgb[3] ?? 1) === 0) return;
      originalButtonBackgrounds.set(button, background);
    }

    function guardarCoresOriginais(root = document) {
      if (root.matches?.(buttonSelector)) guardarCorOriginal(root);
      root.querySelectorAll?.(buttonSelector).forEach(guardarCorOriginal);
    }

    function aplicarCorOposta(button) {
      const background = originalButtonBackgrounds.get(button);
      if (!background) return;
      const rgb = background.match(/[\d.]+/g);
      if (!rgb || rgb.length < 3) return;

      const [r, g, b] = rgb.slice(0, 3).map(Number);
      const isOrange = r > g * 1.2 && r > b * 1.35;
      const isBlue = b > r * 1.15 && b > g * 1.02;

      if (isOrange) {
        button.style.setProperty('--button-hover-fill', '#142b49');
        button.style.setProperty('--button-hover-text', '#ffffff');
      } else if (isBlue) {
        button.style.setProperty('--button-hover-fill', '#f0a078');
        button.style.setProperty('--button-hover-text', '#171717');
      } else {
        button.style.setProperty('--button-hover-fill', '#142b49');
        button.style.setProperty('--button-hover-text', '#ffffff');
      }
    }

    // Captura os botões existentes e também os inseridos dinamicamente.
    guardarCoresOriginais();
    const buttonObserver = new MutationObserver(records => {
      records.forEach(record => record.addedNodes.forEach(node => {
        if (node.nodeType === Node.ELEMENT_NODE) guardarCoresOriginais(node);
      }));
    });
    buttonObserver.observe(document.body, { childList: true, subtree: true });

    document.addEventListener('pointerover', event => {
      const button = event.target.closest?.(buttonSelector);
      if (!button || button.contains(event.relatedTarget)) return;
      aplicarCorOposta(button);
    });

    document.addEventListener('pointerout', event => {
      const button = event.target.closest?.(buttonSelector);
      if (!button || button.contains(event.relatedTarget)) return;
      button.style.removeProperty('--button-hover-fill');
      button.style.removeProperty('--button-hover-text');
    });

    // Efeito magnético nos links do menu: eles acompanham suavemente o cursor.
    const magneticLinks = document.querySelectorAll('.site-header .main-nav a');
    if (window.matchMedia('(pointer: fine)').matches && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      magneticLinks.forEach(link => {
        link.addEventListener('pointermove', event => {
          const rect = link.getBoundingClientRect();
          const dx = event.clientX - (rect.left + rect.width / 2);
          const dy = event.clientY - (rect.top + rect.height / 2);
          link.style.setProperty('--magnetic-x', (dx * 0.16).toFixed(1) + 'px');
          link.style.setProperty('--magnetic-y', (dy * 0.16).toFixed(1) + 'px');
          link.classList.add('is-magnetic');
        });
        link.addEventListener('pointerleave', () => {
          link.classList.remove('is-magnetic');
          link.style.removeProperty('--magnetic-x');
          link.style.removeProperty('--magnetic-y');
        });
      });
    }

    const header = document.querySelector('.site-header');
    if (header) {
      const updateHeader = () => {
        const flutuante = window.scrollY > 24;
        header.classList.toggle('is-scrolled', flutuante);
        document.querySelector('.settings-sidebar')?.classList.toggle('is-scrolled', flutuante);
      };
      updateHeader();
      window.addEventListener('scroll', updateHeader, { passive: true });
    }
    const toggle = document.getElementById('menu-toggle');
    const nav = document.getElementById('main-nav');

    const sectionLinks = [...document.querySelectorAll('[data-section-link]')];
    const observedSections = sectionLinks
      .map(link => document.getElementById(link.dataset.sectionLink))
      .filter(Boolean);

    const setActiveSection = id => {
      sectionLinks.forEach(link => {
        const active = link.dataset.sectionLink === id;
        link.classList.toggle('active', active);
        if (active) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    };

    if (sectionLinks.length && observedSections.length) {
      const sectionObserver = new IntersectionObserver(entries => {
        const visible = entries
          .filter(entry => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActiveSection(visible.target.id);
      }, {
        rootMargin: '-25% 0px -55% 0px',
        threshold: [0, .15, .35, .6]
      });

      observedSections.forEach(section => sectionObserver.observe(section));

      sectionLinks.forEach(link => {
        link.addEventListener('click', () => {
          setActiveSection(link.dataset.sectionLink);
          if (nav && toggle) {
            nav.classList.remove('open');
            toggle.classList.remove('is-open');
            toggle.setAttribute('aria-expanded', 'false');
            toggle.setAttribute('aria-label', 'Abrir menu');
          }
        });
      });
    }
    if (toggle && nav) {
      const closeMenu = () => {
        nav.classList.remove('open');
        toggle.classList.remove('is-open');
        toggle.setAttribute('aria-expanded', 'false');
        toggle.setAttribute('aria-label', 'Abrir menu');
      };
      toggle.addEventListener('click', () => {
        const opened = nav.classList.toggle('open');
        toggle.classList.toggle('is-open', opened);
        toggle.setAttribute('aria-expanded', String(opened));
        toggle.setAttribute('aria-label', opened ? 'Fechar menu' : 'Abrir menu');
      });
      nav.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') closeMenu();
      });
    }
    document.querySelectorAll('[data-logout]').forEach(button => {
      button.addEventListener('click', async () => {
        try {
          localStorage.removeItem(headerAuthCacheKey);
          await api('/api/logout', { method: 'POST' });
          window.location.href = '/';
        } catch (error) { toast(error.message); }
      });
    });

    // Ações da conta no menu superior, em todas as páginas com cabeçalho.
    const publicHeaderActions = document.querySelector('.site-header .header-actions');
    if (publicHeaderActions) {
      headerSessionRequest.then(async sessionResult => {
        if (!sessionResult.ok) throw sessionResult.error;
        const user = sessionResult.session.usuario;
        if (!user) {
          // Memoriza também o estado de visitante para manter Entrar/Cadastrar visíveis
          // desde o primeiro instante nas próximas páginas, sem alternância no cabeçalho.
          localStorage.setItem(headerAuthCacheKey, '0');
          document.querySelectorAll('.site-header-search').forEach(search => search.remove());
          publicHeaderActions.querySelector('.account-menu-pending')?.remove();
          publicHeaderActions.style.visibility = '';
          document.querySelectorAll('.site-header .mobile-login-link, .site-header .mobile-register-link').forEach(link => { link.hidden = false; });
          document.querySelector('.site-header')?.setAttribute('data-auth-state', 'ready');
          return;
        }
        localStorage.setItem(headerAuthCacheKey, '1');

        // A chamada para criar conta é exclusiva de visitantes não autenticados.
        document.getElementById('footer-signup-cta')?.remove();

        // Usuário autenticado não precisa ver opções de entrar ou cadastrar.
        document.querySelectorAll('.site-header a[href*="login.html"], .site-header a[href*="cadastro.html"]').forEach(item => item.remove());

        const isCompany = user.tipo === 'empresa';
        const profileUrl = isCompany
          ? '/pages/empresa.html#company-profile-heading'
          : '/pages/candidato.html#meu-perfil';
        let profilePhoto = user.fotoPerfil || '';
        let profileName = isCompany ? (user.nomeEmpresa || user.nome) : user.nome;
        let profileSummary = isCompany ? 'Perfil da empresa no ConectaTrabalho' : 'Conheça meu perfil profissional';
        const profileDetailsRequest = api(isCompany ? '/api/empresa/perfil' : '/api/perfil')
          .then(data => {
            const profile = data.perfil || {};
            profilePhoto = profile.foto_perfil || profilePhoto;
            profileName = (isCompany ? profile.nome_empresa : profile.nome) || profileName;
            profileSummary = isCompany
              ? (profile.empresa_descricao_curta || profile.descricao || profile.empresa_setor || 'Conheça a empresa e suas oportunidades.')
              : (profile.titulo_profissional || profile.resumo_profissional || 'Complete seu perfil profissional.');
            try { localStorage.setItem('conecta-header-profile-cache', JSON.stringify({ fotoPerfil: profilePhoto, nome: profileName })); } catch {}
            return true;
          })
          .catch(error => {
            console.warn('Não foi possível carregar o resumo do perfil no menu:', error);
            return false;
          });

        const initials = String(profileName || 'CT').trim()
          .split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'CT';
        const wrapper = document.createElement('div');
        wrapper.className = 'account-menu';
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.className = 'account-menu-trigger';
        trigger.setAttribute('aria-label', 'Abrir menu da conta');
        trigger.setAttribute('aria-haspopup', 'true');
        trigger.setAttribute('aria-expanded', 'false');
        if (profilePhoto) {
          const photo = document.createElement('img');
          photo.src = profilePhoto;
          photo.alt = '';
          photo.loading = 'eager';
          photo.decoding = 'async';
          trigger.appendChild(photo);
        } else {
          trigger.textContent = initials;
        }
        const chevron = document.createElement('span');
        chevron.className = 'account-menu-chevron';
        chevron.setAttribute('aria-hidden', 'true');
        chevron.innerHTML = '<svg viewBox="0 0 16 16" focusable="false"><path d="m3.5 6 4.5 4 4.5-4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        trigger.appendChild(chevron);

        const dropdown = document.createElement('div');
        dropdown.className = 'account-menu-popover';
        dropdown.hidden = true;
        const profileCard = document.createElement('a');
        profileCard.className = 'account-menu-profile';
        profileCard.href = profileUrl;
        if (profilePhoto) {
          const cardPhoto = document.createElement('img');
          cardPhoto.src = profilePhoto;
          cardPhoto.alt = '';
          cardPhoto.loading = 'lazy';
          profileCard.appendChild(cardPhoto);
        } else {
          const cardInitials = document.createElement('span');
          cardInitials.className = 'account-menu-avatar-fallback';
          cardInitials.textContent = initials;
          profileCard.appendChild(cardInitials);
        }
        const profileCopy = document.createElement('span');
        profileCopy.className = 'account-menu-profile-copy';
        const name = document.createElement('strong');
        name.textContent = profileName || 'Minha conta';
        const summary = document.createElement('small');
        summary.textContent = profileSummary;
        profileCopy.append(name, summary);
        profileCard.appendChild(profileCopy);
        const profileArrow = document.createElement('span');
        profileArrow.className = 'account-menu-profile-arrow';
        profileArrow.setAttribute('aria-hidden', 'true');
        profileArrow.innerHTML = '<svg viewBox="0 0 16 16" focusable="false"><path d="M5 3h8v8M13 3 6 10" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
        profileCard.appendChild(profileArrow);

        const savedLink = document.createElement('a');
        savedLink.className = 'account-menu-item';
        savedLink.href = '/pages/publicacoes-salvas.html';
        savedLink.innerHTML = '<i class="fa-regular fa-bookmark" aria-hidden="true"></i><span>Publicações salvas</span>';

        const settingsLink = document.createElement('a');
        settingsLink.className = 'account-menu-item';
        settingsLink.href = '/pages/configuracoes.html';
        settingsLink.innerHTML = '<i class="fa-solid fa-gear" aria-hidden="true"></i><span>Configurações e privacidade</span>';

        const helpLink = document.createElement('a');
        helpLink.className = 'account-menu-item';
        helpLink.href = '/pages/central-ajuda.html';
        helpLink.innerHTML = '<i class="fa-regular fa-circle-question" aria-hidden="true"></i><span>Ajuda</span>';

        const logout = document.createElement('button');
        logout.type = 'button';
        logout.className = 'account-menu-item account-menu-logout';
        logout.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 4H5.75A1.75 1.75 0 0 0 4 5.75v12.5A1.75 1.75 0 0 0 5.75 20H10M14 8l4 4-4 4m4-4H9" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><span>Sair da conta</span>';
        logout.addEventListener('click', async () => {
          logout.disabled = true;
          try {
            localStorage.setItem(headerAuthCacheKey, '0');
            await api('/api/logout', { method: 'POST' });
            window.location.href = '/';
          } catch (error) {
            toast(error.message);
            logout.disabled = false;
          }
        });

        dropdown.append(profileCard, savedLink, settingsLink, helpLink, logout);
        trigger.addEventListener('click', () => {
          const opening = dropdown.hidden;
          dropdown.hidden = !opening;
          trigger.setAttribute('aria-expanded', String(opening));
        });
        document.addEventListener('click', event => {
          if (!wrapper.contains(event.target)) {
            dropdown.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
          }
        });
        document.addEventListener('keydown', event => {
          if (event.key === 'Escape') {
            dropdown.hidden = true;
            trigger.setAttribute('aria-expanded', 'false');
            trigger.focus();
          }
        });
        wrapper.append(trigger, dropdown);
        publicHeaderActions.querySelector('.account-menu-pending')?.remove();
        publicHeaderActions.prepend(wrapper);

        // O cabeçalho aparece assim que a sessão é confirmada; os detalhes do perfil chegam depois.
        void profileDetailsRequest.then(updated => {
          if (!updated) return;
          const updatedInitials = String(profileName || 'CT').trim()
            .split(/\s+/).slice(0, 2).map(part => part[0] || '').join('').toUpperCase() || 'CT';
          const existingTriggerPhoto = trigger.querySelector('img');
          if (profilePhoto) {
            if (existingTriggerPhoto) existingTriggerPhoto.src = profilePhoto;
            else {
              const photo = document.createElement('img');
              photo.src = profilePhoto;
              photo.alt = '';
              photo.loading = 'eager';
              photo.decoding = 'async';
              trigger.insertBefore(photo, chevron);
            }
          } else if (!existingTriggerPhoto) {
            trigger.firstChild && trigger.firstChild.nodeType === Node.TEXT_NODE
              ? trigger.firstChild.textContent = updatedInitials
              : trigger.insertBefore(document.createTextNode(updatedInitials), chevron);
          }
          const cardPhoto = profileCard.querySelector('img');
          const fallback = profileCard.querySelector('.account-menu-avatar-fallback');
          if (profilePhoto) {
            if (cardPhoto) cardPhoto.src = profilePhoto;
            else {
              const photo = document.createElement('img');
              photo.src = profilePhoto;
              photo.alt = '';
              photo.loading = 'lazy';
              profileCard.insertBefore(photo, profileCopy);
            }
            fallback?.remove();
          } else if (fallback) fallback.textContent = updatedInitials;
          name.textContent = profileName || 'Minha conta';
          summary.textContent = profileSummary;
        });

        // Barra de pesquisa posicionada entre a navegação e os controles da conta.
        {
          const searchForm = document.querySelector('.site-header-search') || document.createElement('form');
          searchForm.className = 'site-header-search';
          searchForm.setAttribute('role', 'search');
          searchForm.setAttribute('aria-label', 'Pesquisar pessoas e empresas');
          searchForm.innerHTML = '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i><input type="search" name="q" maxlength="100" placeholder="Pesquisar" aria-label="Pesquisar pessoas e empresas" autocomplete="off"><div class="search-suggestions" hidden><section class="search-suggestion-section" data-recent-section><h2><i class="fa-solid fa-clock-rotate-left" aria-hidden="true"></i> Pesquisas recentes</h2><div class="search-suggestion-list" data-recent-list></div></section><section class="search-suggestion-section"><h2><i class="fa-solid fa-arrow-trend-up" aria-hidden="true"></i> Mais populares na comunidade CONECTRA</h2><div class="search-suggestion-list" data-popular-list><p class="search-suggestion-empty">Carregando pesquisas...</p></div></section></div>';
          const searchInput = searchForm.querySelector('input');
          const suggestions = searchForm.querySelector('.search-suggestions');
          const recentList = searchForm.querySelector('[data-recent-list]');
          const recentSection = searchForm.querySelector('[data-recent-section]');
          const popularList = searchForm.querySelector('[data-popular-list]');
          const recentKey = 'conecta-search-recent-' + String(user.id || 'visitante');
          const readRecent = () => {
            try {
              const values = JSON.parse(localStorage.getItem(recentKey) || '[]');
              return Array.isArray(values) ? values.filter(value => typeof value === 'string').slice(0, 6) : [];
            } catch { return []; }
          };
          const renderSuggestionList = (host, values, emptyText, icon) => {
            host.replaceChildren();
            if (!values.length) {
              const empty = document.createElement('p');
              empty.className = 'search-suggestion-empty';
              empty.textContent = emptyText;
              host.appendChild(empty);
              return;
            }
            values.forEach(value => {
              const button = document.createElement('button');
              button.type = 'button';
              button.className = 'search-suggestion-item';
              button.innerHTML = '<i class="fa-solid ' + icon + '" aria-hidden="true"></i>';
              const label = document.createElement('span');
              label.textContent = value;
              button.appendChild(label);
              button.addEventListener('click', () => {
                searchInput.value = value;
                searchForm.requestSubmit();
              });
              host.appendChild(button);
            });
          };
          const refreshRecent = () => {
            const recent = readRecent();
            recentSection.hidden = !recent.length;
            renderSuggestionList(recentList, recent, 'Nenhuma pesquisa recente.', 'fa-clock-rotate-left');
          };
          const loadPopular = async () => {
            try {
              const data = await api('/api/pesquisas/populares');
              renderSuggestionList(popularList, data.pesquisas || [], 'Ainda não há pesquisas populares.', 'fa-arrow-trend-up');
            } catch {
              renderSuggestionList(popularList, [], 'Não foi possível carregar as pesquisas populares.', 'fa-arrow-trend-up');
            }
          };
          const openSuggestions = () => {
            refreshRecent();
            suggestions.hidden = false;
            loadPopular();
          };
          searchInput.addEventListener('focus', openSuggestions);
          searchInput.addEventListener('click', () => { if (suggestions.hidden) openSuggestions(); });
          document.addEventListener('pointerdown', event => {
            if (!searchForm.contains(event.target)) suggestions.hidden = true;
          });
          searchInput.addEventListener('keydown', event => {
            if (event.key === 'Escape') suggestions.hidden = true;
          });
          searchForm.addEventListener('submit', async event => {
            event.preventDefault();
            const value = searchInput.value.trim().slice(0, 100);
            if (value) {
              const recent = [value, ...readRecent().filter(item => item.toLocaleLowerCase('pt-BR') !== value.toLocaleLowerCase('pt-BR'))].slice(0, 6);
              try { localStorage.setItem(recentKey, JSON.stringify(recent)); } catch {}
              try { await api('/api/pesquisas/registrar', { method: 'POST', body: JSON.stringify({ termo: value }) }); } catch (error) { console.warn('Não foi possível registrar a pesquisa:', error); }
            }
            window.location.href = '/pages/pesquisar.html' + (value ? '?q=' + encodeURIComponent(value) : '');
          });
          const header = document.querySelector('.site-header');
          header.insertBefore(searchForm, publicHeaderActions.closest('.dashboard-user') || publicHeaderActions);
        }
        document.querySelector('.site-header')?.setAttribute('data-auth-state', 'ready');
      }).catch(error => {
        console.warn('Não foi possível validar a sessão do cabeçalho:', error);
        localStorage.removeItem(headerAuthCacheKey);
        document.querySelectorAll('.site-header-search').forEach(search => search.remove());
        publicHeaderActions.querySelector('.account-menu-pending')?.remove();
        publicHeaderActions.style.visibility = '';
        document.querySelectorAll('.site-header a[href*="login.html"], .site-header a[href*="cadastro.html"], .site-header .mobile-login-link, .site-header .mobile-register-link').forEach(link => {
          link.hidden = false;
        });
        document.querySelector('.site-header')?.setAttribute('data-auth-state', 'ready');
      });
    }

    // Registro do PWA: permite instalar o site e disponibiliza o modo offline básico.
    if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js', { scope: '/', updateViaCache: 'none' }).then(registration => registration.update())
          .catch(error => console.warn('Não foi possível registrar o PWA:', error));
      });
    }

    // Instalação iniciada pelo próprio usuário na página "Baixe o aplicativo".
    const installButton = document.getElementById('install-pwa-button');
    const installStatus = document.getElementById('install-pwa-status');
    let deferredInstallPrompt = null;
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone === true;
    const isAppleMobile = /iphone|ipad|ipod/i.test(navigator.userAgent);

    if (installButton && installStatus) {
      if (isStandalone) {
        installButton.hidden = true;
        installStatus.textContent = 'O ConectaTrabalho já está instalado neste dispositivo.';
      } else if (isAppleMobile) {
        installButton.hidden = true;
        installStatus.textContent = 'No iPhone ou iPad: abra esta página no Safari, toque em Compartilhar e escolha “Adicionar à Tela de Início”.';
      } else {
        installButton.hidden = false;
        installStatus.textContent = 'Se o navegador oferecer a instalação, use o botão abaixo para adicionar o ConectaTrabalho ao dispositivo.';
      }

      window.addEventListener('beforeinstallprompt', event => {
        event.preventDefault();
        deferredInstallPrompt = event;
        installButton.hidden = false;
        installStatus.textContent = 'O ConectaTrabalho está pronto para ser instalado neste dispositivo.';
      });

      installButton.addEventListener('click', async () => {
        if (!deferredInstallPrompt) {
          installStatus.textContent = 'A instalação ainda não está disponível neste navegador. Verifique se está usando um navegador compatível e se o site está em HTTPS ou localhost.';
          return;
        }
        deferredInstallPrompt.prompt();
        const choice = await deferredInstallPrompt.userChoice;
        deferredInstallPrompt = null;
        if (choice.outcome === 'accepted') {
          installButton.hidden = true;
          installStatus.textContent = 'Instalação solicitada. Procure o ConectaTrabalho na tela inicial ou na lista de aplicativos.';
        } else {
          installStatus.textContent = 'A instalação não foi concluída. Você pode tentar novamente quando o navegador oferecer essa opção.';
        }
      });

      window.addEventListener('appinstalled', () => {
        installButton.hidden = true;
        installStatus.textContent = 'ConectaTrabalho instalado com sucesso neste dispositivo.';
      });
    }

  });

  // Solicita a localização uma única vez por navegador e salva apenas cidade/estado.
  // A permissão em si é administrada pelo navegador; não armazenamos coordenadas GPS.
  const initializeSavedLocation = () => {
    const requestedKey = 'conecta-location-requested-v1';
    const pendingKey = 'conecta-location-pending-v1';

    const savePendingLocation = async () => {
      let pending;
      try { pending = JSON.parse(localStorage.getItem(pendingKey) || 'null'); } catch { pending = null; }
      if (!pending || !pending.cidade || !pending.estado) return;
      try {
        const session = await api('/api/me');
        if (!session.usuario) return;
        await api('/api/localizacao', {
          method: 'PUT',
          body: JSON.stringify({ cidade: pending.cidade, estado: pending.estado })
        });
        localStorage.removeItem(pendingKey);
      } catch (error) {
        console.warn('Não foi possível sincronizar a localização da conta:', error);
      }
    };

    // A localização só é solicitada quando a pessoa autorizou esse uso na conta.
    const initializeWithConsent = async () => {
      try {
        const session = await api('/api/me');
        if (!session.usuario) return;
        const result = await api('/api/preferencias');
        if (result.preferencias?.compartilharLocalizacao !== true) {
          localStorage.removeItem(pendingKey);
          localStorage.removeItem(requestedKey);
          return;
        }
        await savePendingLocation();
      } catch (_) {
        return;
      }

      if (localStorage.getItem(requestedKey) === '1') return;
      if (!window.isSecureContext || !navigator.geolocation) return;

      // Marca antes de abrir a solicitação para não repetir em cada navegação.
      localStorage.setItem(requestedKey, '1');
      navigator.geolocation.getCurrentPosition(async position => {
      try {
        const params = new URLSearchParams({
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude),
          localityLanguage: 'pt'
        });
        const response = await fetch('https://api.bigdatacloud.net/data/reverse-geocode-client?' + params.toString());
        if (!response.ok) throw new Error('Falha ao consultar a cidade.');
        const place = await response.json();
        const cidade = String(place.city || place.locality || '').trim().slice(0, 100);
        const estado = String(place.principalSubdivision || '').trim().slice(0, 100);
        if (cidade.length < 2 || estado.length < 2) return;

        // O navegador nunca envia as coordenadas ao servidor do ConectaTrabalho.
        localStorage.setItem(pendingKey, JSON.stringify({ cidade, estado }));
        await savePendingLocation();
      } catch (error) {
        console.warn('Não foi possível identificar a cidade pela localização:', error);
      }
    }, error => {
      // A pessoa pode continuar usando o site mesmo se negar ou não disponibilizar a localização.
      console.info('Localização não compartilhada:', error.message);
      }, {
        enableHighAccuracy: false,
        timeout: 12000,
        maximumAge: 3600000
      });
    };
    initializeWithConsent();
  };

  document.addEventListener('DOMContentLoaded', initializeSavedLocation);

  // Idiomas da interface: o português permanece como padrão.
  const interfaceTranslations = {
    en: {
      "Início":"Home","Vagas":"Jobs","Publicações":"Posts","Como funciona":"How it works","Sobre":"About",
      "Entrar":"Sign in","Cadastrar":"Sign up","Pesquisar":"Search","Configurações":"Settings",
      "Preferências da conta":"Account preferences","Acesso e segurança":"Access and security",
      "Visibilidade":"Visibility","Privacidade e Preferências":"Privacy and preferences",
      "Notificações":"Notifications","Preferências gerais":"General preferences",
      "Gerencie as informações e preferências da sua conta.":"Manage your account information and preferences.",
      "Personalize sua experiência no ConectaTrabalho.":"Customize your ConectaTrabalho experience.",
      "Idioma":"Language","Idioma da plataforma":"Platform language",
      "Escolha o idioma dos menus e textos do ConectaTrabalho.":"Choose the language for ConectaTrabalho menus and interface text.",
      "Alterar idioma":"Change language","Modo escuro":"Dark mode","Claro":"Light","Escuro":"Dark",
      "English (Inglês)":"English (English)","Español (Espanhol)":"Spanish (Spanish)",
      "Alterar idioma?":"Change language?","Você escolheu English. Deseja realmente alterar o idioma de toda a plataforma?":"You selected English. Do you really want to change the language of the entire platform?",
      "Idioma atual: Português (Brasil).":"Current language: Portuguese (Brazil).","Idioma atual: English.":"Current language: English.","Idioma atual: Español.":"Current language: Spanish.",
      "Salvando idioma...":"Saving language...","Não foi possível salvar o idioma.":"Could not save the language.",
      "Voltar ao painel":"Back to dashboard","Voltar":"Back","Cancelar":"Cancel","Confirmar":"Confirm",
      "Nome, localidade e setor":"Name, location and industry","Dados da empresa":"Company details",
      "Informações do perfil":"Profile information","Exibição":"Display","Gerenciamento de contas":"Account management",
      "Colocar conta em hibernação":"Hibernate account","Hibernar conta":"Hibernate account",
      "Encerrar e excluir conta":"Close and delete account","Termos e Privacidade":"Terms and Privacy",
      "Acessibilidade":"Accessibility","Central de Ajuda":"Help Center"
    },
    es: {
      "Início":"Inicio","Vagas":"Empleos","Publicações":"Publicaciones","Como funciona":"Cómo funciona","Sobre":"Acerca de",
      "Entrar":"Iniciar sesión","Cadastrar":"Registrarse","Pesquisar":"Buscar","Configurações":"Configuración",
      "Preferências da conta":"Preferencias de la cuenta","Acesso e segurança":"Acceso y seguridad",
      "Visibilidade":"Visibilidad","Privacidade e Preferências":"Privacidad y preferencias",
      "Notificações":"Notificaciones","Preferências gerais":"Preferencias generales",
      "Gerencie as informações e preferências da sua conta.":"Administra la información y las preferencias de tu cuenta.",
      "Personalize sua experiência no ConectaTrabalho.":"Personaliza tu experiencia en ConectaTrabalho.",
      "Idioma":"Idioma","Idioma da plataforma":"Idioma de la plataforma",
      "Escolha o idioma dos menus e textos do ConectaTrabalho.":"Elige el idioma de los menús y textos de ConectaTrabalho.",
      "Alterar idioma":"Cambiar idioma","Modo escuro":"Modo oscuro","Claro":"Claro","Escuro":"Oscuro",
      "English (Inglês)":"Inglés (English)","Español (Espanhol)":"Español",
      "Alterar idioma?":"¿Cambiar idioma?","Você escolheu English. Deseja realmente alterar o idioma de toda a plataforma?":"Elegiste English. ¿Realmente deseas cambiar el idioma de toda la plataforma?",
      "Idioma atual: Português (Brasil).":"Idioma actual: Portugués (Brasil).","Idioma atual: English.":"Idioma actual: Inglés.","Idioma atual: Español.":"Idioma actual: Español.",
      "Salvando idioma...":"Guardando idioma...","Não foi possível salvar o idioma.":"No se pudo guardar el idioma.",
      "Voltar ao painel":"Volver al panel","Voltar":"Volver","Cancelar":"Cancelar","Confirmar":"Confirmar",
      "Nome, localidade e setor":"Nombre, ubicación y sector","Dados da empresa":"Datos de la empresa",
      "Informações do perfil":"Información del perfil","Exibição":"Visualización","Gerenciamento de contas":"Administración de cuentas",
      "Colocar conta em hibernação":"Poner la cuenta en hibernación","Hibernar conta":"Hibernar cuenta",
      "Encerrar e excluir conta":"Cerrar y eliminar cuenta","Termos e Privacidade":"Términos y privacidad",
      "Acessibilidade":"Accesibilidad","Central de Ajuda":"Centro de ayuda"
    }
  };
    // Vocabulário compartilhado das páginas públicas, painéis e fluxos de conta.
    Object.assign(interfaceTranslations.en, {
      "← Voltar para o início":"← Back to home","← Voltar para as vagas":"← Back to jobs","← Voltar à pesquisa":"← Back to search","← Voltar para o meu perfil":"← Back to my profile",
      "BEM-VINDO DE VOLTA":"WELCOME BACK","Seu próximo passo profissional começa aqui.":"Your next career step starts here.","Entre na sua conta e continue conectado a novas oportunidades.":"Sign in to your account and stay connected to new opportunities.","SUA CONTA":"YOUR ACCOUNT","Entrar na conta":"Sign in to your account","Informe seus dados para continuar.":"Enter your details to continue.","E-mail":"Email","Senha":"Password","Ainda não tem conta?":"Don't have an account?","Cadastre-se":"Sign up",
      "FAÇA PARTE":"JOIN US","Conecte seu próximo passo ao lugar certo.":"Connect your next step to the right place.","Crie sua conta para encontrar vagas ou divulgar oportunidades.":"Create an account to find jobs or publish opportunities.","Criar conta":"Create account","Preencha os dados para começar.":"Fill in your details to get started.","Quero me cadastrar como":"I want to register as","Candidato":"Candidate","Empresa ou comércio":"Company or business","Nome completo":"Full name","Razão social":"Legal business name","Nome fantasia":"Trade name","Telefone (opcional)":"Phone (optional)","Cidade":"City","Usar minha localização":"Use my location","Com sua autorização, podemos preencher a cidade automaticamente.":"With your permission, we can fill in your city automatically.","Confirmar senha":"Confirm password","Termos e preferências":"Terms and preferences","Li e aceito os":"I have read and accept the","Termos de Uso e a Política de Privacidade":"Terms of Use and Privacy Policy","(Obrigatório)":"(Required)","Permitir uso da minha localização":"Allow use of my location","Tentar iniciar vídeos com áudio":"Try to start videos with sound","Código de confirmação":"Confirmation code","Confirmar e criar conta":"Confirm and create account","Voltar e corrigir os dados":"Go back and correct details","Já tem uma conta?":"Already have an account?","Código enviado com sucesso!":"Code sent successfully!","Enviamos um código de confirmação para:":"We sent a confirmation code to:","O código pode chegar à sua":"The code may arrive in your","Caixa de Entrada":"Inbox","ou à pasta":"or your","Spam":"Spam folder","do seu e-mail.":"email.","Abrir e-mail":"Open email","Fechar":"Close",
      "OPORTUNIDADES":"OPPORTUNITIES","Encontre sua próxima vaga":"Find your next job","Pesquise oportunidades em Capelinha e cidades próximas.":"Search for opportunities in Capelinha and nearby towns.","Cargo ou palavra-chave":"Job title or keyword","Buscar":"Search","Vagas disponíveis":"Available jobs","Mais recentes primeiro":"Newest first","Carregando vagas...":"Loading jobs...","Carregando detalhes da oportunidade...":"Loading job details...","Carregando perfil da empresa...":"Loading company profile...","Carregando perfil profissional...":"Loading professional profile...",
      "ÁREA EXCLUSIVA":"MEMBERS ONLY","Você precisa ter uma conta para ver as publicações":"You need an account to view posts","Crie uma conta gratuita para acessar as publicações e interagir com candidatos e empresas.":"Create a free account to access posts and interact with candidates and companies.","Voltar para a página anterior":"Go back to the previous page","Criar minha conta":"Create my account","COMUNIDADE CONECTATRABALHO":"CONECTATRABALHO COMMUNITY","Acompanhe novidades, projetos e momentos compartilhados por candidatos e empresas.":"Follow updates, projects and moments shared by candidates and companies.","Criar":"Create","Criar publicação":"Create post","COMPARTILHE COM A COMUNIDADE":"SHARE WITH THE COMMUNITY","O que você gostaria de compartilhar?":"What would you like to share?","Fotos":"Photos","Vídeos":"Videos","Selecione fotos para carregar":"Select photos to upload","Ou arraste e solte-as aqui. Carregue até 10 fotos por publicação.":"Or drag and drop them here. Upload up to 10 photos per post.","Selecionar fotos":"Select photos","Selecionar vídeo":"Select video","Tamanho e quantidade":"Size and quantity","Até 10 fotos por publicação, com no máximo 20 MB por foto.":"Up to 10 photos per post, maximum 20 MB per photo.","Formatos de arquivo":"File formats","Proporções recomendadas":"Recommended aspect ratios","Tamanho e duração":"Size and duration","Até 150 MB por vídeo, com duração máxima de 60 segundos.":"Up to 150 MB per video, with a maximum duration of 60 seconds.","Resoluções recomendadas":"Recommended resolutions","Detalhes":"Details","Título":"Title","Descrição":"Description","Hashtag":"Hashtag","Link":"Link","@ Mencionar":"@ Mention","Cole um link ou escreva":"Paste a link or type","Depois de publicar, links e hashtags poderão ser clicados.":"After publishing, links and hashtags can be clicked.","Arraste e solte para reordenar.":"Drag and drop to reorder.","Adicionar fotos":"Add photos","Feed":"Feed","Perfil":"Profile","Seu título aparecerá aqui":"Your title will appear here","Sua descrição aparecerá aqui.":"Your description will appear here.","Preparando arquivos...":"Preparing files...","Os limites e formatos informados são verificados durante o envio.":"The specified limits and formats are checked during upload.","Publicar":"Publish","Mais recentes":"Most recent","Publicações da comunidade":"Community posts","Carregando publicações...":"Loading posts...","Carregar mais":"Load more","Interaja com a publicação e salve conteúdos para consultar depois.":"Interact with posts and save content to view later.","AJUDE A MANTER A COMUNIDADE SEGURA":"HELP KEEP THE COMMUNITY SAFE","Denunciar publicação":"Report post","Selecione o motivo que melhor descreve o problema. A denúncia será enviada para análise.":"Select the reason that best describes the issue. Your report will be reviewed.","Motivo da denúncia":"Reason for report","Selecione um motivo":"Select a reason","Conteúdo ofensivo ou discriminatório":"Offensive or discriminatory content","Informação falsa ou enganosa":"False or misleading information","Spam ou publicidade inadequada":"Spam or inappropriate advertising","Conteúdo impróprio":"Inappropriate content","Fraude ou tentativa de golpe":"Fraud or attempted scam","Outro motivo":"Other reason","Conte o que aconteceu":"Tell us what happened","Enviar denúncia":"Submit report",
      "CONECTE-SE":"CONNECT","Encontre pessoas e empresas":"Find people and companies","Descubra profissionais e conheça empresas que fazem parte do ConectaTrabalho.":"Discover professionals and companies that are part of ConectaTrabalho.","Pesquisar pessoas ou empresas":"Search for people or companies","Todos":"All","Pessoas":"People","Empresas":"Companies","Carregando resultados...":"Loading results...","Carregando...":"Loading...",
      "Painel do candidato | ConectaTrabalho":"Candidate dashboard | ConectaTrabalho","Painel da empresa | ConectaTrabalho":"Company dashboard | ConectaTrabalho","Buscar vagas | ConectaTrabalho":"Find jobs | ConectaTrabalho","Detalhes da vaga | ConectaTrabalho":"Job details | ConectaTrabalho","Publicações | ConectaTrabalho":"Posts | ConectaTrabalho","Pesquisar | ConectaTrabalho":"Search | ConectaTrabalho","Entrar | ConectaTrabalho":"Sign in | ConectaTrabalho","Cadastrar | ConectaTrabalho":"Sign up | ConectaTrabalho","Como funciona | ConectaTrabalho":"How it works | ConectaTrabalho","Sobre | ConectaTrabalho":"About | ConectaTrabalho","Central de Ajuda | ConectaTrabalho":"Help Center | ConectaTrabalho","Acessibilidade | ConectaTrabalho":"Accessibility | ConectaTrabalho","Termos e Privacidade | ConectaTrabalho":"Terms and Privacy | ConectaTrabalho","Publicidade | ConectaTrabalho":"Advertising | ConectaTrabalho","Soluções corporativas | ConectaTrabalho":"Business solutions | ConectaTrabalho","Baixe o aplicativo | ConectaTrabalho":"Download the app | ConectaTrabalho","Mais | ConectaTrabalho":"More | ConectaTrabalho","Configurações e privacidade | ConectaTrabalho":"Settings and privacy | ConectaTrabalho","PERFIL PROFISSIONAL":"PROFESSIONAL PROFILE","Seu nome":"Your name","Adicione seu título profissional":"Add your professional headline","Cidade não informada":"City not provided","Editar perfil":"Edit profile","Telefone não informado":"Phone not provided","Total de candidaturas":"Total applications","Inscrições realizadas":"Applications submitted","Em andamento":"In progress","Aguardando retorno":"Awaiting response","Entrevistas":"Interviews","Etapa de entrevista":"Interview stage","Sobre mim":"About me","Apresentação e resumo profissional.":"Professional introduction and summary.","Conte um pouco sobre sua trajetória, seus conhecimentos e seus pontos fortes.":"Tell us about your background, knowledge and strengths.","Objetivos profissionais":"Career goals","Oportunidades que você procura.":"The opportunities you are looking for.","Adicione seus objetivos profissionais.":"Add your career goals.","Tipo de oportunidade não informado":"Opportunity type not provided","Modalidade não informada":"Work arrangement not provided","Experiência profissional":"Work experience","Adicione suas experiências profissionais.":"Add your work experience.","Formação acadêmica":"Education","Exiba suas qualificações e ajude empresas a conhecer sua trajetória acadêmica.":"Show your qualifications and help companies learn about your education.","Carregando formações acadêmicas...":"Loading education...","Adicionar formação acadêmica":"Add education","Competências":"Skills","Adicione suas habilidades e conhecimentos.":"Add your skills and knowledge.","Currículo":"Resume","Visualizar currículo":"View resume","Nenhum link de currículo adicionado.":"No resume link added.","Seu perfil":"Your profile","Mantenha suas informações atualizadas para apresentar melhor seu potencial às empresas.":"Keep your information up to date to better showcase your potential to companies.","Atualizar perfil":"Update profile","Encontre oportunidades":"Find opportunities","Veja vagas compatíveis com seus objetivos.":"See jobs that match your goals.","Explorar vagas":"Explore jobs","Pessoas que talvez você conheça":"People you may know","Do seu setor":"In your industry","Carregando sugestões...":"Loading suggestions...","Exibir tudo":"See all","Empresas para acompanhar":"Companies to follow","Notificar a rede":"Notify network","Ativada":"Enabled","Adicionar competência":"Add skill","Mídia":"Media","Adicionar conteúdo de mídia":"Add media content","Adicionar link de mídia":"Add media link","Adicionar link":"Add link","Vagas salvas":"Saved jobs","Oportunidades que você guardou para consultar quando quiser.":"Opportunities you saved to view later.","Carregando suas vagas salvas...":"Loading your saved jobs...","Empresas que sigo":"Companies I follow","Acompanhe as empresas que despertam seu interesse.":"Follow companies that interest you.","Explorar empresas pelas vagas →":"Explore companies through jobs →","Carregando empresas seguidas...":"Loading followed companies...","Novas vagas das empresas que sigo":"New jobs from companies I follow","Fique por dentro quando uma empresa acompanhada publicar uma oportunidade.":"Stay informed when a company you follow posts an opportunity.","Carregando notificações...":"Loading notifications...","Minhas candidaturas":"My applications","Acompanhe as etapas das suas inscrições.":"Track the progress of your applications.","Buscar mais vagas →":"Find more jobs →",
      "Minha empresa":"My company","Perfil da empresa":"Company profile","Apresente sua empresa para quem está conhecendo suas oportunidades.":"Introduce your company to people exploring your opportunities.","Visualizar perfil público":"View public profile","EMPRESA":"COMPANY","Imagem de capa da empresa":"Company cover image","Foto de capa":"Cover photo","Editar":"Edit","Excluir":"Delete","Editar foto de capa":"Edit cover photo","Recortar":"Crop","Filtrar":"Filter","Zoom":"Zoom","Girar":"Rotate","Escolha um filtro e ajuste a aparência da imagem.":"Choose a filter and adjust the image appearance.","Original":"Original","Preto e branco":"Black and white","Sépia":"Sepia","Vívido":"Vivid","Brilho":"Brightness","Contraste":"Contrast","Saturação":"Saturation","Vinheta":"Vignette","Salvar alterações":"Save changes","Foto do perfil":"Profile photo","Selecione quem pode ver sua foto do perfil":"Choose who can see your profile photo","Somente conexões de 1° grau":"1st-degree connections only","Disponível quando o sistema de conexões estiver pronto.":"Available when the connections feature is ready.","Sua rede":"Your network","Todos os usuários do ConectaTrabalho":"All ConectaTrabalho users","Usuários que entraram no ConectaTrabalho, inclusive todos da sua rede.":"Users who joined ConectaTrabalho, including everyone in your network.","Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Anyone, on or off ConectaTrabalho.","Ajude outras pessoas a reconhecer sua empresa.":"Help others recognize your company.","Utilizar câmera":"Use camera","Carregar foto":"Upload photo","Tirar foto":"Take photo","Posicione a imagem dentro da área da câmera.":"Position the image within the camera area.","Tirar novamente":"Retake","Usar foto":"Use photo","Editar imagem":"Edit image","Sua empresa":"Your company","Localização não informada":"Location not provided","Informações institucionais":"Company information","Esses dados poderão ser vistos por pessoas interessadas nas vagas.":"This information may be seen by people interested in your jobs.","Nome público":"Public name","Não informado":"Not provided","Setor de atuação":"Industry","Porte da empresa":"Company size","Telefone comercial":"Business phone","Site oficial":"Official website","Sobre a empresa":"About the company","Nenhuma apresentação institucional cadastrada.":"No company introduction has been added.","Editar informações institucionais":"Edit company information","Atualize os dados que aparecem no perfil público da empresa.":"Update the information displayed on your company's public profile.","Nome público da empresa":"Company public name","Descrição curta da empresa":"Short company description","(aparece abaixo do nome no perfil público)":"(appears below the name on the public profile)","Selecione (opcional)":"Select (optional)","MEI":"Individual microentrepreneur","Microempresa":"Micro business","Pequena empresa":"Small business","Média empresa":"Medium-sized business","Grande empresa":"Large company","Fotos da empresa":"Company photos","Mostre o ambiente, a equipe e a estrutura da sua empresa para quem visita seu perfil.":"Show your company's workplace, team and facilities to profile visitors.","Adicionar fotos":"Add photos","Suas fotos aparecerão aqui.":"Your photos will appear here.","Publicar uma vaga":"Post a job","Conte os detalhes da oportunidade para atrair os candidatos certos.":"Share job details to attract the right candidates.","Título da vaga":"Job title","Tipo de contrato":"Employment type","Estágio":"Internship","Temporário":"Temporary","Jovem Aprendiz":"Apprentice program","Freelancer":"Freelancer","Autônomo":"Self-employed","Modalidade":"Work arrangement","Presencial":"On-site","Híbrido":"Hybrid","Remoto":"Remote",
      "Acessibilidade":"Accessibility","Central de Ajuda":"Help Center","Termos e Privacidade":"Terms and Privacy","Publicidade":"Advertising","Soluções corporativas":"Business solutions","Baixe o aplicativo":"Download the app","Mais":"More","ConectaTrabalho ©":"ConectaTrabalho ©","Salvar":"Save","Cancelar":"Cancel","Confirmar":"Confirm","Voltar":"Back","Sobre":"About",
      "UM CAMINHO MAIS SIMPLES":"A SIMPLER PATH","Oportunidades e talentos mais":"Opportunities and talent,","perto.":"closer.","Começar agora":"Get started","Ver as etapas":"See the steps","DOIS CAMINHOS, UM OBJETIVO":"TWO PATHS, ONE GOAL","Escolha como você quer participar":"Choose how you want to participate","A plataforma tem uma experiência para quem procura uma oportunidade e outra para empresas que desejam divulgar vagas.":"The platform offers one experience for people seeking opportunities and another for companies posting jobs.","Quero encontrar emprego":"I'm looking for a job","Crie seu perfil, pesquise oportunidades e acompanhe suas candidaturas.":"Create your profile, search for opportunities and track your applications.","Sou candidato":"I'm a candidate","Quero contratar":"I want to hire","Cadastre sua empresa, publique vagas e acompanhe as pessoas interessadas.":"Register your company, post jobs and follow interested candidates.","Represento uma empresa":"I represent a company","PARA QUEM PROCURA EMPREGO":"FOR JOB SEEKERS","Encontre uma oportunidade que combine com você":"Find an opportunity that suits you","Faça seu cadastro":"Create your account","Pesquise as vagas":"Search for jobs","Leia os detalhes":"Read the details","Envie sua candidatura":"Submit your application","Acompanhe pelo painel":"Track it on your dashboard","Você acompanha tudo em um só lugar.":"Track everything in one place.","Consulte suas candidaturas pelo painel do candidato.":"View your applications on the candidate dashboard.","Divulgue suas oportunidades.":"Post your opportunities.","Apresente os detalhes da vaga para atrair candidatos.":"Share job details to attract candidates.","PARA EMPRESAS":"FOR COMPANIES","Divulgue vagas e encontre profissionais":"Post jobs and find professionals","O painel da empresa reúne a publicação de oportunidades e o acompanhamento das candidaturas recebidas.":"The company dashboard brings together job posting and application tracking.","Crie uma conta empresarial":"Create a company account","Confirme os dados da empresa":"Confirm company details","Publique uma vaga":"Post a job","Receba candidaturas":"Receive applications","Atualize o andamento":"Update progress","ACOMPANHAMENTO":"TRACKING","O que acontece depois da candidatura?":"What happens after applying?","Recebida":"Received","A empresa recebeu sua candidatura.":"The company received your application.","Em análise":"Under review","A candidatura está sendo avaliada.":"Your application is being reviewed.","Entrevista":"Interview","A empresa atualizou o processo para esta etapa.":"The company moved the process to this stage.","Aprovada":"Approved","A candidatura foi marcada como aprovada.":"Your application was marked as approved.","Rejeitada":"Rejected","A empresa encerrou a candidatura sem aprovação.":"The company closed the application without approval.","DÚVIDAS COMUNS":"COMMON QUESTIONS","Antes de começar":"Before you start","Algumas respostas para você usar a plataforma com tranquilidade.":"Some answers to help you use the platform with confidence.","Preciso pagar para procurar vagas?":"Do I have to pay to search for jobs?","Não. A busca por oportunidades e o uso da conta de candidato são gratuitos.":"No. Searching for opportunities and using a candidate account are free.","Como sei se minha candidatura foi recebida?":"How do I know if my application was received?","Depois de se candidatar, consulte o painel do candidato. A candidatura enviada aparece na lista para acompanhamento.":"After applying, check your candidate dashboard. Your submitted application will appear in the tracking list.","Como uma empresa confirma o cadastro?":"How does a company confirm its registration?","O ConectaTrabalho garante uma contratação?":"Does ConectaTrabalho guarantee a job?","SEU PRÓXIMO PASSO":"YOUR NEXT STEP","Pronto para se conectar a novas oportunidades?":"Ready to connect with new opportunities?","Crie sua conta e comece a usar o ConectaTrabalho.":"Create your account and start using ConectaTrabalho.","Explorar oportunidades":"Explore opportunities",
      "QUEM SOMOS":"WHO WE ARE","Conexões que aproximam pessoas de":"Connections that bring people closer to","oportunidades.":"opportunities.","NOSSA PROPOSTA":"OUR MISSION","Um espaço para aproximar talentos e empresas":"A place to bring talent and companies together","Acreditamos que":"We believe that","uma oportunidade pode abrir novos caminhos":"an opportunity can open new paths","PARA QUEM É":"WHO IT'S FOR","Feito para quem busca e para quem oferece oportunidades":"Made for people seeking and offering opportunities","Cada pessoa encontra um espaço pensado para sua jornada profissional.":"Everyone finds a space designed for their professional journey.","Para candidatos":"For candidates","Para empresas":"For companies","O QUE NOS ORIENTA":"OUR GUIDING PRINCIPLES","Uma experiência construída em torno das pessoas":"An experience built around people","Proximidade":"Local connection","Valorizar as oportunidades de Capelinha e das cidades da região.":"Highlight opportunities in Capelinha and nearby towns.","Clareza":"Clarity","Apresentar informações de vagas e empresas de forma organizada e compreensível.":"Present job and company information in an organized, easy-to-understand way.","Conexão":"Connection","Facilitar o encontro entre candidatos e empresas em busca de novas possibilidades.":"Make it easier for candidates and companies to find new possibilities together.","Novas oportunidades começam com uma conexão.":"New opportunities begin with a connection.","Explore as vagas disponíveis ou conheça melhor as possibilidades oferecidas pelo ConectaTrabalho.":"Explore available jobs or learn more about the opportunities offered by ConectaTrabalho.",
      "CENTRAL DE AJUDA":"HELP CENTER","Orientação para cada etapa da sua jornada.":"Guidance for every step of your journey.","Encontre respostas para dúvidas sobre cadastro, busca de vagas, candidaturas e publicação de oportunidades.":"Find answers about registration, job searches, applications and posting opportunities.","O que você está tentando fazer?":"What are you trying to do?","Escolha um assunto para encontrar orientações específicas.":"Choose a topic to find specific guidance.","Ajuda por assunto":"Help by topic","1. Criar uma conta de candidato":"1. Create a candidate account","2. Encontrar uma oportunidade":"2. Find an opportunity","3. Enviar e acompanhar candidatura":"3. Submit and track an application","4. Criar uma conta empresarial":"4. Create a company account","5. Publicar uma vaga":"5. Post a job","6. Problemas de acesso":"6. Access issues","Cuide das suas informações":"Keep your information safe","Esta Central reúne orientações de autoatendimento. Não é um chat em tempo real e não estabelece prazo de resposta.":"This Help Center provides self-service guidance. It is not a live chat and does not set a response time.","Quer conhecer a plataforma?":"Would you like to learn about the platform?","Veja o passo a passo para candidatos e empresas.":"See the step-by-step guide for candidates and companies.",
      "INCLUSÃO FAZ PARTE DO CAMINHO":"INCLUSION IS PART OF THE JOURNEY","Oportunidades devem ser acessíveis a":"Opportunities should be accessible to","todas as pessoas.":"everyone.","NOSSO COMPROMISSO":"OUR COMMITMENT","Uma experiência que considera diferentes necessidades":"An experience that considers different needs","Conteúdo compreensível":"Understandable content","Organizar textos, orientações e informações das vagas de maneira clara, com linguagem direta e estrutura consistente.":"Organize job texts, guidance and information clearly, using direct language and a consistent structure.","Navegação acessível":"Accessible navigation","Leitura confortável":"Comfortable reading","Considerar contraste, legibilidade, organização visual e adaptação a diferentes tamanhos de tela.":"Consider contrast, readability, visual organization and adaptation to different screen sizes.","TECNOLOGIA E INCLUSÃO":"TECHNOLOGY AND INCLUSION","Boas práticas que orientam nossas melhorias":"Good practices that guide our improvements","Conheça as diretrizes WCAG":"Learn about the WCAG guidelines","Acessibilidade é um processo contínuo":"Accessibility is an ongoing process","Novas necessidades, tecnologias e formas de navegação devem ser consideradas ao longo da evolução da plataforma.":"New needs, technologies and ways of navigating should be considered as the platform evolves.","AJUDE A MELHORAR":"HELP US IMPROVE","Encontrou alguma dificuldade?":"Did you encounter a difficulty?","Mais acesso a oportunidades. Mais possibilidades para todos.":"More access to opportunities. More possibilities for everyone.","Seguimos trabalhando para tornar a experiência mais clara, inclusiva e acolhedora.":"We continue working to make the experience clearer, more inclusive and welcoming.",
      "TRANSPARÊNCIA E RESPONSABILIDADE":"TRANSPARENCY AND RESPONSIBILITY","Suas informações e o uso da plataforma.":"Your information and how the platform is used.","Nesta página":"On this page","Uso da plataforma":"Platform use","Contas e segurança":"Accounts and security","Vagas e candidaturas":"Jobs and applications","Dados pessoais":"Personal data","Compartilhamento":"Sharing","Localização e vídeos":"Location and videos","Direitos e atualizações":"Rights and updates","1. Uso da plataforma":"1. Platform use","2. Contas, cadastro e segurança":"2. Accounts, registration and security","3. Vagas, perfis e candidaturas":"3. Jobs, profiles and applications","4. Dados pessoais tratados":"4. Personal data processed","5. Visibilidade e compartilhamento":"5. Visibility and sharing","6. Localização e reprodução de vídeos":"6. Location and video playback","7. Direitos dos titulares e atualizações":"7. Data subject rights and updates","Atenção:":"Attention:",
      "PUBLICIDADE E DIVULGAÇÃO":"ADVERTISING AND PROMOTION","Uma oportunidade merece ser apresentada com clareza.":"An opportunity deserves to be presented clearly.","Como divulgar uma vaga":"How to post a job","ETAPA 01":"STEP 01","Cadastre sua empresa":"Register your company","ETAPA 02":"STEP 02","Prepare a oportunidade":"Prepare the opportunity","Descreva cargo, localidade, modalidade, requisitos e condições de forma objetiva, completa e transparente.":"Describe the role, location, work arrangement, requirements and conditions clearly, completely and transparently.","ETAPA 03":"STEP 03","Publique e acompanhe":"Publish and track","Utilize o painel empresarial para publicar a vaga e acompanhar as candidaturas recebidas pela plataforma.":"Use the company dashboard to post the job and track applications received through the platform.","Sobre campanhas e espaços publicitários":"About campaigns and advertising spaces","Criar conta empresarial":"Create a company account","Ver como funciona":"See how it works",
      "PARA EMPRESAS E ORGANIZAÇÕES":"FOR COMPANIES AND ORGANIZATIONS","Organize suas oportunidades em um só lugar.":"Organize your opportunities in one place.","Cadastrar empresa":"Register a company","Conhecer as etapas":"Learn the steps","O que sua empresa pode fazer":"What your company can do","Apresentar a organização":"Present your organization","Manter informações de identificação e perfil para que candidatos reconheçam a empresa responsável pelas oportunidades.":"Maintain identification and profile information so candidates can recognize the company behind each opportunity.","Publicar oportunidades":"Post opportunities","Divulgar cargos, localidades, modalidades, descrições e requisitos para orientar quem deseja se candidatar.":"Share job titles, locations, work arrangements, descriptions and requirements to guide applicants.","Receber candidaturas":"Receive applications","Consultar candidaturas enviadas às vagas e visualizar as informações disponibilizadas pelos candidatos.":"Review applications submitted to jobs and view information provided by candidates.","Acompanhar processos":"Track processes","Utilizar o painel empresarial para organizar vagas e acompanhar as atualizações registradas na plataforma.":"Use the company dashboard to organize jobs and track updates recorded on the platform.","Escopo atual:":"Current scope:","Conheça o painel empresarial":"Explore the company dashboard","Comece pelo cadastro e veja as opções disponíveis para sua organização.":"Start by registering and see the options available to your organization.","Começar cadastro":"Start registration",
      "SEU APLICATIVO DE OPORTUNIDADES":"YOUR OPPORTUNITY APP","O ConectaTrabalho na tela inicial do seu dispositivo.":"ConectaTrabalho on your device's home screen.","Acessar ConectaTrabalho":"Access ConectaTrabalho","Ver oportunidades":"View opportunities","INSTALAÇÃO DIRETA":"DIRECT INSTALLATION","Instale em poucos passos":"Install in a few steps","Instalar ConectaTrabalho":"Install ConectaTrabalho","Verificando se a instalação está disponível neste dispositivo...":"Checking whether installation is available on this device...","Aplicativo web instalável":"Installable web app","Como instalar manualmente":"How to install manually","Android — Chrome":"Android — Chrome","Abra o ConectaTrabalho no Chrome.":"Open ConectaTrabalho in Chrome.","Toque no menu de três pontos do navegador.":"Tap the browser's three-dot menu.","Escolha “Instalar app” ou “Adicionar à tela inicial”, se aparecer.":"Choose “Install app” or “Add to Home screen”, if available.","Confirme a instalação.":"Confirm the installation.","iPhone e iPad — Safari":"iPhone and iPad — Safari","Abra o ConectaTrabalho no Safari.":"Open ConectaTrabalho in Safari.","Toque no botão Compartilhar.":"Tap the Share button.","Selecione “Adicionar à Tela de Início”.":"Select “Add to Home Screen”.","Confirme em “Adicionar”.":"Confirm by tapping “Add”.","Computador — Chrome ou Edge":"Computer — Chrome or Edge","Abra o ConectaTrabalho no navegador.":"Open ConectaTrabalho in your browser.","Procure o ícone de instalação na barra de endereço ou no menu.":"Look for the install icon in the address bar or menu.","Selecione “Instalar” e confirme.":"Select “Install” and confirm.","Sobre o funcionamento:":"About how it works:","Suas oportunidades mais perto.":"Your opportunities, closer.","Depois de instalar, abra o ConectaTrabalho pelo ícone criado no dispositivo.":"After installation, open ConectaTrabalho using the icon created on your device.","Abrir o site":"Open website",
      "EXPLORE A PLATAFORMA":"EXPLORE THE PLATFORM","Mais caminhos para conhecer o ConectaTrabalho":"More ways to explore ConectaTrabalho","Encontre rapidamente as principais áreas, orientações e informações institucionais da plataforma.":"Quickly find the platform's main areas, guidance and institutional information.","Acesse outras áreas":"Explore other areas","Escolha o assunto que deseja consultar.":"Choose the topic you want to explore.","Conhecer a plataforma":"Learn about the platform","Sobre o ConectaTrabalho":"About ConectaTrabalho","Conheça a proposta e os objetivos da plataforma.":"Learn about the platform's mission and goals.","Saiba mais":"Learn more","Consulte nossos princípios e referências de acessibilidade.":"Read our accessibility principles and references.","Ver acessibilidade":"View accessibility","Encontre orientações para as dúvidas mais comuns.":"Find guidance for common questions.","Acessar ajuda":"Open Help Center","Leia as condições gerais e informações sobre privacidade.":"Read the general terms and privacy information.","Consultar termos":"Read terms","Pesquise oportunidades por cargo ou cidade.":"Search for opportunities by job title or city.","Buscar vagas":"Search jobs","Uma plataforma em construção contínua":"A platform in continuous development","Continue sua jornada":"Continue your journey","Explore as oportunidades divulgadas no ConectaTrabalho.":"Explore opportunities posted on ConectaTrabalho.","Ver vagas":"View jobs"
    });
    Object.assign(interfaceTranslations.es, {
      "← Voltar para o início":"← Volver al inicio","← Voltar para as vagas":"← Volver a las ofertas","← Voltar à pesquisa":"← Volver a la búsqueda","← Voltar para o meu perfil":"← Volver a mi perfil",
      "BEM-VINDO DE VOLTA":"BIENVENIDO DE NUEVO","Seu próximo passo profissional começa aqui.":"Tu próximo paso profesional comienza aquí.","Entre na sua conta e continue conectado a novas oportunidades.":"Inicia sesión y sigue conectado a nuevas oportunidades.","SUA CONTA":"TU CUENTA","Entrar na conta":"Iniciar sesión","Informe seus dados para continuar.":"Introduce tus datos para continuar.","E-mail":"Correo electrónico","Senha":"Contraseña","Ainda não tem conta?":"¿Aún no tienes cuenta?","Cadastre-se":"Regístrate",
      "FAÇA PARTE":"ÚNETE","Conecte seu próximo passo ao lugar certo.":"Conecta tu próximo paso con el lugar adecuado.","Crie sua conta para encontrar vagas ou divulgar oportunidades.":"Crea tu cuenta para encontrar empleos o publicar oportunidades.","Criar conta":"Crear cuenta","Preencha os dados para começar.":"Completa los datos para comenzar.","Quero me cadastrar como":"Quiero registrarme como","Candidato":"Candidato","Empresa ou comércio":"Empresa o comercio","Nome completo":"Nombre completo","Razão social":"Razón social","Nome fantasia":"Nombre comercial","Telefone (opcional)":"Teléfono (opcional)","Cidade":"Ciudad","Usar minha localização":"Usar mi ubicación","Com sua autorização, podemos preencher a cidade automaticamente.":"Con tu autorización, podemos completar la ciudad automáticamente.","Confirmar senha":"Confirmar contraseña","Termos e preferências":"Términos y preferencias","Li e aceito os":"He leído y acepto los","Termos de Uso e a Política de Privacidade":"Términos de uso y Política de privacidad","(Obrigatório)":"(Obligatorio)","Permitir uso da minha localização":"Permitir el uso de mi ubicación","Tentar iniciar vídeos com áudio":"Intentar iniciar los videos con sonido","Código de confirmação":"Código de confirmación","Confirmar e criar conta":"Confirmar y crear cuenta","Voltar e corrigir os dados":"Volver y corregir los datos","Já tem uma conta?":"¿Ya tienes una cuenta?","Código enviado com sucesso!":"¡Código enviado correctamente!","Enviamos um código de confirmação para:":"Enviamos un código de confirmación a:","O código pode chegar à sua":"El código puede llegar a tu","Caixa de Entrada":"Bandeja de entrada","ou à pasta":"o a la carpeta","Spam":"Spam","do seu e-mail.":"de tu correo electrónico.","Abrir e-mail":"Abrir correo","Fechar":"Cerrar",
      "OPORTUNIDADES":"OPORTUNIDADES","Encontre sua próxima vaga":"Encuentra tu próximo empleo","Pesquise oportunidades em Capelinha e cidades próximas.":"Busca oportunidades en Capelinha y ciudades cercanas.","Cargo ou palavra-chave":"Puesto o palabra clave","Buscar":"Buscar","Vagas disponíveis":"Empleos disponibles","Mais recentes primeiro":"Más recientes primero","Carregando vagas...":"Cargando empleos...","Carregando detalhes da oportunidade...":"Cargando detalles de la oportunidad...","Carregando perfil da empresa...":"Cargando perfil de la empresa...","Carregando perfil profissional...":"Cargando perfil profesional...",
      "ÁREA EXCLUSIVA":"ÁREA EXCLUSIVA","Você precisa ter uma conta para ver as publicações":"Necesitas una cuenta para ver las publicaciones","Crie uma conta gratuita para acessar as publicações e interagir com candidatos e empresas.":"Crea una cuenta gratuita para acceder a las publicaciones e interactuar con candidatos y empresas.","Voltar para a página anterior":"Volver a la página anterior","Criar minha conta":"Crear mi cuenta","COMUNIDADE CONECTATRABALHO":"COMUNIDAD CONECTATRABALHO","Acompanhe novidades, projetos e momentos compartilhados por candidatos e empresas.":"Sigue las novedades, proyectos y momentos compartidos por candidatos y empresas.","Criar":"Crear","Criar publicação":"Crear publicación","COMPARTILHE COM A COMUNIDADE":"COMPARTE CON LA COMUNIDAD","O que você gostaria de compartilhar?":"¿Qué te gustaría compartir?","Fotos":"Fotos","Vídeos":"Videos","Selecione fotos para carregar":"Selecciona fotos para subir","Ou arraste e solte-as aqui. Carregue até 10 fotos por publicação.":"O arrástralas aquí. Sube hasta 10 fotos por publicación.","Selecionar fotos":"Seleccionar fotos","Selecionar vídeo":"Seleccionar video","Tamanho e quantidade":"Tamaño y cantidad","Até 10 fotos por publicação, com no máximo 20 MB por foto.":"Hasta 10 fotos por publicación, máximo 20 MB por foto.","Formatos de arquivo":"Formatos de archivo","Proporções recomendadas":"Proporciones recomendadas","Tamanho e duração":"Tamaño y duración","Até 150 MB por vídeo, com duração máxima de 60 segundos.":"Hasta 150 MB por video, con una duración máxima de 60 segundos.","Resoluções recomendadas":"Resoluciones recomendadas","Detalhes":"Detalles","Título":"Título","Descrição":"Descripción","Hashtag":"Hashtag","Link":"Enlace","@ Mencionar":"@ Mencionar","Cole um link ou escreva":"Pega un enlace o escribe","Depois de publicar, links e hashtags poderão ser clicados.":"Después de publicar, se podrá hacer clic en los enlaces y hashtags.","Arraste e solte para reordenar.":"Arrastra y suelta para reordenar.","Adicionar fotos":"Añadir fotos","Feed":"Inicio","Perfil":"Perfil","Seu título aparecerá aqui":"Tu título aparecerá aquí","Sua descrição aparecerá aqui.":"Tu descripción aparecerá aquí.","Preparando arquivos...":"Preparando archivos...","Os limites e formatos informados são verificados durante o envio.":"Los límites y formatos indicados se verifican durante la carga.","Publicar":"Publicar","Mais recentes":"Más recientes","Publicações da comunidade":"Publicaciones de la comunidad","Carregando publicações...":"Cargando publicaciones...","Carregar mais":"Cargar más","Interaja com a publicação e salve conteúdos para consultar depois.":"Interactúa con las publicaciones y guarda contenido para consultarlo después.","AJUDE A MANTER A COMUNIDADE SEGURA":"AYUDA A MANTENER SEGURA LA COMUNIDAD","Denunciar publicação":"Denunciar publicación","Selecione o motivo que melhor descreve o problema. A denúncia será enviada para análise.":"Selecciona el motivo que mejor describa el problema. El reporte será revisado.","Motivo da denúncia":"Motivo del reporte","Selecione um motivo":"Selecciona un motivo","Conteúdo ofensivo ou discriminatório":"Contenido ofensivo o discriminatorio","Informação falsa ou enganosa":"Información falsa o engañosa","Spam ou publicidade inadequada":"Spam o publicidad inadecuada","Conteúdo impróprio":"Contenido inapropiado","Fraude ou tentativa de golpe":"Fraude o intento de estafa","Outro motivo":"Otro motivo","Conte o que aconteceu":"Cuéntanos qué ocurrió","Enviar denúncia":"Enviar reporte",
      "CONECTE-SE":"CONECTA","Encontre pessoas e empresas":"Encuentra personas y empresas","Descubra profissionais e conheça empresas que fazem parte do ConectaTrabalho.":"Descubre profesionales y conoce empresas que forman parte de ConectaTrabalho.","Pesquisar pessoas ou empresas":"Buscar personas o empresas","Todos":"Todos","Pessoas":"Personas","Empresas":"Empresas","Carregando resultados...":"Cargando resultados...","Carregando...":"Cargando...",
      "Painel do candidato | ConectaTrabalho":"Panel del candidato | ConectaTrabalho","Painel da empresa | ConectaTrabalho":"Panel de la empresa | ConectaTrabalho","Buscar vagas | ConectaTrabalho":"Buscar empleos | ConectaTrabalho","Detalhes da vaga | ConectaTrabalho":"Detalles del empleo | ConectaTrabalho","Publicações | ConectaTrabalho":"Publicaciones | ConectaTrabalho","Pesquisar | ConectaTrabalho":"Buscar | ConectaTrabalho","Entrar | ConectaTrabalho":"Iniciar sesión | ConectaTrabalho","Cadastrar | ConectaTrabalho":"Registrarse | ConectaTrabalho","Como funciona | ConectaTrabalho":"Cómo funciona | ConectaTrabalho","Sobre | ConectaTrabalho":"Acerca de | ConectaTrabalho","Central de Ajuda | ConectaTrabalho":"Centro de ayuda | ConectaTrabalho","Acessibilidade | ConectaTrabalho":"Accesibilidad | ConectaTrabalho","Termos e Privacidade | ConectaTrabalho":"Términos y privacidad | ConectaTrabalho","Publicidade | ConectaTrabalho":"Publicidad | ConectaTrabalho","Soluções corporativas | ConectaTrabalho":"Soluciones empresariales | ConectaTrabalho","Baixe o aplicativo | ConectaTrabalho":"Descarga la aplicación | ConectaTrabalho","Mais | ConectaTrabalho":"Más | ConectaTrabalho","Configurações e privacidade | ConectaTrabalho":"Configuración y privacidad | ConectaTrabalho","PERFIL PROFISSIONAL":"PERFIL PROFESIONAL","Seu nome":"Tu nombre","Adicione seu título profissional":"Añade tu título profesional","Cidade não informada":"Ciudad no indicada","Editar perfil":"Editar perfil","Telefone não informado":"Teléfono no indicado","Total de candidaturas":"Total de solicitudes","Inscrições realizadas":"Solicitudes enviadas","Em andamento":"En curso","Aguardando retorno":"Esperando respuesta","Entrevistas":"Entrevistas","Etapa de entrevista":"Etapa de entrevista","Sobre mim":"Sobre mí","Apresentação e resumo profissional.":"Presentación y resumen profesional.","Conte um pouco sobre sua trajetória, seus conhecimentos e seus pontos fortes.":"Cuéntanos sobre tu trayectoria, conocimientos y fortalezas.","Objetivos profissionais":"Objetivos profesionales","Oportunidades que você procura.":"Las oportunidades que buscas.","Adicione seus objetivos profissionais.":"Añade tus objetivos profesionales.","Tipo de oportunidade não informado":"Tipo de oportunidad no indicado","Modalidade não informada":"Modalidad no indicada","Experiência profissional":"Experiencia profesional","Adicione suas experiências profissionais.":"Añade tu experiencia profesional.","Formação acadêmica":"Formación académica","Exiba suas qualificações e ajude empresas a conhecer sua trajetória acadêmica.":"Muestra tus cualificaciones y ayuda a las empresas a conocer tu formación.","Carregando formações acadêmicas...":"Cargando formación académica...","Adicionar formação acadêmica":"Añadir formación académica","Competências":"Habilidades","Adicione suas habilidades e conhecimentos.":"Añade tus habilidades y conocimientos.","Currículo":"Currículum","Visualizar currículo":"Ver currículum","Nenhum link de currículo adicionado.":"No se ha añadido ningún enlace al currículum.","Seu perfil":"Tu perfil","Mantenha suas informações atualizadas para apresentar melhor seu potencial às empresas.":"Mantén tu información actualizada para mostrar mejor tu potencial a las empresas.","Atualizar perfil":"Actualizar perfil","Encontre oportunidades":"Encuentra oportunidades","Veja vagas compatíveis com seus objetivos.":"Consulta empleos que coincidan con tus objetivos.","Explorar vagas":"Explorar empleos","Pessoas que talvez você conheça":"Personas que quizá conozcas","Do seu setor":"De tu sector","Carregando sugestões...":"Cargando sugerencias...","Exibir tudo":"Ver todo","Empresas para acompanhar":"Empresas para seguir","Notificar a rede":"Notificar a la red","Ativada":"Activada","Adicionar competência":"Añadir habilidad","Mídia":"Multimedia","Adicionar conteúdo de mídia":"Añadir contenido multimedia","Adicionar link de mídia":"Añadir enlace multimedia","Adicionar link":"Añadir enlace","Vagas salvas":"Empleos guardados","Oportunidades que você guardou para consultar quando quiser.":"Oportunidades que guardaste para consultar cuando quieras.","Carregando suas vagas salvas...":"Cargando tus empleos guardados...","Empresas que sigo":"Empresas que sigo","Acompanhe as empresas que despertam seu interesse.":"Sigue a las empresas que te interesan.","Explorar empresas pelas vagas →":"Explorar empresas a través de sus empleos →","Carregando empresas seguidas...":"Cargando empresas seguidas...","Novas vagas das empresas que sigo":"Nuevos empleos de las empresas que sigo","Fique por dentro quando uma empresa acompanhada publicar uma oportunidade.":"Entérate cuando una empresa que sigues publique una oportunidad.","Carregando notificações...":"Cargando notificaciones...","Minhas candidaturas":"Mis solicitudes","Acompanhe as etapas das suas inscrições.":"Sigue las etapas de tus solicitudes.","Buscar mais vagas →":"Buscar más empleos →",
      "Minha empresa":"Mi empresa","Perfil da empresa":"Perfil de la empresa","Apresente sua empresa para quem está conhecendo suas oportunidades.":"Presenta tu empresa a quienes conocen tus oportunidades.","Visualizar perfil público":"Ver perfil público","EMPRESA":"EMPRESA","Imagem de capa da empresa":"Imagen de portada de la empresa","Foto de capa":"Foto de portada","Editar":"Editar","Excluir":"Eliminar","Editar foto de capa":"Editar foto de portada","Recortar":"Recortar","Filtrar":"Filtrar","Zoom":"Zoom","Girar":"Girar","Escolha um filtro e ajuste a aparência da imagem.":"Elige un filtro y ajusta la apariencia de la imagen.","Original":"Original","Preto e branco":"Blanco y negro","Sépia":"Sepia","Vívido":"Vívido","Brilho":"Brillo","Contraste":"Contraste","Saturação":"Saturación","Vinheta":"Viñeta","Salvar alterações":"Guardar cambios","Foto do perfil":"Foto de perfil","Selecione quem pode ver sua foto do perfil":"Elige quién puede ver tu foto de perfil","Somente conexões de 1° grau":"Solo conexiones de 1.er grado","Disponível quando o sistema de conexões estiver pronto.":"Disponible cuando el sistema de conexiones esté listo.","Sua rede":"Tu red","Todos os usuários do ConectaTrabalho":"Todos los usuarios de ConectaTrabalho","Usuários que entraram no ConectaTrabalho, inclusive todos da sua rede.":"Usuarios registrados en ConectaTrabalho, incluidas las personas de tu red.","Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Cualquier persona, dentro o fuera de ConectaTrabalho.","Ajude outras pessoas a reconhecer sua empresa.":"Ayuda a otras personas a reconocer tu empresa.","Utilizar câmera":"Usar cámara","Carregar foto":"Subir foto","Tirar foto":"Tomar foto","Posicione a imagem dentro da área da câmera.":"Coloca la imagen dentro del área de la cámara.","Tirar novamente":"Volver a tomar","Usar foto":"Usar foto","Editar imagem":"Editar imagen","Sua empresa":"Tu empresa","Localização não informada":"Ubicación no indicada","Informações institucionais":"Información institucional","Esses dados poderão ser vistos por pessoas interessadas nas vagas.":"Estos datos podrán ser vistos por personas interesadas en las ofertas.","Nome público":"Nombre público","Não informado":"No indicado","Setor de atuação":"Sector de actividad","Porte da empresa":"Tamaño de la empresa","Telefone comercial":"Teléfono comercial","Site oficial":"Sitio web oficial","Sobre a empresa":"Sobre la empresa","Nenhuma apresentação institucional cadastrada.":"No hay una presentación institucional registrada.","Editar informações institucionais":"Editar información institucional","Atualize os dados que aparecem no perfil público da empresa.":"Actualiza los datos que aparecen en el perfil público de la empresa.","Nome público da empresa":"Nombre público de la empresa","Descrição curta da empresa":"Descripción breve de la empresa","(aparece abaixo do nome no perfil público)":"(aparece debajo del nombre en el perfil público)","Selecione (opcional)":"Selecciona (opcional)","MEI":"Microemprendedor individual","Microempresa":"Microempresa","Pequena empresa":"Pequeña empresa","Média empresa":"Mediana empresa","Grande empresa":"Gran empresa","Fotos da empresa":"Fotos de la empresa","Mostre o ambiente, a equipe e a estrutura da sua empresa para quem visita seu perfil.":"Muestra el entorno, el equipo y las instalaciones de tu empresa a quienes visitan tu perfil.","Adicionar fotos":"Añadir fotos","Suas fotos aparecerão aqui.":"Tus fotos aparecerán aquí.","Publicar uma vaga":"Publicar un empleo","Conte os detalhes da oportunidade para atrair os candidatos certos.":"Describe la oportunidad para atraer a los candidatos adecuados.","Título da vaga":"Título del empleo","Tipo de contrato":"Tipo de contrato","Estágio":"Prácticas","Temporário":"Temporal","Jovem Aprendiz":"Programa de aprendiz","Freelancer":"Freelance","Autônomo":"Autónomo","Modalidade":"Modalidad","Presencial":"Presencial","Híbrido":"Híbrido","Remoto":"Remoto",
      "Acessibilidade":"Accesibilidad","Central de Ajuda":"Centro de ayuda","Termos e Privacidade":"Términos y privacidad","Publicidade":"Publicidad","Soluções corporativas":"Soluciones empresariales","Baixe o aplicativo":"Descarga la aplicación","Mais":"Más","ConectaTrabalho ©":"ConectaTrabalho ©","Salvar":"Guardar","Cancelar":"Cancelar","Confirmar":"Confirmar","Voltar":"Volver","Sobre":"Acerca de",
      "UM CAMINHO MAIS SIMPLES":"UN CAMINO MÁS SENCILLO","Oportunidades e talentos mais":"Oportunidades y talento más","perto.":"cerca.","Começar agora":"Comenzar ahora","Ver as etapas":"Ver los pasos","DOIS CAMINHOS, UM OBJETIVO":"DOS CAMINOS, UN OBJETIVO","Escolha como você quer participar":"Elige cómo quieres participar","A plataforma tem uma experiência para quem procura uma oportunidade e outra para empresas que desejam divulgar vagas.":"La plataforma ofrece una experiencia para quienes buscan oportunidades y otra para empresas que desean publicar empleos.","Quero encontrar emprego":"Quiero encontrar empleo","Crie seu perfil, pesquise oportunidades e acompanhe suas candidaturas.":"Crea tu perfil, busca oportunidades y sigue tus solicitudes.","Sou candidato":"Soy candidato","Quero contratar":"Quiero contratar","Cadastre sua empresa, publique vagas e acompanhe as pessoas interessadas.":"Registra tu empresa, publica empleos y sigue a las personas interesadas.","Represento uma empresa":"Represento a una empresa","PARA QUEM PROCURA EMPREGO":"PARA QUIENES BUSCAN EMPLEO","Encontre uma oportunidade que combine com você":"Encuentra una oportunidad adecuada para ti","Faça seu cadastro":"Regístrate","Pesquise as vagas":"Busca empleos","Leia os detalhes":"Lee los detalles","Envie sua candidatura":"Envía tu solicitud","Acompanhe pelo painel":"Sigue el proceso desde el panel","Você acompanha tudo em um só lugar.":"Puedes seguir todo en un solo lugar.","Consulte suas candidaturas pelo painel do candidato.":"Consulta tus solicitudes en el panel del candidato.","Divulgue suas oportunidades.":"Publica tus oportunidades.","Apresente os detalhes da vaga para atrair candidatos.":"Presenta los detalles del empleo para atraer candidatos.","PARA EMPRESAS":"PARA EMPRESAS","Divulgue vagas e encontre profissionais":"Publica empleos y encuentra profesionales","O painel da empresa reúne a publicação de oportunidades e o acompanhamento das candidaturas recebidas.":"El panel de la empresa reúne la publicación de oportunidades y el seguimiento de las solicitudes recibidas.","Crie uma conta empresarial":"Crea una cuenta de empresa","Confirme os dados da empresa":"Confirma los datos de la empresa","Publique uma vaga":"Publica un empleo","Receba candidaturas":"Recibe solicitudes","Atualize o andamento":"Actualiza el progreso","ACOMPANHAMENTO":"SEGUIMIENTO","O que acontece depois da candidatura?":"¿Qué ocurre después de enviar la solicitud?","Recebida":"Recibida","A empresa recebeu sua candidatura.":"La empresa recibió tu solicitud.","Em análise":"En revisión","A candidatura está sendo avaliada.":"La solicitud está siendo evaluada.","Entrevista":"Entrevista","A empresa atualizou o processo para esta etapa.":"La empresa actualizó el proceso a esta etapa.","Aprovada":"Aprobada","A candidatura foi marcada como aprovada.":"La solicitud fue marcada como aprobada.","Rejeitada":"Rechazada","A empresa encerrou a candidatura sem aprovação.":"La empresa cerró la solicitud sin aprobarla.","DÚVIDAS COMUNS":"PREGUNTAS FRECUENTES","Antes de começar":"Antes de empezar","Algumas respostas para você usar a plataforma com tranquilidade.":"Algunas respuestas para que utilices la plataforma con tranquilidad.","Preciso pagar para procurar vagas?":"¿Tengo que pagar para buscar empleos?","Não. A busca por oportunidades e o uso da conta de candidato são gratuitos.":"No. La búsqueda de oportunidades y el uso de la cuenta de candidato son gratuitos.","Como sei se minha candidatura foi recebida?":"¿Cómo sé si recibieron mi solicitud?","Depois de se candidatar, consulte o painel do candidato. A candidatura enviada aparece na lista para acompanhamento.":"Después de enviar tu solicitud, consulta el panel del candidato. Tu solicitud aparecerá en la lista de seguimiento.","Como uma empresa confirma o cadastro?":"¿Cómo confirma una empresa su registro?","O ConectaTrabalho garante uma contratação?":"¿ConectaTrabalho garantiza que conseguirás un empleo?","SEU PRÓXIMO PASSO":"TU PRÓXIMO PASO","Pronto para se conectar a novas oportunidades?":"¿Listo para conectar con nuevas oportunidades?","Crie sua conta e comece a usar o ConectaTrabalho.":"Crea tu cuenta y comienza a usar ConectaTrabalho.","Explorar oportunidades":"Explorar oportunidades",
      "QUEM SOMOS":"QUIÉNES SOMOS","Conexões que aproximam pessoas de":"Conexiones que acercan a las personas a","oportunidades.":"oportunidades.","NOSSA PROPOSTA":"NUESTRA PROPUESTA","Um espaço para aproximar talentos e empresas":"Un espacio para acercar talentos y empresas","Acreditamos que":"Creemos que","uma oportunidade pode abrir novos caminhos":"una oportunidad puede abrir nuevos caminos","PARA QUEM É":"PARA QUIÉN ES","Feito para quem busca e para quem oferece oportunidades":"Hecho para quienes buscan y ofrecen oportunidades","Cada pessoa encontra um espaço pensado para sua jornada profissional.":"Cada persona encuentra un espacio pensado para su trayectoria profesional.","Para candidatos":"Para candidatos","Para empresas":"Para empresas","O QUE NOS ORIENTA":"LO QUE NOS GUÍA","Uma experiência construída em torno das pessoas":"Una experiencia construida alrededor de las personas","Proximidade":"Cercanía","Valorizar as oportunidades de Capelinha e das cidades da região.":"Valorar las oportunidades de Capelinha y las ciudades de la región.","Clareza":"Claridad","Apresentar informações de vagas e empresas de forma organizada e compreensível.":"Presentar información sobre empleos y empresas de forma organizada y comprensible.","Conexão":"Conexión","Facilitar o encontro entre candidatos e empresas em busca de novas possibilidades.":"Facilitar el encuentro entre candidatos y empresas en busca de nuevas posibilidades.","Novas oportunidades começam com uma conexão.":"Las nuevas oportunidades comienzan con una conexión.","Explore as vagas disponíveis ou conheça melhor as possibilidades oferecidas pelo ConectaTrabalho.":"Explora los empleos disponibles o conoce mejor las posibilidades que ofrece ConectaTrabalho.",
      "CENTRAL DE AJUDA":"CENTRO DE AYUDA","Orientação para cada etapa da sua jornada.":"Orientación para cada etapa de tu recorrido.","Encontre respostas para dúvidas sobre cadastro, busca de vagas, candidaturas e publicação de oportunidades.":"Encuentra respuestas sobre registro, búsqueda de empleos, solicitudes y publicación de oportunidades.","O que você está tentando fazer?":"¿Qué estás intentando hacer?","Escolha um assunto para encontrar orientações específicas.":"Elige un tema para encontrar instrucciones específicas.","Ajuda por assunto":"Ayuda por tema","1. Criar uma conta de candidato":"1. Crear una cuenta de candidato","2. Encontrar uma oportunidade":"2. Encontrar una oportunidad","3. Enviar e acompanhar candidatura":"3. Enviar y seguir una solicitud","4. Criar uma conta empresarial":"4. Crear una cuenta de empresa","5. Publicar uma vaga":"5. Publicar un empleo","6. Problemas de acesso":"6. Problemas de acceso","Cuide das suas informações":"Protege tu información","Esta Central reúne orientações de autoatendimento. Não é um chat em tempo real e não estabelece prazo de resposta.":"Este Centro reúne instrucciones de autoservicio. No es un chat en tiempo real ni establece un plazo de respuesta.","Quer conhecer a plataforma?":"¿Quieres conocer la plataforma?","Veja o passo a passo para candidatos e empresas.":"Consulta la guía paso a paso para candidatos y empresas.",
      "INCLUSÃO FAZ PARTE DO CAMINHO":"LA INCLUSIÓN ES PARTE DEL CAMINO","Oportunidades devem ser acessíveis a":"Las oportunidades deben ser accesibles para","todas as pessoas.":"todas las personas.","NOSSO COMPROMISSO":"NUESTRO COMPROMISO","Uma experiência que considera diferentes necessidades":"Una experiencia que considera diferentes necesidades","Conteúdo compreensível":"Contenido comprensible","Organizar textos, orientações e informações das vagas de maneira clara, com linguagem direta e estrutura consistente.":"Organizar textos, instrucciones e información de empleos de manera clara, con lenguaje directo y estructura coherente.","Navegação acessível":"Navegación accesible","Leitura confortável":"Lectura cómoda","Considerar contraste, legibilidade, organização visual e adaptação a diferentes tamanhos de tela.":"Considerar el contraste, la legibilidad, la organización visual y la adaptación a distintos tamaños de pantalla.","TECNOLOGIA E INCLUSÃO":"TECNOLOGÍA E INCLUSIÓN","Boas práticas que orientam nossas melhorias":"Buenas prácticas que orientan nuestras mejoras","Conheça as diretrizes WCAG":"Conoce las pautas WCAG","Acessibilidade é um processo contínuo":"La accesibilidad es un proceso continuo","Novas necessidades, tecnologias e formas de navegação devem ser consideradas ao longo da evolução da plataforma.":"Las nuevas necesidades, tecnologías y formas de navegación deben considerarse durante la evolución de la plataforma.","AJUDE A MELHORAR":"AYÚDANOS A MEJORAR","Encontrou alguma dificuldade?":"¿Encontraste alguna dificultad?","Mais acesso a oportunidades. Mais possibilidades para todos.":"Más acceso a oportunidades. Más posibilidades para todos.","Seguimos trabalhando para tornar a experiência mais clara, inclusiva e acolhedora.":"Seguimos trabajando para que la experiencia sea más clara, inclusiva y acogedora.",
      "TRANSPARÊNCIA E RESPONSABILIDADE":"TRANSPARENCIA Y RESPONSABILIDAD","Suas informações e o uso da plataforma.":"Tu información y el uso de la plataforma.","Nesta página":"En esta página","Uso da plataforma":"Uso de la plataforma","Contas e segurança":"Cuentas y seguridad","Vagas e candidaturas":"Empleos y solicitudes","Dados pessoais":"Datos personales","Compartilhamento":"Compartir","Localização e vídeos":"Ubicación y videos","Direitos e atualizações":"Derechos y actualizaciones","1. Uso da plataforma":"1. Uso de la plataforma","2. Contas, cadastro e segurança":"2. Cuentas, registro y seguridad","3. Vagas, perfis e candidaturas":"3. Empleos, perfiles y solicitudes","4. Dados pessoais tratados":"4. Datos personales tratados","5. Visibilidade e compartilhamento":"5. Visibilidad y uso compartido","6. Localização e reprodução de vídeos":"6. Ubicación y reproducción de videos","7. Direitos dos titulares e atualizações":"7. Derechos de los titulares y actualizaciones","Atenção:":"Atención:",
      "PUBLICIDADE E DIVULGAÇÃO":"PUBLICIDAD Y DIFUSIÓN","Uma oportunidade merece ser apresentada com clareza.":"Una oportunidad merece presentarse con claridad.","Como divulgar uma vaga":"Cómo publicar un empleo","ETAPA 01":"ETAPA 01","Cadastre sua empresa":"Registra tu empresa","ETAPA 02":"ETAPA 02","Prepare a oportunidade":"Prepara la oportunidad","Descreva cargo, localidade, modalidade, requisitos e condições de forma objetiva, completa e transparente.":"Describe el puesto, la ubicación, la modalidad, los requisitos y las condiciones de forma objetiva, completa y transparente.","ETAPA 03":"ETAPA 03","Publique e acompanhe":"Publica y haz seguimiento","Utilize o painel empresarial para publicar a vaga e acompanhar as candidaturas recebidas pela plataforma.":"Utiliza el panel de empresa para publicar el empleo y seguir las solicitudes recibidas en la plataforma.","Sobre campanhas e espaços publicitários":"Sobre campañas y espacios publicitarios","Criar conta empresarial":"Crear cuenta de empresa","Ver como funciona":"Ver cómo funciona",
      "PARA EMPRESAS E ORGANIZAÇÕES":"PARA EMPRESAS Y ORGANIZACIONES","Organize suas oportunidades em um só lugar.":"Organiza tus oportunidades en un solo lugar.","Cadastrar empresa":"Registrar empresa","Conhecer as etapas":"Conocer las etapas","O que sua empresa pode fazer":"Qué puede hacer tu empresa","Apresentar a organização":"Presentar la organización","Manter informações de identificação e perfil para que candidatos reconheçam a empresa responsável pelas oportunidades.":"Mantener información de identificación y perfil para que los candidatos reconozcan a la empresa responsable de las oportunidades.","Publicar oportunidades":"Publicar oportunidades","Divulgar cargos, localidades, modalidades, descrições e requisitos para orientar quem deseja se candidatar.":"Publicar puestos, ubicaciones, modalidades, descripciones y requisitos para orientar a quienes desean postularse.","Receber candidaturas":"Recibir solicitudes","Consultar candidaturas enviadas às vagas e visualizar as informações disponibilizadas pelos candidatos.":"Consultar las solicitudes enviadas a los empleos y ver la información proporcionada por los candidatos.","Acompanhar processos":"Seguir procesos","Utilizar o painel empresarial para organizar vagas e acompanhar as atualizações registradas na plataforma.":"Utilizar el panel de empresa para organizar empleos y seguir las actualizaciones registradas en la plataforma.","Escopo atual:":"Alcance actual:","Conheça o painel empresarial":"Conoce el panel de empresa","Comece pelo cadastro e veja as opções disponíveis para sua organização.":"Comienza con el registro y consulta las opciones disponibles para tu organización.","Começar cadastro":"Comenzar registro",
      "SEU APLICATIVO DE OPORTUNIDADES":"TU APLICACIÓN DE OPORTUNIDADES","O ConectaTrabalho na tela inicial do seu dispositivo.":"ConectaTrabalho en la pantalla de inicio de tu dispositivo.","Acessar ConectaTrabalho":"Acceder a ConectaTrabalho","Ver oportunidades":"Ver oportunidades","INSTALAÇÃO DIRETA":"INSTALACIÓN DIRECTA","Instale em poucos passos":"Instala en pocos pasos","Instalar ConectaTrabalho":"Instalar ConectaTrabalho","Verificando se a instalação está disponível neste dispositivo...":"Comprobando si la instalación está disponible en este dispositivo...","Aplicativo web instalável":"Aplicación web instalable","Como instalar manualmente":"Cómo instalar manualmente","Android — Chrome":"Android — Chrome","Abra o ConectaTrabalho no Chrome.":"Abre ConectaTrabalho en Chrome.","Toque no menu de três pontos do navegador.":"Toca el menú de tres puntos del navegador.","Escolha “Instalar app” ou “Adicionar à tela inicial”, se aparecer.":"Elige “Instalar aplicación” o “Añadir a pantalla de inicio”, si aparece.","Confirme a instalação.":"Confirma la instalación.","iPhone e iPad — Safari":"iPhone y iPad — Safari","Abra o ConectaTrabalho no Safari.":"Abre ConectaTrabalho en Safari.","Toque no botão Compartilhar.":"Toca el botón Compartir.","Selecione “Adicionar à Tela de Início”.":"Selecciona “Añadir a pantalla de inicio”.","Confirme em “Adicionar”.":"Confirma con “Añadir”.","Computador — Chrome ou Edge":"Ordenador — Chrome o Edge","Abra o ConectaTrabalho no navegador.":"Abre ConectaTrabalho en el navegador.","Procure o ícone de instalação na barra de endereço ou no menu.":"Busca el icono de instalación en la barra de direcciones o en el menú.","Selecione “Instalar” e confirme.":"Selecciona “Instalar” y confirma.","Sobre o funcionamento:":"Sobre el funcionamiento:","Suas oportunidades mais perto.":"Tus oportunidades más cerca.","Depois de instalar, abra o ConectaTrabalho pelo ícone criado no dispositivo.":"Después de instalar, abre ConectaTrabalho desde el icono creado en tu dispositivo.","Abrir o site":"Abrir el sitio",
      "EXPLORE A PLATAFORMA":"EXPLORA LA PLATAFORMA","Mais caminhos para conhecer o ConectaTrabalho":"Más formas de conocer ConectaTrabalho","Encontre rapidamente as principais áreas, orientações e informações institucionais da plataforma.":"Encuentra rápidamente las principales áreas, instrucciones e información institucional de la plataforma.","Acesse outras áreas":"Accede a otras áreas","Escolha o assunto que deseja consultar.":"Elige el tema que deseas consultar.","Conhecer a plataforma":"Conocer la plataforma","Sobre o ConectaTrabalho":"Sobre ConectaTrabalho","Conheça a proposta e os objetivos da plataforma.":"Conoce la propuesta y los objetivos de la plataforma.","Saiba mais":"Saber más","Consulte nossos princípios e referências de acessibilidade.":"Consulta nuestros principios y referencias de accesibilidad.","Ver acessibilidade":"Ver accesibilidad","Encontre orientações para as dúvidas mais comuns.":"Encuentra orientación para las preguntas más frecuentes.","Acessar ajuda":"Acceder a la ayuda","Leia as condições gerais e informações sobre privacidade.":"Lee las condiciones generales y la información de privacidad.","Consultar termos":"Consultar términos","Vagas disponíveis":"Empleos disponibles","Pesquise oportunidades por cargo ou cidade.":"Busca oportunidades por puesto o ciudad.","Buscar vagas":"Buscar empleos","Uma plataforma em construção contínua":"Una plataforma en evolución continua","Continue sua jornada":"Continúa tu recorrido","Explore as oportunidades divulgadas no ConectaTrabalho.":"Explora las oportunidades publicadas en ConectaTrabalho.","Ver vagas":"Ver empleos"
    });
    Object.assign(interfaceTranslations.en, {
      "Confira os detalhes desta oportunidade.":"Check the details of this opportunity.","Não informado":"Not provided","Não informada":"Not provided","A combinar":"To be agreed","Contas de empresa não podem se candidatar a vagas.":"Company accounts cannot apply for jobs.","Enviando...":"Sending...","Candidatura enviada":"Application submitted","Sua candidatura foi enviada com sucesso.":"Your application was submitted successfully.","Candidatar-se":"Apply","Resultados da busca":"Search results","Vagas recentes":"Recent jobs","vaga encontrada":"job found","vagas encontradas":"jobs found","oportunidade encontrada.":"opportunity found.","oportunidades encontradas.":"opportunities found.","Não encontramos vagas com esses filtros. Tente outro cargo ou cidade.":"We couldn't find jobs with these filters. Try another job title or city.","Confira algumas das oportunidades disponíveis.":"Check out some available opportunities.","Data não informada":"Date not provided","Há":"There are","minuto":"minute","minutos":"minutes","hora":"hour","horas":"hours","Empresa":"Company","Não encontramos uma candidatura sua para esta vaga.":"We couldn't find an application from you for this job.","Sua candidatura foi recebida. A empresa ainda não atualizou a etapa.":"Your application was received. The company has not updated its status yet.","A empresa atualizou sua candidatura para aprovada.":"The company updated your application to approved.","A empresa atualizou sua candidatura. Consulte o status acima.":"The company updated your application. See the status above.","A etapa atual foi informada pela empresa. Consulte esta área novamente para acompanhar novas atualizações.":"The current stage was provided by the company. Check this section again for updates.","Pergunta":"Question","Fechar":"Close","Não foi possível carregar sua candidatura.":"Could not load your application.","Somente contas de candidato podem se candidatar.":"Only candidate accounts can apply.","A pesquisa demorou mais que o esperado. Verifique sua conexão e tente novamente.":"The search took longer than expected. Check your connection and try again.","perfil relacionado":"related profile","perfis relacionados":"related profiles","resultado encontrado":"result found","resultados encontrados":"results found","Profissional":"Professional","Empresa cadastrada":"Registered company","Nenhuma empresa encontrada":"No companies found","Perfil não encontrado":"Profile not found","Não encontramos resultados para":"We couldn't find results for","Confira a escrita ou tente pesquisar por outro nome, profissão, setor ou cidade.":"Check the spelling or search for another name, profession, industry or city.","Digite um nome, profissão, setor ou cidade para começar sua pesquisa.":"Enter a name, profession, industry or city to start your search.","Não foi possível concluir a pesquisa.":"Could not complete the search.","Seguindo":"Following","Seguir":"Follow","Não foi possível registrar a pesquisa:":"Could not record the search:","Salário a combinar":"Salary to be agreed","Local não informado":"Location not provided","Nenhuma foto publicada":"No photos posted","Esta empresa ainda não adicionou fotos ao perfil.":"This company has not added photos to its profile yet.","Esta empresa ainda não adicionou uma apresentação institucional.":"This company has not added a company introduction yet.","Filtrar publicações":"Filter posts","Vagas anteriores":"Previous jobs","Próximas vagas":"Next jobs","Nenhuma vaga disponível":"No jobs available","Esta empresa não possui vagas abertas no momento. Volte em breve para conferir novas oportunidades.":"This company has no open jobs right now. Check back soon for new opportunities.","Informações da equipe indisponíveis":"Team information unavailable","Identificador da empresa inválido.":"Invalid company identifier.","Navegação do perfil da empresa":"Company profile navigation","Área profissional":"Professional field","Localização":"Location","Tipo de oportunidade":"Opportunity type","Modalidade":"Work arrangement","TRAJETÓRIA":"BACKGROUND","OBJETIVOS":"GOALS","Cursos e qualificações":"Courses and qualifications","Publicações do profissional":"Professional's posts","As publicações deste perfil serão exibidas aqui quando estiverem disponíveis.":"Posts from this profile will appear here when available.","Este perfil é privado":"This profile is private","Não encontramos um perfil com esse endereço.":"We couldn't find a profile at this address.","Este navegador não oferece acesso à localização.":"This browser does not support location access.","Localizando...":"Locating...","Aguardando sua autorização de localização...":"Waiting for your location permission...","Não foi possível identificar sua cidade.":"Could not identify your city.","Não foi possível identificar a cidade pela localização.":"Could not identify the city from your location.","Cidade preenchida. Confira antes de salvar.":"City filled in. Review it before saving.","Permissão de localização negada. Você pode preencher a cidade manualmente.":"Location permission denied. You can enter the city manually.","A localização demorou demais. Tente novamente.":"Location request timed out. Try again.","Não foi possível obter sua localização.":"Could not get your location.","Informe o CNPJ para consultar os dados oficiais da empresa.":"Enter the company registration number to check official details.","Telefone de contato (obrigatório)":"Contact phone (required)","E-mail de contato (receberá um código)":"Contact email (will receive a code)","Nome completo do responsável":"Full name of the person in charge","Enviar código de confirmação":"Send confirmation code","Criar conta":"Create account","Empresa de Teste":"Test Company","CNPJ dispensado no modo de teste local.":"Company registration number not required in local test mode.","Consultando CNPJ na base cadastral...":"Checking company registration...","CNPJ encontrado e com situação ativa.":"Company registration found and active.","Verificando...":"Verifying...","Enviando código...":"Sending code...","Criando conta...":"Creating account...","Consulte e valide o CNPJ antes de continuar.":"Check and validate the company registration number before continuing.","As senhas não são iguais.":"Passwords do not match.","A senha precisa ter pelo menos 8 caracteres.":"Password must be at least 8 characters.","Empresa cadastrada. Redirecionando...":"Company registered. Redirecting...","Conta criada. Redirecionando...":"Account created. Redirecting...","Entrando...":"Signing in...","Sua conta foi reativada. Redirecionando...":"Your account has been reactivated. Redirecting...","Login realizado. Redirecionando...":"Sign-in successful. Redirecting...","Não foi possível salvar a preferência de áudio na sua conta.":"Could not save the audio preference to your account.","A preferência de áudio não foi confirmada.":"The audio preference was not confirmed.","Ativar/desativar legendas":"Turn captions on/off","Este vídeo não possui legendas":"This video has no captions","Legendas automáticas":"Automatic captions","Reproduzir vídeo":"Play video","Pausar vídeo":"Pause video","Abrir controle de volume":"Open volume control","Sair da tela cheia":"Exit full screen","Ativar tela cheia":"Enter full screen"
    });
    Object.assign(interfaceTranslations.es, {
      "Confira os detalhes desta oportunidade.":"Consulta los detalles de esta oportunidad.","Não informado":"No indicado","Não informada":"No indicada","A combinar":"A convenir","Contas de empresa não podem se candidatar a vagas.":"Las cuentas de empresa no pueden postularse a empleos.","Enviando...":"Enviando...","Candidatura enviada":"Solicitud enviada","Sua candidatura foi enviada com sucesso.":"Tu solicitud se envió correctamente.","Candidatar-se":"Postularse","Resultados da busca":"Resultados de búsqueda","Vagas recentes":"Empleos recientes","vaga encontrada":"empleo encontrado","vagas encontradas":"empleos encontrados","oportunidade encontrada.":"oportunidad encontrada.","oportunidades encontradas.":"oportunidades encontradas.","Não encontramos vagas com esses filtros. Tente outro cargo ou cidade.":"No encontramos empleos con esos filtros. Prueba con otro puesto o ciudad.","Confira algumas das oportunidades disponíveis.":"Consulta algunas de las oportunidades disponibles.","Data não informada":"Fecha no indicada","Há":"Hace","minuto":"minuto","minutos":"minutos","hora":"hora","horas":"horas","Empresa":"Empresa","Não encontramos uma candidatura sua para esta vaga.":"No encontramos una solicitud tuya para este empleo.","Sua candidatura foi recebida. A empresa ainda não atualizou a etapa.":"Tu solicitud fue recibida. La empresa aún no ha actualizado la etapa.","A empresa atualizou sua candidatura para aprovada.":"La empresa actualizó tu solicitud a aprobada.","A empresa atualizou sua candidatura. Consulte o status acima.":"La empresa actualizó tu solicitud. Consulta el estado anterior.","A etapa atual foi informada pela empresa. Consulte esta área novamente para acompanhar novas atualizações.":"La empresa informó la etapa actual. Vuelve a consultar esta sección para ver novedades.","Pergunta":"Pregunta","Fechar":"Cerrar","Não foi possível carregar sua candidatura.":"No se pudo cargar tu solicitud.","Somente contas de candidato podem se candidatar.":"Solo las cuentas de candidato pueden postularse.","A pesquisa demorou mais que o esperado. Verifique sua conexão e tente novamente.":"La búsqueda tardó más de lo esperado. Comprueba tu conexión e inténtalo de nuevo.","perfil relacionado":"perfil relacionado","perfis relacionados":"perfiles relacionados","resultado encontrado":"resultado encontrado","resultados encontrados":"resultados encontrados","Profissional":"Profesional","Empresa cadastrada":"Empresa registrada","Nenhuma empresa encontrada":"No se encontraron empresas","Perfil não encontrado":"Perfil no encontrado","Não encontramos resultados para":"No encontramos resultados para","Confira a escrita ou tente pesquisar por outro nome, profissão, setor ou cidade.":"Revisa la escritura o busca otro nombre, profesión, sector o ciudad.","Digite um nome, profissão, setor ou cidade para começar sua pesquisa.":"Escribe un nombre, profesión, sector o ciudad para comenzar la búsqueda.","Não foi possível concluir a pesquisa.":"No se pudo completar la búsqueda.","Seguindo":"Siguiendo","Seguir":"Seguir","Não foi possível registrar a pesquisa:":"No se pudo registrar la búsqueda:","Salário a combinar":"Salario a convenir","Local não informado":"Ubicación no indicada","Nenhuma foto publicada":"No hay fotos publicadas","Esta empresa ainda não adicionou fotos ao perfil.":"Esta empresa aún no ha añadido fotos a su perfil.","Esta empresa ainda não adicionou uma apresentação institucional.":"Esta empresa aún no ha añadido una presentación institucional.","Filtrar publicações":"Filtrar publicaciones","Vagas anteriores":"Empleos anteriores","Próximas vagas":"Próximos empleos","Nenhuma vaga disponível":"No hay empleos disponibles","Esta empresa não possui vagas abertas no momento. Volte em breve para conferir novas oportunidades.":"Esta empresa no tiene empleos abiertos en este momento. Vuelve pronto para consultar nuevas oportunidades.","Informações da equipe indisponíveis":"Información del equipo no disponible","Identificador da empresa inválido.":"Identificador de empresa no válido.","Navegação do perfil da empresa":"Navegación del perfil de empresa","Área profissional":"Área profesional","Localização":"Ubicación","Tipo de oportunidade":"Tipo de oportunidad","Modalidade":"Modalidad","TRAJETÓRIA":"TRAYECTORIA","OBJETIVOS":"OBJETIVOS","Cursos e qualificações":"Cursos y cualificaciones","Publicações do profissional":"Publicaciones del profesional","As publicações deste perfil serão exibidas aqui quando estiverem disponíveis.":"Las publicaciones de este perfil aparecerán aquí cuando estén disponibles.","Este perfil é privado":"Este perfil es privado","Não encontramos um perfil com esse endereço.":"No encontramos un perfil con esta dirección.","Este navegador não oferece acesso à localização.":"Este navegador no permite acceder a la ubicación.","Localizando...":"Localizando...","Aguardando sua autorização de localização...":"Esperando tu autorización de ubicación...","Não foi possível identificar sua cidade.":"No se pudo identificar tu ciudad.","Não foi possível identificar a cidade pela localização.":"No se pudo identificar la ciudad mediante la ubicación.","Cidade preenchida. Confira antes de salvar.":"Ciudad completada. Revísala antes de guardar.","Permissão de localização negada. Você pode preencher a cidade manualmente.":"Permiso de ubicación denegado. Puedes completar la ciudad manualmente.","A localização demorou demais. Tente novamente.":"La solicitud de ubicación tardó demasiado. Inténtalo de nuevo.","Não foi possível obter sua localização.":"No se pudo obtener tu ubicación.","Informe o CNPJ para consultar os dados oficiais da empresa.":"Introduce el número de registro de la empresa para consultar los datos oficiales.","Telefone de contato (obrigatório)":"Teléfono de contacto (obligatorio)","E-mail de contato (receberá um código)":"Correo de contacto (recibirá un código)","Nome completo do responsável":"Nombre completo del responsable","Enviar código de confirmação":"Enviar código de confirmación","Criar conta":"Crear cuenta","Empresa de Teste":"Empresa de prueba","CNPJ dispensado no modo de teste local.":"El registro de empresa no es obligatorio en el modo de prueba local.","Consultando CNPJ na base cadastral...":"Consultando el registro de la empresa...","CNPJ encontrado e com situação ativa.":"Registro de empresa encontrado y activo.","Verificando...":"Verificando...","Enviando código...":"Enviando código...","Criando conta...":"Creando cuenta...","Consulte e valide o CNPJ antes de continuar.":"Consulta y valida el registro de la empresa antes de continuar.","As senhas não são iguais.":"Las contraseñas no coinciden.","A senha precisa ter pelo menos 8 caracteres.":"La contraseña debe tener al menos 8 caracteres.","Empresa cadastrada. Redirecionando...":"Empresa registrada. Redirigiendo...","Conta criada. Redirecionando...":"Cuenta creada. Redirigiendo...","Entrando...":"Iniciando sesión...","Sua conta foi reativada. Redirecionando...":"Tu cuenta ha sido reactivada. Redirigiendo...","Login realizado. Redirecionando...":"Inicio de sesión correcto. Redirigiendo...","Não foi possível salvar a preferência de áudio na sua conta.":"No se pudo guardar la preferencia de audio en tu cuenta.","A preferência de áudio não foi confirmada.":"No se confirmó la preferencia de audio.","Ativar/desativar legendas":"Activar/desactivar subtítulos","Este vídeo não possui legendas":"Este video no tiene subtítulos","Legendas automáticas":"Subtítulos automáticos","Reproduzir vídeo":"Reproducir video","Pausar vídeo":"Pausar video","Abrir controle de volume":"Abrir control de volumen","Sair da tela cheia":"Salir de pantalla completa","Ativar tela cheia":"Activar pantalla completa"
    });
    // Traduções complementares auditadas nas páginas e fluxos dinâmicos.
    Object.assign(interfaceTranslations.en, {
      "Oportunidades devem ser acessíveis a":"Opportunities should be accessible to",
      "todas as pessoas.":"everyone.",
      "Por isso, buscamos desenvolver uma plataforma simples de compreender, navegar e utilizar.":"That is why we aim to build a platform that is easy to understand, navigate and use.",
      "Não existem duas jornadas iguais.":"No two journeys are the same.",
      "Nosso objetivo é avançar continuamente em aspectos como alternativas textuais para imagens informativas, identificação adequada dos campos, navegação por teclado, foco visível, contraste e compatibilidade com tecnologias assistivas.":"Our goal is to continuously improve text alternatives for informative images, proper field labels, keyboard navigation, visible focus, contrast and compatibility with assistive technologies.",
      "Encontrou alguma dificuldade?":"Found something difficult to use?",
      "Mais acesso a oportunidades.":"More access to opportunities.",
      "Mais possibilidades para todos.":"More possibilities for everyone.",
      "Instale nossa plataforma como um Progressive Web App (PWA).":"Install our platform as a Progressive Web App (PWA).",
      "Ela abre em uma janela própria, com ícone na tela inicial, sem precisar baixar um instalador de terceiros.":"It opens in its own window, with an icon on your home screen, without downloading a third-party installer.",
      "A confirmação final é feita pelo próprio navegador.":"Final confirmation is handled by your browser.",
      "O PWA é o próprio ConectaTrabalho instalado pelo navegador.":"The PWA is ConectaTrabalho itself, installed through your browser.",
      "A instalação requer HTTPS no site publicado; em desenvolvimento, localhost também é aceito.":"Installation requires HTTPS on the published site; localhost is also supported during development.",
      "Modo de teste local ativo: o CNPJ real está dispensado.":"Local test mode is active: a real company registration number is not required.",
      "O sistema usará dados fictícios apenas para testar o cadastro e o envio do código.":"The system will use fictional data only to test registration and code delivery.",
      "Aceita números e letras.":"Numbers and letters are accepted.",
      "O código +55 e o DDD 33 aparecem como padrão.":"The +55 country code and area code 33 are shown by default.",
      "Você pode alterar o DDD se seu número for de outra região.":"You can change the area code if your number is from another region.",
      "Usaremos sua localização quando você solicitar recursos como encontrar oportunidades próximas.":"We will use your location when you request features such as finding nearby opportunities.",
      "O navegador também pedirá permissão para acessar a localização.":"Your browser will also ask for permission to access your location.",
      "Os vídeos tentarão reproduzir com som quando o navegador permitir.":"Videos will try to play with sound when your browser allows it.",
      "Caso contrário, começarão sem áudio.":"Otherwise, they will start muted.",
      "O código vale por 10 minutos.":"The code is valid for 10 minutes.",
      "O código pode chegar à sua":"The code may arrive in your",
      "do seu e-mail.":"email.",
      "Seu próximo passo profissional começa aqui.":"Your next career step starts here.",
      "Entre na sua conta e continue conectado a novas oportunidades.":"Sign in to your account and stay connected to new opportunities.",
      "A plataforma tem uma experiência para quem procura uma oportunidade e outra para empresas que desejam divulgar vagas.":"The platform offers one experience for people looking for opportunities and another for companies that want to publish jobs.",
      "Você não precisa entrar em contato com cada empresa para descobrir se há vagas.":"You do not need to contact each company to find out whether there are vacancies.",
      "Consulte as oportunidades disponíveis diretamente na plataforma.":"Browse available opportunities directly on the platform.",
      "A candidatura enviada aparece na lista para acompanhamento.":"Your submitted application appears in the tracking list.",
      "O cadastro empresarial inclui a consulta do CNPJ e a confirmação do endereço de e-mail por um código enviado para sua caixa de entrada.":"Company registration includes a company-number check and email confirmation using a code sent to your inbox.",
      "As atualizações dependem da empresa responsável pela vaga.":"Updates depend on the company responsible for the job.",
      "O status exibido não substitui um contato ou convite formal da empresa.":"The displayed status does not replace contact or a formal invitation from the company.",
      "A busca por oportunidades e o uso da conta de candidato são gratuitos.":"Searching for opportunities and using a candidate account are free.",
      "A plataforma aproxima candidatos e empresas, mas a seleção e a contratação são decisões da empresa responsável pela vaga.":"The platform connects candidates and companies, but selection and hiring decisions are made by the company responsible for the job.",
      "O ConectaTrabalho é uma plataforma criada para facilitar o encontro entre pessoas que procuram uma oportunidade profissional e empresas que desejam divulgar suas vagas em Capelinha e região.":"ConectaTrabalho is a platform created to connect people looking for professional opportunities with companies that want to publish jobs in Capelinha and the surrounding region.",
      "Queremos tornar a busca por oportunidades e a divulgação de vagas mais simples, acessíveis e próximas da realidade da nossa região.":"We want to make job searching and publishing simpler, more accessible and closer to the reality of our region.",
      "Pesquise oportunidades por cargo e cidade, conheça os detalhes das vagas, acompanhe suas candidaturas e apresente suas informações profissionais em um perfil.":"Search for opportunities by job title and city, explore job details, track applications and present your professional information in a profile.",
      "Apresente sua empresa, publique oportunidades e acompanhe as candidaturas recebidas, organizando o contato com pessoas interessadas nas vagas.":"Present your company, publish opportunities and track applications, organizing contact with people interested in your jobs.",
      "Atualmente, o ConectaTrabalho não oferece contratação de banners, compra de espaços publicitários, impulsionamento pago ou tabela comercial de mídia.":"ConectaTrabalho currently does not offer banner contracts, paid advertising spaces, paid promotion or a commercial media rate card.",
      "Não envie pagamentos a terceiros que prometam destaque em nome da plataforma.":"Do not send payments to third parties who promise promotion on behalf of the platform.",
      "Esta página não representa certificação de conformidade legal.":"This page does not represent legal compliance certification.",
      "Nenhuma apresentação institucional cadastrada.":"No company introduction has been added.",
      "Nenhuma vaga disponível":"No jobs available",
      "Esta empresa não possui vagas abertas no momento.":"This company has no open jobs at the moment.",
      "Esta empresa ainda não adicionou fotos ao perfil.":"This company has not added photos to its profile yet.",
      "Esta empresa ainda não adicionou uma apresentação institucional.":"This company has not added a company introduction yet.",
      "Localização não informada":"Location not provided",
      "vaga aberta":"open job",
      "vagas abertas":"open jobs",
      "vaga disponível":"available job",
      "vagas disponíveis":"available jobs",
      "Salário a combinar":"Salary to be agreed",
      "Nenhuma foto publicada":"No photos posted",
      "Filtrar publicações":"Filter posts",
      "Vagas anteriores":"Previous jobs",
      "Próximas vagas":"Next jobs",
      "Identificador da empresa inválido.":"Invalid company identifier.",
      "Informações da equipe indisponíveis":"Team information unavailable",
      "Esta área será exibida quando a empresa disponibilizar informações públicas sobre sua equipe. Dados de candidatos não são exibidos nesta seção.":"This area will appear when the company makes public information about its team available. Candidate data is not displayed in this section.",
      "Perfil não encontrado.":"Profile not found.",
      "Perfil não encontrado":"Profile not found",
      "Não foi possível iniciar a área de moderação. Atualize a página.":"Could not start the moderation area. Refresh the page.",
      "Não foi possível carregar sua conta.":"Could not load your account.",
      "Não foi possível concluir a solicitação.":"Could not complete the request.",
      "Resposta curta":"Short answer",
      "Parágrafo":"Paragraph",
      "Múltipla escolha":"Multiple choice",
      "Caixas de seleção":"Checkboxes",
      "Lista suspensa":"Dropdown",
      "Upload de arquivo":"File upload",
      "Escala linear":"Linear scale",
      "Classificação":"Rating",
      "Grade de múltipla escolha":"Multiple-choice grid",
      "Grade de caixa de seleção":"Checkbox grid",
      "Data":"Date",
      "Horário":"Time",
      "Opção":"Option",
      "Remover opção":"Remove option",
      "Linhas":"Rows",
      "Colunas":"Columns",
      "Pergunta":"Question",
      "Tipo de resposta":"Answer type",
      "O candidato responderá em um campo de texto curto.":"The candidate will answer in a short text field.",
      "O candidato terá um campo para escrever uma resposta mais detalhada.":"The candidate will have a field to write a more detailed answer.",
      "O candidato poderá anexar um arquivo PDF de até 5 MB. O arquivo ficará disponível somente para a empresa responsável pela vaga.":"The candidate can attach a PDF file up to 5 MB. The file will only be available to the company responsible for the job.",
      "O candidato poderá atribuir uma classificação de 1 a 5 estrelas.":"The candidate can give a rating from 1 to 5 stars.",
      "O candidato selecionará uma data.":"The candidate will select a date.",
      "O candidato informará um horário.":"The candidate will provide a time.",
      "Sua resposta":"Your answer",
      "Não foi possível iniciar a área de moderação. Atualize a página.":"Could not start the moderation area. Refresh the page.",
      "Denúncias recebidas":"Reports received",
      "Filtrar situação":"Filter by status",
      "Todas":"All",
      "Pendentes":"Pending",
      "Em análise":"Under review",
      "Resolvidas":"Resolved",
      "Descartadas":"Dismissed",
      "Pendente":"Pending",
      "Resolvida":"Resolved",
      "Descartada":"Dismissed",
      "Mídia da publicação denunciada":"Reported post media",
      "Sua empresa":"Your company",
      "Dados da empresa":"Company details",
      "Editar informações institucionais":"Edit company information",
      "Nome público da empresa":"Company public name",
      "Setor de atuação":"Industry",
      "Porte da empresa":"Company size",
      "Telefone comercial":"Business phone",
      "Site oficial":"Official website",
      "Sobre a empresa":"About the company",
      "Fotos da empresa":"Company photos",
      "Adicionar fotos":"Add photos",
      "Suas fotos aparecerão aqui.":"Your photos will appear here.",
      "Publicar uma vaga":"Publish a job",
      "Título da vaga":"Job title",
      "Tipo de contrato":"Contract type",
      "Presencial":"On-site",
      "Híbrido":"Hybrid",
      "Remoto":"Remote",
      "Salário (opcional)":"Salary (optional)",
      "Descrição da vaga":"Job description",
      "Requisitos (opcional)":"Requirements (optional)",
      "Perguntas para os candidatos (opcional)":"Questions for candidates (optional)",
      "Crie até 5 perguntas e escolha como o candidato deverá responder.":"Create up to 5 questions and choose how the candidate should answer.",
      "Adicionar pergunta":"Add question",
      "Minhas vagas":"My jobs",
      "Gerencie as oportunidades publicadas.":"Manage published opportunities.",
      "Suas vagas publicadas aparecerão aqui.":"Your published jobs will appear here.",
      "Candidaturas recebidas":"Applications received",
      "Confira os candidatos interessados.":"Review interested candidates.",
      "As candidaturas recebidas aparecerão aqui.":"Received applications will appear here.",
      "Acessibilidade":"Accessibility",
      "Ajuste a página para facilitar a leitura e a navegação.":"Adjust the page to make reading and navigation easier.",
      "Tamanho do texto":"Text size",
      "Aumente ou diminua os textos da página.":"Increase or decrease the text size on the page.",
      "Padrão":"Default",
      "Maior":"Larger",
      "Muito maior":"Much larger",
      "Alto contraste":"High contrast",
      "Reforce a diferença entre textos e fundos.":"Increase the difference between text and backgrounds.",
      "Destacar links":"Highlight links",
      "Adicione sublinhado aos links para identificá-los melhor.":"Underline links to make them easier to identify.",
      "Fonte de leitura":"Reading font",
      "Use uma fonte simples e mais legível.":"Use a simple, more readable font.",
      "Espaçamento do texto":"Text spacing",
      "Aumente o espaço entre linhas e letras.":"Increase spacing between lines and letters.",
      "Reduzir animações":"Reduce animations",
      "Desative movimentos e transições da interface.":"Disable interface movements and transitions.",
      "Realçar foco do teclado":"Highlight keyboard focus",
      "Deixe mais visível o elemento selecionado ao navegar com Tab.":"Make the selected element more visible when navigating with Tab.",
      "Restaurar configurações":"Restore settings",
      "Concluir":"Done",
      "Editar perfil":"Edit profile",
      "Atualizar perfil":"Update profile",
      "Nome completo":"Full name",
      "E-mail":"Email",
      "WhatsApp":"WhatsApp",
      "Título profissional":"Professional headline",
      "Resumo profissional":"Professional summary",
      "Objetivos profissionais":"Career goals",
      "Modalidade preferida":"Preferred work arrangement",
      "Selecione":"Select",
      "Indiferente":"No preference",
      "Experiências profissionais":"Work experience",
      "Formação e cursos":"Education and courses",
      "Competências":"Skills",
      "Link do currículo (HTTPS)":"Resume link (HTTPS)",
      "Instituição de ensino":"Educational institution",
      "Diploma":"Degree",
      "Área de estudo":"Field of study",
      "Data de início":"Start date",
      "Data de término (ou prevista)":"End date (or expected)",
      "Estou cursando atualmente":"I am currently studying",
      "Atividades e grupos":"Activities and groups",
      "Descrição":"Description",
      "Recomendamos adicionar as 5 competências que você mais usa nesta experiência.":"We recommend adding the 5 skills you use most in this experience.",
      "Elas também serão exibidas na sua seção de Competências.":"They will also appear in your Skills section.",
      "Adicionar competência":"Add skill",
      "Mídia":"Media",
      "Adicione conteúdos de mídia como imagens, documentos, sites ou apresentações (até 50 MB no total).":"Add media such as images, documents, websites or presentations (up to 50 MB total).",
      "Você pode adicionar até 5 itens.":"You can add up to 5 items.",
      "Adicionar conteúdo de mídia":"Add media content",
      "Adicionar link de mídia":"Add media link",
      "Adicionar link":"Add link",
      "Vagas salvas":"Saved jobs",
      "Oportunidades que você guardou para consultar quando quiser.":"Opportunities you saved to view later.",
      "Empresas que sigo":"Companies I follow",
      "Acompanhe as empresas que despertam seu interesse.":"Follow companies that interest you.",
      "Novas vagas das empresas que sigo":"New jobs from companies I follow",
      "Minhas candidaturas":"My applications",
      "Acompanhe as etapas das suas inscrições.":"Track the progress of your applications.",
      "Pessoas que talvez você conheça":"People you may know",
      "Empresas para acompanhar":"Companies to follow",
      "Notificar a rede":"Notify network",
      "Ativada":"Enabled",
      "Editar foto de capa":"Edit cover photo",
      "Foto de capa":"Cover photo",
      "Escolha um filtro e ajuste a aparência da imagem.":"Choose a filter and adjust the image appearance.",
      "Original":"Original",
      "Preto e branco":"Black and white",
      "Sépia":"Sepia",
      "Claro":"Light",
      "Vívido":"Vivid",
      "Brilho":"Brightness",
      "Contraste":"Contrast",
      "Saturação":"Saturation",
      "Vinheta":"Vignette",
      "Salvar alterações":"Save changes",
      "Utilizar câmera":"Use camera",
      "Carregar foto":"Upload photo",
      "Tirar foto":"Take photo",
      "Posicione sua imagem dentro da área da câmera.":"Position your image within the camera area.",
      "Cancelar":"Cancel",
      "Tirar novamente":"Retake",
      "Usar foto":"Use photo",
      "Editar imagem":"Edit image",
      "Recortar":"Crop",
      "Filtrar":"Filter",
      "Alterar":"Change",
      "Zoom":"Zoom",
      "Girar":"Rotate",
      "Foto do perfil":"Profile photo",
      "Todos":"Everyone",
      "Visibilidade":"Visibility",
      "Selecione quem pode ver sua foto do perfil":"Choose who can see your profile photo",
      "Somente conexões de 1° grau":"1st-degree connections only",
      "Sua rede":"Your network",
      "Todos os usuários do ConectaTrabalho":"All ConectaTrabalho users",
      "Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Anyone, on or off ConectaTrabalho.",
      "Localização":"Location",
      "Informações institucionais":"Company information",
      "Cidade":"City",
      "Setor":"Industry",
      "Nenhum link de currículo adicionado.":"No resume link added.",
      "Carregando":"Loading",
      "Carregando...":"Loading...",
      "Fechar":"Close",
      "Voltar":"Back",
      "Ver empresa":"View company",
      "Seguir":"Follow",
      "Seguindo":"Following",
      "Localização não informada":"Location not provided",
      "Há":"Ago",
      "minuto":"minute",
      "minutos":"minutes",
      "hora":"hour",
      "horas":"hours",
      "dia":"day",
      "dias":"days",
      "semana":"week",
      "semanas":"weeks",
      "mês":"month",
      "meses":"months",
      "ano":"year",
      "anos":"years"
    });
    Object.assign(interfaceTranslations.es, {
      "Oportunidades devem ser acessíveis a":"Las oportunidades deben ser accesibles para",
      "todas as pessoas.":"todas las personas.",
      "Por isso, buscamos desenvolver uma plataforma simples de compreender, navegar e utilizar.":"Por eso, buscamos desarrollar una plataforma fácil de comprender, navegar y utilizar.",
      "Não existem duas jornadas iguais.":"No hay dos recorridos iguales.",
      "Encontrou alguma dificuldade?":"¿Encontraste alguna dificultad?",
      "Mais acesso a oportunidades.":"Más acceso a oportunidades.",
      "Mais possibilidades para todos.":"Más posibilidades para todos.",
      "Instale nossa plataforma como um Progressive Web App (PWA).":"Instala nuestra plataforma como una Progressive Web App (PWA).",
      "Ela abre em uma janela própria, com ícone na tela inicial, sem precisar baixar um instalador de terceiros.":"Se abre en una ventana propia, con un icono en la pantalla de inicio, sin descargar un instalador de terceros.",
      "A confirmação final é feita pelo próprio navegador.":"La confirmación final la realiza el navegador.",
      "O PWA é o próprio ConectaTrabalho instalado pelo navegador.":"La PWA es el propio ConectaTrabalho instalado desde el navegador.",
      "A instalação requer HTTPS no site publicado; em desenvolvimento, localhost também é aceito.":"La instalación requiere HTTPS en el sitio publicado; durante el desarrollo también se admite localhost.",
      "Modo de teste local ativo: o CNPJ real está dispensado.":"El modo de prueba local está activo: no se requiere un número de registro empresarial real.",
      "O sistema usará dados fictícios apenas para testar o cadastro e o envio do código.":"El sistema utilizará datos ficticios únicamente para probar el registro y el envío del código.",
      "Aceita números e letras.":"Se aceptan números y letras.",
      "O código +55 e o DDD 33 aparecem como padrão.":"El código +55 y el prefijo telefónico 33 aparecen de forma predeterminada.",
      "Você pode alterar o DDD se seu número for de outra região.":"Puedes cambiar el prefijo si tu número pertenece a otra región.",
      "Usaremos sua localização quando você solicitar recursos como encontrar oportunidades próximas.":"Usaremos tu ubicación cuando solicites funciones como encontrar oportunidades cercanas.",
      "O navegador também pedirá permissão para acessar a localização.":"El navegador también solicitará permiso para acceder a tu ubicación.",
      "Os vídeos tentarão reproduzir com som quando o navegador permitir.":"Los videos intentarán reproducirse con sonido cuando el navegador lo permita.",
      "Caso contrário, começarão sem áudio.":"De lo contrario, comenzarán sin sonido.",
      "O código vale por 10 minutos.":"El código es válido durante 10 minutos.",
      "O código pode chegar à sua":"El código puede llegar a tu",
      "do seu e-mail.":"correo electrónico.",
      "Seu próximo passo profissional começa aqui.":"Tu próximo paso profesional comienza aquí.",
      "Entre na sua conta e continue conectado a novas oportunidades.":"Inicia sesión y mantente conectado con nuevas oportunidades.",
      "A plataforma tem uma experiência para quem procura uma oportunidade e outra para empresas que desejam divulgar vagas.":"La plataforma ofrece una experiencia para quienes buscan empleo y otra para las empresas que desean publicar vacantes.",
      "Você não precisa entrar em contato com cada empresa para descobrir se há vagas.":"No necesitas contactar a cada empresa para saber si hay vacantes.",
      "Consulte as oportunidades disponíveis diretamente na plataforma.":"Consulta las oportunidades disponibles directamente en la plataforma.",
      "A candidatura enviada aparece na lista para acompanhamento.":"Tu solicitud enviada aparecerá en la lista de seguimiento.",
      "As atualizações dependem da empresa responsável pela vaga.":"Las actualizaciones dependen de la empresa responsable de la vacante.",
      "O status exibido não substitui um contato ou convite formal da empresa.":"El estado mostrado no sustituye el contacto ni una invitación formal de la empresa.",
      "A busca por oportunidades e o uso da conta de candidato são gratuitos.":"La búsqueda de oportunidades y el uso de la cuenta de candidato son gratuitos.",
      "A plataforma aproxima candidatos e empresas, mas a seleção e a contratação são decisões da empresa responsável pela vaga.":"La plataforma conecta candidatos y empresas, pero la selección y contratación son decisiones de la empresa responsable de la vacante.",
      "O ConectaTrabalho é uma plataforma criada para facilitar o encontro entre pessoas que procuram uma oportunidade profissional e empresas que desejam divulgar suas vagas em Capelinha e região.":"ConectaTrabalho es una plataforma creada para conectar a personas que buscan oportunidades profesionales con empresas que desean publicar vacantes en Capelinha y la región.",
      "Queremos tornar a busca por oportunidades e a divulgação de vagas mais simples, acessíveis e próximas da realidade da nossa região.":"Queremos que la búsqueda de oportunidades y la publicación de vacantes sean más sencillas, accesibles y cercanas a la realidad de nuestra región.",
      "Pesquise oportunidades por cargo e cidade, conheça os detalhes das vagas, acompanhe suas candidaturas e apresente suas informações profissionais em um perfil.":"Busca oportunidades por puesto y ciudad, consulta los detalles de las vacantes, sigue tus solicitudes y presenta tu información profesional en un perfil.",
      "Apresente sua empresa, publique oportunidades e acompanhe as candidaturas recebidas, organizando o contato com pessoas interessadas nas vagas.":"Presenta tu empresa, publica oportunidades y sigue las solicitudes recibidas, organizando el contacto con personas interesadas.",
      "Atualmente, o ConectaTrabalho não oferece contratação de banners, compra de espaços publicitários, impulsionamento pago ou tabela comercial de mídia.":"Actualmente, ConectaTrabalho no ofrece contratación de banners, compra de espacios publicitarios, promoción pagada ni tarifas comerciales de medios.",
      "Não envie pagamentos a terceiros que prometam destaque em nome da plataforma.":"No envíes pagos a terceros que prometan promoción en nombre de la plataforma.",
      "Esta página não representa certificação de conformidade legal.":"Esta página no representa una certificación de cumplimiento legal.",
      "Nenhuma apresentação institucional cadastrada.":"No se ha añadido una presentación institucional.",
      "Nenhuma vaga disponível":"No hay vacantes disponibles",
      "Esta empresa não possui vagas abertas no momento.":"Esta empresa no tiene vacantes abiertas en este momento.",
      "Esta empresa ainda não adicionou fotos ao perfil.":"Esta empresa aún no ha añadido fotos a su perfil.",
      "Esta empresa ainda não adicionou uma apresentação institucional.":"Esta empresa aún no ha añadido una presentación institucional.",
      "Localização não informada":"Ubicación no indicada",
      "vaga aberta":"vacante abierta",
      "vagas abertas":"vacantes abiertas",
      "vaga disponível":"vacante disponible",
      "vagas disponíveis":"vacantes disponibles",
      "Salário a combinar":"Salario a convenir",
      "Nenhuma foto publicada":"No hay fotos publicadas",
      "Filtrar publicações":"Filtrar publicaciones",
      "Vagas anteriores":"Vacantes anteriores",
      "Próximas vagas":"Próximas vacantes",
      "Identificador da empresa inválido.":"Identificador de empresa no válido.",
      "Informações da equipe indisponíveis":"Información del equipo no disponible",
      "Esta área será exibida quando a empresa disponibilizar informações públicas sobre sua equipe. Dados de candidatos não são exibidos nesta seção.":"Esta sección aparecerá cuando la empresa publique información sobre su equipo. Los datos de los candidatos no se muestran aquí.",
      "Perfil não encontrado.":"Perfil no encontrado.",
      "Perfil não encontrado":"Perfil no encontrado",
      "Não foi possível iniciar a área de moderação. Atualize a página.":"No se pudo iniciar el área de moderación. Actualiza la página.",
      "Não foi possível carregar sua conta.":"No se pudo cargar tu cuenta.",
      "Não foi possível concluir a solicitação.":"No se pudo completar la solicitud.",
      "Resposta curta":"Respuesta corta",
      "Parágrafo":"Párrafo",
      "Múltipla escolha":"Opción múltiple",
      "Caixas de seleção":"Casillas de verificación",
      "Lista suspensa":"Lista desplegable",
      "Upload de arquivo":"Subir archivo",
      "Escala linear":"Escala lineal",
      "Classificação":"Calificación",
      "Grade de múltipla escolha":"Cuadrícula de opción múltiple",
      "Grade de caixa de seleção":"Cuadrícula de casillas",
      "Data":"Fecha",
      "Horário":"Horario",
      "Opção":"Opción",
      "Remover opção":"Eliminar opción",
      "Linhas":"Filas",
      "Colunas":"Columnas",
      "Pergunta":"Pregunta",
      "Tipo de resposta":"Tipo de respuesta",
      "O candidato responderá em um campo de texto curto.":"El candidato responderá en un campo de texto breve.",
      "O candidato terá um campo para escrever uma resposta mais detalhada.":"El candidato tendrá un campo para escribir una respuesta más detallada.",
      "O candidato poderá anexar um arquivo PDF de até 5 MB. O arquivo ficará disponível somente para a empresa responsável pela vaga.":"El candidato podrá adjuntar un archivo PDF de hasta 5 MB. El archivo solo estará disponible para la empresa responsable de la vacante.",
      "O candidato poderá atribuir uma classificação de 1 a 5 estrelas.":"El candidato podrá asignar una calificación de 1 a 5 estrellas.",
      "O candidato selecionará uma data.":"El candidato seleccionará una fecha.",
      "O candidato informará um horário.":"El candidato indicará un horario.",
      "Sua resposta":"Tu respuesta",
      "Denúncias recebidas":"Denuncias recibidas",
      "Filtrar situação":"Filtrar por estado",
      "Todas":"Todas",
      "Pendentes":"Pendientes",
      "Em análise":"En revisión",
      "Resolvidas":"Resueltas",
      "Descartadas":"Descartadas",
      "Pendente":"Pendiente",
      "Resolvida":"Resuelta",
      "Descartada":"Descartada",
      "Mídia da publicação denunciada":"Contenido multimedia de la publicación denunciada",
      "Sua empresa":"Tu empresa",
      "Dados da empresa":"Datos de la empresa",
      "Editar informações institucionais":"Editar información institucional",
      "Nome público da empresa":"Nombre público de la empresa",
      "Setor de atuação":"Sector de actividad",
      "Porte da empresa":"Tamaño de la empresa",
      "Telefone comercial":"Teléfono comercial",
      "Site oficial":"Sitio web oficial",
      "Sobre a empresa":"Sobre la empresa",
      "Fotos da empresa":"Fotos de la empresa",
      "Adicionar fotos":"Añadir fotos",
      "Suas fotos aparecerão aqui.":"Tus fotos aparecerán aquí.",
      "Publicar uma vaga":"Publicar una vacante",
      "Título da vaga":"Título de la vacante",
      "Tipo de contrato":"Tipo de contrato",
      "Presencial":"Presencial",
      "Híbrido":"Híbrido",
      "Remoto":"Remoto",
      "Salário (opcional)":"Salario (opcional)",
      "Descrição da vaga":"Descripción de la vacante",
      "Requisitos (opcional)":"Requisitos (opcional)",
      "Perguntas para os candidatos (opcional)":"Preguntas para los candidatos (opcional)",
      "Crie até 5 perguntas e escolha como o candidato deverá responder.":"Crea hasta 5 preguntas y elige cómo deberá responder el candidato.",
      "Adicionar pergunta":"Añadir pregunta",
      "Minhas vagas":"Mis vacantes",
      "Gerencie as oportunidades publicadas.":"Administra las oportunidades publicadas.",
      "Suas vagas publicadas aparecerão aqui.":"Tus vacantes publicadas aparecerán aquí.",
      "Candidaturas recebidas":"Solicitudes recibidas",
      "Confira os candidatos interessados.":"Consulta a los candidatos interesados.",
      "As candidaturas recebidas aparecerão aqui.":"Las solicitudes recibidas aparecerán aquí.",
      "Acessibilidade":"Accesibilidad",
      "Ajuste a página para facilitar a leitura e a navegação.":"Ajusta la página para facilitar la lectura y la navegación.",
      "Tamanho do texto":"Tamaño del texto",
      "Aumente ou diminua os textos da página.":"Aumenta o reduce el tamaño del texto de la página.",
      "Padrão":"Predeterminado",
      "Maior":"Más grande",
      "Muito maior":"Mucho más grande",
      "Alto contraste":"Alto contraste",
      "Reforce a diferença entre textos e fundos.":"Aumenta la diferencia entre textos y fondos.",
      "Destacar links":"Resaltar enlaces",
      "Adicione sublinhado aos links para identificá-los melhor.":"Añade subrayado a los enlaces para identificarlos mejor.",
      "Fonte de leitura":"Fuente de lectura",
      "Use uma fonte simples e mais legível.":"Utiliza una fuente sencilla y más legible.",
      "Espaçamento do texto":"Espaciado del texto",
      "Aumente o espaço entre linhas e letras.":"Aumenta el espacio entre líneas y letras.",
      "Reduzir animações":"Reducir animaciones",
      "Desative movimentos e transições da interface.":"Desactiva los movimientos y las transiciones de la interfaz.",
      "Realçar foco do teclado":"Resaltar el foco del teclado",
      "Deixe mais visível o elemento selecionado ao navegar com Tab.":"Haz más visible el elemento seleccionado al navegar con Tab.",
      "Restaurar configurações":"Restaurar configuración",
      "Concluir":"Finalizar",
      "Editar perfil":"Editar perfil",
      "Atualizar perfil":"Actualizar perfil",
      "Nome completo":"Nombre completo",
      "E-mail":"Correo electrónico",
      "WhatsApp":"WhatsApp",
      "Título profissional":"Título profesional",
      "Resumo profissional":"Resumen profesional",
      "Objetivos profissionais":"Objetivos profesionales",
      "Modalidade preferida":"Modalidad preferida",
      "Selecione":"Selecciona",
      "Indiferente":"Indiferente",
      "Experiências profissionais":"Experiencia profesional",
      "Formação e cursos":"Formación y cursos",
      "Competências":"Habilidades",
      "Link do currículo (HTTPS)":"Enlace del currículum (HTTPS)",
      "Instituição de ensino":"Institución educativa",
      "Diploma":"Título",
      "Área de estudo":"Área de estudio",
      "Data de início":"Fecha de inicio",
      "Data de término (ou prevista)":"Fecha de finalización (o prevista)",
      "Estou cursando atualmente":"Actualmente estoy estudiando",
      "Atividades e grupos":"Actividades y grupos",
      "Descrição":"Descripción",
      "Recomendamos adicionar as 5 competências que você mais usa nesta experiência.":"Recomendamos añadir las 5 habilidades que más utilizas en esta experiencia.",
      "Elas também serão exibidas na sua seção de Competências.":"También aparecerán en tu sección de Habilidades.",
      "Adicionar competência":"Añadir habilidad",
      "Mídia":"Contenido multimedia",
      "Adicione conteúdos de mídia como imagens, documentos, sites ou apresentações (até 50 MB no total).":"Añade contenido multimedia como imágenes, documentos, sitios web o presentaciones (hasta 50 MB en total).",
      "Você pode adicionar até 5 itens.":"Puedes añadir hasta 5 elementos.",
      "Adicionar conteúdo de mídia":"Añadir contenido multimedia",
      "Adicionar link de mídia":"Añadir enlace multimedia",
      "Adicionar link":"Añadir enlace",
      "Vagas salvas":"Vacantes guardadas",
      "Oportunidades que você guardou para consultar quando quiser.":"Oportunidades que guardaste para consultar cuando quieras.",
      "Empresas que sigo":"Empresas que sigo",
      "Acompanhe as empresas que despertam seu interesse.":"Sigue a las empresas que te interesan.",
      "Novas vagas das empresas que sigo":"Nuevas vacantes de las empresas que sigo",
      "Minhas candidaturas":"Mis solicitudes",
      "Acompanhe as etapas das suas inscrições.":"Sigue las etapas de tus solicitudes.",
      "Pessoas que talvez você conheça":"Personas que quizá conozcas",
      "Empresas para acompanhar":"Empresas para seguir",
      "Notificar a rede":"Notificar a la red",
      "Ativada":"Activada",
      "Editar foto de capa":"Editar foto de portada",
      "Foto de capa":"Foto de portada",
      "Escolha um filtro e ajuste a aparência da imagem.":"Elige un filtro y ajusta la apariencia de la imagen.",
      "Original":"Original",
      "Preto e branco":"Blanco y negro",
      "Sépia":"Sepia",
      "Claro":"Claro",
      "Vívido":"Vívido",
      "Brilho":"Brillo",
      "Contraste":"Contraste",
      "Saturação":"Saturación",
      "Vinheta":"Viñeta",
      "Salvar alterações":"Guardar cambios",
      "Utilizar câmera":"Usar cámara",
      "Carregar foto":"Subir foto",
      "Tirar foto":"Tomar foto",
      "Posicione sua imagem dentro da área da câmera.":"Coloca tu imagen dentro del área de la cámara.",
      "Cancelar":"Cancelar",
      "Tirar novamente":"Volver a tomar",
      "Usar foto":"Usar foto",
      "Editar imagem":"Editar imagen",
      "Recortar":"Recortar",
      "Filtrar":"Filtrar",
      "Alterar":"Cambiar",
      "Zoom":"Zoom",
      "Girar":"Girar",
      "Foto do perfil":"Foto de perfil",
      "Todos":"Todos",
      "Visibilidade":"Visibilidad",
      "Selecione quem pode ver sua foto do perfil":"Elige quién puede ver tu foto de perfil",
      "Somente conexões de 1° grau":"Solo contactos de primer grado",
      "Sua rede":"Tu red",
      "Todos os usuários do ConectaTrabalho":"Todos los usuarios de ConectaTrabalho",
      "Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Cualquier persona, dentro o fuera de ConectaTrabalho.",
      "Localização":"Ubicación",
      "Informações institucionais":"Información institucional",
      "Cidade":"Ciudad",
      "Setor":"Sector",
      "Nenhum link de currículo adicionado.":"No se ha añadido ningún enlace de currículum.",
      "Carregando":"Cargando",
      "Carregando...":"Cargando...",
      "Fechar":"Cerrar",
      "Voltar":"Volver",
      "Ver empresa":"Ver empresa",
      "Seguir":"Seguir",
      "Seguindo":"Siguiendo",
      "vaga aberta":"vacante abierta",
      "vagas abertas":"vacantes abiertas",
      "vaga disponível":"vacante disponible",
      "vagas disponíveis":"vacantes disponibles",
      "Há":"Hace",
      "minuto":"minuto",
      "minutos":"minutos",
      "hora":"hora",
      "horas":"horas",
      "dia":"día",
      "dias":"días",
      "semana":"semana",
      "semanas":"semanas",
      "mês":"mes",
      "meses":"meses",
      "ano":"año",
      "anos":"años"
    });
  const originalTextNodes = new WeakMap();
  const originalAttributes = new WeakMap();
  const reverseDictionaries = {};
  ['en','es'].forEach(code => {
    reverseDictionaries[code] = Object.fromEntries(Object.entries(interfaceTranslations[code]).map(([source,target]) => [target,source]));
  });
  const translateInterface = language => {
    const code = ['en','es'].includes(language) ? language : 'pt-BR';
    const dictionary = interfaceTranslations[code] || {};
    const reverse = reverseDictionaries[code] || {};
    const translateValue = originalValue => {
      const original = String(originalValue ?? '');
      const canonical = reverse[original] || original;
      if (dictionary[canonical]) return dictionary[canonical];
      let translated = canonical;
      const keys = Object.keys(dictionary).sort((a, b) => b.length - a.length);
      for (const key of keys) {
        if (key.length < 3 || !translated.includes(key)) continue;
        translated = translated.split(key).join(dictionary[key]);
      }
      return translated;
    };
    document.documentElement.lang = code;
    const titleElement = document.querySelector('head title');
    if (titleElement) {
      const sourceTitle = titleElement.getAttribute('data-i18n-original') || titleElement.textContent;
      if (!titleElement.hasAttribute('data-i18n-original')) titleElement.setAttribute('data-i18n-original', sourceTitle);
      titleElement.textContent = translateValue(sourceTitle);
    }
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (node.parentElement?.closest('script,style,noscript,textarea,[contenteditable="true"],.post-content,.publication-content,.user-generated-content,[data-no-translate]')) return;
      if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
      const original = originalTextNodes.get(node);
      const trimmed = original.trim();
      if (!trimmed) return;
      const translated = translateValue(trimmed);
      const nextValue = translated === trimmed ? original : original.replace(trimmed, translated);
      if (node.nodeValue !== nextValue) node.nodeValue = nextValue;
    });
    document.querySelectorAll('input[placeholder],input[aria-label],button[aria-label],a[aria-label],img[alt],[title],select[aria-label],input[type="submit"][value],input[type="button"][value],input[type="reset"][value]').forEach(element => {
      if (element.closest('[data-no-translate]')) return;
      ['placeholder','aria-label','alt','title','value'].forEach(attribute => {
        const value = element.getAttribute(attribute);
        if (!value) return;
        let originals = originalAttributes.get(element);
        if (!originals) { originals = {}; originalAttributes.set(element, originals); }
        if (!(attribute in originals)) originals[attribute] = value;
        const translated = translateValue(originals[attribute]);
        if (value !== translated) element.setAttribute(attribute, translated);
      });
    });
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const key = element.getAttribute('data-i18n');
      if (key && dictionary[key] && !element.matches('input,textarea')) element.textContent = dictionary[key];
    });
    document.querySelectorAll('input[data-i18n-placeholder],textarea[data-i18n-placeholder]').forEach(element => {
      const key = element.getAttribute('data-i18n-placeholder');
      if (key && dictionary[key]) element.setAttribute('placeholder', dictionary[key]);
    });
  };
  const applySavedInterfaceLanguage = async () => {
    let language = localStorage.getItem('conecta-language') || 'pt-BR';
    // Aplica a última escolha local imediatamente, sem esperar a resposta da API.
    translateInterface(language);
    try {
      const session = await api('/api/me');
      if (session.usuario) {
        const result = await api('/api/preferencias');
        // Se o backend ainda não retornar o idioma (deploy pendente), preserva a escolha local.
        if (['pt-BR','en','es'].includes(result.preferencias?.idioma)) {
          language = result.preferencias.idioma;
          localStorage.setItem('conecta-language', language);
        }
      }
    } catch (_) {}
    window.ConectaI18n = {
      get language() { return localStorage.getItem('conecta-language') || 'pt-BR'; },
      t(key, fallback = key) {
        const code = this.language;
        return (interfaceTranslations[code] && interfaceTranslations[code][key]) || fallback;
      },
      setLanguage(code) {
        const safeCode = ['pt-BR','en','es'].includes(code) ? code : 'pt-BR';
        localStorage.setItem('conecta-language', safeCode);
        translateInterface(safeCode);
        document.dispatchEvent(new CustomEvent('conecta:i18n-updated', { detail: { language: safeCode } }));
      },
      translate: translateInterface
    };
    translateInterface(language);
    // Traduz também elementos criados por requisições, modais e componentes carregados depois.
    let translationQueued = false;
    const observer = new MutationObserver(() => {
      if (translationQueued) return;
      translationQueued = true;
      queueMicrotask(() => {
        translationQueued = false;
        translateInterface(localStorage.getItem('conecta-language') || 'pt-BR');
      });
    });
    observer.observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ['placeholder','aria-label','title'] });
  };
  document.addEventListener('DOMContentLoaded', applySavedInterfaceLanguage);
  window.addEventListener('conecta:language-change', event => translateInterface(event.detail?.idioma || 'pt-BR'));


  window.Conecta = { api, toast, redirectByUser, renderSkeleton };
  // Botão de retorno padronizado em todas as páginas.
  (() => {
    const backSelectors = [
      'a[data-back-history]', 'a.back-link', 'a.job-detail-back',
      'a.settings-back-link', '#saved-back-link', '#publicacoes-back-link'
    ].join(',');
    const backLinks = [...document.querySelectorAll(backSelectors)];
    backLinks.forEach(link => {
      link.setAttribute('data-back-history', '');
      if (link.hidden) return;
      const icon = link.querySelector('i,svg');
      if (icon) {
        [...link.childNodes].forEach(node => {
          if (node !== icon && node.nodeType === Node.TEXT_NODE) node.remove();
        });
        link.appendChild(document.createTextNode(' Voltar'));
      } else {
        link.textContent = '← Voltar';
      }
      if (!link.getAttribute('aria-label')) link.setAttribute('aria-label', 'Voltar para a página anterior');
    });

    const isBackLinkVisible = () => backLinks.some(link =>
      !link.hidden && link.getClientRects().length > 0 &&
      getComputedStyle(link).visibility !== 'hidden' &&
      getComputedStyle(link).display !== 'none'
    );
    let globalBack = null;
    if (!isBackLinkVisible() && document.body) {
      globalBack = document.createElement('a');
      globalBack.className = 'ct-global-back';
      globalBack.href = /\/vaga-detalhes\.html$/i.test(location.pathname) ? '/pages/vagas.html' : '/';
      globalBack.setAttribute('data-back-history', '');
      globalBack.setAttribute('aria-label', 'Voltar para a página anterior');
      globalBack.textContent = '← Voltar';

      // Posiciona o botão junto ao início do conteúdo, antes do primeiro texto da página.
      const mainContent = document.querySelector('main');
      const firstEyebrow = mainContent?.querySelector('.eyebrow');
      const firstHeading = mainContent?.querySelector('.section-heading, h1, h2');
      const insertionPoint = firstEyebrow || firstHeading || mainContent?.firstElementChild;
      if (insertionPoint?.parentNode) {
        insertionPoint.parentNode.insertBefore(globalBack, insertionPoint);
      } else {
        document.body.appendChild(globalBack);
      }
    }

    // Alguns links próprios aparecem depois que os dados do perfil são carregados.
    if (globalBack && backLinks.length) {
      const syncBackVisibility = () => {
        const display = isBackLinkVisible() ? 'none' : 'inline-flex';
        if (globalBack.style.display !== display) globalBack.style.display = display;
      };
      new MutationObserver(syncBackVisibility).observe(document.body, {
        subtree: true, attributes: true, attributeFilter: ['hidden', 'class', 'style']
      });
    }
  })();

  // Volta à página imediatamente anterior; o href é usado como alternativa sem histórico.
  document.addEventListener('click', event => {
    const backLink = event.target.closest('[data-back-history]');
    if (!backLink || event.defaultPrevented) return;
    if (window.history.length > 1) {
      event.preventDefault();
      window.history.back();
    }
  });
  // Rolagem suave com Lenis (versão em JavaScript puro, sem React).
  // Respeita quem prefere menos movimento e não atrapalha a rolagem de listas/modais.
  (function iniciarRolagemSuave() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const iniciar = () => {
      if (window.conectaLenis || !window.Lenis) return;
      const lenis = new window.Lenis({
        lerp: 0.075,
        smoothWheel: true,
        syncTouch: false,
        anchors: true,
        stopInertiaOnNavigate: true,
      });
      window.conectaLenis = lenis;
      document.documentElement.classList.add('lenis');
      const frame = time => { lenis.raf(time); window.requestAnimationFrame(frame); };
      window.requestAnimationFrame(frame);
    };
    if (window.Lenis) { iniciar(); return; }
    const script = document.createElement('script');
    script.src = 'https://cdn.jsdelivr.net/npm/lenis@1.1.18/dist/lenis.min.js';
    script.onload = iniciar;
    document.head.appendChild(script);
  })();
  // Efeitos de entrada: cards e blocos surgem em sequência (stagger) com
  // movimento elástico. Só ativa quando o JavaScript carrega e respeita
  // quem prefere menos movimento.
  (function efeitosDeEntrada() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    document.documentElement.classList.add('ct-js');
    const alvo = '.section-heading, .dashboard-section, .dashboard-welcome, .dashboard-item, .directory-card, .candidate-stat, .candidate-profile-card, .settings-card, .public-candidate-profile, .company-public-hero, [class$="-card"], [class*="-card "]';
    const observador = new IntersectionObserver(entradas => {
      entradas.forEach(entrada => {
        if (!entrada.isIntersecting) return;
        entrada.target.classList.add('ct-reveal-in');
        observador.unobserve(entrada.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

    const marcar = raiz => {
      raiz.querySelectorAll(alvo).forEach(el => {
        if (el.dataset.ctReveal) return;
        el.dataset.ctReveal = '1';
        el.classList.add('ct-reveal');
        const irmaos = el.parentElement ? [...el.parentElement.children].filter(c => c.matches(alvo)) : [el];
        el.style.setProperty('--ct-i', Math.min(irmaos.indexOf(el), 8));
        observador.observe(el);
      });
    };
    const iniciar = () => marcar(document);
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar, { once: true });
    else iniciar();

    // Conteúdo carregado depois (listas da API) também entra com o efeito.
    let agendado = 0;
    new MutationObserver(() => {
      cancelAnimationFrame(agendado);
      agendado = requestAnimationFrame(() => marcar(document));
    }).observe(document.body, { childList: true, subtree: true });
  })();
  // Pulso ao confirmar.
  (function pulsoAoConfirmar() {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    document.addEventListener('click', event => {
      const botao = event.target.closest('.button-primary, button[type="submit"], .public-candidate-follow');
      if (!botao || botao.disabled) return;
      botao.classList.remove('ct-pulse');
      void botao.offsetWidth;
      botao.classList.add('ct-pulse');
      setTimeout(() => botao.classList.remove('ct-pulse'), 600);
    }, true);

  })();
  // Bloqueio de envio: ao enviar um formulário, o(s) botão(ões) de envio ficam
  // travados até a requisição terminar (ou até um tempo limite de segurança).
  (function bloqueioDeEnvio() {
    let requisicoesAbertas = 0;
    const fetchOriginal = window.fetch;
    if (typeof fetchOriginal === 'function') {
      window.fetch = function (...args) {
        requisicoesAbertas++;
        return fetchOriginal.apply(this, args).finally(() => { requisicoesAbertas--; });
      };
    }

    document.addEventListener('submit', event => {
      const formulario = event.target;
      if (!(formulario instanceof HTMLFormElement)) return;
      const botoes = [...formulario.querySelectorAll('button[type="submit"], button:not([type]), input[type="submit"]')];
      if (!botoes.length) return;

      botoes.forEach(botao => {
        botao.disabled = true;
        botao.classList.add('is-locked');
        botao.setAttribute('aria-busy', 'true');
      });

      const inicio = Date.now();
      const destravar = () => {
        const decorrido = Date.now() - inicio;
        const terminou = requisicoesAbertas <= 0 && decorrido >= 400;
        if (!terminou && decorrido < 20000) return setTimeout(destravar, 120);
        botoes.forEach(botao => {
          botao.disabled = botao.classList.contains('is-blocked');
          botao.classList.remove('is-locked');
          botao.removeAttribute('aria-busy');
        });
      };
      setTimeout(destravar, 120);
    });
  })();
  // Tablet e celular: desliga os efeitos de hover (o toque deixava o hover preso).
  // Em telas maiores com mouse, tudo volta ao normal.
  (function semHoverNoTabletECelular() {
    const telaSemMouse = window.matchMedia('(max-width: 1100px), (hover: none), (pointer: coarse)');
    const originais = new Map();
    const processar = (regras, ativo) => {
      for (const regra of regras) {
        // Regras de grupo (@media) não têm seletor; regras de estilo têm.
        if (regra.selectorText === undefined) { if (regra.cssRules) processar(regra.cssRules, ativo); continue; }
        if (!regra.selectorText.includes(':hover')) continue;
        if (ativo) {
          if (!originais.has(regra)) originais.set(regra, regra.selectorText);
          regra.selectorText = regra.selectorText.replace(/:hover/g, ':not(*)');
        } else if (originais.has(regra)) {
          regra.selectorText = originais.get(regra);
        }
      }
    };
    const aplicar = () => {
      [...document.styleSheets].forEach(folha => {
        try { processar(folha.cssRules, telaSemMouse.matches); } catch { /* folha de outra origem */ }
      });
    };
    aplicar();
    telaSemMouse.addEventListener('change', aplicar);
  })();
})();