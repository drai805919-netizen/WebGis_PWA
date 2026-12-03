/* ---------- Menu icons + "More" panel ---------- */
const UI_IC={
 bL:'<path d="M12 3 3 8l9 5 9-5-9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
 bMk:'<path d="M12 21s7-6.2 7-11.5A7 7 0 0 0 5 9.5C5 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
 bI:'<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><circle cx="12" cy="7.8" r=".6" fill="currentColor"/>',
 bT:'<circle cx="5" cy="18.5" r="1.8"/><path d="M7 17.6c3.2-.8 3.8-3.6 6.6-4.2 1.4-.3 2.4-.2 3.4-.4" stroke-dasharray="2 2.4"/><path d="M18 21V4.5"/><path d="M18 4.5h3.8l-1.5 2.7 1.5 2.7H18"/>',
 bMore:'<circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/>',
 bF:'<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z"/>',
 bG:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="1.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/>',
 bR:'<path d="m3 17 14-14 4 4L7 21l-4-4Z"/><path d="m8 12 2 2M11 9l2 2M14 6l2 2"/>',
 bE:'<path d="M4 20h4L19 9a2.1 2.1 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
 bFx:'<path d="M14.7 6.3a4 4 0 0 0 5 5L21 12.6 12.6 21a2.1 2.1 0 0 1-3-3L18 9.6"/><path d="M14.7 6.3 11 10"/><path d="M5 5l3 3M3 9l3-3M9 3 6 6"/>',
 bS:'<path d="M5 3h11l3 3v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z"/><path d="M8 3v5h7V3M8 21v-7h8v7"/>',
 bB:'<ellipse cx="12" cy="5.5" rx="8" ry="2.8"/><path d="M4 5.5v6c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8v-6"/><path d="M4 11.5v6c0 1.5 3.6 2.8 8 2.8s8-1.3 8-2.8v-6"/>',
 bPx:'<path d="M6 17V11a6 6 0 0 1 12 0v6l1.5 2h-15L6 17Z"/><path d="M10 21h4"/><path d="M3 8a10 10 0 0 1 2-3M21 8a10 10 0 0 0-2-3"/>',
 bReport:'<path d="M3 3v18h18"/><path d="m7 14 4-4 3 3 6-7"/>',
 bGd:'<path d="M4 5a2 2 0 0 1 2-2h13v15H6a2 2 0 0 0-2 2V5Z"/><path d="M4 20a2 2 0 0 1 2-2h13v3H6a2 2 0 0 1-2-1Z"/><path d="M9 8h6M9 11.5h4"/>',
  bSet:'<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/>'};
const UI_LB={bL:'لایه‌ها',bMk:'نشانگر',bI:'شناسایی',bT:'برداشت مسیر',bMore:'سایر',bF:'باز کردن فایل',bG:'مختصات',bR:'خط‌کش',bE:'ویرایش',bFx:'اصلاح عوارض',bS:'ذخیره',bB:'پشتیبان',bPx:'هشدار نزدیکی',bSet:'تنظیمات',bGd:'راهنمای سامانه',bReport:'گزارش'};
function uiBuild(){
 const grid=$('moreGrid'),bar=$('bar');
 Object.keys(UI_LB).forEach(id=>{
  const b=$(id);if(!b)return;
  b.innerHTML=`<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${UI_IC[id]}</svg><span>${UI_LB[id]}</span>`});
 ['bR','bE','bFx','bS','bB','bPx','bReport','bSet','bGd'].forEach(id=>{const b=$(id);if(b){b.classList.add('tile');grid.appendChild(b)}});
 ['bL','bMk','bI','bT'].forEach(id=>bar.appendChild($(id)));
 bar.appendChild($('bMore'))}
const APP_VER='1.06.1'; /* major.minor.counter — the last number grows by 1 with every change */
$('verLbl').textContent='ژئونگار — نسخه '+APP_VER.replace(/\d/g,d=>'۰۱۲۳۴۵۶۷۸۹'[d]);
$('bMore').onclick=()=>openSheet('sMore');
$('bFx').onclick=()=>openSheet('sFix');$('bReport').onclick=()=>openSheet('sReport');$('bPx').onclick=()=>openSheet('sPrx');$('bSet').onclick=()=>openSheet('sSet');$('bGd').onclick=()=>openSheet('sGuide');
uiBuild();
