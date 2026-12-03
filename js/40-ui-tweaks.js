/* ---------- یکدست‌سازی ردیف دکمه‌ها (کلاس‌گذاری خودکار ردیف‌های دارای دکمه؛ برای ردیف‌های ساخته‌شده در زمان اجرا هم کار می‌کند) ---------- */
(function(){
 const isB=e=>e.matches&&e.matches('button.btn,label.btn,button.icb');
 const hiddenEl=e=>e.hidden||e.type==='file'||e.type==='hidden'||(e.style&&e.style.display==='none');
 function tidyRow(r){
  const kids=[...r.children].filter(k=>!hiddenEl(k)),btns=kids.filter(isB);
  r.classList.remove('n1','n2','n3','n4','n5','n6','n7');
  if(!btns.length){r.classList.remove('brow','bmix');return}
  const others=kids.filter(k=>!isB(k));
  r.classList.add('brow');r.classList.toggle('bmix',others.length>0);
  if(!others.length){
   const n=Math.min(btns.length,7);r.classList.add('n'+n);
   btns.forEach((b,i)=>{b.style.gridColumn=n===5?'span '+(i<3?2:3):''})}}
 let t=0;const OPT={childList:true,subtree:true,attributes:true,attributeFilter:['hidden','style']};
 const mo=new MutationObserver(()=>{if(!t)t=requestAnimationFrame(run)});
 function run(){t=0;mo.disconnect();try{document.querySelectorAll('.sheet .row').forEach(tidyRow)}finally{mo.observe(document.body,OPT)}}
 run()})();
