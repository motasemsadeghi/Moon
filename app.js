const FALLBACK={lat:41.0082,lon:28.9784,name:"استانبول"},RAD=Math.PI/180,SYN=29.53058867;
const DIRS=["شمالی","شمال شرقی","شرقی","جنوب شرقی","جنوبی","جنوب غربی","غربی","شمال غربی"];
const ZOD=["حمل","ثور","جوزا","سرطان","اسد","سنبله","میزان","عقرب","قوس","جدی","دلو","حوت"];
const STATE=["نحس","سعد · شرف","خنثی","سعد","سعد","خنثی","سعد","نحس · هبوط","سعد","نحس","نحس","سعد"];
const PH=["ماه نو","هلال افزاینده","تربیع اول","کوژ افزاینده","ماه کامل","کوژ کاهنده","تربیع آخر","هلال کاهنده"];
const $=id=>document.getElementById(id);
const fa=n=>String(n).replace(/\d/g,d=>"۰۱۲۳۴۵۶۷۸۹"[d]);
const pad=n=>String(n).padStart(2,"0"),hm=d=>d?pad(d.getHours())+":"+pad(d.getMinutes()):"—";
const r1=x=>Math.round(x*10)/10,L=s=>"\u2066"+s+"\u2069";
const day=d=>new Intl.DateTimeFormat("fa-IR-u-ca-persian",{day:"numeric",month:"long"}).format(d);
const days=d=>d/86400000-.5+2440588-2451545;
function moon(d){
  const l=RAD*(218.316+13.176396*d)+RAD*6.289*Math.sin(RAD*(134.963+13.064993*d));
  const b=RAD*5.128*Math.sin(RAD*(93.272+13.22935*d)),e=RAD*23.4397;
  return {ra:Math.atan2(Math.sin(l)*Math.cos(e)-Math.tan(b)*Math.sin(e),Math.cos(l)),
    dec:Math.asin(Math.sin(b)*Math.cos(e)+Math.cos(b)*Math.sin(e)*Math.sin(l)),
    dist:385001-20905*Math.cos(RAD*(134.963+13.064993*d)),lon:((l/RAD)%360+360)%360,lat:b/RAD};
}
function sun(d){
  const M=RAD*(357.5291+.98560028*d);
  const l=M+RAD*(1.9148*Math.sin(M)+.02*Math.sin(2*M)+.0003*Math.sin(3*M))+RAD*102.9372+Math.PI,e=RAD*23.4397;
  return {ra:Math.atan2(Math.sin(l)*Math.cos(e),Math.cos(l)),dec:Math.asin(Math.sin(e)*Math.sin(l)),lon:((l/RAD)%360+360)%360};
}
function illum(date){
  const d=days(date),s=sun(d),m=moon(d);
  const phi=Math.acos(Math.sin(s.dec)*Math.sin(m.dec)+Math.cos(s.dec)*Math.cos(m.dec)*Math.cos(s.ra-m.ra));
  const inc=Math.atan2(149598000*Math.sin(phi),m.dist-149598000*Math.cos(phi));
  const ang=Math.atan2(Math.cos(s.dec)*Math.sin(s.ra-m.ra),Math.sin(s.dec)*Math.cos(m.dec)-Math.cos(s.dec)*Math.sin(m.dec)*Math.cos(s.ra-m.ra));
  return {frac:(1+Math.cos(inc))/2,phase:.5+.5*inc*(ang<0?-1:1)/Math.PI};
}
function altaz(date,lat,lon){
  const d=days(date),c=moon(d),p=RAD*lat,H=RAD*(280.16+360.9856235*d)+RAD*lon-c.ra;
  return {alt:Math.asin(Math.sin(p)*Math.sin(c.dec)+Math.cos(p)*Math.cos(c.dec)*Math.cos(H))/RAD,
    az:(Math.atan2(Math.sin(H),Math.cos(H)*Math.sin(p)-Math.tan(c.dec)*Math.cos(p))/RAD+540)%360,c};
}
function times(now,lat,lon){
  const t=new Date(now);t.setHours(0,0,0,0);
  let rise,set,transit,max=-90,prev=altaz(t,lat,lon).alt-.133;
  for(let i=1;i<=48;i++){
    const d=new Date(+t+i*18e5),alt=altaz(d,lat,lon).alt,h=alt-.133,x=new Date(+d-18e5+18e5*prev/(prev-h));
    if(prev<0&&h>=0&&!rise)rise=x;
    if(prev>=0&&h<0&&!set)set=x;
    if(alt>max){max=alt;transit=d}
    prev=h;
  }
  return {rise,set,transit,max};
}
function dms(v,sec){let t=Math.round(Math.abs(v)*3600);return [Math.floor(t/3600),Math.floor(t/60)%60,t%60].map(pad)}
async function tides(lat,lon){
  const j=await (await fetch(`https://marine-api.open-meteo.com/v1/marine?latitude=${lat}&longitude=${lon}&hourly=sea_level_height_msl&timezone=auto&timeformat=unixtime&forecast_days=3`)).json();
  const raw=j.hourly.sea_level_height_msl,T=j.hourly.time;
  const v=raw.map((_,i)=>{const a=raw.slice(Math.max(0,i-2),i+3).filter(x=>x!=null);return a.length?a.reduce((s,x)=>s+x,0)/a.length:null});
  const f=v.slice(0,48).filter(x=>x!=null),mean=f.reduce((s,x)=>s+x,0)/(f.length||1),ev=[];
  for(let i=1;i<v.length-1&&ev.length<5;i++){
    const [a,b,c]=[v[i-1],v[i],v[i+1]];
    if(a==null||b==null||c==null)continue;
    const hi=b>a&&b>=c,lo=b<a&&b<=c;
    if(!hi&&!lo)continue;
    const den=a-2*b+c;let off=den?.5*(a-c)/den:0;if(Math.abs(off)>1)off=0;
    const e={t:new Date((T[i]+off*3600)*1000),h:b-mean,hi},last=ev[ev.length-1];
    if(e.t<Date.now()-36e5)continue;
    if(last&&last.hi===hi){if(hi?e.h>last.h:e.h<last.h)ev[ev.length-1]=e;continue}
    if(last&&(e.t-last.t<144e5||Math.abs(e.h-last.h)<.01))continue;
    ev.push(e);
  }
  return ev.slice(0,4);
}
const row=(k,v)=>`<div class="r"><span>${k}</span><b>${v}</b></div>`,head=t=>`<h2>${t}</h2>`;
let loc=FALLBACK,run=0;
async function render(){
  const id=++run,now=new Date(),p=altaz(now,loc.lat,loc.lon),c=p.c,il=illum(now),age=il.phase*SYN;
  const toFull=(SYN/2-age+SYN)%SYN,toNew=(SYN-age)%SYN,nf=new Date(+now+toFull*864e5),nn=new Date(+now+toNew*864e5);
  const tm=times(now,loc.lat,loc.lon),z=Math.floor(c.lon/30)%12,ra=dms(((c.ra/RAD/15)%24+24)%24),de=dms(c.dec/RAD);
  const col=STATE[z].includes("سعد")?"#69f0ae":STATE[z].includes("نحس")?"#ff6b6b":"#ffb74d";
  const wax=il.phase<.5,q=wax?il.phase:1-il.phase,k=Math.cos(2*Math.PI*q);
  $("lit").setAttribute("d",`M0-50A50 50 0 0 1 0 50A${50*Math.abs(k)} 50 0 0 ${k>0?0:1} 0-50`);
  $("lit").setAttribute("transform",wax?"":"scale(-1 1)");
  $("place").textContent="ماه · "+loc.name;$("upd").textContent="به‌روزرسانی "+L(hm(now));
  const html=head("فاز و روشنایی")
   +row("فاز ماه",PH[Math.floor(((il.phase+1/16)%1)*8)]+(c.dist<36e4&&il.frac>.9?" · ابرماه":""))
   +row("روشنایی",L(Math.round(il.frac*100)+"%"))+row("سن ماه",fa(r1(age))+" روز")
   +row("ماه کامل بعدی",`${fa(r1(toFull))} روز · ${day(nf)} ${L(hm(nf))}`)
   +row("ماه نو بعدی",`${fa(r1(toNew))} روز · ${day(nn)} ${L(hm(nn))}`)
   +head("مختصات")+row("بُعد (RA)",L(`${ra[0]}h ${ra[1]}m ${ra[2]}s`))+row("میل (Dec)",L(`${c.dec<0?"-":"+"}${de[0]}° ${de[1]}′ ${de[2]}″`))
   +row("طول دایرةالبروجی",L(r1(c.lon)+"°"))+row("عرض دایرةالبروجی",L(r1(c.lat)+"°"))
   +row("برج ماه",`${ZOD[z]} <span style="color:${col}">(${STATE[z]})</span>`)
   +row("برج خورشید",ZOD[Math.floor(sun(days(now)).lon/30)%12])
   +row("فاصله از زمین",L(Math.round(c.dist).toLocaleString("en-US")+" km"))
   +head("موقعیت در آسمان")+row("ارتفاع",L(r1(p.alt)+"°")+(p.alt<0?" زیر افق":""))
   +row("سمت (آزیموت)",`${L(Math.round(p.az)+"°")} ${DIRS[Math.round(p.az/45)%8]}`)
   +row("طلوع ماه",L(hm(tm.rise)))+row("گذر از نصف‌النهار",`${L(hm(tm.transit))} (${L(r1(tm.max)+"°")})`)+row("غروب ماه",L(hm(tm.set)))
   +head("جزر و مد");
  $("out").innerHTML=html+'<div id="tide">در حال دریافت…</div>';
  let t;
  try{
    const ev=await tides(loc.lat,loc.lon);
    if(!ev.length)throw 0;
    t="<table><tr><th>تاریخ و ساعت</th><th>جزر</th><th>مد</th></tr>"+ev.map(e=>{const cm=Math.round(e.h*100),h=L((cm>0?"+":"")+cm+" cm");return `<tr><td>${day(e.t)} ${L(hm(e.t))}</td><td>${e.hi?"—":h}</td><td>${e.hi?h:"—"}</td></tr>`}).join("")+"</table><small>داده: Open-Meteo · تقریبی، برای دریانوردی نیست</small>";
  }catch{t="داده‌ی جزر و مد دریافت نشد. اینترنت را بررسی کنید و دوباره به‌روزرسانی را بزنید."}
  if(id===run)$("tide").innerHTML=t;
}
function update(){
  render();
  navigator.geolocation?.getCurrentPosition(g=>{loc={lat:g.coords.latitude,lon:g.coords.longitude,name:"موقعیت فعلی"};render()},()=>{},{timeout:8000,maximumAge:6e5});
}
$("go").onclick=update;
document.addEventListener("visibilitychange",()=>{if(!document.hidden)update()});
update();
if("serviceWorker" in navigator)navigator.serviceWorker.register("sw.js");
