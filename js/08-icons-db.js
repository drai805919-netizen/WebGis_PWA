/* ---------- Icons & DB ---------- */
const ICONS={circle:['دایره','<circle cx="12" cy="12" r="8"/>'],
 pin:['سنجاق','<path d="M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z"/><circle cx="12" cy="10" r="2.5" fill="#fff" stroke="none"/>',1],
 cross:['بعلاوه','<path d="M9 3h6v6h6v6h-6v6H9v-6H3V9h6z"/>'],
 flag:['پرچم','<path d="M5 2h2v20H5z"/><path d="M7 3h12l-3.5 4.5L19 12H7z"/>',1],
 gaspump:['پمپ گاز','<path d="M5 2.5H13.5A1.5 1.5 0 0 1 15 4V19A1.5 1.5 0 0 1 13.5 20.5H5A1.5 1.5 0 0 1 3.5 19V4A1.5 1.5 0 0 1 5 2.5Z M2 20H16.5V22.5H2Z M6 5V9.6H12.5V5Z M9.2 10.25L8.77 10.96L8.46 11.69L8.26 12.45L8.2 13.24L8.29 14.09L8.54 15L8.17 14.9L7.81 14.58L7.51 14L7.3 13.1L6.95 13.47L6.6 13.85L6.28 14.27L5.99 14.71L5.75 15.2L5.56 15.72L5.44 16.28L5.4 16.9L5.48 17.77L5.7 18.54L6.05 19.19L6.52 19.73L7.08 20.15L7.72 20.45L8.44 20.64L9.2 20.7L9.91 20.64L10.6 20.45L11.24 20.15L11.81 19.73L12.3 19.19L12.67 18.54L12.91 17.77L13 16.9L12.88 15.89L12.54 14.99L12.05 14.17L11.46 13.4L10.82 12.65L10.19 11.89L9.64 11.1L9.2 10.25Z M15 7H17.2V9H15Z M17.2 6.6L20.6 6.6L20.6 16.5L18.6 16.5L18.6 8.6L17.2 8.6Z M18.6 15.5H20.8A1 1 0 0 1 21.8 16.5V18.1A1 1 0 0 1 20.8 19.1H18.6A1 1 0 0 1 17.6 18.1V16.5A1 1 0 0 1 18.6 15.5Z"/>'],
 gasstation:['ایستگاه گاز','<path d="M1.5 11L12 3L22.5 11Z M3.5 10.5H20.5V21H3.5Z M1 20.5H23V23H1Z M16.5 3.5H19.1V8.5H16.5Z M12 9.95L11.53 10.74L11.18 11.54L10.96 12.38L10.9 13.26L10.99 14.19L11.27 15.2L10.86 15.09L10.46 14.74L10.13 14.09L9.9 13.1L9.51 13.5L9.13 13.93L8.77 14.39L8.46 14.88L8.19 15.42L7.98 15.99L7.85 16.62L7.8 17.3L7.89 18.26L8.13 19.11L8.52 19.83L9.03 20.42L9.66 20.89L10.37 21.23L11.16 21.43L12 21.5L12.78 21.43L13.54 21.23L14.25 20.89L14.89 20.42L15.42 19.83L15.84 19.11L16.11 18.26L16.2 17.3L16.06 16.19L15.69 15.19L15.15 14.28L14.49 13.43L13.79 12.6L13.1 11.76L12.48 10.89L12 9.95Z"/>'],
 regulator:['علمک گاز','<path d="M2.5 1.5H5.9V22.5H2.5Z M5.9 10H9.9V14.2H5.9Z M2.5 2H7.5A1 1 0 0 1 8.5 3V5.5A1 1 0 0 1 7.5 6.5H2.5A1 1 0 0 1 1.5 5.5V3A1 1 0 0 1 2.5 2Z M8.4 12.2a7.2 7.2 0 1 1 14.4 0a7.2 7.2 0 1 1 -14.4 0Z M19 14.4L12.2 14.4L15.6 8Z"/>'],
 valve:['شیر','<path d="M2 7H5V9H19V7H22V19H19V17H5V19H2Z M7 2H17V5.5H13.5V10H10.5V5.5H7Z M10.5 9.8A2 2 0 0 0 8.5 11.8V14.8A2 2 0 0 0 10.5 16.8H13.5A2 2 0 0 0 15.5 14.8V11.8A2 2 0 0 0 13.5 9.8Z"/>'],
 worker:['اپراتور','<path d="M7 9.2C7 5.6 9.2 3 12 3S17 5.6 17 9.2Z M5 9H19V10.8H5Z M8.9 12.3a3.1 3.1 0 1 1 6.2 0a3.1 3.1 0 1 1 -6.2 0Z M3.5 22C3.5 16.5 7.5 14.8 12 14.8S20.5 16.5 20.5 22Z"/>'],
 building:['ساختمان','<path d="M4 2L15 2L15 21L4 21Z M15 7.5L20.2 10.2L20.2 21L15 21Z M1.5 20.5H22.5V23H1.5Z M6.2 4.4V6.8H12.8V4.4Z M6.2 8.6V11H12.8V8.6Z M6.2 12.8V15.2H12.8V12.8Z M8 16.6V20.6H11.2V16.6Z M16.5 12V14.6H18.9V12Z M16.5 16.2V18.8H18.9V16.2Z"/>']};
