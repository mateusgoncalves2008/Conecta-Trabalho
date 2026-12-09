document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('register-form');
  if (!form) return;

  const type = document.getElementById('account-type');
  const registrationFields = document.getElementById('registration-fields');
  const companyFields = document.getElementById('company-fields');
  const codeStep = document.getElementById('company-code-step');
  const codeInput = document.getElementById('company-code');
  const codeDestination = document.getElementById('company-email-destination');
  const cnpjInput = document.getElementById('cnpj-input');
  const cnpjFeedback = document.getElementById('cnpj-feedback');
  const razaoSocialInput = document.getElementById('razao-social');
  const nomeFantasiaInput = document.getElementById('nome-fantasia');
  const cityInput = document.getElementById('city-input');
  const phoneInput = document.getElementById('phone-input');
  const nameLabel = document.getElementById('name-label');
  const phoneLabel = document.getElementById('phone-label');
  const emailLabel = document.getElementById('email-label');
  const feedback = document.getElementById('form-feedback');
  const registerButton = document.getElementById('register-submit');
  const signupProgress = document.getElementById('signup-progress');
  const signupStage1 = document.getElementById('signup-stage-1');
  const signupStage2 = document.getElementById('signup-stage-2');
  const signupStage3 = document.getElementById('signup-stage-3');
  const signupNext = document.getElementById('signup-next');
  const signupNext2 = document.getElementById('signup-next-2');
  const signupStageBack2 = document.getElementById('signup-stage-back-2');
  const signupStageBack3 = document.getElementById('signup-stage-back-3');
  const progressStep1 = document.getElementById('signup-progress-step-1');
  const progressStep2 = document.getElementById('signup-progress-step-2');
  const progressStep3 = document.getElementById('signup-progress-step-3');
  const progressFill = document.getElementById('signup-progress-fill');
  let candidateStage = 1;
  const confirmButton = document.getElementById('company-confirm-submit');
  const backButton = document.getElementById('company-back-button');
  const sentNotice = document.getElementById('company-code-sent-notice');
  const sentNoticeEmail = document.getElementById('company-code-sent-email');
  const sentNoticeClose = document.getElementById('company-code-sent-close');
  const openEmailButton = document.getElementById('company-open-email');

  let cnpjValidated = false;
  let companyCodeSent = false;
  let cnpjRequestRunning = false;
  let cnpjTestMode = false;

  const cnpjField = cnpjInput.closest('.field');
  const companyTestNotice = document.getElementById('company-test-notice');
  const configPromise = Conecta.api('/api/config').then(config => {
    cnpjTestMode = config.modoTesteCnpj === true;
    if (cnpjTestMode) {
      cnpjField.classList.add('hidden');
      cnpjInput.disabled = true;
      cnpjInput.required = false;
      razaoSocialInput.disabled = false;
      nomeFantasiaInput.disabled = false;
      razaoSocialInput.value = 'Empresa de Teste';
      nomeFantasiaInput.value = 'Empresa de Teste';
      cnpjFeedback.textContent = 'CNPJ dispensado no modo de teste local.';
      companyTestNotice.classList.remove('hidden');
    }
    updateType();
    return config;
  }).catch(() => ({ modoTesteCnpj: false }));

  const normalizeEmail = value => {
    const email = value.trim().toLowerCase();
    return email.includes('@') ? email : email + '@gmail.com';
  };
  const normalizeCnpj = value => value.replace(/[^0-9a-z]/gi, '').toUpperCase();
  const phoneDigits = value => {
    const raw = String(value || '').trim();
    let digits = raw.replace(/\D/g, '');
    if (raw.startsWith('+55') || (digits.length > 11 && digits.startsWith('55'))) digits = digits.slice(2);
    return digits.slice(0, 11);
  };
  const formatBrazilPhone = value => {
    const digits = phoneDigits(value);
    if (!digits) return '';
    const ddd = digits.slice(0, 2);
    const number = digits.slice(2);
    if (digits.length < 2) return '+55 (' + ddd;
    if (digits.length === 2) return '+55 (' + ddd + ')';
    if (number.length <= 4) return '+55 (' + ddd + ') ' + number;
    if (number.length <= 8) return '+55 (' + ddd + ') ' + number.slice(0, 4) + '-' + number.slice(4);
    return '+55 (' + ddd + ') ' + number.slice(0, 5) + '-' + number.slice(5);
  };
  const normalizeBrazilPhone = value => {
    const digits = phoneDigits(value);
    return digits.length === 10 || digits.length === 11 ? '+55' + digits : '';
  };
  async function detectAndFillCity(input, button, feedback) {
    if (!navigator.geolocation) {
      feedback.textContent = 'Este navegador não oferece acesso à localização. Você pode preencher a cidade manualmente.';
      return;
    }
    if (!window.isSecureContext) {
      feedback.textContent = 'A localização exige uma conexão segura (HTTPS). Você pode preencher a cidade manualmente.';
      return;
    }
    const original = button.textContent;
    button.disabled = true;
    button.textContent = 'Localizando...';
    feedback.textContent = 'Aguardando a permissão de localização do Chrome...';
    try {
      const position = await new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
        resolve,
        reject,
        { enableHighAccuracy: false, timeout: 20000, maximumAge: 0 }
      ));
      const params = new URLSearchParams({
        latitude: String(position.coords.latitude),
        longitude: String(position.coords.longitude)
      });
      const result = await Conecta.api('/api/localizacao/identificar?' + params.toString());
      if (!result.cidade) throw new Error('Não foi possível identificar sua cidade pela localização.');
      input.value = result.uf ? result.cidade + ' - ' + result.uf : result.cidade;
      input.dispatchEvent(new Event('change', { bubbles: true }));
      feedback.textContent = 'Cidade identificada pela sua localização. Confira antes de continuar.';
    } catch (error) {
      if (error.code === 1) {
        feedback.textContent = 'Permissão de localização negada no Chrome. Autorize o acesso nas configurações do site ou preencha a cidade manualmente.';
      } else if (error.code === 2) {
        feedback.textContent = 'O dispositivo não conseguiu determinar sua localização. Tente novamente ou preencha a cidade manualmente.';
      } else if (error.code === 3) {
        feedback.textContent = 'A localização demorou demais. Tente novamente.';
      } else {
        feedback.textContent = error.message || 'Não foi possível identificar sua cidade. Você pode preenchê-la manualmente.';
      }
    } finally {
      button.disabled = false;
      button.textContent = original;
    }
  }

  const formatCnpj = value => {
    const raw = normalizeCnpj(value).slice(0, 14);
    let formatted = raw.slice(0, 2);
    if (raw.length > 2) formatted += '.' + raw.slice(2, 5);
    if (raw.length > 5) formatted += '.' + raw.slice(5, 8);
    if (raw.length > 8) formatted += '/' + raw.slice(8, 12);
    if (raw.length > 12) formatted += '-' + raw.slice(12, 14);
    return formatted;
  };

  const clearCompanyData = () => {
    cnpjValidated = false;
    razaoSocialInput.value = cnpjTestMode ? 'Empresa de Teste' : '';
    nomeFantasiaInput.value = cnpjTestMode ? 'Empresa de Teste' : '';
    cnpjFeedback.textContent = cnpjTestMode
      ? 'CNPJ dispensado no modo de teste local.'
      : 'Informe o CNPJ para consultar os dados oficiais da empresa.';
  };

  const setCandidateStage = stage => {
    candidateStage = stage;
    const isCompany = type.value === 'empresa';
    signupProgress.classList.remove('is-hidden');
    [signupStage1, signupStage2, signupStage3].forEach(section => {
      section.classList.remove('is-company-flow');
      section.classList.toggle('is-hidden', Number(section.id.slice(-1)) !== stage);
    });
    signupNext.classList.toggle('is-hidden', stage !== 1);
    signupNext2.classList.toggle('is-hidden', stage !== 2);
    signupStageBack2.classList.toggle('is-hidden', stage !== 2);
    signupStageBack3.classList.toggle('is-hidden', stage !== 3);
    signupStageBack2.setAttribute('aria-label', isCompany ? 'Voltar para dados da empresa' : 'Voltar para dados básicos');
    signupStageBack3.setAttribute('aria-label', 'Voltar para contato e preferências');
    const firstStepLabel = progressStep1.querySelector('span:last-child');
    if (firstStepLabel) firstStepLabel.textContent = isCompany ? 'Empresa' : 'Dados básicos';
    [progressStep1, progressStep2, progressStep3].forEach((step, index) => {
      step.classList.toggle('is-active', index + 1 === stage);
      step.classList.toggle('is-complete', index + 1 < stage);
    });
    progressFill.style.width = stage === 1 ? '0%' : stage === 2 ? '50%' : '100%';
    signupProgress.setAttribute('aria-label', 'Etapa ' + stage + ' de 3');
  };

  const updateType = () => {
    const isCompany = type.value === 'empresa';
    companyFields.classList.toggle('hidden', !isCompany);
    companyFields.querySelectorAll('input').forEach(input => {
      const isDisabledTestCnpj = cnpjTestMode && input === cnpjInput;
      input.disabled = !isCompany || isDisabledTestCnpj;
      input.required = isCompany && !isDisabledTestCnpj;
    });
    phoneInput.required = isCompany;
    phoneLabel.textContent = isCompany ? 'Telefone de contato (obrigatório)' : 'Telefone (opcional)';
    emailLabel.textContent = isCompany ? 'E-mail de contato (receberá um código)' : 'E-mail';
    nameLabel.textContent = isCompany ? 'Nome completo do responsável' : 'Nome completo';
    registerButton.textContent = isCompany ? 'Enviar código de confirmação' : 'Criar conta';
    codeStep.classList.add('hidden');
    registrationFields.classList.remove('hidden');
    codeInput.disabled = true;
    codeInput.required = false;
    companyCodeSent = false;
    codeInput.value = '';
    setCandidateStage(1);
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!isCompany) clearCompanyData();
  };

  sentNoticeClose.addEventListener('click', () => {
    sentNotice.classList.remove('is-open');
    sentNotice.setAttribute('aria-hidden', 'true');
    codeInput.focus();
  });

  type.addEventListener('change', updateType);
  signupNext.addEventListener('click', async () => {
    await configPromise;
    const isCompany = type.value === 'empresa';
    const firstStepFields = [type, form.elements.nome];
    if (isCompany && !cnpjTestMode) firstStepFields.push(cnpjInput);
    firstStepFields.push(form.elements.email);
    for (const field of firstStepFields) {
      if (!field.checkValidity()) {
        field.reportValidity();
        field.focus();
        return;
      }
    }
    if (isCompany && !cnpjTestMode) {
      if (!cnpjValidated) {
        await lookupCompanyCnpj();
        if (!cnpjValidated) {
          cnpjInput.focus();
          return;
        }
      }
    }
    setCandidateStage(2);
    feedback.textContent = '';
    phoneInput.focus();
  });
  signupNext2.addEventListener('click', () => {
    for (const field of [phoneInput, cityInput, document.getElementById('signup-terms')]) {
      if (!field.checkValidity()) {
        field.reportValidity();
        field.focus();
        return;
      }
    }
    setCandidateStage(3);
    feedback.textContent = '';
    form.elements.senha.focus();
  });
  signupStageBack2.addEventListener('click', () => {
    setCandidateStage(1);
    feedback.textContent = '';
    form.elements.nome.focus();
  });
  signupStageBack3.addEventListener('click', () => {
    setCandidateStage(2);
    feedback.textContent = '';
    phoneInput.focus();
  });
  updateType();

  phoneInput.addEventListener('focus', () => { if (!phoneInput.value.trim()) phoneInput.value = '+55 (33) '; });
  phoneInput.addEventListener('input', () => { phoneInput.value = formatBrazilPhone(phoneInput.value); });
  const detectLocationButton = document.getElementById('detect-signup-location');
  const locationConsentCheckbox = document.getElementById('signup-location-consent');
  const locationFeedback = document.getElementById('signup-location-feedback');
  const requestSignupLocation = () => {
    if (!locationConsentCheckbox?.checked) {
      locationFeedback.textContent = 'Marque a autorização para solicitar a localização do navegador.';
      return;
    }
    detectAndFillCity(cityInput, detectLocationButton, locationFeedback);
  };
  // A chamada ocorre diretamente no evento de interação para que o Chrome possa exibir o pedido de permissão.
  locationConsentCheckbox?.addEventListener('change', () => {
    if (locationConsentCheckbox.checked) requestSignupLocation();
  });
  detectLocationButton?.addEventListener('click', requestSignupLocation);

  cnpjInput.addEventListener('input', () => {
    const cursor = cnpjInput.selectionStart;
    const previousLength = cnpjInput.value.length;
    cnpjInput.value = formatCnpj(cnpjInput.value);
    const difference = cnpjInput.value.length - previousLength;
    cnpjInput.setSelectionRange(Math.max(0, (cursor || 0) + difference), Math.max(0, (cursor || 0) + difference));
    clearCompanyData();
  });

  async function lookupCompanyCnpj() {
    if (cnpjTestMode) return true;
    const cnpj = normalizeCnpj(cnpjInput.value);
    if (cnpj.length !== 14) {
      cnpjFeedback.textContent = 'Informe um CNPJ válido para continuar.';
      return false;
    }
    if (cnpjValidated) return true;
    if (cnpjRequestRunning) {
      cnpjFeedback.textContent = 'Aguarde a consulta do CNPJ terminar.';
      return false;
    }
    cnpjRequestRunning = true;
    cnpjFeedback.textContent = 'Consultando CNPJ na base cadastral...';
    try {
      const result = await Conecta.api('/api/empresa/consultar-cnpj/' + encodeURIComponent(cnpj));
      razaoSocialInput.value = result.razaoSocial || '';
      nomeFantasiaInput.value = result.nomeFantasia || result.razaoSocial || '';
      if (result.municipio) cityInput.value = result.uf ? result.municipio + ' - ' + result.uf : result.municipio;
      cnpjValidated = true;
      cnpjFeedback.textContent = 'CNPJ encontrado e com situação ativa.';
      return true;
    } catch (error) {
      clearCompanyData();
      cnpjFeedback.textContent = error.message;
      return false;
    } finally {
      cnpjRequestRunning = false;
    }
  }
  cnpjInput.addEventListener('blur', lookupCompanyCnpj);

  backButton.addEventListener('click', () => {
    companyCodeSent = false;
    codeStep.classList.add('hidden');
    registrationFields.classList.remove('hidden');
    codeInput.disabled = true;
    codeInput.required = false;
    codeInput.value = '';
    feedback.textContent = '';
    registerButton.focus();
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    feedback.textContent = '';
    feedback.classList.remove('success');

    await configPromise;
    const isCompany = type.value === 'empresa';
    if (candidateStage !== 3) return;
    if (!companyCodeSent && !form.reportValidity()) return;

    const submitButton = companyCodeSent ? confirmButton : registerButton;
    const originalText = submitButton.textContent;
    submitButton.disabled = true;
    submitButton.textContent = companyCodeSent ? 'Verificando...' : (isCompany ? 'Enviando código...' : 'Criando conta...');

    try {
      if (isCompany && !companyCodeSent) {
        if (!cnpjTestMode && !cnpjValidated) throw new Error('Consulte e valide o CNPJ antes de continuar.');
        const values = Object.fromEntries(new FormData(form));
        values.termosAceitos = document.getElementById('signup-terms').checked;
        values.termosVersao = '2026-12-03';
        values.compartilharLocalizacao = document.getElementById('signup-location-consent').checked;
        values.videosComAudio = document.getElementById('signup-audio-consent').checked;
        values.email = normalizeEmail(values.email);
        if (values.senha !== values.confirmarSenha) throw new Error('As senhas não são iguais.');
        if (values.senha.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.');
        delete values.confirmarSenha;
        delete values.tipo;
        delete values.codigo;
        const result = await Conecta.api('/api/cadastro/empresa/solicitar-codigo', {
          method: 'POST',
          body: JSON.stringify(values)
        });
        companyCodeSent = true;
        codeDestination.textContent = values.email;
        registrationFields.classList.add('hidden');
        codeStep.classList.remove('hidden');
        codeInput.disabled = false;
        codeInput.required = true;
        codeInput.focus();
        sentNoticeEmail.textContent = values.email;
        const emailDomain = values.email.split('@')[1]?.toLowerCase();
        const emailProviders = {
          'gmail.com': 'https://mail.google.com/',
          'googlemail.com': 'https://mail.google.com/',
          'outlook.com': 'https://outlook.live.com/mail/',
          'hotmail.com': 'https://outlook.live.com/mail/',
          'live.com': 'https://outlook.live.com/mail/',
          'yahoo.com': 'https://mail.yahoo.com/'
        };
        const emailUrl = emailProviders[emailDomain];
        openEmailButton.hidden = !emailUrl;
        if (emailUrl) openEmailButton.href = emailUrl;
        sentNotice.classList.add('is-open');
        sentNotice.setAttribute('aria-hidden', 'false');
        sentNoticeClose.focus();
        feedback.textContent = '';
        return;
      }

      if (isCompany && companyCodeSent) {
        const email = normalizeEmail(form.elements.email.value);
        const result = await Conecta.api('/api/cadastro/empresa/confirmar-codigo', {
          method: 'POST',
          body: JSON.stringify({ email, codigo: codeInput.value.trim() })
        });
        feedback.textContent = 'Empresa cadastrada. Redirecionando...';
        feedback.classList.add('success');
        Conecta.redirectByUser(result.usuario);
        return;
      }

      const values = Object.fromEntries(new FormData(form));
      values.termosAceitos = document.getElementById('signup-terms').checked;
      values.termosVersao = '2026-12-03';
      values.compartilharLocalizacao = document.getElementById('signup-location-consent').checked;
      values.videosComAudio = document.getElementById('signup-audio-consent').checked;
      values.email = normalizeEmail(values.email);
      values.telefone = values.telefone ? normalizeBrazilPhone(values.telefone) : '';
      if (values.senha !== values.confirmarSenha) {
        feedback.textContent = 'As senhas não são iguais.';
        form.elements.confirmarSenha.focus();
        return;
      }
      if (values.senha.length < 8) {
        feedback.textContent = 'A senha precisa ter pelo menos 8 caracteres.';
        return;
      }
      delete values.confirmarSenha;
      const result = await Conecta.api('/api/cadastro', { method: 'POST', body: JSON.stringify(values) });
      feedback.textContent = 'Conta criada. Redirecionando...';
      feedback.classList.add('success');
      Conecta.redirectByUser(result.usuario);
    } catch (error) {
      feedback.textContent = error.message;
    } finally {
      submitButton.disabled = false;
      submitButton.textContent = originalText;
    }
  });
});