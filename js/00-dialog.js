/* v22: promise-based confirm dialog (replaces native confirm: no site title, Persian buttons) */
var dlg=(function(){var bg,tx,ok,no,res=null;
function build(){bg=document.createElement('div');bg.id='dlgBg';bg.dir='rtl';bg.innerHTML='<div id="dlgBx" role="alertdialog" aria-modal="true"><div id="dlgTx"></div><div id="dlgBt"><button type="button" id="dlgOk">تأیید</button><button type="button" id="dlgNo">انصراف</button></div></div>';document.body.appendChild(bg);tx=bg.querySelector('#dlgTx');ok=bg.querySelector('#dlgOk');no=bg.querySelector('#dlgNo');
ok.onclick=function(){done(true)};no.onclick=function(){done(false)};bg.onclick=function(e){if(e.target===bg)done(false)};
document.addEventListener('keydown',function(e){if(bg.classList.contains('show')){if(e.key==='Escape')done(false);else if(e.key==='Enter')done(true)}})}
function done(v){bg.classList.remove('show');var r=res;res=null;if(r)r(v)}
return function(msg){if(!bg)build();if(res)done(false);
tx.textContent=String(msg);ok.className=/حذف|پاک|جایگزین/.test(msg)?'danger':'';ok.id='dlgOk';
bg.classList.add('show');setTimeout(function(){no.focus()},30);
return new Promise(function(r){res=r})}})();
