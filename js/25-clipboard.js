/* ---------- Long-press coordinate pin ---------- */
map.on('contextmenu',e=>{const u=UTM.fwd(e.latlng.lat,e.latlng.lng);
 L.popup().setLatLng(e.latlng).setContent(`<div style="direction:ltr">${e.latlng.lat.toFixed(6)}, ${e.latlng.lng.toFixed(6)}<br>UTM 39N: ${u.E.toFixed(0)} / ${u.N.toFixed(0)}</div>`).openOn(map)});

/* ---------- Clipboard + tap-to-copy coordinates ---------- */
async function copyText(t){
 try{await navigator.clipboard.writeText(t);return true}
 catch(e){try{const a=document.createElement('textarea');a.value=t;a.style.cssText='position:fixed;top:-100px;opacity:0';document.body.appendChild(a);a.select();const ok=document.execCommand('copy');a.remove();return ok}catch(_){return false}}}
function cpText(lat,lon){
 const a=lat.toFixed(6),b=lon.toFixed(6),f=$('cpFmt').value;
 return f==='xy'?`${b}, ${a}`:f==='url'?`https://www.google.com/maps?q=${a},${b}`:`${a}, ${b}`}
{const v=lsGet('webgis_cp');if(v)$('cpFmt').value=v}
$('cpFmt').onchange=()=>lsSet('webgis_cp',$('cpFmt').value);
let clickMk=null;
map.on('click',async e=>{
 const idle=!(mkMode||ruler||drawing||ed.active||rt.active||document.querySelector('.sheet.show')||PK.active);
 if(!idle)return;
 if($('cpFmt').value==='none')return;
 const t=cpText(e.latlng.lat,e.latlng.lng),ok=await copyText(t);
 {
  toast(ok?'📋 کپی شد: '+t:'کپی خودکار ممکن نشد: '+t,3500);
  if(clickMk)map.removeLayer(clickMk);
  clickMk=L.circleMarker(e.latlng,{radius:7,color:'#fff',weight:2,fillColor:'#c0392b',fillOpacity:.95,interactive:false}).addTo(map);
  clearTimeout(clickMk._t);const m=clickMk;setTimeout(()=>{if(m===clickMk){map.removeLayer(m);clickMk=null}},6000)}
 if(true){const my=++tapTok,ll=e.latlng;setTimeout(()=>{if(my!==tapTok)return;const pe=geoPopEl(ll.lat,ll.lng,'','');L.popup({maxWidth:300}).setLatLng(ll).setContent(pe).openOn(map);geoAddrInto(pe,ll.lat,ll.lng)},650)}
 });
