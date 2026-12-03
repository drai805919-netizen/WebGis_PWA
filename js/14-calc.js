/* ---------- Python-style expression calculator for attribute columns (safe mini-interpreter, no eval) ----------
   Field reference: !FIELD!   (ArcGIS style).  Also $length $area $x $y $id (QGIS style) and !shape.length! !shape.area! ...
   Supports: + - * / // % **, comparisons, and/or/not, a if c else b, in / not in / is None, str(), int(), float(), round(), abs(), len(), min(), max(), sum(),
   string methods (upper lower title strip replace zfill split join format ...), slicing s[0:3], f-strings f"{!A!}-{!B!}", "%s-%d" % (a,b), math.sqrt() ... */
function pyTok(src){
 const t=[],n=src.length;let i=0;
 const isN0=c=>/[A-Za-z_\u0600-\u06FF]/.test(c),isN=c=>/[A-Za-z0-9_\u0600-\u06FF]/.test(c);
 while(i<n){
  const c=src[i];
  if(/\s/.test(c)){i++;continue}
  if(c==='!'&&src[i+1]!=='='){const j=src.indexOf('!',i+1);if(j<0||j===i+1)throw new Error('علامت ! برای ستون باید بسته شود، مثل !NAME!');t.push({k:'F',v:src.slice(i+1,j).trim()});i=j+1;continue}
  if(c==='$'&&isN0(src[i+1]||'')){let j=i+1;while(j<n&&isN(src[j]))j++;t.push({k:'F',v:src.slice(i,j).toLowerCase(),q:1});i=j;continue}
  if(/[0-9]/.test(c)||(c==='.'&&/[0-9]/.test(src[i+1]||''))){const m=/^(\d+\.?\d*([eE][+-]?\d+)?|\.\d+([eE][+-]?\d+)?)/.exec(src.slice(i));t.push({k:'N',v:parseFloat(m[0])});i+=m[0].length;continue}
  if((c==='f'||c==='F')&&(src[i+1]==='"'||src[i+1]==="'")){const r=pyStrLit(src,i+1);t.push({k:'FS',v:r.v});i=r.end;continue}
  if(c==='"'||c==="'"){const r=pyStrLit(src,i);t.push({k:'S',v:r.v});i=r.end;continue}
  if(isN0(c)){let j=i;while(j<n&&isN(src[j]))j++;t.push({k:'W',v:src.slice(i,j)});i=j;continue}
  const two=src.substr(i,2);
  if(['**','//','==','!=','<=','>='].includes(two)){t.push({k:'O',v:two});i+=2;continue}
  if('+-*/%<>()[],.:'.includes(c)){t.push({k:'O',v:c});i++;continue}
  throw new Error('نویسه‌ی نامعتبر در عبارت: '+c)}
 t.push({k:'E'});return t}
function pyStrLit(src,i){
 const q=src[i];let j=i+1,o='';
 while(j<src.length&&src[j]!==q){
  if(src[j]==='\\'&&j+1<src.length){const e=src[j+1];o+=({n:'\n',t:'\t','\\':'\\',"'":"'",'"':'"'})[e]??('\\'+e);j+=2}else o+=src[j++]}
 if(j>=src.length)throw new Error('رشته‌ی متنی بسته نشده است');
 return{v:o,end:j+1}}
