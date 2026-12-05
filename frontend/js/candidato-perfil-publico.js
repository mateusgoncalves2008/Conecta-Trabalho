(() => {
  const root = document.getElementById('public-candidate-content');
  if (!root) return;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const params = new URLSearchParams(location.search);
  const id = params.get('id');
  const initials = value => String(value || 'CT').trim().split(/\s+/).slice(0,2).map(x=>x[0]||'').join('').toUpperCase();
  const empty = (title, message) => '<div class="company-public-empty-state"><span class="company-public-empty-symbol">—</span><h3>'+esc(title)+'</h3><p>'+esc(message)+'</p></div>';
  const monthNames = ['','jan','fev','mar','abr','mai','jun','jul','ago','set','out','nov','dez'];
  if (!id || !/^\d+$/.test(id)) { root.removeAttribute('aria-busy'); root.textContent='Perfil não encontrado.'; return; }

  Promise.all([
    Conecta.api('/api/candidatos/' + encodeURIComponent(id) + '/publico'),
    Conecta.api('/api/me').catch(() => ({ usuario: null }))
  ]).then(([{perfil:p}, sessionData]) => {
    const currentUser = sessionData.usuario || null;
    const name = p.nome || 'Profissional';
    const photo = p.foto_perfil
      ? '<img class="company-public-logo" src="'+esc(p.foto_perfil)+'" alt="Foto de '+esc(name)+'">'
      : '<div class="company-public-logo company-public-logo-fallback">'+esc(initials(name))+'</div>';
    const banner = p.banner_perfil ? '<img class="company-public-cover-image" src="'+esc(p.banner_perfil)+'" alt="" aria-hidden="true">' : '';
    const academic = Array.isArray(p.formacoes_academicas) ? p.formacoes_academicas : [];
    const skillList = Array.isArray(p.competencias) ? p.competencias : String(p.competencias||'').split(/[;,\n]/).map(x=>x.trim()).filter(Boolean);
    const formatPeriod = item => {
      const start=(item.mes_inicio?monthNames[Number(item.mes_inicio)]+' ':'')+(item.ano_inicio||'');
      const end=item.em_andamento?'o momento':((item.mes_fim?monthNames[Number(item.mes_fim)]+' ':'')+(item.ano_fim||''));
      return [start,end].filter(Boolean).join(' – ');
    };
    const about = p.resumo_profissional || 'Este profissional ainda não adicionou uma apresentação.';
    const objective = p.objetivo_profissional || 'Este profissional ainda não informou seus objetivos profissionais.';
    const experience = p.experiencias || 'Nenhuma experiência profissional informada.';
    const academicHtml = academic.length ? academic.map(item =>
      '<article class="company-public-job"><span class="company-public-job-mark"><i class="fa-solid fa-graduation-cap"></i></span><span class="company-public-job-copy"><strong>'+esc(item.instituicao||'Instituição de ensino')+'</strong><span>'+esc([item.diploma||item.curso,item.area_estudo].filter(Boolean).join(' · '))+'</span><small>'+esc(formatPeriod(item))+'</small>' +
      (item.descricao?'<small>'+esc(item.descricao)+'</small>':'')+(item.atividades?'<small>'+esc(item.atividades)+'</small>':'')+'</span></article>'
    ).join('') : empty('Formação acadêmica não informada','Este profissional ainda não adicionou formações acadêmicas.');
    const info = [
      p.titulo_profissional ? ['Área profissional',p.titulo_profissional] : null,
      p.cidade ? ['Localização',p.cidade] : null,
      p.tipo_oportunidade ? ['Tipo de oportunidade',p.tipo_oportunidade] : null,
      p.modalidade_preferida ? ['Modalidade',p.modalidade_preferida] : null
    ].filter(Boolean);
    root.className='company-public-layout';
    root.removeAttribute('aria-busy');
    root.innerHTML =
      '<section class="company-public-hero" aria-labelledby="candidate-public-name">'+
        '<div class="company-public-cover">'+banner+'</div>'+
        '<div class="company-public-identity">'+photo+
          '<div class="company-public-heading"><h1 id="candidate-public-name">'+esc(name)+'</h1>'+
          '<p class="company-public-tagline">'+esc(p.titulo_profissional||'Profissional')+'</p>'+
          '<p class="company-public-meta">'+esc(p.cidade||'Localização não informada')+'</p>'+
          '<div class="company-public-actions"><button class="company-public-secondary-action" type="button" data-follow-candidate aria-pressed="'+String(Boolean(p.seguindo))+'">'+(p.seguindo?'Seguindo':'Seguir')+'</button>'+
          '<span class="company-public-followers"><strong data-followers-count>'+Number(p.total_seguidores||0).toLocaleString('pt-BR')+'</strong> seguidores</span></div></div></div>'+
        '<nav class="company-public-nav" aria-label="Navegação do perfil profissional">'+
          '<button type="button" data-candidate-tab="inicio" aria-current="page">Início</button>'+
          '<button type="button" data-candidate-tab="sobre">Sobre</button>'+
          '<button type="button" data-candidate-tab="publicacoes">Publicações</button>'+
          '<button type="button" data-candidate-tab="formacao">Formação</button>'+
          '<button type="button" data-candidate-tab="competencias">Competências</button>'+
        '</nav></section><div class="company-public-tab-content" id="candidate-public-tab-content" aria-live="polite"></div>';

    const content=root.querySelector('#candidate-public-tab-content');
    const tabs=[...root.querySelectorAll('[data-candidate-tab]')];
    const details='<section class="company-public-panel"><span class="company-public-section-kicker">PERFIL PROFISSIONAL</span><h2>Informações profissionais</h2>'+
      (info.length?'<dl class="company-public-info">'+info.map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>':'<p class="company-public-empty">Informações profissionais não adicionadas.</p>')+
      (p.curriculo_url?'<a class="company-public-website" href="'+esc(p.curriculo_url)+'" target="_blank" rel="noopener noreferrer">Visualizar currículo <span>↗</span></a>':'')+'</section>';
    const panel=(k,title,value)=>'<section class="company-public-panel"><span class="company-public-section-kicker">'+k+'</span><h2>'+title+'</h2><p class="company-public-description">'+esc(value).replace(/\n/g,'<br>')+'</p></section>';
    const render=tab=>{
      tabs.forEach(button=>{if(button.dataset.candidateTab===tab)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');});
      if(tab==='sobre') content.innerHTML='<div class="company-public-section-grid"><div class="company-public-about-column">'+panel('APRESENTAÇÃO','Sobre mim',about)+panel('TRAJETÓRIA','Experiência profissional',experience)+panel('OBJETIVOS','Objetivos profissionais',objective)+'</div>'+details+'</div>';
      else if(tab==='formacao') content.innerHTML='<section class="company-public-panel"><span class="company-public-section-kicker">TRAJETÓRIA ACADÊMICA</span><h2>Formação acadêmica</h2>'+academicHtml+(p.formacao?panel('FORMAÇÃO COMPLEMENTAR','Cursos e qualificações',p.formacao):'')+'</section>';
      else if(tab==='competencias') content.innerHTML='<section class="company-public-panel"><span class="company-public-section-kicker">HABILIDADES</span><h2>Competências</h2>'+(skillList.length?'<div class="candidate-public-skills">'+skillList.map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>':empty('Nenhuma competência informada','Este profissional ainda não adicionou competências.'))+'</section>';
      else if(tab==='publicacoes') content.innerHTML='<section class="company-public-panel"><span class="company-public-section-kicker">ATUALIZAÇÕES</span><h2>Publicações</h2>'+empty('Publicações do profissional','As publicações deste perfil serão exibidas aqui quando estiverem disponíveis.')+'</section>';
      else content.innerHTML='<div class="company-public-home-grid"><div class="company-public-home-main">'+panel('VISÃO GERAL','Sobre mim',about)+'<section class="company-public-panel"><div class="company-public-jobs-heading"><div><span class="company-public-section-kicker">TRAJETÓRIA</span><h2>Formação acadêmica</h2></div><button class="company-public-text-action" type="button" data-open-tab="formacao">Ver formação →</button></div>'+(academic.length?academicHtml:empty('Formação acadêmica não informada','Este profissional ainda não adicionou formações acadêmicas.'))+'</section>'+panel('OBJETIVOS','Objetivos profissionais',objective)+'</div><aside class="company-public-home-side">'+details+'<section class="company-public-panel"><span class="company-public-section-kicker">HABILIDADES</span><h2>Competências</h2>'+(skillList.length?'<div class="candidate-public-skills">'+skillList.slice(0,8).map(s=>'<span>'+esc(s)+'</span>').join('')+'</div>':empty('Sem competências','Nenhuma competência informada.'))+'</section></aside></div>';
    };
    render('inicio');
    tabs.forEach(button=>button.addEventListener('click',()=>render(button.dataset.candidateTab)));
    content.addEventListener('click',event=>{const trigger=event.target.closest('[data-open-tab]');if(trigger)render(trigger.dataset.openTab);});
    const follow=root.querySelector('[data-follow-candidate]');
    if(follow && currentUser && String(currentUser.id)===String(id)) follow.remove();
    else if(follow) follow.addEventListener('click',async()=>{
      if(!currentUser){location.href='/pages/login.html';return;}
      if(follow.disabled)return;
      follow.disabled=true;
      try{
        const following=follow.getAttribute('aria-pressed')==='true';
        const result=await Conecta.api('/api/perfis/'+encodeURIComponent(id)+'/seguir',{method:following?'DELETE':'POST'});
        p.seguindo=result.seguindo;p.total_seguidores=result.total_seguidores;
        follow.textContent=result.seguindo?'Seguindo':'Seguir';
        follow.classList.toggle('is-following',result.seguindo);
        follow.setAttribute('aria-pressed',String(result.seguindo));
        const count=root.querySelector('[data-followers-count]');if(count)count.textContent=Number(result.total_seguidores).toLocaleString('pt-BR');
      }catch(error){Conecta.toast(error.message);}
      finally{follow.disabled=false;}
    });
  }).catch(error=>{root.removeAttribute('aria-busy');root.className='empty-state';root.textContent=error.message||'Não foi possível carregar este perfil.';});
})();