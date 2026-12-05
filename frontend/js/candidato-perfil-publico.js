(() => {
  const container = document.getElementById('public-candidate-content');
  if (!container) return;
  const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  if (!id || !/^\d+$/.test(id)) { container.removeAttribute('aria-busy'); container.textContent = 'Perfil não encontrado.'; return; }

  Promise.all([
    Conecta.api('/api/candidatos/' + encodeURIComponent(id) + '/publico'),
    Conecta.api('/api/me').catch(() => ({ usuario: null }))
  ]).then(([{perfil:p}, sessionData]) => {
    const currentUser = sessionData.usuario || null;
    const name = escapeHTML(p.nome);
    const photo = p.foto_perfil ? '<img src="' + escapeHTML(p.foto_perfil) + '" alt="Foto de ' + name + '">' : '<span>' + escapeHTML(p.nome.trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase()) + '</span>';
    const sections = [
      ['Sobre mim',p.resumo_profissional],
      ['Objetivos profissionais',p.objetivo_profissional],
      ['Experiência profissional',p.experiencias],
      ['Formação e cursos',p.formacao],
      ['Competências',p.competencias]
    ].filter(([,value])=>String(value || '').trim());
    const academicItems = Array.isArray(p.formacoes_academicas) ? p.formacoes_academicas : [];
    const monthNames = ['','jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
    const academicHtml = academicItems.length
      ? '<section class="public-candidate-section"><h2>Formação acadêmica</h2><div class="public-academic-list">' + academicItems.map(item => {
          const start = (item.mes_inicio ? monthNames[Number(item.mes_inicio)] + ' ' : '') + item.ano_inicio;
          const finish = item.em_andamento ? 'o momento' : ((item.mes_fim ? monthNames[Number(item.mes_fim)] + ' ' : '') + (item.ano_fim || ''));
          const course = [item.diploma || item.curso,item.area_estudo].filter(Boolean).join(' · ');
          const details = [item.descricao,item.atividades,item.nota].filter(Boolean);
          const skills = Array.isArray(item.competencias) ? item.competencias : [];
          return '<article class="public-academic-item"><h3>' + escapeHTML(item.instituicao) + '</h3>' +
            (course ? '<p class="public-academic-course">' + escapeHTML(course) + '</p>' : '') +
            '<span class="public-academic-period">' + escapeHTML(start + (finish ? ' – ' + finish : '')) + '</span>' +
            details.map(value => '<p>' + escapeHTML(value) + '</p>').join('') +
            (skills.length ? '<p class="public-academic-skills">' + skills.map(escapeHTML).join(' · ') + '</p>' : '') +
            '</article>';
        }).join('') + '</div></section>' : '';
    container.className = 'public-candidate-profile';
    container.removeAttribute('aria-busy');
    container.innerHTML = '<section class="public-candidate-hero"><div class="public-candidate-avatar">' + photo + '</div><div class="public-candidate-heading"><span class="eyebrow">PERFIL PROFISSIONAL</span><h1>' + name + '</h1><p>' + escapeHTML(p.titulo_profissional || 'Profissional') + '</p><small>' + escapeHTML(p.cidade || 'Localização não informada') + '</small><div class="public-candidate-social"><button class="public-candidate-follow' + (p.seguindo ? ' is-following' : '') + '" type="button" data-follow-candidate aria-pressed="' + String(Boolean(p.seguindo)) + '"> ' + (p.seguindo ? 'Seguindo' : 'Seguir') + '</button><span class="public-candidate-followers" aria-live="polite"><strong data-followers-count>' + Number(p.total_seguidores || 0).toLocaleString('pt-BR') + '</strong> seguidores</span></div></div></section>' +
      (p.tipo_oportunidade || p.modalidade_preferida ? '<div class="public-candidate-tags">' + [p.tipo_oportunidade,p.modalidade_preferida].filter(Boolean).map(x=>'<span>' + escapeHTML(x) + '</span>').join('') + '</div>' : '') +
      sections.map(([title,value])=>'<section class="public-candidate-section"><h2>' + title + '</h2><p>' + escapeHTML(value).replace(/\n/g,'<br>') + '</p></section>').join('') +
      academicHtml +
      (p.curriculo_url ? '<p class="public-candidate-cv"><a class="button button-outline" href="' + escapeHTML(p.curriculo_url) + '" target="_blank" rel="noopener noreferrer">Visualizar currículo</a></p>' : '');

    const followButton = container.querySelector('[data-follow-candidate]');
    if (followButton && currentUser && String(currentUser.id) === String(id)) followButton.remove();
    if (followButton) {
      followButton.addEventListener('click', async () => {
        if (!currentUser) { window.location.href = '/pages/login.html'; return; }
        if (followButton.disabled) return;
        followButton.disabled = true;
        try {
          const following = followButton.getAttribute('aria-pressed') === 'true';
          const result = await Conecta.api('/api/perfis/' + encodeURIComponent(id) + '/seguir', { method: following ? 'DELETE' : 'POST' });
          p.seguindo = result.seguindo;
          p.total_seguidores = result.total_seguidores;
          followButton.textContent = result.seguindo ? 'Seguindo' : 'Seguir';
          followButton.classList.toggle('is-following', result.seguindo);
          followButton.setAttribute('aria-pressed', String(result.seguindo));
          const count = container.querySelector('[data-followers-count]');
          if (count) count.textContent = Number(result.total_seguidores).toLocaleString('pt-BR');
        } catch (error) { Conecta.toast(error.message); }
        finally { followButton.disabled = false; }
      });
    }
  }).catch(error => { container.removeAttribute('aria-busy'); container.className='empty-state'; container.textContent=error.message; });
})();