/* ---- parser: returns AST ---- */
function pyParse(src,depth){
 depth=depth||0;if(depth>6)throw new Error('عبارت بیش از حد تو در تو است');
 if(src.length>1500)throw new Error('عبارت بیش از ۱۵۰۰ نویسه است');
 const T=pyTok(src);let p=0;
 const peek=()=>T[p],isO=v=>T[p].k==='O'&&T[p].v===v,isW=v=>T[p].k==='W'&&T[p].v===v;
 const eatO=v=>{if(!isO(v))throw new Error('انتظار «'+v+'» در عبارت بود');p++};
 let nodes=0;const mk=o=>{if(++nodes>400)throw new Error('عبارت بیش از حد پیچیده است');return o};
 function ternary(){const a=orE();if(isW('if')){p++;const c=orE();if(!isW('else'))throw new Error('بعد از if باید else بیاید');p++;const b=ternary();return mk({t:'if',c,a,b})}return a}
 function orE(){let a=andE();while(isW('or')){p++;a=mk({t:'or',a,b:andE()})}return a}
 function andE(){let a=notE();while(isW('and')){p++;a=mk({t:'and',a,b:notE()})}return a}
 function notE(){if(isW('not')){p++;return mk({t:'not',a:notE()})}return cmp()}
 function cmp(){
  let a=add();
  for(;;){
   let op=null;const x=peek();
   if(x.k==='O'&&['==','!=','<','>','<=','>='].includes(x.v)){op=x.v;p++}
   else if(isW('in')){op='in';p++}
   else if(isW('not')&&T[p+1].k==='W'&&T[p+1].v==='in'){op='not in';p+=2}
   else if(isW('is')){p++;if(isW('not')){p++;op='is not'}else op='is'}
   if(!op)return a;
   a=mk({t:'cmp',op,a,b:add()})}}
 function add(){let a=mul();while(isO('+')||isO('-')){const op=T[p++].v;a=mk({t:'bin',op,a,b:mul()})}return a}
 function mul(){let a=unary();while(isO('*')||isO('/')||isO('//')||isO('%')){const op=T[p++].v;a=mk({t:'bin',op,a,b:unary()})}return a}
 function unary(){if(isO('-')||isO('+')){const op=T[p++].v;return mk({t:'neg',op,a:unary()})}return pow()}
 function pow(){const a=post();if(isO('**')){p++;return mk({t:'bin',op:'**',a,b:unary()})}return a}
 function post(){
  let a=atom();
  for(;;){
   if(isO('.')){p++;const n=T[p];if(n.k!=='W')throw new Error('بعد از نقطه نام لازم است');p++;a=mk({t:'attr',a,n:n.v})}
   else if(isO('(')){p++;const args=[];if(!isO(')')){for(;;){args.push(ternary());if(isO(',')){p++;if(isO(')'))break}else break}}eatO(')');a=mk({t:'call',f:a,args})}
   else if(isO('[')){p++;let lo=null,hi=null,st=null,sl=false;
    if(!isO(':'))lo=ternary();
    if(isO(':')){sl=true;p++;if(!isO(']')&&!isO(':'))hi=ternary();if(isO(':')){p++;if(!isO(']'))st=ternary()}}
    eatO(']');a=mk(sl?{t:'slice',a,lo,hi,st}:{t:'idx',a,i:lo})}
   else return a}}
 function atom(){
  const x=T[p];
  if(x.k==='N'){p++;return mk({t:'lit',v:x.v})}
  if(x.k==='S'){p++;let s=x.v;while(T[p].k==='S'){s+=T[p].v;p++}return mk({t:'lit',v:s})}
  if(x.k==='FS'){p++;return mk(pyFstr(x.v,depth))}
  if(x.k==='F'){p++;return mk({t:'field',n:x.v})}
  if(x.k==='W'){
   p++;
   if(x.v==='None')return mk({t:'lit',v:null});
   if(x.v==='True')return mk({t:'lit',v:true});
   if(x.v==='False')return mk({t:'lit',v:false});
   if(['and','or','not','if','else','in','is'].includes(x.v))throw new Error('کلمه‌ی «'+x.v+'» در جای نامناسب است');
   return mk({t:'name',n:x.v})}
  if(x.k==='O'&&x.v==='('){
   p++;if(isO(')')){p++;return mk({t:'list',a:[]})}
   const e=ternary();
   if(isO(',')){const a=[e];while(isO(',')){p++;if(isO(')'))break;a.push(ternary())}eatO(')');return mk({t:'list',a})}
   eatO(')');return e}
  if(x.k==='O'&&x.v==='['){p++;const a=[];if(!isO(']')){for(;;){a.push(ternary());if(isO(',')){p++;if(isO(']'))break}else break}}eatO(']');return mk({t:'list',a})}
  throw new Error('عبارت ناقص یا نامعتبر است')}
 const r=ternary();
 if(T[p].k!=='E')throw new Error('بخش اضافه یا نامعتبر در انتهای عبارت');
 return r}
function pyFstr(s,depth){
 const parts=[];let i=0,cur='';
 while(i<s.length){
  const c=s[i];
  if(c==='{'&&s[i+1]==='{'){cur+='{';i+=2;continue}
  if(c==='}'&&s[i+1]==='}'){cur+='}';i+=2;continue}
  if(c==='{'){
   if(cur){parts.push({lit:cur});cur=''}
   let j=i+1,lv=0,inq=null,sp=-1;
   for(;j<s.length;j++){const d=s[j];
    if(inq){if(d===inq)inq=null;continue}
    if(d==='"'||d==="'"){inq=d;continue}
    if(d==='['||d==='(')lv++;else if(d===']'||d===')')lv--;
    else if(d===':'&&lv===0&&sp<0)sp=j;
    else if(d==='}'&&lv===0)break}
   if(j>=s.length)throw new Error('در f-string آکولاد { بسته نشده است');
   const ex=s.slice(i+1,sp<0?j:sp),spec=sp<0?'':s.slice(sp+1,j);
   parts.push({e:pyParse(ex,depth+1),spec});i=j+1;continue}
  cur+=c;i++}
 if(cur)parts.push({lit:cur});
 return{t:'fstr',parts}}
