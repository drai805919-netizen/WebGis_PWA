const $=id=>document.getElementById(id);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function toast(m,t=3500){const e=$('toast');e.textContent=m;e.style.display='block';clearTimeout(toast.t);toast.t=setTimeout(()=>e.style.display='none',t)}

/* ---------- UTM (WGS84, Krüger) ---------- */
const UTM={Z:39,a:6378137,f:1/298.257223563,k0:.9996,
 K(){const n=this.f/(2-this.f),n2=n*n,n3=n2*n,n4=n3*n;return{n,A:this.a/(1+n)*(1+n2/4+n4/64),
  al:[n/2-2*n2/3+5*n3/16,13*n2/48-3*n3/5,61*n3/240],be:[n/2-2*n2/3+37*n3/96,n2/48+n3/15,17*n3/480],
  de:[2*n-2*n2/3-2*n3,7*n2/3-8*n3/5,56*n3/15]}},
 fwd(lat,lon){const k=this.K(),r=Math.PI/180,p=lat*r,dl=(lon-(this.Z*6-183))*r,n=k.n;
  const q=2*Math.sqrt(n)/(1+n),s=Math.sin(p),t=Math.sinh(Math.atanh(s)-q*Math.atanh(q*s));
  const xi=Math.atan2(t,Math.cos(dl)),et=Math.atanh(Math.sin(dl)/Math.sqrt(1+t*t));
  let E=et,N=xi;k.al.forEach((a,i)=>{const j=2*(i+1);E+=a*Math.cos(j*xi)*Math.sinh(j*et);N+=a*Math.sin(j*xi)*Math.cosh(j*et)});
  return{E:500000+this.k0*k.A*E,N:(lat<0?1e7:0)+this.k0*k.A*N}},
 inv(E,N){const k=this.K(),r=Math.PI/180,xi=N/(this.k0*k.A),et=(E-500000)/(this.k0*k.A);
  let x=xi,e=et;k.be.forEach((b,i)=>{const j=2*(i+1);x-=b*Math.sin(j*xi)*Math.cosh(j*et);e-=b*Math.cos(j*xi)*Math.sinh(j*et)});
  const chi=Math.asin(Math.sin(x)/Math.cosh(e));let p=chi;k.de.forEach((d,i)=>p+=d*Math.sin(2*(i+1)*chi));
  return{lat:p/r,lon:(this.Z*6-183)+Math.atan2(Math.sinh(e),Math.cos(x))/r}}};
