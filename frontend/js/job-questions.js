(() => {
  const TYPES=[['short_text','Resposta curta'],['paragraph','Parágrafo'],['multiple_choice','Múltipla escolha'],['checkboxes','Caixas de seleção'],['dropdown','Lista suspensa'],['file_upload','Upload de arquivo'],['linear_scale','Escala linear'],['rating','Classificação'],['multiple_choice_grid','Grade de múltipla escolha'],['checkbox_grid','Grade de caixa de seleção'],['date','Data'],['time','Horário']];
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const uid=()=> 'q'+Math.random().toString(36).slice(2,10);
  let builder,add,counter,hidden;
  const normalize=q=>({id:q.id||uid(),title:q.title||'',type:TYPES.some(t=>t[0]===q.type)?q.type:'short_text',required:q.required!==false,options:Array.isArray(q.options)?q.options:['Opção 1'],rows:Array.isArray(q.rows)?q.rows:['Linha 1'],columns:Array.isArray(q.columns)?q.columns:['Coluna 1','Coluna 2'],scaleMin:Number.isFinite(Number(q.scaleMin))?Number(q.scaleMin):1,scaleMax:Number.isFinite(Number(q.scaleMax))?Number(q.scaleMax):5,scaleMinLabel:q.scaleMinLabel||'',scaleMaxLabel:q.scaleMaxLabel||''});
  function optionMarkup(q){return (q.options||[]).map((v,i)=>'<div class="job-question-option"><span class="job-question-option-marker '+(q.type==='checkboxes'?'checkbox':'')+'"></span><input class="job-question-option-input" data-option="'+i+'" maxlength="100" value="'+esc(v)+'" aria-label="Opção '+(i+1)+'"><button type="button" class="job-question-remove-option" data-remove-option="'+i+'" aria-label="Remover opção"><i class="fa-solid fa-xmark"></i></button></div>').join('')+'<button type="button" class="job-question-add-option" data-add-option '+((q.options||[]).length>=20?'disabled':'')+'><i class="fa-solid fa-plus"></i> Adicionar opção</button>';}
  function gridMarkup(q){return ['rows','columns'].map(key=>'<div class="job-question-grid-list"><strong>'+(key==='rows'?'Linhas':'Colunas')+'</strong>'+(q[key]||[]).map((v,i)=>'<div class="job-question-grid-item"><input class="job-question-grid-input" data-grid="'+key+'" data-index="'+i+'" value="'+esc(v)+'" maxlength="80"><button type="button" class="job-question-remove-option" data-remove-grid="'+key+':'+i+'" aria-label="Remover"><i class="fa-solid fa-xmark"></i></button></div>').join('')+'<button type="button" class="job-question-add-option" data-add-grid="'+key+'" '+((q[key]||[]).length>=10?'disabled':'')+'>+ Adicionar '+(key==='rows'?'linha':'coluna')+'</button></div>').join('');}
  function config(q){
    if(['multiple_choice','checkboxes','dropdown'].includes(q.type))return optionMarkup(q);
    if(['multiple_choice_grid','checkbox_grid'].includes(q.type))return '<div class="job-question-grid-editor">'+gridMarkup(q)+'</div>';
    if(q.type==='linear_scale')return '<div class="job-question-scale"><label>Valor inicial<input type="number" class="job-question-scale-input" data-scale="scaleMin" min="0" max="10" value="'+q.scaleMin+'"></label><label>Valor final<input type="number" class="job-question-scale-input" data-scale="scaleMax" min="2" max="10" value="'+q.scaleMax+'"></label><label>Rótulo inicial<input class="job-question-scale-input" data-scale="scaleMinLabel" maxlength="40" value="'+esc(q.scaleMinLabel)+'" placeholder="Opcional"></label><label>Rótulo final<input class="job-question-scale-input" data-scale="scaleMaxLabel" maxlength="40" value="'+esc(q.scaleMaxLabel)+'" placeholder="Opcional"></label></div>';
    const hints={short_text:'O candidato responderá em um campo de texto curto.',paragraph:'O candidato terá um campo para escrever uma resposta mais detalhada.',file_upload:'O candidato poderá anexar um arquivo PDF de até 5 MB. O arquivo ficará disponível somente para a empresa responsável pela vaga.',rating:'O candidato poderá atribuir uma classificação de 1 a 5 estrelas.',date:'O candidato selecionará uma data.',time:'O candidato informará um horário.'};
    return '<div class="job-question-preview">'+(q.type==='file_upload'?'<i class="fa-solid fa-file-pdf"></i> ':'')+esc(hints[q.type]||'')+'</div>';
  }
  function card(q,index){
    const el=document.createElement('article');el.className='job-question-card';el.dataset.questionId=q.id;
    el.innerHTML='<div class="job-question-top"><input class="job-question-title-input" data-title maxlength="180" value="'+esc(q.title)+'" placeholder="Pergunta '+(index+1)+'" aria-label="Texto da pergunta '+(index+1)+'"><label class="job-question-type-wrap"><i class="fa-solid fa-list-check job-question-type-icon" aria-hidden="true"></i><select class="job-question-type" data-type aria-label="Tipo de resposta">'+TYPES.map(t=>'<option value="'+t[0]+'">'+t[1]+'</option>').join('')+'</select></label></div><div class="job-question-config" data-config>'+config(q)+'</div><footer class="job-question-footer"><label class="job-question-required"><input type="checkbox" data-required '+(q.required?'checked':'')+'> Pergunta obrigatória</label><div class="job-question-actions"><button class="job-question-action" type="button" data-duplicate><i class="fa-regular fa-copy"></i> Duplicar</button><button class="job-question-action" type="button" data-delete><i class="fa-regular fa-trash-can"></i> Excluir</button></div></footer>';
    el.querySelector('[data-type]').value=q.type;return el;
  }
  function read(el){
    const q={id:el.dataset.questionId,title:el.querySelector('[data-title]').value.trim(),type:el.querySelector('[data-type]').value,required:el.querySelector('[data-required]').checked};
    const opts=[...el.querySelectorAll('[data-option]')];q.options=opts.map(x=>x.value.trim()).filter(Boolean);
    ['rows','columns'].forEach(k=>{const xs=[...el.querySelectorAll('[data-grid="'+k+'"]')];q[k]=xs.map(x=>x.value.trim()).filter(Boolean);});
    el.querySelectorAll('[data-scale]').forEach(x=>q[x.dataset.scale]=x.type==='number'?Number(x.value):x.value.trim());
    return q;
  }
  function sync(){hidden.value=JSON.stringify([...builder.children].map(read));counter.textContent=builder.children.length+' de 5';add.disabled=builder.children.length>=5;add.innerHTML=add.disabled?'<i class="fa-solid fa-check"></i> Limite de 5 perguntas atingido':'<i class="fa-solid fa-plus"></i> Adicionar pergunta';}
  function redraw(){const qs=[...builder.children].map(read);builder.replaceChildren(...qs.map(card));sync();}
  function append(q){if(builder.children.length>=5)return;const el=card(normalize(q||{}),builder.children.length);builder.appendChild(el);sync();el.querySelector('[data-title]').focus();}
  function init(){
    builder=document.getElementById('job-questions-builder');add=document.getElementById('job-question-add');counter=document.getElementById('job-question-counter');hidden=document.querySelector('#job-form [name="perguntasCandidatura"]');if(!builder||!add||!counter||!hidden)return;
    add.addEventListener('click',()=>append());
    builder.addEventListener('input',e=>{if(e.target.closest('.job-question-card'))sync();});
    builder.addEventListener('change',e=>{const el=e.target.closest('.job-question-card');if(!el)return;if(e.target.matches('[data-type]')){const q=read(el);q.type=e.target.value;if(['multiple_choice','checkboxes','dropdown'].includes(q.type)&&q.options.length<2)q.options=['Opção 1','Opção 2'];if(['multiple_choice_grid','checkbox_grid'].includes(q.type)){if(!q.rows.length)q.rows=['Linha 1'];if(!q.columns.length)q.columns=['Coluna 1','Coluna 2'];}el.querySelector('[data-config]').innerHTML=config(q);}sync();});
    builder.addEventListener('click',e=>{
      const el=e.target.closest('.job-question-card');if(!el)return;const q=read(el);
      if(e.target.closest('[data-delete]')){el.remove();redraw();}
      else if(e.target.closest('[data-duplicate]')){if(builder.children.length<5)append({...q,id:uid(),title:q.title?q.title+' (cópia)':''});}
      else if(e.target.closest('[data-add-option]')){q.options=(q.options||[]);if(q.options.length<20)q.options.push('Opção '+(q.options.length+1));replace(q);}
      else if(e.target.closest('[data-remove-option]')){q.options.splice(Number(e.target.closest('[data-remove-option]').dataset.removeOption),1);replace(q);}
      else if(e.target.closest('[data-add-grid]')){const k=e.target.closest('[data-add-grid]').dataset.addGrid;q[k]=(q[k]||[]);if(q[k].length<10)q[k].push((k==='rows'?'Linha ':'Coluna ')+(q[k].length+1));replace(q);}
      else if(e.target.closest('[data-remove-grid]')){const parts=e.target.closest('[data-remove-grid]').dataset.removeGrid.split(':');q[parts[0]].splice(Number(parts[1]),1);replace(q);}
    });
    function replace(q){const el=builder.querySelector('[data-question-id="'+q.id+'"]');const index=[...builder.children].indexOf(el);el.replaceWith(card(q,index));sync();}
    sync();
  }
  window.ConectaJobQuestions={getQuestions:()=>builder?[...builder.children].map(read):[],reset:()=>{if(builder){builder.replaceChildren();sync();}}};
  document.addEventListener('DOMContentLoaded',init);
})();