/* ---- runtime ---- */
const pyOwn=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
const pyNone=v=>v===null||v===undefined;
const pyTruthy=v=>!(pyNone(v)||v===false||v===0||v===''||(Array.isArray(v)&&!v.length));
function pyStr(v){
 if(pyNone(v))return'';if(v===true)return'True';if(v===false)return'False';
 if(typeof v==='number'){if(!isFinite(v))return String(v);return Number.isInteger(v)?String(v):String(+v.toPrecision(14))}
 if(Array.isArray(v))return'['+v.map(x=>typeof x==='string'?"'"+x+"'":pyStr(x)).join(', ')+']';
 return String(v)}
const pyNumLike=v=>typeof v==='number'||(typeof v==='string'&&/^\s*[-+]?(\d+\.?\d*|\.\d+)([eE][-+]?\d+)?\s*$/.test(v));
function pyNum(v,what){
 if(typeof v==='number')return v;
 if(typeof v==='boolean')return v?1:0;
 if(typeof v==='string'&&pyNumLike(v))return parseFloat(v);
 throw new Error((what||'مقدار')+' عددی نیست: '+pyStr(v))}
function pyFmt(v,spec){
 spec=String(spec||'');if(!spec)return pyStr(v);
 const m=/^(?:(.)?([<>^]))?([+-])?(0)?(\d+)?(,)?(?:\.(\d+))?([sdfeEgG%x])?$/.exec(spec);
 if(!m)throw new Error('قالب‌بندی نامعتبر: '+spec);
 const fill=m[1]||(m[4]?'0':' '),al=m[2]||(m[8]&&m[8]!=='s'?'>':'<'),w=+(m[5]||0),prec=m[7]==null?null:+m[7],ty=m[8];
 let s;
 if(ty==='f'||ty==='%'){let x=pyNum(v);if(ty==='%')x*=100;s=x.toFixed(prec==null?6:prec);if(ty==='%')s+='%'}
 else if(ty==='d'){s=String(Math.trunc(pyNum(v)))}
 else if(ty==='x'){s=Math.trunc(pyNum(v)).toString(16)}
 else if(ty==='e'||ty==='E'){s=pyNum(v).toExponential(prec==null?6:prec);if(ty==='E')s=s.toUpperCase()}
 else if(ty==='g'||ty==='G'){s=String(+pyNum(v).toPrecision(prec==null?6:prec))}
 else if(typeof v==='number'&&prec!=null&&!ty){s=v.toFixed(prec)}
 else{s=pyStr(v);if(prec!=null&&ty==='s')s=s.slice(0,prec)}
 if(m[6]&&/^[-+]?\d/.test(s)){const q=s.split('.');q[0]=q[0].replace(/\B(?=(\d{3})+(?!\d))/g,',');s=q.join('.')}
 if(m[3]==='+'&&/^\d/.test(s))s='+'+s;
 if(s.length<w){const pad=w-s.length;
  if(m[4]&&!m[2]&&/^[-+]/.test(s))return s[0]+fill.repeat(pad)+s.slice(1);
  s=al==='<'?s+fill.repeat(pad):al==='^'?fill.repeat(Math.floor(pad/2))+s+fill.repeat(pad-Math.floor(pad/2)):fill.repeat(pad)+s}
 return s}
function pyPercent(fmt,args){
 let k=0;const a=Array.isArray(args)?args:[args];
 return String(fmt).replace(/%([-+0 ]*)(\d+)?(?:\.(\d+))?([sdifxeEgG%])/g,(m,fl,w,pr,ty)=>{
  if(ty==='%')return'%';
  if(k>=a.length)throw new Error('تعداد مقدارها برای % کم است');
  const v=a[k++];let sp='';
  if(fl.includes('-'))sp+='<';if(fl.includes('0'))sp+='0';
  sp=(fl.includes('-')?'<':'')+(fl.includes('0')&&!fl.includes('-')?'0':'')+(w||'')+(pr!=null?'.'+pr:'')+({i:'d'}[ty]||ty);
  return pyFmt(v,sp)})}