const icSvg=(k,c,z)=>`<svg viewBox="0 0 24 24" width="${z}" height="${z}" fill="${c}" stroke="#fff" stroke-width="1.5" style="filter:drop-shadow(0 0 1px rgba(0,0,0,.65))">${(ICONS[k]||ICONS.circle)[1]}</svg>`;
function mkIcon(k,c){const i=ICONS[k]||ICONS.circle;
 return L.divIcon({className:'',html:`<svg viewBox="0 0 24 24" width="26" height="26" fill="${c}" stroke="#fff" stroke-width="1.5" style="filter:drop-shadow(0 1px 1px rgba(0,0,0,.5))">${i[1]}</svg>`,iconSize:[26,26],iconAnchor:i[2]?[13,25]:[13,13],popupAnchor:[0,-12]})}
/* ---------- Canvas icon marker: pin / flag / square ... drawn on the map canvas (thousands of DOM markers made zoom/pan slow) ---------- */
const ICON_PATH={circle:'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16z',
 pin:'M12 22s7-7.2 7-12a7 7 0 1 0-14 0c0 4.8 7 12 7 12z',
 cross:'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
 flag:'M5 2h2v20H5z M7 3h12l-3.5 4.5L19 12H7z',
 gaspump:'M5 2.5H13.5A1.5 1.5 0 0 1 15 4V19A1.5 1.5 0 0 1 13.5 20.5H5A1.5 1.5 0 0 1 3.5 19V4A1.5 1.5 0 0 1 5 2.5Z M2 20H16.5V22.5H2Z M6 5V9.6H12.5V5Z M9.2 10.25L8.77 10.96L8.46 11.69L8.26 12.45L8.2 13.24L8.29 14.09L8.54 15L8.17 14.9L7.81 14.58L7.51 14L7.3 13.1L6.95 13.47L6.6 13.85L6.28 14.27L5.99 14.71L5.75 15.2L5.56 15.72L5.44 16.28L5.4 16.9L5.48 17.77L5.7 18.54L6.05 19.19L6.52 19.73L7.08 20.15L7.72 20.45L8.44 20.64L9.2 20.7L9.91 20.64L10.6 20.45L11.24 20.15L11.81 19.73L12.3 19.19L12.67 18.54L12.91 17.77L13 16.9L12.88 15.89L12.54 14.99L12.05 14.17L11.46 13.4L10.82 12.65L10.19 11.89L9.64 11.1L9.2 10.25Z M15 7H17.2V9H15Z M17.2 6.6L20.6 6.6L20.6 16.5L18.6 16.5L18.6 8.6L17.2 8.6Z M18.6 15.5H20.8A1 1 0 0 1 21.8 16.5V18.1A1 1 0 0 1 20.8 19.1H18.6A1 1 0 0 1 17.6 18.1V16.5A1 1 0 0 1 18.6 15.5Z',
 gasstation:'M1.5 11L12 3L22.5 11Z M3.5 10.5H20.5V21H3.5Z M1 20.5H23V23H1Z M16.5 3.5H19.1V8.5H16.5Z M12 9.95L11.53 10.74L11.18 11.54L10.96 12.38L10.9 13.26L10.99 14.19L11.27 15.2L10.86 15.09L10.46 14.74L10.13 14.09L9.9 13.1L9.51 13.5L9.13 13.93L8.77 14.39L8.46 14.88L8.19 15.42L7.98 15.99L7.85 16.62L7.8 17.3L7.89 18.26L8.13 19.11L8.52 19.83L9.03 20.42L9.66 20.89L10.37 21.23L11.16 21.43L12 21.5L12.78 21.43L13.54 21.23L14.25 20.89L14.89 20.42L15.42 19.83L15.84 19.11L16.11 18.26L16.2 17.3L16.06 16.19L15.69 15.19L15.15 14.28L14.49 13.43L13.79 12.6L13.1 11.76L12.48 10.89L12 9.95Z',
 regulator:'M2.5 1.5H5.9V22.5H2.5Z M5.9 10H9.9V14.2H5.9Z M2.5 2H7.5A1 1 0 0 1 8.5 3V5.5A1 1 0 0 1 7.5 6.5H2.5A1 1 0 0 1 1.5 5.5V3A1 1 0 0 1 2.5 2Z M8.4 12.2a7.2 7.2 0 1 1 14.4 0a7.2 7.2 0 1 1 -14.4 0Z M19 14.4L12.2 14.4L15.6 8Z',
 valve:'M2 7H5V9H19V7H22V19H19V17H5V19H2Z M7 2H17V5.5H13.5V10H10.5V5.5H7Z M10.5 9.8A2 2 0 0 0 8.5 11.8V14.8A2 2 0 0 0 10.5 16.8H13.5A2 2 0 0 0 15.5 14.8V11.8A2 2 0 0 0 13.5 9.8Z',
 worker:'M7 9.2C7 5.6 9.2 3 12 3S17 5.6 17 9.2Z M5 9H19V10.8H5Z M8.9 12.3a3.1 3.1 0 1 1 6.2 0a3.1 3.1 0 1 1 -6.2 0Z M3.5 22C3.5 16.5 7.5 14.8 12 14.8S20.5 16.5 20.5 22Z',
 building:'M4 2L15 2L15 21L4 21Z M15 7.5L20.2 10.2L20.2 21L15 21Z M1.5 20.5H22.5V23H1.5Z M6.2 4.4V6.8H12.8V4.4Z M6.2 8.6V11H12.8V8.6Z M6.2 12.8V15.2H12.8V12.8Z M8 16.6V20.6H11.2V16.6Z M16.5 12V14.6H18.9V12Z M16.5 16.2V18.8H18.9V16.2Z'};
