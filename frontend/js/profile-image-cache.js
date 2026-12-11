(() => {
  const prefix = 'conecta-profile-image-cache-v1:';
  const read = key => { try { return JSON.parse(localStorage.getItem(prefix + key) || 'null'); } catch { return null; } };
  const write = (key, profile) => {
    if (!profile || typeof profile !== 'object') return;
    const images = { foto_perfil: profile.foto_perfil || null, banner_perfil: profile.banner_perfil || null, nome: profile.nome || profile.nome_empresa || profile.nome_fantasia || '', titulo_profissional: profile.titulo_profissional || profile.empresa_setor || '', cidade: profile.cidade || '', id: profile.id || null, updatedAt: Date.now() };
    try { localStorage.setItem(prefix + key, JSON.stringify(images)); } catch {}
  };
  const paintPrivate = (type, profile) => {
    if (!profile) return;
    if (type === 'candidato') {
      const image = document.getElementById('candidate-profile-avatar');
      const initials = document.getElementById('candidate-profile-initials');
      const cover = document.getElementById('candidate-cover');
      if (image && profile.foto_perfil) { image.src = profile.foto_perfil; image.hidden = false; if (initials) initials.hidden = true; }
      if (cover && profile.banner_perfil) { cover.style.backgroundImage = 'url("' + profile.banner_perfil + '")'; cover.classList.add('has-image'); }
    } else {
      const image = document.getElementById('company-logo-preview');
      const initials = document.getElementById('company-logo-initials');
      const cover = document.getElementById('company-cover');
      if (image && profile.foto_perfil) { image.src = profile.foto_perfil; image.hidden = false; if (initials) initials.hidden = true; }
      if (cover && profile.banner_perfil) { cover.style.backgroundImage = 'url("' + profile.banner_perfil + '")'; cover.classList.add('has-image'); }
    }
  };
  const paintPublic = (type, profile, root) => {
    if (!profile || !root) return;
    const safe = value => String(value || '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
    const name = safe(profile.nome || profile.nome_empresa || profile.nome_fantasia || (type === 'empresa' ? 'Empresa' : 'Profissional'));
    const photo = profile.foto_perfil ? '<img class="company-public-logo" src="' + safe(profile.foto_perfil) + '" alt="" fetchpriority="high" decoding="async">' : '';
    const banner = profile.banner_perfil ? '<img class="company-public-cover-image" src="' + safe(profile.banner_perfil) + '" alt="" aria-hidden="true" fetchpriority="high" decoding="async">' : '';
    root.className = 'company-public-layout';
    root.innerHTML = '<section class="company-public-hero"><div class="company-public-cover">' + banner + '</div><div class="company-public-identity">' + photo + '<div class="company-public-heading"><h1>' + name + '</h1><p class="company-public-tagline">' + safe(profile.titulo_profissional || profile.empresa_setor || '') + '</p><p class="company-public-meta">' + safe(profile.cidade || '') + '</p></div></div></section>';
    root.setAttribute('data-profile-cache-painted', 'true');
  };
  window.ConectaProfileImageCache = { read, write, paintPrivate, paintPublic };
})();