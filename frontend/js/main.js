(() => {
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
    }, 400);

    skeletonStates.set(element, state);
  };

  [
    ['#job-detail-content', 'jobDetail'],
    ['#company-public-content', 'companyProfile'],
    ['#public-candidate-content', 'candidateProfile'],
    ['#all-jobs', 'jobCards'],
    ['#featured-jobs', 'jobCards'],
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

  let toastTimer;
  const toast = (message) => {
    const element = document.getElementById('toast');
    if (!element) return;
    element.textContent = message;
    element.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => element.classList.remove('show'), 3500);
  };

  const redirectByUser = user => {
    if (!user) return;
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
      const hiddenIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m3 3 18 18M10.6 10.6a2 2 0 0 0 2.8 2.8"/><path d="M9.9 5.2A10.8 10.8 0 0 1 12 5c6.4 0 10 7 10 7a16 16 0 0 1-3 3.8M6.2 6.2C3.5 8 2 12 2 12s3.6 7 10 7a10 10 0 0 0 4-.8"/></svg>';
      toggleButton.innerHTML = eyeIcon;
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
    const themeButtonHost = isMobileAuth ? authThemeSlot : document.querySelector('.header-actions, .dashboard-user, .auth-intro');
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


    // Central de acessibilidade compartilhada entre os painéis
    const accessibilityDefaults = { font: 'normal', contrast: false, links: false, readable: false, spacing: false, motion: false, focus: false };
    let accessibilitySettings = { ...accessibilityDefaults };
    try { accessibilitySettings = { ...accessibilityDefaults, ...JSON.parse(localStorage.getItem('conecta-accessibility') || '{}') }; } catch {}
    // Disponibiliza a central de acessibilidade em todas as páginas do site.
    if (!document.getElementById('accessibility-open')) {
      const launcher = document.createElement('button');
      launcher.className = 'accessibility-launcher';
      launcher.type = 'button';
      launcher.id = 'accessibility-open';
      launcher.setAttribute('aria-label', 'Abrir opções de acessibilidade');
      launcher.setAttribute('aria-haspopup', 'dialog');
      launcher.setAttribute('aria-controls', 'accessibility-modal');
      launcher.innerHTML = '<svg viewBox="0 0 32 32" aria-hidden="true"><circle cx="13" cy="4.5" r="2.5"></circle><path d="M12 9l-2 8h7l3 6h5M12 10l7 2 2 5M10 17l-2 6"></path><circle cx="13" cy="21" r="8" stroke-dasharray="39 12" transform="rotate(25 13 21)"></circle><circle cx="24.5" cy="26" r="2"></circle></svg>';
      document.body.appendChild(launcher);
    }

    if (!document.getElementById('accessibility-modal')) {
      const modal = document.createElement('div');
      modal.className = 'accessibility-backdrop';
      modal.id = 'accessibility-modal';
      modal.setAttribute('aria-hidden', 'true');
      modal.innerHTML = `
        <section class="accessibility-dialog" role="dialog" aria-modal="true" aria-labelledby="accessibility-title" aria-describedby="accessibility-description">
          <div class="accessibility-dialog-header">
            <div><span class="eyebrow">PERSONALIZE SUA EXPERIÊNCIA</span><h2 id="accessibility-title">Acessibilidade</h2><p id="accessibility-description">Ajuste a página para facilitar a leitura e a navegação.</p></div>
            <button type="button" class="accessibility-close" id="accessibility-close" aria-label="Fechar acessibilidade">×</button>
          </div>
          <div class="accessibility-options">
            <div class="accessibility-option"><div><strong>Tamanho do texto</strong><span>Aumente ou diminua os textos da página.</span></div><div class="accessibility-font-controls" role="group" aria-label="Tamanho do texto"><button type="button" data-a11y-font="normal" aria-pressed="true">Padrão</button><button type="button" data-a11y-font="large" aria-pressed="false">Maior</button><button type="button" data-a11y-font="larger" aria-pressed="false">Muito maior</button></div></div>
            <label class="accessibility-option"><span><strong>Alto contraste</strong><span>Reforce a diferença entre textos e fundos.</span></span><input type="checkbox" data-a11y-toggle="contrast"></label>
            <label class="accessibility-option"><span><strong>Destacar links</strong><span>Adicione sublinhado aos links para identificá-los melhor.</span></span><input type="checkbox" data-a11y-toggle="links"></label>
            <label class="accessibility-option"><span><strong>Fonte de leitura</strong><span>Use uma fonte simples e mais legível.</span></span><input type="checkbox" data-a11y-toggle="readable"></label>
            <label class="accessibility-option"><span><strong>Espaçamento do texto</strong><span>Aumente o espaço entre linhas e letras.</span></span><input type="checkbox" data-a11y-toggle="spacing"></label>
            <label class="accessibility-option"><span><strong>Reduzir animações</strong><span>Desative movimentos e transições da interface.</span></span><input type="checkbox" data-a11y-toggle="motion"></label>
            <label class="accessibility-option"><span><strong>Realçar foco do teclado</strong><span>Deixe mais visível o elemento selecionado ao navegar com Tab.</span></span><input type="checkbox" data-a11y-toggle="focus"></label>
          </div>
          <div class="accessibility-dialog-footer"><button type="button" class="accessibility-reset" id="accessibility-reset">Restaurar configurações</button><button type="button" class="button button-primary" id="accessibility-done">Concluir</button></div>
        </section>`;
      document.body.appendChild(modal);
    }

    const accessibilityModal = document.getElementById('accessibility-modal');
    const accessibilityOpen = document.getElementById('accessibility-open');
    if (accessibilityModal && accessibilityOpen) {
      let accessibilityReturnFocus = null;
      const applyAccessibility = () => {
        const root = document.documentElement;
        const body = document.body;
        body.dataset.a11yFont = accessibilitySettings.font;
        ['contrast','links','readable','spacing','motion','focus'].forEach(key => body.classList.toggle('a11y-' + key, !!accessibilitySettings[key]));
        accessibilityModal.querySelectorAll('[data-a11y-font]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.a11yFont === accessibilitySettings.font)));
        accessibilityModal.querySelectorAll('[data-a11y-toggle]').forEach(input => input.checked = !!accessibilitySettings[input.dataset.a11yToggle]);
        localStorage.setItem('conecta-accessibility', JSON.stringify(accessibilitySettings));
      };
      const closeAccessibility = () => {
        accessibilityModal.classList.remove('is-open');
        accessibilityModal.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('accessibility-modal-open');
        const returnTarget = accessibilityReturnFocus && accessibilityReturnFocus.isConnected
          ? accessibilityReturnFocus
          : accessibilityOpen;
        returnTarget.focus();
      };
      const openAccessibility = () => {
        accessibilityReturnFocus = document.activeElement;
        accessibilityModal.classList.add('is-open');
        accessibilityModal.setAttribute('aria-hidden', 'false');
        document.body.classList.add('accessibility-modal-open');
        document.getElementById('accessibility-close').focus();
      };
      accessibilityOpen.addEventListener('click', openAccessibility);
      document.getElementById('accessibility-close').addEventListener('click', closeAccessibility);
      document.getElementById('accessibility-done').addEventListener('click', closeAccessibility);
      accessibilityModal.addEventListener('click', event => { if (event.target === accessibilityModal) closeAccessibility(); });
      document.addEventListener('keydown', event => {
        if (!accessibilityModal.classList.contains('is-open')) return;
        if (event.key === 'Escape') {
          closeAccessibility();
          return;
        }
        if (event.key !== 'Tab') return;
        const dialog = accessibilityModal.querySelector('.accessibility-dialog');
        const focusable = [...dialog.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), a[href], [tabindex]:not([tabindex="-1"])')]
          .filter(element => !element.hidden && element.getClientRects().length);
        if (!focusable.length) {
          event.preventDefault();
          dialog.setAttribute('tabindex', '-1');
          dialog.focus();
          return;
        }
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (event.shiftKey && (document.activeElement === first || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && (document.activeElement === last || !dialog.contains(document.activeElement))) {
          event.preventDefault();
          first.focus();
        }
      });
      accessibilityModal.querySelectorAll('[data-a11y-font]').forEach(button => button.addEventListener('click', () => {
        accessibilitySettings.font = button.dataset.a11yFont;
        applyAccessibility();
      }));
      accessibilityModal.querySelectorAll('[data-a11y-toggle]').forEach(input => input.addEventListener('change', () => {
        accessibilitySettings[input.dataset.a11yToggle] = input.checked;
        applyAccessibility();
      }));
      document.getElementById('accessibility-reset').addEventListener('click', () => {
        accessibilitySettings = { ...accessibilityDefaults };
        applyAccessibility();
      });
      applyAccessibility();

    }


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
        savedLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4.75A1.75 1.75 0 0 1 7.75 3h8.5A1.75 1.75 0 0 1 18 4.75V21l-6-3.7L6 21V4.75Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg><span>Publicações salvas</span>';

        const settingsLink = document.createElement('a');
        settingsLink.className = 'account-menu-item';
        settingsLink.href = '/pages/configuracoes.html';
        settingsLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7Z" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="m19.4 15 .1.1a1.7 1.7 0 0 1-2.4 2.4l-.1-.1a1.7 1.7 0 0 0-2.9 1.2v.2a1.7 1.7 0 0 1-3.4 0v-.2a1.7 1.7 0 0 0-2.9-1.2l-.1.1a1.7 1.7 0 1 1-2.4-2.4l.1-.1a1.7 1.7 0 0 0-1.2-2.9H4a1.7 1.7 0 0 1 0-3.4h.2a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a1.7 1.7 0 1 1 2.4-2.4l.1.1a1.7 1.7 0 0 0 2.9-1.2V2a1.7 1.7 0 0 1 3.4 0v.2a1.7 1.7 0 0 0 2.9 1.2l.1-.1a1.7 1.7 0 1 1 2.4 2.4l-.1.1a1.7 1.7 0 0 0 1.2 2.9h.2a1.7 1.7 0 0 1 0 3.4h-.2a1.7 1.7 0 0 0-1.2 2.9Z" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"/></svg><span>Configurações e privacidade</span>';

        const helpLink = document.createElement('a');
        helpLink.className = 'account-menu-item';
        helpLink.href = '/pages/central-ajuda.html';
        helpLink.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M9.7 9a2.4 2.4 0 1 1 4.1 1.7c-1 .9-1.8 1.1-1.8 2.3M12 16.5v.1" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg><span>Ajuda</span>';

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
      "Painel do candidato | ConectaTrabalho":"Candidate dashboard | ConectaTrabalho","Painel da empresa | ConectaTrabalho":"Company dashboard | ConectaTrabalho","PERFIL PROFISSIONAL":"PROFESSIONAL PROFILE","Seu nome":"Your name","Adicione seu título profissional":"Add your professional headline","Cidade não informada":"City not provided","Editar perfil":"Edit profile","Telefone não informado":"Phone not provided","Total de candidaturas":"Total applications","Inscrições realizadas":"Applications submitted","Em andamento":"In progress","Aguardando retorno":"Awaiting response","Entrevistas":"Interviews","Etapa de entrevista":"Interview stage","Sobre mim":"About me","Apresentação e resumo profissional.":"Professional introduction and summary.","Conte um pouco sobre sua trajetória, seus conhecimentos e seus pontos fortes.":"Tell us about your background, knowledge and strengths.","Objetivos profissionais":"Career goals","Oportunidades que você procura.":"The opportunities you are looking for.","Adicione seus objetivos profissionais.":"Add your career goals.","Tipo de oportunidade não informado":"Opportunity type not provided","Modalidade não informada":"Work arrangement not provided","Experiência profissional":"Work experience","Adicione suas experiências profissionais.":"Add your work experience.","Formação acadêmica":"Education","Exiba suas qualificações e ajude empresas a conhecer sua trajetória acadêmica.":"Show your qualifications and help companies learn about your education.","Carregando formações acadêmicas...":"Loading education...","Adicionar formação acadêmica":"Add education","Competências":"Skills","Adicione suas habilidades e conhecimentos.":"Add your skills and knowledge.","Currículo":"Resume","Visualizar currículo":"View resume","Nenhum link de currículo adicionado.":"No resume link added.","Seu perfil":"Your profile","Mantenha suas informações atualizadas para apresentar melhor seu potencial às empresas.":"Keep your information up to date to better showcase your potential to companies.","Atualizar perfil":"Update profile","Encontre oportunidades":"Find opportunities","Veja vagas compatíveis com seus objetivos.":"See jobs that match your goals.","Explorar vagas":"Explore jobs","Pessoas que talvez você conheça":"People you may know","Do seu setor":"In your industry","Carregando sugestões...":"Loading suggestions...","Exibir tudo":"See all","Empresas para acompanhar":"Companies to follow","Notificar a rede":"Notify network","Ativada":"Enabled","Adicionar competência":"Add skill","Mídia":"Media","Adicionar conteúdo de mídia":"Add media content","Adicionar link de mídia":"Add media link","Adicionar link":"Add link","Vagas salvas":"Saved jobs","Oportunidades que você guardou para consultar quando quiser.":"Opportunities you saved to view later.","Carregando suas vagas salvas...":"Loading your saved jobs...","Empresas que sigo":"Companies I follow","Acompanhe as empresas que despertam seu interesse.":"Follow companies that interest you.","Explorar empresas pelas vagas →":"Explore companies through jobs →","Carregando empresas seguidas...":"Loading followed companies...","Novas vagas das empresas que sigo":"New jobs from companies I follow","Fique por dentro quando uma empresa acompanhada publicar uma oportunidade.":"Stay informed when a company you follow posts an opportunity.","Carregando notificações...":"Loading notifications...","Minhas candidaturas":"My applications","Acompanhe as etapas das suas inscrições.":"Track the progress of your applications.","Buscar mais vagas →":"Find more jobs →",
      "Minha empresa":"My company","Perfil da empresa":"Company profile","Apresente sua empresa para quem está conhecendo suas oportunidades.":"Introduce your company to people exploring your opportunities.","Visualizar perfil público":"View public profile","EMPRESA":"COMPANY","Imagem de capa da empresa":"Company cover image","Foto de capa":"Cover photo","Editar":"Edit","Excluir":"Delete","Editar foto de capa":"Edit cover photo","Recortar":"Crop","Filtrar":"Filter","Zoom":"Zoom","Girar":"Rotate","Escolha um filtro e ajuste a aparência da imagem.":"Choose a filter and adjust the image appearance.","Original":"Original","Preto e branco":"Black and white","Sépia":"Sepia","Vívido":"Vivid","Brilho":"Brightness","Contraste":"Contrast","Saturação":"Saturation","Vinheta":"Vignette","Salvar alterações":"Save changes","Foto do perfil":"Profile photo","Selecione quem pode ver sua foto do perfil":"Choose who can see your profile photo","Somente conexões de 1° grau":"1st-degree connections only","Disponível quando o sistema de conexões estiver pronto.":"Available when the connections feature is ready.","Sua rede":"Your network","Todos os usuários do ConectaTrabalho":"All ConectaTrabalho users","Usuários que entraram no ConectaTrabalho, inclusive todos da sua rede.":"Users who joined ConectaTrabalho, including everyone in your network.","Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Anyone, on or off ConectaTrabalho.","Ajude outras pessoas a reconhecer sua empresa.":"Help others recognize your company.","Utilizar câmera":"Use camera","Carregar foto":"Upload photo","Tirar foto":"Take photo","Posicione a imagem dentro da área da câmera.":"Position the image within the camera area.","Tirar novamente":"Retake","Usar foto":"Use photo","Editar imagem":"Edit image","Sua empresa":"Your company","Localização não informada":"Location not provided","Informações institucionais":"Company information","Esses dados poderão ser vistos por pessoas interessadas nas vagas.":"This information may be seen by people interested in your jobs.","Nome público":"Public name","Não informado":"Not provided","Setor de atuação":"Industry","Porte da empresa":"Company size","Telefone comercial":"Business phone","Site oficial":"Official website","Sobre a empresa":"About the company","Nenhuma apresentação institucional cadastrada.":"No company introduction has been added.","Editar informações institucionais":"Edit company information","Atualize os dados que aparecem no perfil público da empresa.":"Update the information displayed on your company's public profile.","Nome público da empresa":"Company public name","Descrição curta da empresa":"Short company description","(aparece abaixo do nome no perfil público)":"(appears below the name on the public profile)","Selecione (opcional)":"Select (optional)","MEI":"Individual microentrepreneur","Microempresa":"Micro business","Pequena empresa":"Small business","Média empresa":"Medium-sized business","Grande empresa":"Large company","Fotos da empresa":"Company photos","Mostre o ambiente, a equipe e a estrutura da sua empresa para quem visita seu perfil.":"Show your company's workplace, team and facilities to profile visitors.","Adicionar fotos":"Add photos","Suas fotos aparecerão aqui.":"Your photos will appear here.","Publicar uma vaga":"Post a job","Conte os detalhes da oportunidade para atrair os candidatos certos.":"Share job details to attract the right candidates.","Título da vaga":"Job title","Tipo de contrato":"Employment type","Estágio":"Internship","Temporário":"Temporary","Jovem Aprendiz":"Apprentice program","Freelancer":"Freelancer","Autônomo":"Self-employed","Modalidade":"Work arrangement","Presencial":"On-site","Híbrido":"Hybrid","Remoto":"Remote",
      "Acessibilidade":"Accessibility","Central de Ajuda":"Help Center","Termos e Privacidade":"Terms and Privacy","Publicidade":"Advertising","Soluções corporativas":"Business solutions","Baixe o aplicativo":"Download the app","Mais":"More","ConectaTrabalho ©":"ConectaTrabalho ©","Salvar":"Save","Cancelar":"Cancel","Confirmar":"Confirm","Voltar":"Back","Sobre":"About"
    });
    Object.assign(interfaceTranslations.es, {
      "← Voltar para o início":"← Volver al inicio","← Voltar para as vagas":"← Volver a las ofertas","← Voltar à pesquisa":"← Volver a la búsqueda","← Voltar para o meu perfil":"← Volver a mi perfil",
      "BEM-VINDO DE VOLTA":"BIENVENIDO DE NUEVO","Seu próximo passo profissional começa aqui.":"Tu próximo paso profesional comienza aquí.","Entre na sua conta e continue conectado a novas oportunidades.":"Inicia sesión y sigue conectado a nuevas oportunidades.","SUA CONTA":"TU CUENTA","Entrar na conta":"Iniciar sesión","Informe seus dados para continuar.":"Introduce tus datos para continuar.","E-mail":"Correo electrónico","Senha":"Contraseña","Ainda não tem conta?":"¿Aún no tienes cuenta?","Cadastre-se":"Regístrate",
      "FAÇA PARTE":"ÚNETE","Conecte seu próximo passo ao lugar certo.":"Conecta tu próximo paso con el lugar adecuado.","Crie sua conta para encontrar vagas ou divulgar oportunidades.":"Crea tu cuenta para encontrar empleos o publicar oportunidades.","Criar conta":"Crear cuenta","Preencha os dados para começar.":"Completa los datos para comenzar.","Quero me cadastrar como":"Quiero registrarme como","Candidato":"Candidato","Empresa ou comércio":"Empresa o comercio","Nome completo":"Nombre completo","Razão social":"Razón social","Nome fantasia":"Nombre comercial","Telefone (opcional)":"Teléfono (opcional)","Cidade":"Ciudad","Usar minha localização":"Usar mi ubicación","Com sua autorização, podemos preencher a cidade automaticamente.":"Con tu autorización, podemos completar la ciudad automáticamente.","Confirmar senha":"Confirmar contraseña","Termos e preferências":"Términos y preferencias","Li e aceito os":"He leído y acepto los","Termos de Uso e a Política de Privacidade":"Términos de uso y Política de privacidad","(Obrigatório)":"(Obligatorio)","Permitir uso da minha localização":"Permitir el uso de mi ubicación","Tentar iniciar vídeos com áudio":"Intentar iniciar los videos con sonido","Código de confirmação":"Código de confirmación","Confirmar e criar conta":"Confirmar y crear cuenta","Voltar e corrigir os dados":"Volver y corregir los datos","Já tem uma conta?":"¿Ya tienes una cuenta?","Código enviado com sucesso!":"¡Código enviado correctamente!","Enviamos um código de confirmação para:":"Enviamos un código de confirmación a:","O código pode chegar à sua":"El código puede llegar a tu","Caixa de Entrada":"Bandeja de entrada","ou à pasta":"o a la carpeta","Spam":"Spam","do seu e-mail.":"de tu correo electrónico.","Abrir e-mail":"Abrir correo","Fechar":"Cerrar",
      "OPORTUNIDADES":"OPORTUNIDADES","Encontre sua próxima vaga":"Encuentra tu próximo empleo","Pesquise oportunidades em Capelinha e cidades próximas.":"Busca oportunidades en Capelinha y ciudades cercanas.","Cargo ou palavra-chave":"Puesto o palabra clave","Buscar":"Buscar","Vagas disponíveis":"Empleos disponibles","Mais recentes primeiro":"Más recientes primero","Carregando vagas...":"Cargando empleos...","Carregando detalhes da oportunidade...":"Cargando detalles de la oportunidad...","Carregando perfil da empresa...":"Cargando perfil de la empresa...","Carregando perfil profissional...":"Cargando perfil profesional...",
      "ÁREA EXCLUSIVA":"ÁREA EXCLUSIVA","Você precisa ter uma conta para ver as publicações":"Necesitas una cuenta para ver las publicaciones","Crie uma conta gratuita para acessar as publicações e interagir com candidatos e empresas.":"Crea una cuenta gratuita para acceder a las publicaciones e interactuar con candidatos y empresas.","Voltar para a página anterior":"Volver a la página anterior","Criar minha conta":"Crear mi cuenta","COMUNIDADE CONECTATRABALHO":"COMUNIDAD CONECTATRABALHO","Acompanhe novidades, projetos e momentos compartilhados por candidatos e empresas.":"Sigue las novedades, proyectos y momentos compartidos por candidatos y empresas.","Criar":"Crear","Criar publicação":"Crear publicación","COMPARTILHE COM A COMUNIDADE":"COMPARTE CON LA COMUNIDAD","O que você gostaria de compartilhar?":"¿Qué te gustaría compartir?","Fotos":"Fotos","Vídeos":"Videos","Selecione fotos para carregar":"Selecciona fotos para subir","Ou arraste e solte-as aqui. Carregue até 10 fotos por publicação.":"O arrástralas aquí. Sube hasta 10 fotos por publicación.","Selecionar fotos":"Seleccionar fotos","Selecionar vídeo":"Seleccionar video","Tamanho e quantidade":"Tamaño y cantidad","Até 10 fotos por publicação, com no máximo 20 MB por foto.":"Hasta 10 fotos por publicación, máximo 20 MB por foto.","Formatos de arquivo":"Formatos de archivo","Proporções recomendadas":"Proporciones recomendadas","Tamanho e duração":"Tamaño y duración","Até 150 MB por vídeo, com duração máxima de 60 segundos.":"Hasta 150 MB por video, con una duración máxima de 60 segundos.","Resoluções recomendadas":"Resoluciones recomendadas","Detalhes":"Detalles","Título":"Título","Descrição":"Descripción","Hashtag":"Hashtag","Link":"Enlace","@ Mencionar":"@ Mencionar","Cole um link ou escreva":"Pega un enlace o escribe","Depois de publicar, links e hashtags poderão ser clicados.":"Después de publicar, se podrá hacer clic en los enlaces y hashtags.","Arraste e solte para reordenar.":"Arrastra y suelta para reordenar.","Adicionar fotos":"Añadir fotos","Feed":"Inicio","Perfil":"Perfil","Seu título aparecerá aqui":"Tu título aparecerá aquí","Sua descrição aparecerá aqui.":"Tu descripción aparecerá aquí.","Preparando arquivos...":"Preparando archivos...","Os limites e formatos informados são verificados durante o envio.":"Los límites y formatos indicados se verifican durante la carga.","Publicar":"Publicar","Mais recentes":"Más recientes","Publicações da comunidade":"Publicaciones de la comunidad","Carregando publicações...":"Cargando publicaciones...","Carregar mais":"Cargar más","Interaja com a publicação e salve conteúdos para consultar depois.":"Interactúa con las publicaciones y guarda contenido para consultarlo después.","AJUDE A MANTER A COMUNIDADE SEGURA":"AYUDA A MANTENER SEGURA LA COMUNIDAD","Denunciar publicação":"Denunciar publicación","Selecione o motivo que melhor descreve o problema. A denúncia será enviada para análise.":"Selecciona el motivo que mejor describa el problema. El reporte será revisado.","Motivo da denúncia":"Motivo del reporte","Selecione um motivo":"Selecciona un motivo","Conteúdo ofensivo ou discriminatório":"Contenido ofensivo o discriminatorio","Informação falsa ou enganosa":"Información falsa o engañosa","Spam ou publicidade inadequada":"Spam o publicidad inadecuada","Conteúdo impróprio":"Contenido inapropiado","Fraude ou tentativa de golpe":"Fraude o intento de estafa","Outro motivo":"Otro motivo","Conte o que aconteceu":"Cuéntanos qué ocurrió","Enviar denúncia":"Enviar reporte",
      "CONECTE-SE":"CONECTA","Encontre pessoas e empresas":"Encuentra personas y empresas","Descubra profissionais e conheça empresas que fazem parte do ConectaTrabalho.":"Descubre profesionales y conoce empresas que forman parte de ConectaTrabalho.","Pesquisar pessoas ou empresas":"Buscar personas o empresas","Todos":"Todos","Pessoas":"Personas","Empresas":"Empresas","Carregando resultados...":"Cargando resultados...","Carregando...":"Cargando...",
      "Painel do candidato | ConectaTrabalho":"Panel del candidato | ConectaTrabalho","Painel da empresa | ConectaTrabalho":"Panel de la empresa | ConectaTrabalho","PERFIL PROFISSIONAL":"PERFIL PROFESIONAL","Seu nome":"Tu nombre","Adicione seu título profissional":"Añade tu título profesional","Cidade não informada":"Ciudad no indicada","Editar perfil":"Editar perfil","Telefone não informado":"Teléfono no indicado","Total de candidaturas":"Total de solicitudes","Inscrições realizadas":"Solicitudes enviadas","Em andamento":"En curso","Aguardando retorno":"Esperando respuesta","Entrevistas":"Entrevistas","Etapa de entrevista":"Etapa de entrevista","Sobre mim":"Sobre mí","Apresentação e resumo profissional.":"Presentación y resumen profesional.","Conte um pouco sobre sua trajetória, seus conhecimentos e seus pontos fortes.":"Cuéntanos sobre tu trayectoria, conocimientos y fortalezas.","Objetivos profissionais":"Objetivos profesionales","Oportunidades que você procura.":"Las oportunidades que buscas.","Adicione seus objetivos profissionais.":"Añade tus objetivos profesionales.","Tipo de oportunidade não informado":"Tipo de oportunidad no indicado","Modalidade não informada":"Modalidad no indicada","Experiência profissional":"Experiencia profesional","Adicione suas experiências profissionais.":"Añade tu experiencia profesional.","Formação acadêmica":"Formación académica","Exiba suas qualificações e ajude empresas a conhecer sua trajetória acadêmica.":"Muestra tus cualificaciones y ayuda a las empresas a conocer tu formación.","Carregando formações acadêmicas...":"Cargando formación académica...","Adicionar formação acadêmica":"Añadir formación académica","Competências":"Habilidades","Adicione suas habilidades e conhecimentos.":"Añade tus habilidades y conocimientos.","Currículo":"Currículum","Visualizar currículo":"Ver currículum","Nenhum link de currículo adicionado.":"No se ha añadido ningún enlace al currículum.","Seu perfil":"Tu perfil","Mantenha suas informações atualizadas para apresentar melhor seu potencial às empresas.":"Mantén tu información actualizada para mostrar mejor tu potencial a las empresas.","Atualizar perfil":"Actualizar perfil","Encontre oportunidades":"Encuentra oportunidades","Veja vagas compatíveis com seus objetivos.":"Consulta empleos que coincidan con tus objetivos.","Explorar vagas":"Explorar empleos","Pessoas que talvez você conheça":"Personas que quizá conozcas","Do seu setor":"De tu sector","Carregando sugestões...":"Cargando sugerencias...","Exibir tudo":"Ver todo","Empresas para acompanhar":"Empresas para seguir","Notificar a rede":"Notificar a la red","Ativada":"Activada","Adicionar competência":"Añadir habilidad","Mídia":"Multimedia","Adicionar conteúdo de mídia":"Añadir contenido multimedia","Adicionar link de mídia":"Añadir enlace multimedia","Adicionar link":"Añadir enlace","Vagas salvas":"Empleos guardados","Oportunidades que você guardou para consultar quando quiser.":"Oportunidades que guardaste para consultar cuando quieras.","Carregando suas vagas salvas...":"Cargando tus empleos guardados...","Empresas que sigo":"Empresas que sigo","Acompanhe as empresas que despertam seu interesse.":"Sigue a las empresas que te interesan.","Explorar empresas pelas vagas →":"Explorar empresas a través de sus empleos →","Carregando empresas seguidas...":"Cargando empresas seguidas...","Novas vagas das empresas que sigo":"Nuevos empleos de las empresas que sigo","Fique por dentro quando uma empresa acompanhada publicar uma oportunidade.":"Entérate cuando una empresa que sigues publique una oportunidad.","Carregando notificações...":"Cargando notificaciones...","Minhas candidaturas":"Mis solicitudes","Acompanhe as etapas das suas inscrições.":"Sigue las etapas de tus solicitudes.","Buscar mais vagas →":"Buscar más empleos →",
      "Minha empresa":"Mi empresa","Perfil da empresa":"Perfil de la empresa","Apresente sua empresa para quem está conhecendo suas oportunidades.":"Presenta tu empresa a quienes conocen tus oportunidades.","Visualizar perfil público":"Ver perfil público","EMPRESA":"EMPRESA","Imagem de capa da empresa":"Imagen de portada de la empresa","Foto de capa":"Foto de portada","Editar":"Editar","Excluir":"Eliminar","Editar foto de capa":"Editar foto de portada","Recortar":"Recortar","Filtrar":"Filtrar","Zoom":"Zoom","Girar":"Girar","Escolha um filtro e ajuste a aparência da imagem.":"Elige un filtro y ajusta la apariencia de la imagen.","Original":"Original","Preto e branco":"Blanco y negro","Sépia":"Sepia","Vívido":"Vívido","Brilho":"Brillo","Contraste":"Contraste","Saturação":"Saturación","Vinheta":"Viñeta","Salvar alterações":"Guardar cambios","Foto do perfil":"Foto de perfil","Selecione quem pode ver sua foto do perfil":"Elige quién puede ver tu foto de perfil","Somente conexões de 1° grau":"Solo conexiones de 1.er grado","Disponível quando o sistema de conexões estiver pronto.":"Disponible cuando el sistema de conexiones esté listo.","Sua rede":"Tu red","Todos os usuários do ConectaTrabalho":"Todos los usuarios de ConectaTrabalho","Usuários que entraram no ConectaTrabalho, inclusive todos da sua rede.":"Usuarios registrados en ConectaTrabalho, incluidas las personas de tu red.","Qualquer pessoa, dentro ou fora do ConectaTrabalho.":"Cualquier persona, dentro o fuera de ConectaTrabalho.","Ajude outras pessoas a reconhecer sua empresa.":"Ayuda a otras personas a reconocer tu empresa.","Utilizar câmera":"Usar cámara","Carregar foto":"Subir foto","Tirar foto":"Tomar foto","Posicione a imagem dentro da área da câmera.":"Coloca la imagen dentro del área de la cámara.","Tirar novamente":"Volver a tomar","Usar foto":"Usar foto","Editar imagem":"Editar imagen","Sua empresa":"Tu empresa","Localização não informada":"Ubicación no indicada","Informações institucionais":"Información institucional","Esses dados poderão ser vistos por pessoas interessadas nas vagas.":"Estos datos podrán ser vistos por personas interesadas en las ofertas.","Nome público":"Nombre público","Não informado":"No indicado","Setor de atuação":"Sector de actividad","Porte da empresa":"Tamaño de la empresa","Telefone comercial":"Teléfono comercial","Site oficial":"Sitio web oficial","Sobre a empresa":"Sobre la empresa","Nenhuma apresentação institucional cadastrada.":"No hay una presentación institucional registrada.","Editar informações institucionais":"Editar información institucional","Atualize os dados que aparecem no perfil público da empresa.":"Actualiza los datos que aparecen en el perfil público de la empresa.","Nome público da empresa":"Nombre público de la empresa","Descrição curta da empresa":"Descripción breve de la empresa","(aparece abaixo do nome no perfil público)":"(aparece debajo del nombre en el perfil público)","Selecione (opcional)":"Selecciona (opcional)","MEI":"Microemprendedor individual","Microempresa":"Microempresa","Pequena empresa":"Pequeña empresa","Média empresa":"Mediana empresa","Grande empresa":"Gran empresa","Fotos da empresa":"Fotos de la empresa","Mostre o ambiente, a equipe e a estrutura da sua empresa para quem visita seu perfil.":"Muestra el entorno, el equipo y las instalaciones de tu empresa a quienes visitan tu perfil.","Adicionar fotos":"Añadir fotos","Suas fotos aparecerão aqui.":"Tus fotos aparecerán aquí.","Publicar uma vaga":"Publicar un empleo","Conte os detalhes da oportunidade para atrair os candidatos certos.":"Describe la oportunidad para atraer a los candidatos adecuados.","Título da vaga":"Título del empleo","Tipo de contrato":"Tipo de contrato","Estágio":"Prácticas","Temporário":"Temporal","Jovem Aprendiz":"Programa de aprendiz","Freelancer":"Freelance","Autônomo":"Autónomo","Modalidade":"Modalidad","Presencial":"Presencial","Híbrido":"Híbrido","Remoto":"Remoto",
      "Acessibilidade":"Accesibilidad","Central de Ajuda":"Centro de ayuda","Termos e Privacidade":"Términos y privacidad","Publicidade":"Publicidad","Soluções corporativas":"Soluciones empresariales","Baixe o aplicativo":"Descarga la aplicación","Mais":"Más","ConectaTrabalho ©":"ConectaTrabalho ©","Salvar":"Guardar","Cancelar":"Cancelar","Confirmar":"Confirmar","Voltar":"Volver","Sobre":"Acerca de"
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
    document.documentElement.lang = code;
    const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(node => {
      if (node.parentElement?.closest('script,style,noscript,textarea,[contenteditable="true"],.post-content,.publication-content,.user-generated-content,[data-no-translate]')) return;
      if (!originalTextNodes.has(node)) originalTextNodes.set(node, node.nodeValue);
      const original = originalTextNodes.get(node);
      const trimmed = original.trim();
      const canonical = reverse[trimmed] || trimmed;
      const translated = canonical && dictionary[canonical] ? original.replace(trimmed, dictionary[canonical]) : original;
      if (node.nodeValue !== translated) node.nodeValue = translated;
    });
    document.querySelectorAll('input[placeholder],input[aria-label],button[aria-label],a[aria-label],img[alt],[title],select[aria-label]').forEach(element => {
      if (element.closest('[data-no-translate]')) return;
      ['placeholder','aria-label','alt','title'].forEach(attribute => {
        const value = element.getAttribute(attribute);
        if (!value) return;
        let originals = originalAttributes.get(element);
        if (!originals) { originals = {}; originalAttributes.set(element, originals); }
        if (!(attribute in originals)) originals[attribute] = value;
        const original = originals[attribute];
        const canonical = reverse[original] || original;
        const translated = dictionary[canonical] || original;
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
    try {
      const session = await api('/api/me');
      if (session.usuario) {
        const result = await api('/api/preferencias');
        language = ['pt-BR','en','es'].includes(result.preferencias?.idioma) ? result.preferencias.idioma : 'pt-BR';
        localStorage.setItem('conecta-language', language);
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
})();