const ICON_DOT='M12 7.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',ICON_P2D={};
const icP2D=k=>ICON_P2D[k]||(ICON_P2D[k]=new Path2D(ICON_PATH[k]||ICON_PATH.circle));
const IconMarker=L.CircleMarker.extend({
 initialize(ll,o){L.CircleMarker.prototype.initialize.call(this,ll,Object.assign({radius:14,fillOpacity:1},o))},
 _anch(){const i=ICONS[this.options.iconKey];return !!(i&&i[2])},
 _updateBounds(){const p=this._point,w=this._clickTolerance(),a=this._anch();
  this._pxBounds=L.bounds([p.x-15-w,p.y-(a?29:15)-w],[p.x+15+w,p.y+(a?3:15)+w])},
 _containsPoint(p){const a=this._anch(),c=this._point,w=this._clickTolerance();
  return Math.abs(p.x-c.x)<=15+w&&p.y>=c.y-(a?28:14)-w&&p.y<=c.y+(a?2:14)+w},
 _getPopupAnchor(){return L.point(0,this._anch()?-26:-14)},
 _getTooltipAnchor(){return L.point(0,this._anch()?-28:-14)},
 _updatePath(){
  const r=this._renderer,ctx=r&&r._ctx;if(!ctx||!r._drawing)return;
  const c=this._point,k=this.options.iconKey,a=this._anch(),p=icP2D(k);
  ctx.save();ctx.translate(c.x,c.y);ctx.translate(-13,-(a?25:13));ctx.scale(26/24,26/24);ctx.lineJoin='round';
  ctx.fillStyle=this.options.fillColor||'#c0392b';ctx.fill(p);
  ctx.lineWidth=3.4;ctx.strokeStyle='rgba(0,0,0,.35)';ctx.stroke(p);
  ctx.lineWidth=1.5;ctx.strokeStyle='#fff';ctx.stroke(p);
  if(k==='pin'){ctx.fillStyle='#fff';ctx.fill(icP2D('pinDot'))}
  ctx.restore()}
});
ICON_PATH.pinDot=ICON_DOT;

const DB={db:null,
 open(){return new Promise((r,j)=>{const q=indexedDB.open('webgis',2);q.onupgradeneeded=()=>{const d=q.result;if(!d.objectStoreNames.contains('layers'))d.createObjectStore('layers',{keyPath:'id'});if(!d.objectStoreNames.contains('photos'))d.createObjectStore('photos',{keyPath:'id'});if(!d.objectStoreNames.contains('tracks'))d.createObjectStore('tracks',{keyPath:'id'});if(!d.objectStoreNames.contains('trkpts'))d.createObjectStore('trkpts',{keyPath:['tid','i']})};q.onsuccess=()=>{DB.db=q.result;r()};q.onerror=()=>j(q.error)})},
 st(sn,m,f){return new Promise(r=>{try{const q=f(DB.db.transaction(sn,m).objectStore(sn));q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}})},
 run(m,f){return new Promise(r=>{try{const q=f(DB.db.transaction('layers',m).objectStore('layers'));q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}})},
 put(o){return DB.run('readwrite',st=>st.put(o))},del(id){return DB.run('readwrite',st=>st.delete(id))},clear(){return DB.run('readwrite',st=>st.clear())},all(){return DB.run('readonly',st=>st.getAll()).then(x=>x||[])}};
function saveL(L_){DB.put({id:L_.id,name:L_.name,geo:L_.geo,color:L_.color,icon:L_.icon,on:L_.on,user:L_.user,res:!!L_.res,sym:L_.sym||null,lab:L_.lab||null,fill:L_.fill!==false,dash:!!L_.dash})}
