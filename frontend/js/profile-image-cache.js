(() => {
  const prefix = 'conecta-profile-image-cache-v1:';
  const read = key => { try { return JSON.parse(localStorage.getItem(prefix + key) || 'null'); } catch { return null; } };
  const toDataUrl = async url => {
    if (!url || String(url).startsWith('data:')) return url || null;
    try {
      const response = await fetch(url, { mode: 'cors', credentials: 'same-origin', cache: 'force-cache' });
      if (!response.ok) return url;
      const blob = await response.blob();
      if (!blob.type.startsWith('image/') || blob.size > 1500000) return url;
      return await new Promise(resolve => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || url));
        reader.onerror = () => resolve(url);
        reader.readAsDataURL(blob);
      });
    } catch { return url; }
  };
  const write = (key, profile) => {
    if (!profile || typeof profile !== 'object') return;
    const images = { foto_perfil: profile.foto_perfil || null, banner_perfil: profile.banner_perfil || null, nome: profile.nome || profile.nome_empresa || profile.nome_fantasia || '', titulo_profissional: profile.titulo_profissional || profile.empresa_setor || '', cidade: profile.cidade || '', id: profile.id || null, updatedAt: Date.now() };
    try { localStorage.setItem(prefix + key, JSON.stringify(images)); } catch {}
    Promise.all([toDataUrl(images.foto_perfil), toDataUrl(images.banner_perfil)]).then(([photo, banner]) => {
      images.foto_perfil = photo;
      images.banner_perfil = banner;
      images.updatedAt = Date.now();
      try { localStorage.setItem(prefix + key, JSON.stringify(images)); } catch {}
    });
  };
  const paintPrivate = (type, profile) => {
    if (!profile) return;
    if (type === 'candidato') {
      const image = document.getElementById('candidate-profile-avatar');
      const initials = document.getElementById('candidate-profile-initials');
      const cover = document.getElementById('candidate-cover');
      if (image && (profile.foto_cache || profile.foto_perfil)) { image.src = profile.foto_cache || profile.foto_perfil; image.hidden = false; if (initials) initials.hidden = true; }
      if (cover && (profile.banner_cache || profile.banner_perfil)) { cover.style.backgroundImage = 'url("' + (profile.banner_cache || profile.banner_perfil) + '")'; cover.classList.add('has-image'); }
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
    const photoUrl = profile.foto_cache || profile.foto_perfil;
    const bannerUrl = profile.banner_cache || profile.banner_perfil;
    const photo = photoUrl ? '<img class="company-public-logo" src="' + safe(photoUrl) + '" alt="" fetchpriority="high" decoding="async">' : '';
    const banner = bannerUrl ? '<img class="company-public-cover-image" src="' + safe(bannerUrl) + '" alt="" aria-hidden="true" fetchpriority="high" decoding="async">' : '';
    root.className = 'company-public-layout';
    root.innerHTML = '<section class="company-public-hero"><div class="company-public-cover">' + banner + '</div><div class="company-public-identity">' + photo + '<div class="company-public-heading"><h1>' + name + '</h1><p class="company-public-tagline">' + safe(profile.titulo_profissional || profile.empresa_setor || '') + '</p><p class="company-public-meta">' + safe(profile.cidade || '') + '</p></div></div></section>';
    root.setAttribute('data-profile-cache-painted', 'true');
    root.removeAttribute('aria-busy');
  };
  window.ConectaProfileImageCache = { read, write, paintPrivate, paintPublic };
})();