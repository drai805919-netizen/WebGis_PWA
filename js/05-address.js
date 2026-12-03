/* ---------- Go to / navigation ---------- */
/* v1.06.1: جستجوی آنلاین نشانی (Nominatim) و نشانی‌یابی معکوس برای امنیت حذف شد؛ برنامه برای نشانی با هیچ آدرس بیرونی ارتباط نمی‌گیرد. فقط ورود/نمایش مختصات (محلی) باقی مانده است. */
const geoNorm=q=>String(q||'').replace(/[يى]/g,'ی').replace(/ك/g,'ک').replace(/[۰-۹]/g,d=>'۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/[٠-٩]/g,d=>'٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[\u200c\u200f\u200e]/g,' ').replace(/\s+/g,' ').trim();
/* "37.28, 49.58" (lat,lon in any order for Iran) -> {lat,lon} | null */
function geoCoords(q){
 const m=/^\s*(-?\d{1,3}(?:[.,٫]\d+)?)\s*[,،;\s]\s*(-?\d{1,3}(?:[.,٫]\d+)?)\s*$/.exec(geoNorm(q).replace(/٫/g,'.'));
 if(!m)return null;
 let a=parseFloat(m[1].replace(',','.')),b=parseFloat(m[2].replace(',','.'));
 if(!isFinite(a)||!isFinite(b))return null;
 if(a>=44&&a<=64&&b>=24&&b<=40){const t=a;a=b;b=t}
 return Math.abs(a)<=90&&Math.abs(b)<=180?{lat:a,lon:b}:null}
const GEO_T={highway:{motorway:'آزادراه',trunk:'بزرگراه',primary:'خیابان اصلی',secondary:'خیابان',tertiary:'خیابان',residential:'خیابان / کوچه',service:'راه فرعی',living_street:'کوچه',pedestrian:'گذر پیاده',footway:'مسیر پیاده',path:'مسیر',track:'جاده خاکی',unclassified:'جاده',road:'جاده',bus_stop:'ایستگاه اتوبوس'},
 place:{city:'شهر',town:'شهر',village:'روستا',hamlet:'آبادی',suburb:'محله',neighbourhood:'محله',quarter:'محله',square:'میدان',island:'جزیره',county:'شهرستان',state:'استان',region:'منطقه',locality:'محل',isolated_dwelling:'خانه'},
 boundary:{administrative:'محدوده اداری'},waterway:{river:'رودخانه',stream:'آبراه',canal:'کانال',drain:'زهکش'},natural:{water:'آب',wood:'جنگل',beach:'ساحل',peak:'قله',bay:'خلیج'},
 railway:{station:'ایستگاه راه‌آهن',rail:'راه‌آهن'},amenity:{hospital:'بیمارستان',school:'مدرسه',university:'دانشگاه',bank:'بانک',pharmacy:'داروخانه',fuel:'پمپ بنزین',restaurant:'رستوران',mosque:'مسجد',police:'پلیس',fire_station:'آتش‌نشانی',parking:'پارکینگ'},
 building:{},landuse:{},shop:{},tourism:{}};
const GEO_CAT={building:'ساختمان',landuse:'کاربری زمین',shop:'فروشگاه',tourism:'گردشگری',amenity:'مکان',leisure:'تفریحی',man_made:'سازه',office:'اداره',aeroway:'فرودگاه',place:'مکان',highway:'راه'};
const geoType=r=>{const c=r.category||r.class,t=r.type;return(GEO_T[c]&&GEO_T[c][t])||GEO_CAT[c]||t||''};
let tgt=null,tgtM=null,tgtL=null;

/* ---- address UI: search tab, result popup, address for tapped / typed coordinates ---- */
const geoHL=L.layerGroup().addTo(map);let geoMk=null,adTok=0,tapTok=0;
function geoClear(){geoHL.clearLayers();if(geoMk){map.removeLayer(geoMk);geoMk=null}}
