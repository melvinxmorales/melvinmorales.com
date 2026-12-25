/* Password pages: the content is encrypted in work/locked/, and opened here in the visitor's browser. */
(function(){
var box=document.getElementById('lock');if(!box)return;
var form=box.querySelector('form'),inp=box.querySelector('input'),btn=form.querySelector('[type=submit]'),err=document.getElementById('lock-err'),show=document.getElementById('lock-show');
var salt=box.dataset.salt,KEY='mm-lock-'+salt.slice(0,8);
var bytes=function(s){return Uint8Array.from(atob(s),function(c){return c.charCodeAt(0)})};
var store={get:function(){try{return sessionStorage.getItem(KEY)}catch(e){return null}},set:function(v){try{v?sessionStorage.setItem(KEY,v):sessionStorage.removeItem(KEY)}catch(e){}}};
async function load(id){var r=await fetch('locked/'+id+'.bin');if(!r.ok)throw new Error('network');return r.arrayBuffer()}
async function open(key,buf){return crypto.subtle.decrypt({name:'AES-GCM',iv:buf.slice(0,12)},key,buf.slice(12))}
async function derive(pw){
  var m=await crypto.subtle.importKey('raw',new TextEncoder().encode(pw),'PBKDF2',false,['deriveBits']);
  return new Uint8Array(await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:bytes(salt),iterations:+box.dataset.n},m,256));
}
async function unlock(raw,focus){
  var key=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt']);
  var buf=await load(box.dataset.id),plain;
  try{plain=await open(key,buf)}catch(e){throw new Error('password')}
  store.set(btoa(String.fromCharCode.apply(null,raw)));
  var t=document.createElement('template');t.innerHTML=new TextDecoder().decode(plain);
  t.content.querySelectorAll('.fade').forEach(function(e){e.classList.add('in')});
  var imgs=[].slice.call(t.content.querySelectorAll('img[data-enc]')),first=t.content.firstElementChild;
  var w=document.getElementById('lock-wrap');if(w)w.remove();
  box.replaceWith(t.content);
  var paint=async function(i){try{i.src=URL.createObjectURL(new Blob([await open(key,await load(i.dataset.enc))],{type:i.dataset.type}))}catch(e){}};
  var o=new IntersectionObserver(function(es){es.forEach(function(e){if(e.isIntersecting){o.unobserve(e.target);paint(e.target)}})},{rootMargin:'1200px 0px'});
  imgs.forEach(function(i){o.observe(i)});
  if(focus){first.tabIndex=-1;first.style.outline='none';first.focus({preventScroll:true});first.scrollIntoView({block:'start'})}
}
function fail(m){err.textContent=m;inp.setAttribute('aria-invalid','true');inp.focus()}
form.addEventListener('submit',async function(e){
  e.preventDefault();if(btn.getAttribute('aria-disabled')==='true')return;
  var pw=inp.value.trim().toLowerCase().replace(/[\s_-]+/g,'-');err.textContent='';inp.removeAttribute('aria-invalid');
  if(!pw)return fail('Type the password first.');
  btn.setAttribute('aria-disabled','true');btn.textContent='Opening';
  try{await unlock(await derive(pw),true)}
  catch(x){fail(x.message==='password'?'That password didn\u2019t work. Check it and try again.':'The page couldn\u2019t load. Check your connection and try again.');btn.removeAttribute('aria-disabled');btn.textContent='Open project'}
});
show.addEventListener('click',function(){var on=inp.type==='password';inp.type=on?'text':'password';show.textContent=on?'Hide':'Show';show.setAttribute('aria-label',on?'Hide password':'Show password')});
var saved=store.get();if(saved)unlock(bytes(saved),false).catch(function(x){if(x.message==='password')store.set(null)});
})();
