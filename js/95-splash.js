/* Splash screen: lightweight CSS animation, no GIF download or network dependency. */
(()=>{
 const splash=document.getElementById('startupSplash'); if(!splash)return;
 const started=Date.now(); let finished=false;
 const close=()=>{if(finished)return;finished=true;const wait=Math.max(0,3600-(Date.now()-started));setTimeout(()=>{splash.classList.add('done');setTimeout(()=>splash.remove(),650)},wait)};
 if(document.readyState==='complete')close();else window.addEventListener('load',close,{once:true});
 setTimeout(close,5500);
})();
