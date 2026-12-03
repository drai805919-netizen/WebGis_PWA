/* ---------- Markers ---------- */
let userL=null,editL=null,mPhoto=null,mkMode=false,pend=null,mkPoint=null;
let addBusy=false;
async function addMarker(lat,lon){
 const name=$('mName').value.trim();
 if(!name)return toast('ابتدا نام نشانگر را وارد کنید');
 if(addBusy)return;addBusy=true;
 let fx;try{fx=await userFix(true)}finally{addBusy=false}
 if(!fx)return;
 const props={'نام':name};const d=$('mDesc').value.trim();if(d)props['توضیحات']=d;
 const cx=mkColsRead();if(!cx)return;Object.assign(props,cx);
 const j=jalali();if(j)props['تاریخ شمسی']=j;props['زمان']=greg();if(mPhoto)props['عکس']=await PH.put(mPhoto);
 const f={type:'Feature',properties:props,geometry:{type:'Point',coordinates:[+lon.toFixed(7),+lat.toFixed(7)]}};
 applyStamp(f,fx,'ایجاد');
 if(!userL||!layers.includes(userL))userL=mkLayer('نشانگرهای من',{type:'FeatureCollection',features:[]},true);
 if(!userL.on){userL.on=true;userL.lyr.addTo(map)}
 userL.geo.features.push(f);rebuild(userL);
 $('mName').value='';$('mDesc').value='';mkColsClear();clearPhoto();
 mkPoint=null;setMk(false);$('sMark').classList.remove('show');toast('«'+name+'» در لایه‌ی نشانگرهای من ثبت شد',4000)}
async function saveLine(){
 if(ln.pts.length<2)return toast('حداقل دو رأس برای خط لازم است');
 const name=$('mName').value.trim();if(!name)return toast('ابتدا نام خط را وارد کنید');
 const cx=mkColsRead();if(!cx)return;
 if(addBusy)return;addBusy=true;let fx;try{fx=await userFix(true)}finally{addBusy=false}if(!fx)return;
 const len=lnLength(),props={'نام':name,'طول (متر)':Math.round(len*100)/100};
 const d=$('mDesc').value.trim();if(d)props['توضیحات']=d;Object.assign(props,cx);
 const j=jalali();if(j)props['تاریخ شمسی']=j;props['زمان']=greg();if(mPhoto)props['عکس']=await PH.put(mPhoto);
 const f={type:'Feature',properties:props,geometry:{type:'LineString',coordinates:ln.pts.map(p=>[+p.lng.toFixed(7),+p.lat.toFixed(7)])}};
 applyStamp(f,fx,'ایجاد');
 let pl=layers.find(l=>l.user&&l.name==='خطوط من');
 if(!pl){pl=mkLayer('خطوط من',{type:'FeatureCollection',features:[]},true);pl.color='#1683c5';mkDefLab(pl)}
 if(!pl.on){pl.on=true;pl.lyr.addTo(map)}pl.geo.features.push(f);rebuild(pl);
 $('mName').value='';$('mDesc').value='';mkColsClear();clearPhoto();setMk(false);$('sMark').classList.remove('show');
 toast('«'+name+'» در لایه‌ی «خطوط من» ثبت شد',4500)}
function mkDefLab(pl){
 pl.lab=Object.assign(labDef(),{on:true,field:'نام',minZoom:12});
 try{pl.labL=new LabelLayer(pl);if(map.hasLayer(pl.lyr))pl.labL.addTo(map)}catch(e){}}
function clearPhoto(){mPhoto=null;$('mThumb').style.display='none';$('mPhotoDel').style.display='none'}
function setMPhoto(d){mPhoto=d;$('mThumb').src=d;$('mThumb').style.display='';$('mPhotoDel').style.display='';toast('عکس آماده شد (حدود '+Math.round(d.length*.75/1024)+' کیلوبایت)')}
async function pickPhoto(file){try{setMPhoto(await photoData(file))}catch(e){toast(e.message)}}
$('mShot').onclick=()=>shootPhoto(setMPhoto,$('mCam'));
$('mCam').onchange=$('mGal').onchange=async e=>{if(e.target.files[0])await pickPhoto(e.target.files[0]);e.target.value=''};
$('mPhotoDel').onclick=clearPhoto;