function pySlice(len,lo,hi,st){
 st=st==null?1:Math.trunc(pyNum(st));if(!st)throw new Error('گام برش نمی‌تواند صفر باشد');
 const nm=(v,d)=>{if(v==null)return d;v=Math.trunc(pyNum(v));if(v<0)v+=len;return v};
 let a,b;
 if(st>0){a=nm(lo,0);b=nm(hi,len);a=Math.max(0,Math.min(len,a));b=Math.max(0,Math.min(len,b))}
 else{a=nm(lo,len-1);b=hi==null?-1:nm(hi,-1);a=Math.min(len-1,a);b=Math.max(-1,b)}
 const out=[];if(st>0){for(let i=a;i<b;i+=st)out.push(i)}else{for(let i=a;i>b;i+=st)out.push(i)}
 return out}
const PY_MATH={pi:Math.PI,e:Math.E,sqrt:x=>{x=pyNum(x);if(x<0)throw new Error('جذر عدد منفی');return Math.sqrt(x)},floor:x=>Math.floor(pyNum(x)),ceil:x=>Math.ceil(pyNum(x)),fabs:x=>Math.abs(pyNum(x)),
 log:(x,b)=>b==null?Math.log(pyNum(x)):Math.log(pyNum(x))/Math.log(pyNum(b)),log10:x=>Math.log10(pyNum(x)),sin:x=>Math.sin(pyNum(x)),cos:x=>Math.cos(pyNum(x)),tan:x=>Math.tan(pyNum(x)),
 radians:x=>pyNum(x)*Math.PI/180,degrees:x=>pyNum(x)*180/Math.PI,pow:(a,b)=>Math.pow(pyNum(a),pyNum(b)),exp:x=>Math.exp(pyNum(x))};
const PY_FN={
 str:v=>pyStr(v),
 int:(v,b)=>{if(typeof v==='string'&&b!=null)return parseInt(v,pyNum(b));const x=pyNum(v);return Math.trunc(x)},
 float:v=>pyNum(v),
 bool:v=>pyTruthy(v),
 abs:v=>Math.abs(pyNum(v)),
 len:v=>{if(typeof v==='string'||Array.isArray(v))return v.length;throw new Error('len فقط برای متن و فهرست است')},
 round:(v,n)=>{const x=pyNum(v),d=n==null?0:Math.trunc(pyNum(n)),f=Math.pow(10,d);const r=Math.sign(x)*Math.round(Math.abs(x)*f+1e-9)/f;return d>0?+r.toFixed(d):r},
 min:(...a)=>{const l=a.length===1&&Array.isArray(a[0])?a[0]:a;if(!l.length)throw new Error('min خالی است');return l.reduce((x,y)=>pyCmp(y,x)<0?y:x)},
 max:(...a)=>{const l=a.length===1&&Array.isArray(a[0])?a[0]:a;if(!l.length)throw new Error('max خالی است');return l.reduce((x,y)=>pyCmp(y,x)>0?y:x)},
 sum:l=>{if(!Array.isArray(l))throw new Error('sum فهرست می‌خواهد');return l.reduce((x,y)=>x+pyNum(y),0)},
 format:(v,s)=>pyFmt(v,s),
 chr:v=>String.fromCharCode(pyNum(v)),ord:v=>String(v).charCodeAt(0),
 list:v=>typeof v==='string'?[...v]:Array.isArray(v)?v.slice():[],
 sorted:v=>Array.isArray(v)?v.slice().sort(pyCmp):[...String(v)].sort(),
 range:(a,b,c)=>{const o=[];let s=0,e,st=1;if(b==null)e=pyNum(a);else{s=pyNum(a);e=pyNum(b);if(c!=null)st=pyNum(c)}if(!st)throw new Error('گام صفر');if(Math.abs((e-s)/st)>10000)throw new Error('range بیش از حد بزرگ است');for(let i=s;st>0?i<e:i>e;i+=st)o.push(i);return o}};
function pyCmp(a,b){
 if(pyNone(a)||pyNone(b)){if(pyNone(a)&&pyNone(b))return 0;throw new Error('مقایسه با None ممکن نیست')}
 if(pyNumLike(a)&&pyNumLike(b))return pyNum(a)-pyNum(b);
 const x=pyStr(a),y=pyStr(b);return x<y?-1:x>y?1:0}
