(() => {
  const sections = {
    account: ['Preferências da conta', 'Gerencie as informações e preferências da sua conta.'],
    security: ['Acesso e segurança', 'Cuide do acesso e da proteção da sua conta.'],
    visibility: ['Visibilidade', 'Controle como seu perfil aparece para outras pessoas e empresas.'],
    privacy: ['Privacidade e Preferências', 'Gerencie as autorizações e preferências de uso da sua conta.'],
    notifications: ['Notificações', 'Escolha como acompanhar as novidades da plataforma.'],
    general: ['Preferências gerais', 'Personalize sua experiência no ConectaTrabalho.']
  };

  const updateStatus = isPublic => {
    const status = document.getElementById('candidate-public-profile-status');
    if (status) status.textContent = isPublic
      ? 'Seu perfil pode aparecer nas pesquisas de pessoas e empresas.'
      : 'Seu perfil não aparece nas pesquisas.';
  };

  document.addEventListener('DOMContentLoaded', async () => {
    const candidateSettings = document.getElementById('candidate-privacy-settings');
    const companySettings = document.getElementById('company-settings-placeholder');
    const toggle = document.getElementById('candidate-public-profile-toggle');
    const backLink = document.getElementById('settings-back-link');
    const profileLink = document.getElementById('settings-profile-link');
    const nav = document.getElementById('settings-nav');
    const title = document.getElementById('settings-section-title');
    const description = document.getElementById('settings-section-description');
    const locationConsent = document.getElementById('settings-location-consent');
    const videoAudio = document.getElementById('settings-video-audio');
    const preferencesStatus = document.getElementById('settings-preferences-status');
    const termsStatus = document.getElementById('settings-terms-status');
    const languageSelect = document.getElementById('settings-language');
    const languageStatus = document.getElementById('settings-language-status');
    const languageDialog = document.getElementById('settings-language-dialog');
    const languageDialogMessage = document.getElementById('settings-language-dialog-message');
    const languageCancel = document.getElementById('settings-language-cancel');
    const languageConfirm = document.getElementById('settings-language-confirm');
    let pendingLanguage = null;
    let previousLanguage = 'pt-BR';
    const languageNames = { 'pt-BR': 'Português (Brasil)', en: 'English', es: 'Español' };
    const closeLanguageDialog = () => {
      languageDialog.hidden = true;
      pendingLanguage = null;
      languageSelect.value = previousLanguage;
      languageSelect.focus();
    };

    const activateTab = key => {
      if (!sections[key]) return;
      nav.querySelectorAll('[data-settings-tab]').forEach(button => {
        const active = button.dataset.settingsTab === key;
        button.classList.toggle('is-active', active);
        if (active) button.setAttribute('aria-current', 'page');
        else button.removeAttribute('aria-current');
      });
      document.querySelectorAll('[data-settings-panel]').forEach(panel => {
        panel.hidden = panel.dataset.settingsPanel !== key;
      });
      title.textContent = sections[key][0];
      description.textContent = sections[key][1];
    };

    const darkModeButton = document.getElementById('settings-dark-mode');
    const darkModePage = document.getElementById('settings-dark-mode-page');
    const themeOptions = document.querySelectorAll('input[name="settings-theme"]');
    const settingsHeading = document.querySelector('.settings-content-heading');
    const getThemePreference = () => localStorage.getItem('conecta-theme') || 'light';
    const syncThemeOptions = () => {
      const preference = getThemePreference();
      themeOptions.forEach(option => { option.checked = option.value === preference; });
    };
    const showMainSettings = () => {
      settingsHeading.hidden = false;
      document.querySelectorAll('[data-settings-panel]').forEach(panel => { panel.hidden = panel.dataset.settingsPanel !== 'account'; });
      darkModePage.hidden = true;
      activateTab('account');
    };

    darkModeButton.addEventListener('click', () => {
      settingsHeading.hidden = true;
      document.querySelectorAll('[data-settings-panel]').forEach(panel => { panel.hidden = true; });
      darkModePage.hidden = false;
      syncThemeOptions();
      document.getElementById('settings-dark-mode-back').focus();
    });
    document.getElementById('settings-dark-mode-back').addEventListener('click', showMainSettings);

    nav.addEventListener('click', event => {
      const button = event.target.closest('[data-settings-tab]');
      if (button) {
        darkModePage.hidden = true;
        settingsHeading.hidden = false;
        activateTab(button.dataset.settingsTab);
      }
    });

    themeOptions.forEach(option => option.addEventListener('change', () => {
      if (!option.checked) return;
      localStorage.setItem('conecta-theme', option.value);
      window.dispatchEvent(new CustomEvent('conecta:theme-change', { detail: { preference: option.value } }));
      Conecta.toast('Preferência de aparência atualizada.');
    }));


    try {
      const session = await Conecta.api('/api/me');
      const user = session.usuario;
      if (!user) return window.location.href = '/pages/login.html';
      const preferencesResult = await Conecta.api('/api/preferencias');
      let preferences = preferencesResult.preferencias || {};
      const savedLocalLanguage = localStorage.getItem('conecta-language');
      previousLanguage = ['pt-BR','en','es'].includes(preferences.idioma)
        ? preferences.idioma
        : (['pt-BR','en','es'].includes(savedLocalLanguage) ? savedLocalLanguage : 'pt-BR');
      // O valor local evita que uma resposta antiga do backend force o seletor de volta ao português.
      if (languageSelect) languageSelect.value = previousLanguage;
      if (languageStatus) languageStatus.textContent = 'Idioma atual: ' + languageNames[previousLanguage] + '.';
      if (languageSelect) {
        languageSelect.addEventListener('change', () => {
          pendingLanguage = languageSelect.value;
          if (pendingLanguage === previousLanguage) return;
          const currentLanguage = localStorage.getItem('conecta-language') || previousLanguage;
          const displayNames = {
            'pt-BR': { 'pt-BR': 'Português (Brasil)', en: 'Inglês', es: 'Espanhol' },
            en: { 'pt-BR': 'Portuguese (Brazil)', en: 'English', es: 'Spanish' },
            es: { 'pt-BR': 'portugués (Brasil)', en: 'inglés', es: 'español' }
          };
          const chosenName = displayNames[currentLanguage]?.[pendingLanguage] || languageNames[pendingLanguage];
          languageDialogMessage.textContent = currentLanguage === 'en'
            ? 'You selected ' + chosenName + '. Do you really want to change the language of the entire platform?'
            : currentLanguage === 'es'
              ? 'Has elegido ' + chosenName + '. ¿Realmente deseas cambiar el idioma de toda la plataforma?'
              : 'Você escolheu ' + languageNames[pendingLanguage] + '. Deseja realmente alterar o idioma de toda a plataforma?';
          languageDialog.hidden = false;
          languageConfirm.focus();
        });
      }
      languageCancel?.addEventListener('click', closeLanguageDialog);
      languageDialog?.querySelector('[data-language-dialog-close]')?.addEventListener('click', closeLanguageDialog);
      languageConfirm?.addEventListener('click', async () => {
        if (!pendingLanguage || !['pt-BR','en','es'].includes(pendingLanguage)) return closeLanguageDialog();
        const selectedLanguage = pendingLanguage;
        languageConfirm.disabled = true;
        languageCancel.disabled = true;
        // Aplica a escolha imediatamente; a persistência na conta acontece em seguida.
        previousLanguage = selectedLanguage;
        localStorage.setItem('conecta-language', selectedLanguage);
        languageSelect.value = selectedLanguage;
        document.documentElement.lang = selectedLanguage;
        window.dispatchEvent(new CustomEvent('conecta:language-change', { detail: { idioma: selectedLanguage } }));
        languageStatus.textContent = selectedLanguage === 'pt-BR' ? 'Idioma atual: Português (Brasil).' : selectedLanguage === 'en' ? 'Current language: English.' : 'Idioma actual: Español.';
        languageDialog.hidden = true;
        pendingLanguage = null;
        try {
          const saved = await Conecta.api('/api/preferencias', {
            method: 'PUT',
            body: JSON.stringify({ idioma: selectedLanguage })
          });
          preferences = { ...preferences, ...(saved.preferencias || {}), idioma: selectedLanguage };
          // A confirmação informa que a interface pode conter trechos ainda não traduzidos.

        } catch (error) {
          // Mantém o idioma escolhido no navegador e informa que a sincronização da conta falhou.
          languageStatus.textContent = selectedLanguage === 'en'
            ? 'Language changed on this device. Account sync is temporarily unavailable.'
            : selectedLanguage === 'es'
              ? 'Idioma cambiado en este dispositivo. La sincronización de la cuenta no está disponible temporalmente.'
              : 'Idioma alterado neste dispositivo. A sincronização com a conta está temporariamente indisponível.';
        } finally {
          Conecta.toast(selectedLanguage === 'pt-BR'
            ? 'Aviso: o site ainda não está 100% traduzido. Algumas partes podem continuar no idioma original.'
            : selectedLanguage === 'en'
              ? 'Notice: the website is not 100% translated yet. Some parts may remain in their original language.'
              : 'Aviso: el sitio web aún no está traducido al 100 %. Algunas partes pueden permanecer en su idioma original.');
          languageConfirm.disabled = false;
          languageCancel.disabled = false;
          languageSelect.focus();
        }
      });
      const profilePhotosToggle = document.getElementById('settings-show-profile-photos');
      const profilePhotosStatus = document.getElementById('settings-show-profile-photos-status');
      const syncProfilePhotosToggle = value => {
        const enabled = value !== false;
        profilePhotosToggle?.classList.toggle('is-enabled', enabled);
        profilePhotosToggle?.setAttribute('aria-pressed', String(enabled));
        if (profilePhotosStatus) profilePhotosStatus.textContent = enabled
          ? 'As fotos de perfil estão visíveis para você.'
          : 'As fotos dos outros perfis estão ocultas para você.';
      };
      syncProfilePhotosToggle(preferences.exibirFotosPerfil);
      if (profilePhotosToggle) {
        profilePhotosToggle.disabled = false;
        profilePhotosToggle.addEventListener('click', async () => {
          const nextValue = profilePhotosToggle.getAttribute('aria-pressed') !== 'true';
          profilePhotosToggle.disabled = true;
          try {
            const saved = await Conecta.api('/api/preferencias', {
              method: 'PUT',
              body: JSON.stringify({ exibirFotosPerfil: nextValue })
            });
            preferences = { ...preferences, ...(saved.preferencias || {}), exibirFotosPerfil: nextValue };
            syncProfilePhotosToggle(nextValue);
            window.dispatchEvent(new CustomEvent('conecta:preferences-change', { detail: preferences }));
            // Atualiza imediatamente imagens já carregadas na página; a rota do servidor revalida a permissão.
            document.querySelectorAll('img[src*="/api/imagens/perfil/"]').forEach(image => {
              try {
                const url = new URL(image.src);
                url.searchParams.set('atualizacao', String(Date.now()));
                image.src = url.toString();
              } catch (_) {}
            });
            Conecta.toast(nextValue ? 'Exibição das fotos de perfil ativada.' : 'Exibição das fotos de perfil desativada.');
          } catch (error) {
            syncProfilePhotosToggle(preferences.exibirFotosPerfil);
            Conecta.toast(error.message || 'Não foi possível atualizar essa preferência.');
          } finally {
            profilePhotosToggle.disabled = false;
          }
        });
      }

      locationConsent.checked = Boolean(preferences.compartilharLocalizacao);
      videoAudio.checked = Boolean(preferences.videosComAudio);
      locationConsent.disabled = false;
      videoAudio.disabled = false;
      preferencesStatus.textContent = 'Suas preferências estão salvas na sua conta.';
      termsStatus.textContent = preferences.termosVersao
        ? 'Versão aceita: ' + preferences.termosVersao + (preferences.termosAceitosEm ? ' · Data: ' + new Date(preferences.termosAceitosEm).toLocaleDateString('pt-BR') : '')
        : 'Não há registro de aceite desta versão para esta conta.';

      const savePreferences = async () => {
        locationConsent.disabled = true;
        videoAudio.disabled = true;
        preferencesStatus.textContent = 'Salvando suas preferências...';
        try {
          const saved = await Conecta.api('/api/preferencias', { method: 'PUT', body: JSON.stringify({ compartilharLocalizacao: locationConsent.checked, videosComAudio: videoAudio.checked }) });
          const locationWasEnabled = preferences.compartilharLocalizacao === true;
          preferences = saved.preferencias;
          if (!locationWasEnabled && preferences.compartilharLocalizacao === true) {
            localStorage.removeItem('conecta-location-requested-v1');
          }
          locationConsent.checked = Boolean(preferences.compartilharLocalizacao);
          videoAudio.checked = Boolean(preferences.videosComAudio);
          preferencesStatus.textContent = 'Preferências atualizadas com sucesso.';
          window.dispatchEvent(new CustomEvent('conecta:preferences-change', { detail: saved.preferencias }));
          Conecta.toast('Preferências de privacidade atualizadas.');
        } catch (error) {
          locationConsent.checked = Boolean(preferences.compartilharLocalizacao);
          videoAudio.checked = Boolean(preferences.videosComAudio);
          preferencesStatus.textContent = error.message || 'Não foi possível salvar as preferências.';
        } finally { locationConsent.disabled = false; videoAudio.disabled = false; }
      };
      locationConsent.addEventListener('change', savePreferences);
      videoAudio.addEventListener('change', savePreferences);
      const hibernateOpen = document.getElementById('settings-hibernate-open');
      const hibernateForm = document.getElementById('settings-hibernate-form');
      const hibernatePassword = document.getElementById('settings-hibernate-password');
      const hibernateStatus = document.getElementById('settings-hibernate-status');
      const hibernateConfirm = document.getElementById('settings-hibernate-confirm');
      hibernateOpen.addEventListener('click', () => {
        hibernateForm.hidden = false;
        hibernateStatus.textContent = 'Ao confirmar, você será desconectado. Seus dados serão mantidos até que entre novamente.';
        hibernatePassword.focus();
      });
      document.getElementById('settings-hibernate-cancel').addEventListener('click', () => {
        hibernateForm.hidden = true;
        hibernatePassword.value = '';
        hibernateStatus.textContent = '';
      });
      hibernateConfirm.addEventListener('click', async () => {
        const senha = hibernatePassword.value;
        if (!senha) { hibernateStatus.textContent = 'Informe sua senha para continuar.'; hibernatePassword.focus(); return; }
        if (!window.confirm('Tem certeza de que deseja colocar sua conta em hibernação? Você será desconectado e poderá reativá-la entrando novamente.')) return;
        hibernateConfirm.disabled = true;
        hibernateOpen.disabled = true;
        hibernateStatus.textContent = 'Colocando sua conta em hibernação...';
        try {
          await Conecta.api('/api/conta/hibernar', { method: 'POST', body: JSON.stringify({ senha }) });
          window.location.replace('/pages/login.html');
        } catch (error) {
          hibernateStatus.textContent = error.message || 'Não foi possível hibernar sua conta.';
          hibernateConfirm.disabled = false;
          hibernateOpen.disabled = false;
        }
      });
      const deleteOpen = document.getElementById('settings-delete-open');
      const deleteForm = document.getElementById('settings-delete-form');
      const deletePassword = document.getElementById('settings-delete-password');
      const deleteConfirmation = document.getElementById('settings-delete-confirmation');
      const deleteStatus = document.getElementById('settings-delete-status');
      const deleteConfirm = document.getElementById('settings-delete-confirm');
      const deleteCancel = document.getElementById('settings-delete-cancel');
      deleteOpen?.addEventListener('click', () => {
        deleteForm.hidden = false;
        deleteStatus.textContent = 'A exclusão é permanente. Confirme sua senha e digite EXCLUIR CONTA.';
        deletePassword.focus();
      });
      deleteCancel?.addEventListener('click', () => {
        deleteForm.hidden = true;
        deletePassword.value = '';
        deleteConfirmation.value = '';
        deleteStatus.textContent = '';
      });
      deleteConfirm?.addEventListener('click', async () => {
        const senha = deletePassword.value;
        const confirmacao = deleteConfirmation.value.trim();
        if (!senha) {
          deleteStatus.textContent = 'Informe sua senha para continuar.';
          deletePassword.focus();
          return;
        }
        if (confirmacao !== 'EXCLUIR CONTA') {
          deleteStatus.textContent = 'Digite exatamente EXCLUIR CONTA para confirmar.';
          deleteConfirmation.focus();
          return;
        }
        deleteConfirm.disabled = true;
        deleteCancel.disabled = true;
        deleteOpen.disabled = true;
        deleteStatus.textContent = 'Excluindo sua conta e os arquivos associados...';
        try {
          await Conecta.api('/api/conta/excluir', {
            method: 'POST',
            body: JSON.stringify({ senha, confirmacao })
          });
          window.location.replace('/pages/login.html?conta=excluida');
        } catch (error) {
          deleteStatus.textContent = error.message || 'Não foi possível excluir sua conta.';
          deleteConfirm.disabled = false;
          deleteCancel.disabled = false;
          deleteOpen.disabled = false;
        }
      });

      const setSecurityMessage = (element, message, type = 'info') => {
        if (!element) return;
        element.textContent = message || '';
        element.classList.remove('is-error', 'is-success', 'is-info');
        if (message) element.classList.add(type === 'error' ? 'is-error' : type === 'success' ? 'is-success' : 'is-info');
      };
      const securityPasswordStatus = document.getElementById('security-password-status');
      document.getElementById('security-change-password')?.addEventListener('click', async () => {
        const current = document.getElementById('security-current-password');
        const next = document.getElementById('security-new-password');
        const confirm = document.getElementById('security-confirm-password');
        if (!current.value || next.value.length < 8) { setSecurityMessage(securityPasswordStatus, 'Informe a senha atual e uma nova senha com pelo menos 8 caracteres.', 'error'); return; }
        if (next.value !== confirm.value) { setSecurityMessage(securityPasswordStatus, 'As novas senhas não coincidem.', 'error'); confirm.focus(); return; }
        const button = document.getElementById('security-change-password');
        button.disabled = true; setSecurityMessage(securityPasswordStatus, 'Atualizando senha...');
        try {
          const result = await Conecta.api('/api/seguranca/senha',{method:'POST',body:JSON.stringify({senhaAtual:current.value,novaSenha:next.value})});
          current.value = next.value = confirm.value = '';
          setSecurityMessage(securityPasswordStatus, result.mensagem || 'Senha atualizada.', 'success');
          Conecta.toast('Senha alterada com sucesso.');
          await loadSecuritySessions();
        } catch(error) { setSecurityMessage(securityPasswordStatus, error.message || 'Não foi possível alterar a senha.', 'error'); }
        finally { button.disabled = false; }
      });
      const twoFactorState = document.getElementById('security-2fa-state');
      const twoFactorStart = document.getElementById('security-2fa-start');
      const twoFactorSetup = document.getElementById('security-2fa-setup');
      const twoFactorDisable = document.getElementById('security-2fa-disable');
      const twoFactorStatus = document.getElementById('security-2fa-status');
      const loadTwoFactor = async () => {
        const state = await Conecta.api('/api/seguranca/resumo');
        twoFactorState.textContent = state.autenticacaoDuasEtapas ? 'Autenticação em duas etapas está ativada.' : 'Autenticação em duas etapas está desativada.';
        twoFactorStart.hidden = state.autenticacaoDuasEtapas;
        twoFactorDisable.hidden = !state.autenticacaoDuasEtapas;
        if (state.autenticacaoDuasEtapas) twoFactorSetup.hidden = true;
      };
      await loadTwoFactor().catch(error => { setSecurityMessage(twoFactorState, error.message || 'Não foi possível carregar a configuração.', 'error'); });
      document.getElementById('security-2fa-begin')?.addEventListener('click', async () => {
        const password = document.getElementById('security-2fa-password');
        const button = document.getElementById('security-2fa-begin');
        button.disabled = true; setSecurityMessage(twoFactorStatus, 'Preparando configuração...');
        try {
          const result = await Conecta.api('/api/seguranca/2fa/iniciar',{method:'POST',body:JSON.stringify({senha:password.value})});
          const secretElement = document.getElementById('security-2fa-secret');
          const uriElement = document.getElementById('security-2fa-uri');
          const qrElement = document.getElementById('security-2fa-qrcode');
          secretElement.textContent = result.segredo;
          uriElement.textContent = result.uri;
          qrElement.replaceChildren();
          twoFactorSetup.hidden = false;
          if (window.QRCode) {
            new window.QRCode(qrElement, {
              text: result.uri,
              width: 220,
              height: 220,
              colorDark: '#111111',
              colorLight: '#ffffff',
              correctLevel: window.QRCode.CorrectLevel.M
            });
            setSecurityMessage(twoFactorStatus, 'Escaneie o QR Code com seu aplicativo autenticador e informe o código de 6 dígitos.', 'success');
          } else {
            setSecurityMessage(twoFactorStatus, 'Não foi possível carregar o QR Code. Use a chave manual abaixo ou recarregue a página.', 'error');
          }
          password.value = '';
        } catch(error) { setSecurityMessage(twoFactorStatus, error.message || 'Não foi possível iniciar a configuração.', 'error'); }
        finally { button.disabled = false; }
      });
      document.getElementById('security-2fa-copy-secret')?.addEventListener('click', async () => {
        const secret = document.getElementById('security-2fa-secret')?.textContent || '';
        try {
          await navigator.clipboard.writeText(secret);
          setSecurityMessage(twoFactorStatus, 'Chave manual copiada.', 'success');
        } catch {
          setSecurityMessage(twoFactorStatus, 'Não foi possível copiar automaticamente. Selecione e copie a chave manual.', 'error');
        }
      });
      document.getElementById('security-2fa-activate')?.addEventListener('click', async () => {
        const code = document.getElementById('security-2fa-code');
        const button = document.getElementById('security-2fa-activate');
        button.disabled = true;
        try {
          await Conecta.api('/api/seguranca/2fa/ativar',{method:'POST',body:JSON.stringify({codigo:code.value})});
          code.value = ''; setSecurityMessage(twoFactorStatus, 'Autenticação em duas etapas ativada com sucesso.', 'success');
          Conecta.toast('Autenticação em duas etapas ativada.');
          await loadTwoFactor(); await loadSecurityHistory();
        } catch(error) { setSecurityMessage(twoFactorStatus, error.message || 'Não foi possível ativar a autenticação.', 'error'); }
        finally { button.disabled = false; }
      });
      document.getElementById('security-2fa-turn-off')?.addEventListener('click', async () => {
        const password = document.getElementById('security-2fa-disable-password');
        const code = document.getElementById('security-2fa-disable-code');
        const button = document.getElementById('security-2fa-turn-off');
        if (!password.value || !code.value) { setSecurityMessage(twoFactorStatus, 'Informe sua senha e o código do aplicativo.', 'error'); return; }
        if (!window.confirm('Deseja desativar a autenticação em duas etapas?')) return;
        button.disabled = true;
        try {
          await Conecta.api('/api/seguranca/2fa',{method:'DELETE',body:JSON.stringify({senha:password.value,codigo:code.value})});
          password.value = code.value = ''; setSecurityMessage(twoFactorStatus, 'Autenticação em duas etapas desativada.', 'success');
          await loadTwoFactor(); await loadSecurityHistory();
        } catch(error) { setSecurityMessage(twoFactorStatus, error.message || 'Não foi possível desativar a autenticação.', 'error'); }
        finally { button.disabled = false; }
      });
      const sessionsList = document.getElementById('security-sessions-list');
      const sessionsStatus = document.getElementById('security-sessions-status');
      const loadSecuritySessions = async () => {
        sessionsList.replaceChildren();
        const result = await Conecta.api('/api/seguranca/sessoes');
        if (!result.sessoes.length) { sessionsList.textContent = 'Nenhum dispositivo registrado ainda. Entre novamente para registrar esta sessão.'; return; }
        result.sessoes.forEach(item => {
          const row = document.createElement('div'); row.className = 'security-list-item security-device-item';
          const icon = document.createElement('span'); icon.className = 'security-device-icon';
          const deviceType = String(item.tipo || '').toLowerCase();
          const deviceName = String(item.dispositivo || item.modelo || '').toLowerCase();
          const iconClass = deviceType.includes('tablet') || deviceName.includes('ipad') || deviceName.includes('tab')
            ? 'fa-tablet-screen-button'
            : deviceType.includes('celular') || deviceName.includes('iphone') || deviceName.includes('android') || deviceName.includes('moto') || deviceName.includes('samsung')
              ? 'fa-mobile-screen-button'
              : 'fa-laptop';
          const iconGlyph = document.createElement('i'); iconGlyph.className = 'fa-solid ' + iconClass; iconGlyph.setAttribute('aria-hidden', 'true');
          icon.append(iconGlyph);
          const copy = document.createElement('div'); copy.className = 'security-list-copy';
          const title = document.createElement('strong'); title.textContent = item.dispositivo || (item.modelo + ' · ' + item.tipo);
          const status = document.createElement('small'); status.className = 'security-device-status';
          status.textContent = item.atual ? 'Este dispositivo' : item.ativo ? 'Conectado' : 'Desconectado';
          copy.append(title,status); row.append(icon,copy);
          const actions = document.createElement('div'); actions.className = 'security-device-actions';
          if (!item.atual && item.ativo) {
            const disconnect = document.createElement('button'); disconnect.type = 'button'; disconnect.className = 'button button-secondary'; disconnect.textContent = 'Desconectar';
            disconnect.addEventListener('click', async () => {
              if (!window.confirm('Deseja desconectar este dispositivo da sua conta?')) return;
              disconnect.disabled = true;
              try {
                await Conecta.api('/api/seguranca/sessoes/'+encodeURIComponent(item.id),{method:'DELETE'});
                await loadSecuritySessions();
                setSecurityMessage(sessionsStatus, 'Dispositivo desconectado. O registro continua na lista.', 'success');
              } catch(error) { setSecurityMessage(sessionsStatus, error.message || 'Não foi possível desconectar o dispositivo.', 'error'); disconnect.disabled = false; }
            });
            actions.append(disconnect);
          } else if (!item.atual && !item.ativo) {
            const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'button button-secondary'; remove.textContent = 'Excluir';
            remove.addEventListener('click', async () => {
              if (!window.confirm('Deseja excluir este dispositivo da lista?')) return;
              remove.disabled = true;
              try {
                await Conecta.api('/api/seguranca/dispositivos/'+encodeURIComponent(item.id),{method:'DELETE'});
                await loadSecuritySessions();
                setSecurityMessage(sessionsStatus, 'Dispositivo removido da lista.', 'success');
              } catch(error) { setSecurityMessage(sessionsStatus, error.message || 'Não foi possível excluir o dispositivo.', 'error'); remove.disabled = false; }
            });
            actions.append(remove);
          }
          if (actions.childElementCount) row.append(actions);
          sessionsList.append(row);
        });;
      };
      document.getElementById('security-refresh-sessions')?.addEventListener('click', () => loadSecuritySessions().catch(error => { setSecurityMessage(sessionsStatus, error.message, 'error'); }));
      document.getElementById('security-end-other-sessions')?.addEventListener('click', async () => {
        if (!window.confirm('Deseja desconectar todos os outros dispositivos?')) return;
        const button = document.getElementById('security-end-other-sessions'); button.disabled = true;
        try { const result = await Conecta.api('/api/seguranca/sessoes/encerrar-outras',{method:'POST'}); setSecurityMessage(sessionsStatus, result.total + ' sessão(ões) encerrada(s).', 'success'); await loadSecuritySessions(); }
        catch(error) { setSecurityMessage(sessionsStatus, error.message, 'error'); }
        finally { button.disabled = false; }
      });
      const historyList = document.getElementById('security-history-list');
      const loadSecurityHistory = async () => {
        historyList.replaceChildren();
        const result = await Conecta.api('/api/seguranca/historico');
        if (!result.eventos.length) { historyList.textContent = 'Nenhum evento de segurança registrado ainda.'; return; }
        result.eventos.forEach(event => {
          const row = document.createElement('div'); row.className = 'security-list-item security-history-item';
          const title = document.createElement('strong'); title.textContent = event.titulo;
          const date = document.createElement('small'); date.textContent = new Date(event.data).toLocaleString('pt-BR');
          row.append(title,date); historyList.append(row);
        });
      };
      document.getElementById('security-refresh-history')?.addEventListener('click', () => loadSecurityHistory().catch(error => { historyList.textContent = error.message; }));
      await Promise.all([loadSecuritySessions().catch(error => { sessionsList.textContent = error.message || 'Não foi possível carregar os dispositivos.'; }),loadSecurityHistory().catch(error => { historyList.textContent = error.message || 'Não foi possível carregar o histórico.'; })]);

      const isCompany = user.tipo === 'empresa';

      if (isCompany) {
        companySettings.hidden = false;
        backLink.href = '/pages/empresa.html';
        profileLink.href = '/pages/empresa.html#company-profile-heading';
        profileLink.querySelector('span').textContent = 'Dados da empresa';
      } else {
        if (user.tipo !== 'candidato') return Conecta.redirectByUser(user);
        candidateSettings.hidden = false;
        backLink.href = '/pages/candidato.html';
        profileLink.href = '/pages/candidato.html#meu-perfil';
        const data = await Conecta.api('/api/perfil');
        toggle.checked = Boolean(data.perfil?.perfil_publico);
        updateStatus(toggle.checked);
        toggle.addEventListener('change', async () => {
          const requested = toggle.checked;
          toggle.disabled = true;
          try {
            const result = await Conecta.api('/api/perfil/visibilidade-publica', {
              method: 'PUT',
              body: JSON.stringify({ publico: requested })
            });
            toggle.checked = Boolean(result.perfil_publico);
            updateStatus(toggle.checked);
            Conecta.toast(toggle.checked ? 'Seu perfil agora está público nas pesquisas.' : 'Seu perfil não aparece mais nas pesquisas.');
          } catch (error) {
            toggle.checked = !requested;
            updateStatus(toggle.checked);
            Conecta.toast(error.message || 'Não foi possível salvar a configuração.');
          } finally {
            toggle.disabled = false;
          }
        });
      }
    } catch (error) {
      Conecta.toast(error.message || 'Não foi possível carregar suas configurações.');
      if (error.message && /login|sessão/i.test(error.message)) window.location.href = '/pages/login.html';
    }
  });
})();