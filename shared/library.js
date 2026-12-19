(() => {
 'use strict';
 const q=document.getElementById('libraryQuery'), select=document.getElementById('librarySystem');
 const results=document.getElementById('libraryResults'), status=document.getElementById('libraryStatus'), empty=document.getElementById('libraryEmpty');
 const names={heartsoul:'HeartSoul',shinigamis:'Shinigamis & Hollows',murim:'Murim Login'};
 const normalize=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 let items=[];
 const params=new URLSearchParams(location.search);
 q.value=(params.get('q')||'').slice(0,200);select.value=names[params.get('system')]?params.get('system'):'all';
 function render(){
  const terms=normalize(q.value.trim()).split(/\s+/).filter(Boolean);
  const matches=items.filter(item=>(select.value==='all'||item.system===select.value)&&terms.every(t=>item.haystack.includes(t)));
  results.replaceChildren();
  const fragment=document.createDocumentFragment();
  for(const item of matches){
   const li=document.createElement('li');li.className='library-result';li.dataset.system=item.system;const a=document.createElement('a');a.href=item.url;
   for(const [tag,text] of [['small',names[item.system]],['h2',item.title],['p',item.excerpt],['span','Abrir no livro →']]){const el=document.createElement(tag);el.textContent=text;a.append(el);}
   li.append(a);fragment.append(li);
  }
  results.append(fragment);status.textContent=matches.length+' assunto'+(matches.length===1?' encontrado':'s encontrados');empty.hidden=matches.length>0;
 }
 function update(){const p=new URLSearchParams();if(q.value.trim())p.set('q',q.value.trim());if(select.value!=='all')p.set('system',select.value);history.replaceState(null,'',location.pathname+(p.size?'?'+p:''));render();}
 document.getElementById('libraryForm').addEventListener('submit',e=>{e.preventDefault();update();});
 q.addEventListener('input',update);select.addEventListener('change',update);
 fetch('shared/library-index.json').then(r=>{if(!r.ok)throw Error('load');return r.json();}).then(data=>{items=data.map(item=>({...item,haystack:normalize(item.title+' '+item.text)}));render();}).catch(()=>{status.textContent='Não foi possível carregar a pesquisa. Recarregue a página ou use o menu de universos para abrir os livros.';});
})();
