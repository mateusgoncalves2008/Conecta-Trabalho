document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  if (!form) return;
  const feedback = document.getElementById('form-feedback');
  const twoFactorField = document.getElementById('login-two-factor-field');
  const twoFactorInput = document.getElementById('login-two-factor');
  let awaitingTwoFactor = false;
  let loginSubmitting = false;
  let loginCompleted = false;
  let failedPasswordAttempts = 0;
  const recoveryHint = document.getElementById('login-recovery-hint');
  const senhaInput = form.querySelector('input[type="password"]');
  const botaoEntrar = form.querySelector('button[type="submit"]');
  // Botão fica claro e travado até o campo certo ser preenchido (senha, ou código 2FA).
  const camposPreenchidos = () => awaitingTwoFactor
    ? twoFactorInput.value.trim().length > 0
    : (senhaInput?.value || '').length > 0;
  const atualizarBotao = () => {
    if (!botaoEntrar) return;
    const bloqueado = !camposPreenchidos();
    botaoEntrar.classList.toggle('is-blocked', bloqueado);
    botaoEntrar.disabled = bloqueado || loginSubmitting || loginCompleted || botaoEntrar.classList.contains('is-locked');
  };
  form.addEventListener('input', atualizarBotao);
  form.addEventListener('change', atualizarBotao);
  atualizarBotao();
  setTimeout(atualizarBotao, 600); // preenchimento automático do navegador não dispara "input"
  form.addEventListener('submit', async event => {
    event.preventDefault();
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]');
    loginSubmitting = true;
    button.disabled = true;
    button.textContent = awaitingTwoFactor ? 'Verificando...' : 'Entrando...';
    const values = Object.fromEntries(new FormData(form));
    try {
      let result;
      if (awaitingTwoFactor) {
        result = await Conecta.api('/api/login/2fa', { method:'POST', body:JSON.stringify({ codigo:twoFactorInput.value }) });
      } else {
        values.email = values.email.trim().toLowerCase();
        if (!values.email.includes('@')) values.email += '@gmail.com';
        result = await Conecta.api('/api/login', { method:'POST', body:JSON.stringify(values) });
      }
      if (result.twoFactorRequired) {
        awaitingTwoFactor = true;
        twoFactorField.hidden = false;
        atualizarBotao();
        twoFactorInput.required = true;
        twoFactorInput.focus();
        feedback.textContent = 'Digite o código de 6 números do seu aplicativo autenticador.';
        button.textContent = 'Verificar código';
        return;
      }
      feedback.textContent = result.alertaSeguranca ? 'Novo dispositivo identificado. Confira o histórico de segurança nas configurações. Redirecionando...' : (result.contaReativada ? 'Sua conta foi reativada. Redirecionando...' : 'Login realizado. Redirecionando...');
      feedback.classList.add('success');
      failedPasswordAttempts = 0;
      if (recoveryHint) recoveryHint.hidden = true;
      loginCompleted = true;
      Conecta.redirectByUser(result.usuario);
    } catch (error) {
      feedback.textContent = error.message;
      if (!awaitingTwoFactor && /e-mail ou senha incorretos/i.test(error.message)) {
        failedPasswordAttempts += 1;
        if (failedPasswordAttempts >= 5 && recoveryHint) recoveryHint.hidden = false;
      }
      if (awaitingTwoFactor) twoFactorInput.select();
    } finally {
      loginSubmitting = false;
      atualizarBotao();
      if (!awaitingTwoFactor && !loginCompleted) button.textContent = 'Entrar';
      else if (button.textContent !== 'Verificar código') button.textContent = 'Verificar código';
    }
  });

  const recoveryOpen = document.getElementById('open-recovery');
  const recoveryPanel = document.getElementById('login-recovery');
  const recoveryBack = document.getElementById('recovery-back');
  const recoveryEmailForm = document.getElementById('recovery-email-form');
  const recoveryCodeForm = document.getElementById('recovery-code-form');
  const recoveryPasswordForm = document.getElementById('recovery-password-form');
  const recoveryFeedback = document.getElementById('recovery-feedback');
  const recoveryEmail = document.getElementById('recovery-email');
  const recoveryCode = document.getElementById('recovery-code');
  const recoveryCodeDigits = Array.from(document.querySelectorAll('.recovery-code-digit'));
  const syncRecoveryCode = () => {
    recoveryCode.value = recoveryCodeDigits.map(input => input.value).join('');
  };
  recoveryCodeDigits.forEach((input, index) => {
    input.addEventListener('input', () => {
      input.value = input.value.replace(/\\D/g, '').slice(-1);
      syncRecoveryCode();
      if (input.value && index < recoveryCodeDigits.length - 1) recoveryCodeDigits[index + 1].focus();
    });
    input.addEventListener('keydown', event => {
      if (event.key === 'Backspace' && !input.value && index > 0) {
        recoveryCodeDigits[index - 1].focus();
      } else if (event.key === 'ArrowLeft' && index > 0) {
        recoveryCodeDigits[index - 1].focus();
      } else if (event.key === 'ArrowRight' && index < recoveryCodeDigits.length - 1) {
        recoveryCodeDigits[index + 1].focus();
      }
    });
    input.addEventListener('paste', event => {
      const pasted = (event.clipboardData?.getData('text') || '').replace(/\\D/g, '').slice(0, 6);
      if (!pasted) return;
      event.preventDefault();
      recoveryCodeDigits.forEach((digit, digitIndex) => { digit.value = pasted[digitIndex] || ''; });
      syncRecoveryCode();
      recoveryCodeDigits[Math.min(pasted.length, 5)].focus();
    });
  });
  const recoveryTitle = document.getElementById('recovery-title');
  const recoveryDescription = document.getElementById('recovery-description');
  let recoveryResetToken = '';
  let recoveryAddress = '';
  const recoverySendButton = recoveryEmailForm?.querySelector('button[type="submit"]');
  const atualizarBotaoRecuperacao = () => {
    if (!recoverySendButton || !recoveryEmail) return;
    const emailValido = recoveryEmail.value.trim().length > 0 && recoveryEmail.validity.valid;
    recoverySendButton.classList.toggle('is-blocked', !emailValido);
    recoverySendButton.disabled = !emailValido;
  };
  recoveryEmail?.addEventListener('input', atualizarBotaoRecuperacao);
  recoveryEmail?.addEventListener('change', atualizarBotaoRecuperacao);
  atualizarBotaoRecuperacao();
  setTimeout(atualizarBotaoRecuperacao, 600); // considera preenchimento automático do navegador

  const recoveryMessage = (message, success = false) => {
    recoveryFeedback.textContent = message;
    recoveryFeedback.classList.toggle('success', success);
  };
  const setRecoveryStep = step => {
    recoveryEmailForm.hidden = step !== 'email';
    recoveryCodeForm.hidden = step !== 'code';
    recoveryPasswordForm.hidden = step !== 'password';
    recoveryTitle.textContent = step === 'password' ? 'Criar nova senha' : step === 'code' ? 'Confirmar seu e-mail' : 'Recuperar minha conta';
    recoveryDescription.textContent = step === 'password'
      ? 'Código confirmado. Agora escolha uma nova senha para sua conta.'
      : step === 'code'
        ? 'Enviamos um código de seis dígitos para o e-mail informado. Confira também a pasta de spam.'
        : 'Informe o e-mail cadastrado para receber um código de confirmação.';
    recoveryMessage('');
  };

  document.getElementById('login-recovery-hint-link')?.addEventListener('click', event => {
    event.preventDefault();
    recoveryOpen?.click();
  });

  recoveryOpen?.addEventListener('click', event => {
    event.preventDefault();
    form.hidden = true;
    document.querySelector('.auth-switch')?.setAttribute('hidden', '');
    recoveryOpen.hidden = true;
    recoveryPanel.hidden = false;
    setRecoveryStep('email');
    recoveryEmail.focus();
  });
  recoveryBack?.addEventListener('click', () => {
    recoveryPanel.hidden = true;
    form.hidden = false;
    document.querySelector('.auth-switch')?.removeAttribute('hidden');
    recoveryOpen.hidden = false;
    recoveryResetToken = '';
    recoveryCodeDigits.forEach(input => { input.value = ''; });
    syncRecoveryCode();
    setRecoveryStep('email');
    feedback.textContent = '';
  });

  recoveryEmailForm?.addEventListener('submit', async event => {
    event.preventDefault();
    recoveryMessage('');
    if (!recoveryEmailForm.reportValidity()) return;
    atualizarBotaoRecuperacao();
    if (recoverySendButton?.disabled) return;
    const button = recoverySendButton;
    button.disabled = true;
    button.textContent = 'Enviando...';
    recoveryAddress = recoveryEmail.value.trim().toLowerCase();
    try {
      const result = await Conecta.api('/api/recuperar-senha/solicitar', {
        method: 'POST', body: JSON.stringify({ email: recoveryAddress })
      });
      recoveryMessage(result.mensagem || 'Se existir uma conta com esse e-mail, enviaremos um código.', true);
      setRecoveryStep('code');
      recoveryCodeDigits[0]?.focus();
    } catch (error) {
      recoveryMessage(error.message);
    } finally {
      button.textContent = 'Enviar código';
      atualizarBotaoRecuperacao();
    }
  });

  recoveryCodeForm?.addEventListener('submit', async event => {
    event.preventDefault();
    recoveryMessage('');
    syncRecoveryCode();
    if (recoveryCode.value.length !== 6 || !/^\\d{6}$/.test(recoveryCode.value)) {
      recoveryMessage('Digite os seis números do código recebido.');
      recoveryCodeDigits.find(input => !input.value)?.focus();
      return;
    }
    const button = recoveryCodeForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Confirmando...';
    try {
      const result = await Conecta.api('/api/recuperar-senha/confirmar-codigo', {
        method: 'POST', body: JSON.stringify({ email: recoveryAddress, codigo: recoveryCode.value.replace(/\s/g, '') })
      });
      recoveryResetToken = result.resetToken;
      setRecoveryStep('password');
      document.getElementById('recovery-new-password').focus();
    } catch (error) {
      recoveryMessage(error.message);
      recoveryCodeDigits[0]?.focus();
    } finally {
      button.disabled = false;
      button.textContent = 'Confirmar código';
    }
  });

  recoveryPasswordForm?.addEventListener('submit', async event => {
    event.preventDefault();
    recoveryMessage('');
    if (!recoveryPasswordForm.reportValidity()) return;
    const newPassword = document.getElementById('recovery-new-password').value;
    const confirmPassword = document.getElementById('recovery-confirm-password').value;
    if (newPassword !== confirmPassword) {
      recoveryMessage('As senhas não coincidem.');
      document.getElementById('recovery-confirm-password').focus();
      return;
    }
    const button = recoveryPasswordForm.querySelector('button[type="submit"]');
    button.disabled = true;
    button.textContent = 'Salvando...';
    try {
      const result = await Conecta.api('/api/recuperar-senha/redefinir', {
        method: 'POST', body: JSON.stringify({ resetToken: recoveryResetToken, novaSenha: newPassword })
      });
      recoveryMessage(result.mensagem || 'Senha alterada. Entre com sua nova senha.', true);
      recoveryPasswordForm.hidden = true;
      recoveryBack.textContent = 'Voltar para entrar';
      recoveryBack.focus();
      recoveryResetToken = '';
    } catch (error) {
      recoveryMessage(error.message);
    } finally {
      button.disabled = false;
      button.textContent = 'Salvar nova senha';
    }
  });
});