const PY_SM={
 upper:s=>()=>s.toUpperCase(),lower:s=>()=>s.toLowerCase(),
 title:s=>()=>s.toLowerCase().replace(/(^|[^\p{L}\p{N}])(\p{L})/gu,(m,a,b)=>a+b.toUpperCase()),
 capitalize:s=>()=>s.charAt(0).toUpperCase()+s.slice(1).toLowerCase(),
 strip:s=>c=>c==null?s.trim():s.replace(new RegExp('^['+pyEsc(c)+']+|['+pyEsc(c)+']+$','g'),''),
 lstrip:s=>c=>c==null?s.replace(/^\s+/,''):s.replace(new RegExp('^['+pyEsc(c)+']+'),''),
 rstrip:s=>c=>c==null?s.replace(/\s+$/,''):s.replace(new RegExp('['+pyEsc(c)+']+$'),''),
 replace:s=>(a,b)=>{a=pyStr(a);b=pyStr(b);return a===''?s:s.split(a).join(b)},
 zfill:s=>w=>{w=pyNum(w);return s.length>=w?s:(/^[-+]/.test(s)?s[0]+'0'.repeat(w-s.length)+s.slice(1):'0'.repeat(w-s.length)+s)},
 startswith:s=>a=>s.startsWith(pyStr(a)),endswith:s=>a=>s.endsWith(pyStr(a)),
 find:s=>a=>s.indexOf(pyStr(a)),count:s=>a=>{a=pyStr(a);return a===''?s.length+1:s.split(a).length-1},
 split:s=>(sep,mx)=>{if(sep==null)return s.trim()===''?[]:s.trim().split(/\s+/);return s.split(pyStr(sep))},
 join:s=>l=>{if(!Array.isArray(l))throw new Error('join فهرست می‌خواهد');return l.map(pyStr).join(s)},
 isdigit:s=>()=>/^\d+$/.test(s),isalpha:s=>()=>/^\p{L}+$/u.test(s),
 ljust:s=>(w,f)=>s.padEnd(pyNum(w),f==null?' ':pyStr(f)),rjust:s=>(w,f)=>s.padStart(pyNum(w),f==null?' ':pyStr(f)),
 center:s=>(w,f)=>{w=pyNum(w);const pad=Math.max(0,w-s.length),l=Math.floor(pad/2);return (f==null?' ':pyStr(f)).repeat(l)+s+(f==null?' ':pyStr(f)).repeat(pad-l)},
 format:s=>(...a)=>{let k=0;return s.replace(/\{\{|\}\}|\{(\d*)(?::([^}]*))?\}/g,(m,i,sp)=>{if(m==='{{')return'{';if(m==='}}')return'}';const idx=i===''||i==null?k++:+i;if(idx>=a.length)throw new Error('تعداد مقدارها برای format کم است');return pyFmt(a[idx],sp)})}};
