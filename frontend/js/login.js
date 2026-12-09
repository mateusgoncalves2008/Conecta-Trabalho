document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  if (!form) return;
  const feedback = document.getElementById('form-feedback');
  const twoFactorField = document.getElementById('login-two-factor-field');
  const twoFactorInput = document.getElementById('login-two-factor');
  let awaitingTwoFactor = false;
  form.addEventListener('submit', async event => {
    event.preventDefault();
    feedback.textContent = '';
    feedback.classList.remove('success');
    if (!form.reportValidity()) return;
    const button = form.querySelector('button[type="submit"]');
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
        twoFactorInput.required = true;
        twoFactorInput.focus();
        feedback.textContent = 'Digite o código de 6 números do seu aplicativo autenticador.';
        button.textContent = 'Verificar código';
        return;
      }
      feedback.textContent = result.alertaSeguranca ? 'Novo dispositivo identificado. Confira o histórico de segurança nas configurações. Redirecionando...' : (result.contaReativada ? 'Sua conta foi reativada. Redirecionando...' : 'Login realizado. Redirecionando...');
      feedback.classList.add('success');
      Conecta.redirectByUser(result.usuario);
    } catch (error) {
      feedback.textContent = error.message;
      if (awaitingTwoFactor) twoFactorInput.select();
    } finally {
      button.disabled = false;
      if (!awaitingTwoFactor) button.textContent = 'Entrar';
      else if (button.textContent !== 'Verificar código') button.textContent = 'Verificar código';
    }
  });
});