const pyEsc=c=>String(c).replace(/[\]\\^-]/g,'\\$&');
function pyEval(n,ctx){
 const E=x=>pyEval(x,ctx);
 switch(n.t){
  case'lit':return n.v;
  case'field':return ctx.field(n.n);
  case'name':if(n.n==='math')return PY_MATH;if(pyOwn(PY_FN,n.n))return PY_FN[n.n];
   if(ctx.vars&&pyOwn(ctx.vars,n.n))return ctx.vars[n.n];throw new Error('نام ناشناخته: '+n.n);
  case'list':return n.a.map(E);
  case'if':return pyTruthy(E(n.c))?E(n.a):E(n.b);
  case'or':{const a=E(n.a);return pyTruthy(a)?a:E(n.b)}
  case'and':{const a=E(n.a);return pyTruthy(a)?E(n.b):a}
  case'not':return !pyTruthy(E(n.a));
  case'neg':{const v=pyNum(E(n.a));return n.op==='-'?-v:v}
  case'cmp':{
   const a=E(n.a),b=E(n.b);
   switch(n.op){
    case'==':return pyNone(a)||pyNone(b)?pyNone(a)&&pyNone(b):(pyNumLike(a)&&pyNumLike(b)?pyNum(a)===pyNum(b):a===b||pyStr(a)===pyStr(b));
    case'!=':return !(pyNone(a)||pyNone(b)?pyNone(a)&&pyNone(b):(pyNumLike(a)&&pyNumLike(b)?pyNum(a)===pyNum(b):a===b||pyStr(a)===pyStr(b)));
    case'<':return pyCmp(a,b)<0;case'>':return pyCmp(a,b)>0;case'<=':return pyCmp(a,b)<=0;case'>=':return pyCmp(a,b)>=0;
    case'in':return Array.isArray(b)?b.some(x=>pyStr(x)===pyStr(a)):pyStr(b).includes(pyStr(a));
    case'not in':return !(Array.isArray(b)?b.some(x=>pyStr(x)===pyStr(a)):pyStr(b).includes(pyStr(a)));
    case'is':return pyNone(a)&&pyNone(b)||a===b;case'is not':return !(pyNone(a)&&pyNone(b)||a===b)}
   break}
  case'bin':{
   const a=E(n.a),b=E(n.b),op=n.op;
   if(op==='+'){
    if((typeof a==='number'&&typeof b==='string'&&pyNumLike(b))||(typeof b==='number'&&typeof a==='string'&&pyNumLike(a)))return pyNum(a)+pyNum(b);
    if(typeof a==='string'||typeof b==='string')return pyStr(a)+pyStr(b);
    if(Array.isArray(a)&&Array.isArray(b))return a.concat(b);
    if(pyNone(a)||pyNone(b))throw new Error('جمع با None ممکن نیست');
    return pyNum(a)+pyNum(b)}
   if(op==='%'&&typeof a==='string'&&!pyNumLike(a))return pyPercent(a,b);
   if(op==='*'&&(typeof a==='string'&&!pyNumLike(a)||Array.isArray(a))){const k=Math.trunc(pyNum(b));if(k*(a.length||1)>10000)throw new Error('تکرار بیش از حد');return typeof a==='string'?a.repeat(Math.max(0,k)):[].concat(...Array(Math.max(0,k)).fill(a))}
   const x=pyNum(a),y=pyNum(b);
   if(op==='-')return x-y;if(op==='*')return x*y;
   if(op==='/'){if(y===0)throw new Error('تقسیم بر صفر');return x/y}
   if(op==='//'){if(y===0)throw new Error('تقسیم بر صفر');return Math.floor(x/y)}
   if(op==='%'){if(y===0)throw new Error('باقیمانده بر صفر');return x-y*Math.floor(x/y)}
   if(op==='**')return Math.pow(x,y);
   break}
  case'attr':{
   const o=E(n.a);
   if(o===PY_MATH){if(pyOwn(PY_MATH,n.n))return PY_MATH[n.n];throw new Error('math.'+n.n+' پشتیبانی نمی‌شود')}
   if(typeof o==='string'){if(pyOwn(PY_SM,n.n))return PY_SM[n.n](o);throw new Error('متد متن «'+n.n+'» پشتیبانی نمی‌شود')}
   if(Array.isArray(o)&&n.n==='index')return x=>{const i=o.findIndex(y=>pyStr(y)===pyStr(x));if(i<0)throw new Error('مقدار در فهرست نیست');return i};
   if(o&&typeof o==='object'&&!Array.isArray(o)&&pyOwn(o,n.n))return o[n.n];
   throw new Error('ویژگی «'+n.n+'» پشتیبانی نمی‌شود')}
  case'call':{
   const f=E(n.f);if(typeof f!=='function')throw new Error('این مقدار قابل فراخوانی نیست');
   return f(...n.args.map(E))}
  case'idx':{
   const o=E(n.a);let i=E(n.i);
   if(typeof o==='string'||Array.isArray(o)){i=Math.trunc(pyNum(i));if(i<0)i+=o.length;if(i<0||i>=o.length)throw new Error('اندیس خارج از محدوده');return o[i]}
   throw new Error('اندیس‌گذاری فقط برای متن و فهرست است')}
  case'slice':{
   const o=E(n.a);if(typeof o!=='string'&&!Array.isArray(o))throw new Error('برش فقط برای متن و فهرست است');
   const ix=pySlice(o.length,n.lo&&E(n.lo),n.hi&&E(n.hi),n.st&&E(n.st));
   return typeof o==='string'?ix.map(i=>o[i]).join(''):ix.map(i=>o[i])}
  case'fstr':return n.parts.map(p=>p.lit!==undefined?p.lit:pyFmt(E(p.e),p.spec)).join('');
 }
 throw new Error('عبارت پشتیبانی نمی‌شود')}
function pyFields(ast,out){
 out=out||new Set();
 const w=n=>{if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(w);return}
  if(n.t==='field')out.add(n.n);
  for(const k in n){if(k!=='t'&&n[k]&&typeof n[k]==='object')w(n[k])}};
 w(ast);return out}
function pyCompile(src){const ast=pyParse(String(src).trim());return{ast,fields:[...pyFields(ast)],run:ctx=>pyEval(ast,ctx)}}
