import{Bt as e,E as t,Rt as n,S as r,Vt as i,X as a,Y as o,c as s,d as c,ht as l,wt as u}from"./three-DX2GE8Oc.js";import{a as d}from"./terrain-DZAhFgLv.js";import{t as f}from"./preload-helper-DdBB-4Xk.js";var p=4096;function m(e,t,n){let r=2**n,i=Math.floor((t+180)/360*r),a=e*Math.PI/180;return[i,Math.floor((1-Math.log(Math.tan(a)+1/Math.cos(a))/Math.PI)/2*r)]}function h(e,t,n,r,i,a=p){let o=a>0?a:p,s=n+e/o,c=r+t/o,l=2**i,u=s/l*360-180;return{lat:Math.atan(Math.sinh(Math.PI*(1-2*c/l)))*180/Math.PI,lon:u}}function g(e,t,n){return`${e}/${t}/${n}`}function _(e,t,n,r=p){return h(r/2,r/2,e,t,n,r)}function v(e,t){return e==null||!Number.isFinite(e)||!(t>0)?null:e/t}function y(e,t){return(Number.isFinite(e)?e:0)+(Number.isFinite(t)?Math.max(0,t):0)}function b(e,t){let n=e-Math.max(0,t);return n>.5?n:0}function x(e){let t=0;for(let n=0;n<e.length;n++){let r=e[n],i=e[(n+1)%e.length];t+=r.east*i.north-i.east*r.north}return t}function ee(e){return x(e)>=0?e:[...e].reverse()}function S(e,t){return x(e)*x(t)>0}var C={rise:0,cap:1},w=new Set([`gabled`,`hipped`,`half_hipped`,`half-hipped`,`pyramidal`,`gambrel`,`mansard`,`skillion`,`saltbox`,`round`,`dome`,`onion`]);function te(e){return x(e)<=0?e:[...e].reverse()}function ne(e){let t=e.length;if(t<3)return!1;for(let n=0;n<t;n++){let r=e[(n+t-1)%t],i=e[n],a=e[(n+1)%t];if((i.east-r.east)*(a.north-i.north)-(i.north-r.north)*(a.east-i.east)<-1e-4)return!1}return!0}function T(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e)a.east<t&&(t=a.east),a.east>n&&(n=a.east),a.north<r&&(r=a.north),a.north>i&&(i=a.north);let a=Math.max(0,n-t),o=Math.max(0,i-r);return{short:Math.min(a,o),long:Math.max(a,o)}}function re(e){let t=0,n=0,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=a.east*o.north-o.east*a.north;t+=s,n+=(a.east+o.east)*s,r+=(a.north+o.north)*s}if(Math.abs(t)<1e-8){let t=0,n=0;for(let r of e)t+=r.east,n+=r.north;return{east:t/e.length,north:n/e.length}}return{east:n/(3*t),north:r/(3*t)}}function ie(e){if(e.holes>0)return C;let t=e.plan;if(t.length<3||t.length>12||!ne(t))return C;let{short:n,long:r}=T(t);if(n<3.5||n>42||r>72)return C;let i=(e.roofShape??``).trim().toLowerCase();if(i===`flat`||i===`none`)return C;let a=w.has(i),o=e.heightM<=24&&n<=28&&r<=52;if(!a&&!o)return C;let s,c=e.roofHeight;return s=typeof c==`number`&&c>=.8&&c<=12?c:Math.min(4.8,Math.max(2,n*.18)),s=Math.min(s,Math.max(0,e.heightM)*.42),s>=1.2?{rise:s,cap:i===`pyramidal`||i===`dome`||i===`onion`?.12:.36}:C}function E(e,t,n){return(t.east-e.east)*(n.north-e.north)-(t.north-e.north)*(n.east-e.east)}function ae(e,t,n,r){let i=E(t,n,e),a=E(n,r,e),o=E(r,t,e);return i>1e-8&&a>1e-8&&o>1e-8}function oe(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.north>e.north==o.north>e.north)continue;let s=(o.east-a.east)*(e.north-a.north)/(o.north-a.north)+a.east;e.east<s&&(n=!n)}return n}function se(e,t,n,r){let i=E(n,r,e),a=E(n,r,t),o=E(e,t,n),s=E(e,t,r);return(i>1e-8&&a<-1e-8||i<-1e-8&&a>1e-8)&&(o>1e-8&&s<-1e-8||o<-1e-8&&s>1e-8)}function D(e,t){return Math.abs(e.east-t.east)<1e-6&&Math.abs(e.north-t.north)<1e-6}function ce(e,t,n){for(let r=0;r<n.length;r++){let i=n[r],a=n[(r+1)%n.length];if(!(D(i,e)||D(a,e)||D(i,t)||D(a,t))&&se(e,t,i,a))return!1}return!0}function le(e,t){let n=0;for(let e=1;e<t.length;e++)t[e].east>t[n].east&&(n=e);let r=t[n],i=-1,a=1/0;for(let n=0;n<e.length;n++){let o=e[n],s=o.east-r.east,c=o.north-r.north,l=s*s+c*c;if(l>=a||!ce(o,r,e)||!ce(o,r,t))continue;let u={east:(o.east+r.east)/2,north:(o.north+r.north)/2};oe(u,e)&&(oe(u,t)||(a=l,i=n))}if(i<0)return null;let o=[];for(let t=0;t<=i;t++)o.push(e[t]);for(let e=0;e<=t.length;e++)o.push(t[(n+e)%t.length]);for(let t=i;t<e.length;t++)o.push(e[t]);return o}function ue(e){let t=e.map((e,t)=>t),n=[],r=e.length*e.length;for(;t.length>3&&r>0;){--r;let i=!1;for(let r=0;r<t.length;r++){let a=t[(r+t.length-1)%t.length],o=t[r],s=t[(r+1)%t.length],c=e[a],l=e[o],u=e[s],d=E(c,l,u);if(d<=1e-6){if(d>-1e-6){t.splice(r,1),i=!0;break}continue}let f=!1;for(let n of t)if(n!==a&&n!==o&&n!==s&&ae(e[n],c,l,u)){f=!0;break}if(!f){c.at!==l.at&&l.at!==u.at&&c.at!==u.at&&n.push(c.at,l.at,u.at),t.splice(r,1),i=!0;break}}if(!i)return[]}if(t.length===3){let r=e[t[0]],i=e[t[1]],a=e[t[2]];E(r,i,a)>1e-6&&r.at!==i.at&&i.at!==a.at&&r.at!==a.at&&n.push(r.at,i.at,a.at)}return n}function de(e,t){if(e.length<3)return[];let n=e.map((e,t)=>({...e,at:t})),r=e.length;for(let i of t){if(i.length<3)continue;let t=(S(e,i)?[...i].reverse():i).map(e=>({...e,at:r++})),a=le(n,t);if(!a)return[];n=a}return ue(n)}var O=Math.PI/180,fe=6371e3,pe=40,me=1.6,he=new o,ge=new l,_e=new i,ve=new i,ye=new i;function k(e,t,n,r){let i=(e-n)*O*fe;return{east:(t-r)*O*fe*Math.cos(n*O),north:i}}function be(e){if(e.length<=pe)return e;let t=Math.ceil(e.length/pe),n=[];for(let r=0;r<e.length;r+=t)n.push(e[r]);return n}function xe(e){let t=e.slice(),n=t[t.length-1],r=t[0];return n&&r&&n.lat===r.lat&&n.lon===r.lon&&t.length>1&&t.pop(),be(t)}function Se(e){let t=0,n=1,r=0;for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=o.east-a.east,c=o.north-a.north,l=s*s+c*c;if(l<=t)continue;t=l;let u=Math.sqrt(l)||1;n=s/u,r=c/u}return(r<0||r===0&&n<0)&&(n=-n,r=-r),{x:n,y:r}}function A(e,t){return{west:Math.abs(e.east-t.minE)<=1,east:Math.abs(e.east-t.maxE)<=1,south:Math.abs(e.north-t.minN)<=1,north:Math.abs(e.north-t.maxN)<=1}}function Ce(e,t,n){let r=A(e,n),i=A(t,n);return r.west&&i.west||r.east&&i.east||r.south&&i.south||r.north&&i.north}function we(e,t){let n=A(e,t);return{east:e.east+(n.east?me:0),north:e.north-(n.south?me:0)}}function Te(e,t,n){let r=t.east-e.east,i=r===0?0:(n-e.east)/r;return{east:n,north:e.north+(t.north-e.north)*i}}function Ee(e,t,n){let r=t.north-e.north,i=r===0?0:(n-e.north)/r;return{east:e.east+(t.east-e.east)*i,north:n}}function j(e,t,n){let r=[];for(let i=0;i<e.length;i++){let a=e[i],o=e[(i+1)%e.length],s=t(a),c=t(o);s&&c?r.push(o):s&&!c?r.push(n(a,o)):!s&&c&&(r.push(n(a,o)),r.push(o))}return r}function De(e){let t=[];for(let n of e){let e=t[t.length-1];e&&Math.hypot(e.east-n.east,e.north-n.north)<.05||t.push(n)}let n=t[0],r=t[t.length-1];return n&&r&&t.length>1&&Math.hypot(n.east-r.east,n.north-r.north)<.05&&t.pop(),t}function Oe(e,t){let n=e.slice();return n=j(n,e=>e.east>=t.minE-1e-6,(e,n)=>Te(e,n,t.minE)),n=j(n,e=>e.east<=t.maxE+1e-6,(e,n)=>Te(e,n,t.maxE)),n=j(n,e=>e.north>=t.minN-1e-6,(e,n)=>Ee(e,n,t.minN)),n=j(n,e=>e.north<=t.maxN+1e-6,(e,n)=>Ee(e,n,t.maxN)),De(n)}function ke(e,t){return e.map((n,r)=>t?Ce(n,e[(r+1)%e.length],t):!1)}function Ae(e,t,n,r,i,a,o,s,c,l,u,d){if(!(e.extrudeM>.5)){u.push(0);return}let f=xe(e.ring);if(f.length<3){u.push(0);return}let p=ee(f.map(e=>k(e.lat,e.lon,t,n))),m=(e.holes??[]).map(e=>xe(e)).filter(e=>e.length>=3).map(e=>te(e.map(e=>k(e.lat,e.lon,t,n)))).filter(e=>e.length>=3);if(d&&(p=Oe(p,d),m=m.map(e=>Oe(e,d)).filter(e=>e.length>=3)),p.length<3){u.push(0);return}let h=ke(p,d),g=m.map(e=>ke(e,d));if(d){for(let e=0;e<p.length;e++)p[e]=we(p[e],d);for(let e of m)for(let t=0;t<e.length;t++)e[t]=we(e[t],d)}let _=Se(p),v=ie({plan:p,holes:m.length,heightM:e.extrudeM,roofShape:e.roofShape,roofHeight:e.roofHeight}),y=e.extrudeM-v.rise,b=v.rise>0?[p]:[p,...m],x=b.reduce((e,t)=>e+t.length,0),S=r.length/3,C=(t,n,l)=>{r.push(t,n,l),i.push(e.baseRawM),a.push(e.color.r,e.color.g,e.color.b),o.push(e.roof?.r??0,e.roof?.g??0,e.roof?.b??0),s.push(y,e.seedUnit,e.kind),c.push(_.x,_.y)};for(let e of b)for(let t of e)C(t.east,t.north,0);for(let e of b)for(let t of e)C(t.east,t.north,y);let w=-1;if(v.rise>0){w=r.length/3;let t=re(p);for(let n of p)C(t.east+(n.east-t.east)*v.cap,t.north+(n.north-t.north)*v.cap,e.extrudeM)}let ne=v.rise>0?[h]:[h,...g],T=0;for(let e=0;e<b.length;e++){let t=b[e].length,n=ne[e];for(let e=0;e<t;e++){if(n[e])continue;let r=(e+1)%t,i=S+T+e,a=S+T+r,o=S+x+T+e,s=S+x+T+r;l.push(i,a,o,a,s,o)}T+=t}if(w>=0){let e=p.length;for(let t=0;t<e;t++){let n=(t+1)%e,r=S+x+t,i=S+x+n,a=w+t,o=w+n;l.push(r,i,a,i,o,a)}for(let t=1;t<e-1;t++)l.push(w,w+t,w+t+1);for(let t=1;t<e-1;t++)l.push(S,S+t+1,S+t)}else{let e=de(p,m);for(let t=0;t<e.length;t+=3){let n=e[t],r=e[t+1],i=e[t+2];l.push(S+x+n,S+x+r,S+x+i),l.push(S+i,S+r,S+n)}}u.push(r.length/3-S)}function je(e,t,i,a=null){let o=[],c=[],l=[],u=[],d=[],f=[],p=[],m=[];for(let n of e)Ae(n,t,i,o,c,l,u,d,f,p,m,a);if(o.length===0)return null;let h=new s;return h.setAttribute(`position`,new r(o,3)),h.setAttribute(`aBase`,new r(c,1)),h.setAttribute(`aColor`,new r(l,3)),h.setAttribute(`aRoof`,new r(u,3)),h.setAttribute(`aFacade`,new r(d,3)),h.setAttribute(`aAxis`,new r(f,2)),h.setIndex(new n(p,1)),h.userData.roofCounts=m,h.computeBoundingSphere(),h.boundingSphere&&(h.boundingSphere.radius+=500),h}function Me(e,t){let n=e.getAttribute(`aRoof`),r=e.userData.roofCounts;if(!n||!r||!(`setXYZ`in n))return;let i=0;for(let e=0;e<r.length;e++){let a=r[e],o=t[e]?.roof;if(o&&a>0)for(let e=0;e<a;e++)n.setXYZ(i+e,o.r,o.g,o.b);i+=a}n.needsUpdate=!0}function Ne(e,t,n){let r=_(e,t,n),i=h(0,0,e,t,n),a=h(4096,4096,e,t,n),o=k(r.lat,i.lon,r.lat,r.lon),s=k(r.lat,a.lon,r.lat,r.lon),c=k(i.lat,r.lon,r.lat,r.lon),l=k(a.lat,r.lon,r.lat,r.lon);return{minE:o.east,maxE:s.east,minN:l.north,maxN:c.north}}function Pe(e,t,n){let r=t*O,i=n*O;d.getCartographicToPosition(r,i,0,ye),e.position.copy(ye),d.getEastNorthUpFrame(r,i,0,he),he.decompose(_e,ge,ve),e.quaternion.copy(ge)}var Fe=3.5,M=[3.2,3.85,4.7],N=[.11,.18,.28],Ie=[{r:.6,g:.58,b:.55},{r:.66,g:.66,b:.64},{r:.5,g:.56,b:.62}],Le=2.8,Re=4.4,ze=2.2,Be=3.6,P=[.16,.12,.06],F=[.2,.16,.1],I=[.16,.12,.08],L=[{r:.16,g:.17,b:.18},{r:.14,g:.16,b:.2},{r:.11,g:.16,b:.24}],Ve=.74,He=.42,Ue=.4,We=.7,Ge=3.2,Ke=.76,qe=2.8,Je=4.2,Ye=.72,Xe=.86,Ze=1.8,Qe=.86,$e=1.12,et=.14,tt=.12,nt=.1,rt=.2,it=.4;function R(e){return Math.min(.86,Math.max(.32,e))}function at(e){return Number.isFinite(e)?Math.min(1,Math.max(0,e)):0}function z(e){let t=Math.sin(e*127.1+311.7)*43758.5453;return t-Math.floor(t)}function ot(e,t){let n=z((Number.isFinite(t)?t:0)*1.7+4.2),r=at(((Number.isFinite(e)?e:0)-6)/90),i=.58+(.08-.58)*r,a=.32+(.3-.32)*r;return n<i?0:n<i+a?1:2}function st(e){return z(Number.isFinite(e)?e:0)}function ct(e,t,n){let r=Ie[ot(e,t)],i=z((Number.isFinite(t)?t:0)+11.2)-.5,a=r.r+i*.04,o=r.g+i*.04,s=r.b+i*.03;return n&&(a=a*.78+n.r*.22,o=o*.78+n.g*.22,s=s*.78+n.b*.22),{r:R(a),g:R(o),b:R(s)}}function lt(){let e=e=>e.toFixed(2);return`
const float FLOOR_H = ${e(Fe)};
const float BAY_BRICK = ${e(M[0])};
const float BAY_CONCRETE = ${e(M[1])};
const float BAY_GLASS = ${e(M[2])};
const float LIT_BRICK = ${e(N[0])};
const float LIT_CONCRETE = ${e(N[1])};
const float LIT_GLASS = ${e(N[2])};
const float BAY_FADE_PX = ${e(Le)};
const float BAY_FULL_PX = ${e(Re)};
const float BAY_COL_FADE_PX = ${e(ze)};
const float BAY_COL_FULL_PX = ${e(Be)};
const float INSET_X0 = ${e(P[0])};
const float INSET_X1 = ${e(P[1])};
const float INSET_X2 = ${e(P[2])};
const float INSET_LO0 = ${e(F[0])};
const float INSET_LO1 = ${e(F[1])};
const float INSET_LO2 = ${e(F[2])};
const float INSET_HI0 = ${e(I[0])};
const float INSET_HI1 = ${e(I[1])};
const float INSET_HI2 = ${e(I[2])};
const float GLASS_R0 = ${e(L[0].r)};
const float GLASS_G0 = ${e(L[0].g)};
const float GLASS_B0 = ${e(L[0].b)};
const float GLASS_R1 = ${e(L[1].r)};
const float GLASS_G1 = ${e(L[1].g)};
const float GLASS_B1 = ${e(L[1].b)};
const float GLASS_R2 = ${e(L[2].r)};
const float GLASS_G2 = ${e(L[2].g)};
const float GLASS_B2 = ${e(L[2].b)};
const float GLASS_VARY_LO = ${e(Ve)};
const float GLASS_VARY_SPAN = ${e(He)};
const float GLASS_DAY_LO = ${e(Ue)};
const float GLASS_DAY_SPAN = ${e(We)};
const float PLINTH_M = ${e(Ge)};
const float PLINTH_SHADE = ${e(Ke)};
const float PLINTH_FADE_PX = ${e(qe)};
const float PLINTH_FULL_PX = ${e(Je)};
const float AO_GROUND = ${e(Ye)};
const float AO_H = ${e(14)};
const float AO_CONTACT = ${e(Xe)};
const float CONTACT_H = ${e(Ze)};
const float TONE_LO = ${e(Qe)};
const float TONE_HI = ${e($e)};
const float TONE_WARM = ${e(et)};
const float ROOF_GRAIN = ${e(tt)};
const float ROOF_SWEEP = ${e(nt)};
const float ALIAS_LO = ${e(rt)};
const float ALIAS_HI = ${e(it)};
`}var ut=6371e3;function dt(e,t){let n=Number.isFinite(e)?e:0,r=Number.isFinite(t)?Math.max(0,Math.min(22,Math.round(t))):14,i=Math.cos(n*Math.PI/180);return 2*Math.PI*ut*Math.min(1,Math.max(.2,Math.abs(i)))/2**r}function ft(e,t=14,n=1){return((Number.isFinite(n)?Math.max(0,n):1)+.5)*dt(e,t)}var pt=.5,mt=.97;function ht(e,t=14,n=1){let r=ft(e,t,n);return{start:r*pt,end:r*mt,half:r}}var gt=.72,_t=.2,vt={r:.8,g:.88,b:1.08},yt={r:1.12,g:1.03,b:.86},bt=.84,xt=.11,St=.7,Ct={r:.82,g:.92,b:1.14},wt={r:.9,g:.94,b:1.02},Tt={r:1.16,g:.98,b:.82},Et={r:1.06,g:1.04,b:.98},Dt={r:.76,g:.78,b:.82},Ot={r:.74,g:.98,b:.72},kt={r:.66,g:.7,b:.78},At=.58,jt=.94,Mt=.34,B={r:0,g:0,b:.031};function Nt(){let e=e=>e.toFixed(2),t=t=>`vec3(${e(t.r)}, ${e(t.g)}, ${e(t.b)})`,n=At/pt,r=jt/mt;return[`const float SUN_WRAP = ${e(gt)};`,`const float SUN_BIAS = ${e(_t)};`,`const vec3 SHADE_GRADE = ${t(vt)};`,`const vec3 SUN_GRADE = ${t(yt)};`,`const float CANYON_GROUND = ${e(bt)};`,`const float CANYON_H = ${e(16)};`,`const float TOWER_LO = ${e(52)};`,`const float TOWER_HI = ${e(88)};`,`const float CROWN_BAND = ${e(xt)};`,`const float CROWN_SHADE = ${e(St)};`,`const vec3 SHAFT_COOL = ${t(Ct)};`,`const vec3 ROOF_SLATE = ${t(wt)};`,`const vec3 ROOF_CLAY = ${t(Tt)};`,`const vec3 ROOF_GRAVEL = ${t(Et)};`,`const vec3 ROOF_MEMBRANE = ${t(Dt)};`,`const vec3 ROOF_PLANTED = ${t(Ot)};`,`const vec3 ROOF_MECHANICAL = ${t(kt)};`,`const float HAZE_EDGE0 = ${e(n)};`,`const float HAZE_EDGE1 = ${e(r)};`,`const float HAZE_TAKE = ${e(Mt)};`,`const float WATER_B = ${e(B.b)};`].join(`
`)}var V=new i(.42,.78,.28).normalize();function Pt(e,t,n){Number.isFinite(e+t+n)&&(V.set(e,t,n),V.lengthSq()<1e-8||V.normalize())}function Ft(){return V}var H={r:1.05,g:1.03,b:1},U={r:1.08,g:1.03,b:.96},It=.4,Lt=.82,Rt=1.18,zt=.1,Bt=.74,Vt=1.26,Ht=.64,W={r:1.04,g:1.05,b:1.08,add:.03},Ut=.48,Wt=1.14,Gt=.42,Kt=1.2,qt={r:.3,g:.5,b:.2};function Jt(){return`${H.r.toFixed(2)}, ${H.g.toFixed(2)}, ${H.b.toFixed(2)}`}function Yt(){return`${U.r.toFixed(2)}, ${U.g.toFixed(2)}, ${U.b.toFixed(2)}`}function Xt(){return[`const float PHOTO_TAKE = ${Ht.toFixed(2)};`,`const vec3 PHOTO_LIFT = vec3(${W.r.toFixed(2)}, ${W.g.toFixed(2)}, ${W.b.toFixed(2)});`,`const float PHOTO_ADD = ${W.add.toFixed(2)};`,`const float FACE_LO = ${Ut.toFixed(2)};`,`const float FACE_HI = ${Wt.toFixed(2)};`,`const float SUN_KEEP_LO = ${Gt.toFixed(2)};`,`const float SUN_KEEP_HI = ${Kt.toFixed(2)};`,`const float BLOCK_WOBBLE = ${zt.toFixed(2)};`,`const float BLOCK_MIN = ${Bt.toFixed(2)};`,`const float BLOCK_MAX = ${Vt.toFixed(2)};`,`const vec3 SHADE_LUMA = vec3(${qt.r.toFixed(2)}, ${qt.g.toFixed(2)}, ${qt.b.toFixed(2)});`,`const float OVERVIEW_LO = ${8 .toFixed(2)};`,`const float OVERVIEW_HI = ${18 .toFixed(2)};`].join(`
`)}function Zt(){return new u({uniforms:{uSunDir:{value:new i().copy(Ft())},uHeightScale:{value:1},uFade:{value:1},uAim:{value:new e},uEdge0:{value:1e6},uEdge1:{value:1e6}},side:0,polygonOffset:!0,polygonOffsetFactor:-2,polygonOffsetUnits:-2,vertexShader:`
attribute float aBase;
attribute vec3 aColor;
attribute vec3 aRoof;
attribute vec3 aFacade;
attribute vec2 aAxis;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
uniform float uHeightScale;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
void main() {
  // Outer rows settle a little. A full tower on the rim reads as a wall.
  float dist = distance(position.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = clamp(uFade * edge, 0.0, 1.0);
  float settle = mix(0.82, 1.0, alpha);
  // 0.4 m keeps the base off the terrain without a tilt parallax you can see.
  vec3 lifted = vec3(position.x, position.y, position.z * settle + aBase * uHeightScale + 0.4);
  vLocal = lifted;
  vExtrude = position.z;
  vColor = aColor;
  vRoof = aRoof;
  vFacade = aFacade;
  vAxis = aAxis;
  // Sun in the tile's east-north-up frame. A pure rotation, so the
  // transpose is the inverse. Face derivatives fall apart when a block
  // is only a pixel or two, and this direction does not.
  vSunLocal = normalize(transpose(mat3(modelMatrix)) * uSunDir);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
uniform vec3 uSunDir;
uniform float uFade;
uniform vec2 uAim;
uniform float uEdge0;
uniform float uEdge1;
uniform mat4 modelViewMatrix;
varying vec3 vColor;
varying vec3 vRoof;
varying vec3 vLocal;
varying vec3 vFacade;
varying vec2 vAxis;
varying vec3 vSunLocal;
varying float vExtrude;
${lt()}
${Xt()}
${Nt()}
float hash12(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
}
void main() {
  float dist = distance(vLocal.xy, uAim);
  float edge = 1.0 - smoothstep(uEdge0, uEdge1, dist);
  float alpha = uFade * edge;
  // One decision for the whole footprint. A screen-pixel hatch drew a
  // hard circle and left pale scraps where a tower used to be.
  if (alpha < 0.995 && (alpha <= 0.02 || vFacade.y > alpha)) discard;
  // A water picture is not a building. The marker is darker than a river.
  if (vRoof.r < 0.012 && vRoof.g < 0.012 && vRoof.b > 0.018 && vRoof.b < 0.055) discard;

  // Face normal in metres, then into view space. Derivatives of a world
  // position flicker: the globe matrix leaves too little precision.
  vec3 nLocal = cross(dFdx(vLocal), dFdy(vLocal));
  float nLen = length(nLocal);
  vec3 nrm = nLocal / max(nLen, 1e-5);
  vec3 n = normalize(mat3(modelViewMatrix) * nrm);
  vec3 up = normalize(mat3(modelViewMatrix) * vec3(0.0, 0.0, 1.0));
  vec3 sun = normalize(mat3(viewMatrix) * uSunDir);
  float elev = dot(sun, up);
  // Real elevation, before the night lift. 1 once the sun is below the horizon.
  float night = 1.0 - smoothstep(-0.06, 0.01, elev);
  if (elev < 0.12) {
    sun = normalize(sun - up * elev + up * 0.34);
  }
  float ndl = dot(n, sun);
  // Soft wrap. A wall facing away from the sun still has a tone, and the
  // lit face stays a little lighter, without a hard two-tone slab.
  float day = clamp(ndl * SUN_WRAP + SUN_BIAS, 0.0, 1.0);
  // Far from the city a face is a pixel or two, so the normal is noise.
  // The block then takes one sun from its long wall.
  float metresPerPx = length(fwidth(vLocal.xy));
  float overview = smoothstep(OVERVIEW_LO, OVERVIEW_HI, metresPerPx);
  vec2 axis = vAxis;
  float axisLen = length(axis);
  axis = axisLen > 0.2 ? axis / axisLen : vec2(1.0, 0.0);
  vec2 sunH = vSunLocal.xy;
  float sunLen = length(sunH);
  sunH = sunLen > 0.05 ? sunH / sunLen : vec2(0.0, 1.0);
  float streetAlong = abs(dot(axis, sunH));
  float blockSun = mix(${Lt.toFixed(2)}, ${Rt.toFixed(2)}, streetAlong);
  float wobble = (vFacade.y - 0.5) * BLOCK_WOBBLE;
  float factor = clamp(blockSun + wobble, BLOCK_MIN, BLOCK_MAX);
  float faceShade = mix(FACE_LO, FACE_HI, day);
  float shade = mix(faceShade, factor, overview);
  // Hip slopes count as roofs up close. From the city frame the normal
  // flickers, so the cap is the top of the wall instead.
  float roofFace = smoothstep(0.45, 0.82, nrm.z);
  float roofGeom = smoothstep(0.62, 0.90, vExtrude / max(vFacade.x, 1.0));
  float roof = mix(roofFace, roofGeom, overview);
  // Base shadow is applied after the photo mix, or the picture washes it out
  // and the block looks like it is floating on the street.
  vec3 color = vColor * shade;
  // Sky light on the walls, plus a little side-to-side difference so two
  // faces of the same block are not the same tone.
  float sky = clamp(nrm.z * 0.5 + 0.5, 0.0, 1.0);
  float hemi = mix(0.84, 1.0, sky);
  float sideLen = max(length(nrm.xy), 1e-4);
  float face = dot(nrm.xy / sideLen, vec2(0.42, 0.91)) * 0.5 + 0.5;
  float ambient = mix(0.90, 1.05, clamp(face, 0.0, 1.0));
  color *= mix(hemi * ambient, 1.0, max(roof * 0.65, overview));
  // The picture under the footprint is a byte colour, darker than the
  // wall paint. Lift it, then keep the sun: a shaded face stays shaded.
  // The ground photo stays daytime, so the sample stays on after dark.
  // Crushing it is what painted Paris as a near-black carpet at night.
  float hasSample = step(0.04, dot(vRoof, vec3(1.0)));
  vec3 photo = clamp(vRoof * PHOTO_LIFT + vec3(PHOTO_ADD), 0.0, 1.0);
  float srcLuma = max(dot(vColor, SHADE_LUMA), 0.2);
  float sunLit = clamp(dot(color, SHADE_LUMA) / srcLuma, SUN_KEEP_LO, SUN_KEEP_HI);
  float take = hasSample;
  color = mix(color, photo * sunLit, PHOTO_TAKE * take);
  float nightOnly = night * (1.0 - take);
  color *= mix(1.0, ${It.toFixed(2)}, nightOnly);
  color *= mix(vec3(1.0), vec3(0.80, 0.86, 0.98), nightOnly);
  // A little sky fill on the shaded wall, so the dark face is open air
  // rather than a flat grey side of a box.
  color += vec3(0.035, 0.05, 0.075) * clamp(1.0 - day, 0.0, 1.0) * (1.0 - roof) * (1.0 - overview);

  float kind = clamp(vFacade.z, 0.0, 2.0);
  float bay = mix(BAY_BRICK, BAY_CONCRETE, step(0.5, kind));
  bay = mix(bay, BAY_GLASS, step(1.5, kind));
  float insetX = mix(INSET_X0, INSET_X1, step(0.5, kind));
  insetX = mix(insetX, INSET_X2, step(1.5, kind));
  float insetLo = mix(INSET_LO0, INSET_LO1, step(0.5, kind));
  insetLo = mix(insetLo, INSET_LO2, step(1.5, kind));
  float insetHi = mix(INSET_HI0, INSET_HI1, step(0.5, kind));
  insetHi = mix(insetHi, INSET_HI2, step(1.5, kind));

  // Neighbours keep different stone after the photo mix, or a block is one grey.
  float toneLuma = mix(TONE_LO, TONE_HI, clamp(vFacade.y, 0.0, 1.0));
  float warm = (hash12(vec2(vFacade.y * 19.7, 3.1)) - 0.5) * TONE_WARM;
  color *= vec3(
    toneLuma * (1.0 + warm),
    toneLuma * (1.0 + warm * 0.20),
    toneLuma * (1.0 - warm * 0.85)
  );
  // Warm sun and cool shade after the photo, so the mix does not wash them out.
  vec3 grade = mix(SHADE_GRADE, SUN_GRADE, day);
  grade = mix(grade, vec3(1.0), overview);
  color *= grade;

  float wallPx = max(fwidth(vExtrude), 1e-3);
  float floorPx = FLOOR_H / wallPx;
  // Position derivatives, taken once. The face normal is already a derivative,
  // so fwidth of a window uv built from that normal is undefined. On this
  // driver it came back wide enough that every pane faded out, and the wall
  // stayed a flat slab even when a storey was already several pixels tall.
  vec2 dPx = dFdx(vLocal.xy);
  vec2 dPy = dFdy(vLocal.xy);
  vec2 alongDir = normalize(vec2(-nrm.y, nrm.x) + vec2(1e-4, 0.0));
  float bayMpp = length(vec2(dot(dPx, alongDir), dot(dPy, alongDir)));
  float axisMpp = length(vec2(dot(dPx, axis), dot(dPy, axis)));
  vec2 perp = vec2(-axis.y, axis.x);
  float perpMpp = length(vec2(dot(dPx, perp), dot(dPy, perp)));
  // A quad that barely moves along the normal's tangent uses the footprint
  // direction that actually crosses the screen. Ignore a zero step: that is
  // the axis the quad did not travel, not a high-resolution face.
  float axisStep = axisMpp > 1e-3 ? axisMpp : 1000.0;
  float perpStep = perpMpp > 1e-3 ? perpMpp : 1000.0;
  float faceMpp = bayMpp > 1e-3 ? bayMpp : min(axisStep, perpStep);
  // A tilted street makes one screen step cover many ground metres. That
  // is not a window column. When it is much coarser than the storey, size
  // the bays from the storey so a close wall still gets a grid.
  faceMpp = mix(faceMpp, wallPx, step(wallPx * 3.0, faceMpp));
  float bayPx = bay / max(faceMpp, 1e-3);
  float along = dot(vLocal.xy, alongDir) + vFacade.y * bay;
  // Storey size, not the ground step. On a tilted street the ground
  // covers many metres per pixel while a wall is still several pixels
  // tall, and that test was hiding the windows.
  float detail = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  detail *= smoothstep(BAY_COL_FADE_PX, BAY_COL_FULL_PX, bayPx);

  // Contact shadow on the wall only. A roof stays the cap, not a dark slab.
  float foot = smoothstep(0.0, AO_H, vExtrude);
  float baseAo = mix(AO_GROUND, 1.0, foot);
  baseAo *= mix(AO_CONTACT, 1.0, smoothstep(0.0, CONTACT_H, vExtrude));
  color *= mix(baseAo, 1.0, roof);
  float canyon = mix(CANYON_GROUND, 1.0, smoothstep(0.0, CANYON_H, vExtrude));
  color *= mix(canyon, 1.0, roof);

  float plinth = 1.0 - smoothstep(PLINTH_M - 0.35, PLINTH_M + 0.25, vExtrude);
  float plinthOn = smoothstep(PLINTH_FADE_PX, PLINTH_FULL_PX, floorPx) * (1.0 - roof);
  color *= mix(1.0, PLINTH_SHADE, plinth * plinthOn);
  float plinthJoint = 1.0 - smoothstep(0.08, 0.42, abs(vExtrude - PLINTH_M));
  color += vec3(0.05, 0.045, 0.035) * plinthJoint * plinthOn;

  // Cell size in uv, from the same position derivatives. Not fwidth(uv):
  // that would differentiate the normal a second time.
  vec2 uv = vec2(along / bay, vExtrude / FLOOR_H);
  vec2 fwReal = max(vec2(faceMpp / bay, wallPx / FLOOR_H), vec2(0.0015));
  float alias = 1.0 - smoothstep(ALIAS_LO, ALIAS_HI, max(fwReal.x, fwReal.y));
  float panes = detail * alias * (1.0 - roof);
  if (panes > 0.02) {
    vec2 fw = fwReal;
    vec2 f = fract(uv);
    vec2 id = floor(uv);
    float winX = smoothstep(insetX - fw.x, insetX + fw.x, f.x);
    winX *= smoothstep(1.0 - insetX + fw.x, 1.0 - insetX - fw.x, f.x);
    float winY = smoothstep(insetLo - fw.y, insetLo + fw.y, f.y);
    winY *= smoothstep(1.0 - insetHi + fw.y, 1.0 - insetHi - fw.y, f.y);
    float aboveBase = smoothstep(PLINTH_M - 0.15, PLINTH_M + 0.55, vExtrude);
    float belowTop = smoothstep(0.7, 1.45, vFacade.x - vExtrude);
    float opening = winX * winY * aboveBase * belowTop * panes;

    float revealX = smoothstep(insetX - 0.07 - fw.x, insetX - fw.x, f.x);
    revealX *= smoothstep(1.0 - insetX + 0.07 + fw.x, 1.0 - insetX + fw.x, f.x);
    float revealY = smoothstep(insetLo - 0.06 - fw.y, insetLo - fw.y, f.y);
    revealY *= smoothstep(1.0 - insetHi + 0.06 + fw.y, 1.0 - insetHi - fw.y, f.y);
    float reveal = revealX * revealY * aboveBase * belowTop * panes * (1.0 - opening);
    color *= mix(1.0, 0.78, reveal);

    float vary = hash12(id + vec2(vFacade.y * 17.3, 2.2));
    vec3 pane = vec3(GLASS_R0, GLASS_G0, GLASS_B0);
    pane = mix(pane, vec3(GLASS_R1, GLASS_G1, GLASS_B1), step(0.5, kind));
    pane = mix(pane, vec3(GLASS_R2, GLASS_G2, GLASS_B2), step(1.5, kind));
    float vMul = GLASS_VARY_LO + vary * GLASS_VARY_SPAN;
    float dMul = GLASS_DAY_LO + day * GLASS_DAY_SPAN;
    pane *= vMul * dMul * mix(1.0, 0.42, nightOnly);
    float sheen = smoothstep(0.46, 0.94, f.y) * mix(0.35, 1.0, day) * (1.0 - nightOnly);
    pane += vec3(0.05, 0.08, 0.13) * sheen;
    color = mix(color, pane, opening);

    // Daytime fragments skip the light hash. The branch is the same across a tile.
    if (night > 0.001) {
      float litChance = mix(LIT_BRICK, LIT_CONCRETE, step(0.5, kind));
      litChance = mix(litChance, LIT_GLASS, step(1.5, kind));
      float floorGate = hash12(vec2(vFacade.y * 9.0, id.y));
      litChance *= mix(0.22, 1.0, smoothstep(0.12, 0.40, floorGate));
      litChance *= mix(1.0, 0.28, step(0.86, vFacade.y));
      float lit = step(1.0 - litChance, hash12(id + vFacade.y * 13.1));
      float cool = step(0.78, hash12(id + 4.2));
      vec3 bulb = mix(vec3(1.70, 0.78, 0.24), vec3(1.20, 1.08, 0.82), cool);
      float glowPane = winX * winY * aboveBase * belowTop * (1.0 - roof);
      color += bulb * lit * nightOnly * glowPane * panes;
    }
  }

  // The cap is the wall colour, a touch lighter and warmer. A flat roof
  // keeps one sun (Tokyo's towers). A hip varies by which way it faces.
  // A slow sun sweep and, up close, a little grain stop the slab being one colour.
  float slope = 1.0 - smoothstep(0.68, 0.94, nrm.z);
  float facing = clamp((ndl - 0.2) * 1.8, 0.0, 1.0);
  float roofSpan = mix(0.58, 1.42, facing);
  float roofSun = mix(1.0, roofSpan, slope * (1.0 - overview));
  float roofCell = hash12(floor(vLocal.xy * 0.05) + vec2(vFacade.y * 9.2, 1.7));
  float grain = (roofCell - 0.5) * ROOF_GRAIN;
  float sweep = sin(dot(vLocal.xy, sunH) * 0.065 + vFacade.y * 6.283185) * ROOF_SWEEP;
  float roofDetail = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  float flatCap = smoothstep(0.72, 0.96, nrm.z);
  float towerAmt = smoothstep(TOWER_LO, TOWER_HI, vFacade.x);
  vec3 terrace = ROOF_GRAVEL;
  if (towerAmt > 0.65) terrace = ROOF_MECHANICAL;
  else if (flatCap < 0.45 && vFacade.x < 28.0) terrace = vFacade.y < 0.46 ? ROOF_SLATE : ROOF_CLAY;
  else if (vFacade.y > 0.84 && vFacade.x < 55.0) terrace = ROOF_PLANTED;
  else if (vFacade.y > 0.48) terrace = ROOF_MEMBRANE;
  vec3 roofCol = color * vec3(${Jt()}) * roofSun;
  roofCol *= terrace;
  roofCol *= max(0.55, 1.0 + grain * roofDetail + sweep);
  color = mix(color, roofCol, roof);
  vec3 shaft = mix(vec3(1.0), SHAFT_COOL, towerAmt);
  color *= mix(shaft, vec3(1.0), roof);
  float fromTop = 1.0 - clamp(vExtrude / max(vFacade.x, 1.0), 0.0, 1.0);
  float inCrown = 1.0 - smoothstep(CROWN_BAND * 0.40, CROWN_BAND, fromTop);
  float crown = 1.0 - (1.0 - CROWN_SHADE) * inCrown * towerAmt;
  color *= mix(crown, 1.0, roof);
  // Parapet: a shadow under the coping, then a light stone lip. A short
  // building that is only a few pixels tall skips it, so the wide view
  // does not grow a bright speck on every roof.
  float buildingPx = vFacade.x / wallPx;
  float edgeOn = smoothstep(8.0, 14.0, buildingPx) * (1.0 - smoothstep(0.25, 0.9, overview));
  float topPx = (vFacade.x - vExtrude) / wallPx;
  float lip = (1.0 - smoothstep(0.2, 1.8, topPx)) * (1.0 - roof) * edgeOn;
  float capShadow = smoothstep(1.2, 2.3, topPx) * (1.0 - smoothstep(2.7, 4.6, topPx));
  capShadow *= (1.0 - roof) * edgeOn;
  color *= mix(1.0, 0.55, capShadow);
  color += color * 0.24 * lip;

  float crease = smoothstep(0.06, 0.4, length(fwidth(normalize(n))));
  color *= mix(1.0, mix(0.78, 1.0, overview), clamp(crease, 0.0, 1.0));
  float graze = smoothstep(0.16, 0.0, abs(n.z));
  color *= mix(1.0, mix(0.82, 1.0, overview), graze);
  // Up close, a short row still shares one extra sun so neighbours separate.
  // The city frame already has a face shade, so the extra sun stays off there.
  // The cap of a low block is a little warmer, stone in the picture rather than a cool sheet.
  float low = 1.0 - smoothstep(26.0, 48.0, vFacade.x);
  float close = smoothstep(BAY_FADE_PX, BAY_FULL_PX, floorPx);
  color *= mix(1.0, factor, low * close);
  float cap = smoothstep(0.72, 0.96, vExtrude / max(vFacade.x, 0.5));
  color *= mix(vec3(1.0), vec3(${Yt()}), cap * low);
  float haze = smoothstep(
    uEdge0 * HAZE_EDGE0,
    max(uEdge1 * HAZE_EDGE1, uEdge0 * HAZE_EDGE0 + 1.0),
    dist
  );
  float luma = dot(color, vec3(0.30, 0.50, 0.20));
  vec3 fog = vec3(luma * 0.90 + 0.07, luma * 0.93 + 0.08, luma * 0.86 + 0.13);
  color = mix(color, fog, haze * HAZE_TAKE);
  gl_FragColor = vec4(max(color, vec3(0.0)), 1.0);
}
`})}var Qt={beige:{r:.83,g:.76,b:.62},white:{r:.9,g:.89,b:.86},gray:{r:.62,g:.64,b:.66},grey:{r:.62,g:.64,b:.66},brown:{r:.52,g:.4,b:.3},red:{r:.62,g:.32,b:.28},yellow:{r:.78,g:.68,b:.38},orange:{r:.74,g:.46,b:.26},blue:{r:.42,g:.52,b:.66},green:{r:.4,g:.52,b:.4},black:{r:.32,g:.32,b:.34},pink:{r:.72,g:.56,b:.58},tan:{r:.72,g:.62,b:.46}};function $t(e){let t=e.trim();if(!t.startsWith(`#`))return null;let n=t.slice(1);return n.length===3&&/^[0-9a-fA-F]{3}$/.test(n)?{r:parseInt(n[0]+n[0],16)/255,g:parseInt(n[1]+n[1],16)/255,b:parseInt(n[2]+n[2],16)/255}:n.length===6&&/^[0-9a-fA-F]{6}$/.test(n)?{r:parseInt(n.slice(0,2),16)/255,g:parseInt(n.slice(2,4),16)/255,b:parseInt(n.slice(4,6),16)/255}:null}function en(e){if(typeof e!=`string`)return null;let t=e.trim().toLowerCase();return t?Qt[t]||$t(t):null}var tn=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile`;function nn(e,t,n){return`${tn}/${e}/${n}/${t}`}function rn(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o;return{x:(s-n)*a,y:(l-r)*a}}function an(e){if(e.length===0)return null;let t=e.length,n=e[0],r=e[e.length-1];t>1&&n.lat===r.lat&&n.lon===r.lon&&--t;let i=0,a=0,o=0;for(let n=0;n<t;n++){let t=e[n];Number.isFinite(t.lat)&&Number.isFinite(t.lon)&&(i+=t.lat,a+=t.lon,o++)}return o===0?null:{lat:i/o,lon:a/o}}function on(e,t,n){return n>.28&&n>e+.08&&n>t+.04}function sn(e,t,n){return e<.05&&t<.05&&n<.05||e*.3+t*.5+n*.2<.16}function cn(e,t,n,r,i){if(e.width<2||e.height<2)return null;let a=an(t);if(!a)return null;let o=rn(a.lat,a.lon,n,r,i,e.width),s=rn(a.lat,a.lon,n,r,i,e.height),c=Math.round(o.x),l=Math.round(s.y);if(c<0||l<0||c>=e.width||l>=e.height)return null;let u=0,d=0,f=0,p=0,m=0,h=0,g=0;for(let t=-2;t<=2;t++)for(let n=-2;n<=2;n++){let r=c+n,i=l+t;if(r<0||i<0||r>=e.width||i>=e.height)continue;let a=(i*e.width+r)*4,o=e.data[a]/255,s=e.data[a+1]/255,_=e.data[a+2]/255;g++,on(o,s,_)?m++:sn(o,s,_)?h++:(u+=o,d+=s,f+=_,p++)}return g>0&&m>g*.72&&p<6?{r:B.r,g:B.g,b:B.b}:g===0||p<5||m>g*.5||h>g*.6?null:{r:u/p,g:d/p,b:f/p}}function ln(e,t,n,r,i){for(let a of e)a.roof=cn(t,a.ring,n,r,i)}function un(e){let t=document.createElement(`canvas`);t.width=e.width,t.height=e.height;let n=t.getContext(`2d`,{willReadFrequently:!0});if(!n)return{width:0,height:0,data:new Uint8ClampedArray};n.drawImage(e,0,0);let r=n.getImageData(0,0,e.width,e.height);return{width:r.width,height:r.height,data:r.data}}var dn=`vec3(0.03, 0.04, 0.12)`;function fn(){let e=new u({uniforms:{uBase:{value:0},uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,premultipliedAlpha:!0,toneMapped:!1,side:0,blending:4,polygonOffset:!0,polygonOffsetFactor:-4,polygonOffsetUnits:-4,vertexShader:`
varying vec2 vUv;
uniform float uBase;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, uBase * uHeightScale + 2.0);
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
varying vec2 vUv;
uniform float uNight;
void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float edge = 1.0 - smoothstep(0.72, 1.0, length(p));
  float amt = clamp(uNight, 0.0, 1.0) * edge;
  vec3 factor = mix(vec3(1.0), ${dn}, amt);
  gl_FragColor = vec4(factor, 1.0);
}
`}),t=new a(new c(1,48),e);return t.name=`city-night-ground`,t.frustumCulled=!1,t.renderOrder=2,t.visible=!1,{mesh:t,material:e}}var pn={motorway:{halfWidth:22,gain:.72},trunk:{halfWidth:18,gain:.62},primary:{halfWidth:16,gain:.55},secondary:{halfWidth:13,gain:.46},tertiary:{halfWidth:11,gain:.4},minor:{halfWidth:10,gain:.36},residential:{halfWidth:10,gain:.36},busway:{halfWidth:9,gain:.3},service:{halfWidth:6,gain:.2},pedestrian:{halfWidth:4.5,gain:.14}};function mn(e,t){if(t===`tunnel`||typeof e!=`string`)return null;let n=pn[e];return n?t===`bridge`?{halfWidth:Math.round(n.halfWidth*.55*10)/10,gain:Math.round(n.gain*.7*100)/100}:n:null}function hn(e,t){if(e.length===0)return[];let n=t*t,r=[e[0]];for(let t=1;t<e.length;t++){let i=r[r.length-1],a=e[t],o=a.east-i.east,s=a.north-i.north;(t===e.length-1||o*o+s*s>=n)&&r.push(a)}return r}function gn(e,t,n){let r=hn(e,8);if(r.length<2||!(t>0)||!(n>0))return null;let i=[],a=[],o=0;for(let e=0;e<r.length-1;e++){let s=r[e],c=r[e+1],l=c.east-s.east,u=c.north-s.north,d=Math.hypot(l,u);if(!(d>.4))continue;let f=-u/d,p=l/d,m=i.length,h=(e,r,a)=>{i.push({east:e.east+f*t*r,north:e.north+p*t*r,base:e.base,side:r,gain:n,along:a})};h(s,1,o),h(s,-1,o),h(c,1,o+d),h(c,-1,o+d),a.push(m,m+1,m+2,m+1,m+3,m+2),o+=d}return i.length===0?null:{verts:i,indices:a}}var _n=Math.PI/180,vn=6371e3;function yn(e,t,n,r){let i=(e-n)*_n*vn;return{east:(t-r)*_n*vn*Math.cos(n*_n),north:i}}function bn(e,t,i){let a=[],o=[],c=[],l=[],u=[],d=[];for(let n of e){if(n.points.length<2)continue;let e=n.points[0].glow,r=gn(n.points.map(e=>{let n=yn(e.lat,e.lon,t,i);return{east:n.east,north:n.north,base:e.base}}),e.halfWidth,e.gain);if(!r)continue;let s=a.length/3;for(let e of r.verts)a.push(e.east,e.north,0),o.push(e.base),c.push(e.side),l.push(e.gain),u.push(e.along);for(let e of r.indices)d.push(e+s)}if(a.length===0)return null;let f=new s;return f.setAttribute(`position`,new r(a,3)),f.setAttribute(`aBase`,new r(o,1)),f.setAttribute(`aSide`,new r(c,1)),f.setAttribute(`aGain`,new r(l,1)),f.setAttribute(`aAlong`,new r(u,1)),f.setIndex(new n(d,1)),f.computeBoundingSphere(),f.boundingSphere&&(f.boundingSphere.radius+=800),f}function xn(){return new u({uniforms:{uHeightScale:{value:1},uNight:{value:0}},transparent:!0,depthWrite:!1,toneMapped:!1,side:0,blending:2,polygonOffset:!0,polygonOffsetFactor:-3,polygonOffsetUnits:-3,vertexShader:`
attribute float aBase;
attribute float aSide;
attribute float aGain;
attribute float aAlong;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uHeightScale;
void main() {
  vec3 lifted = vec3(position.x, position.y, aBase * uHeightScale + 0.7);
  vSide = aSide;
  vGain = aGain;
  vAlong = aAlong;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(lifted, 1.0);
}
`,fragmentShader:`
precision highp float;
varying float vSide;
varying float vGain;
varying float vAlong;
uniform float uNight;
void main() {
  float d = abs(vSide);
  float core = exp(-d * d * 6.0);
  float spill = exp(-d * d * 0.85);
  // About 28 m between lamps. The street never goes fully dark between them.
  float pool = pow(max(0.5 + 0.5 * cos(vAlong * 0.224), 0.0), 2.2);
  float lamp = mix(0.55, 1.0, pool);
  vec3 sodium = vec3(1.15, 0.55, 0.16);
  vec3 led = vec3(0.7, 0.82, 1.05);
  vec3 col = mix(sodium, led, 0.18);
  col *= (core * 1.35 + spill * 0.7) * lamp * vGain * uNight;
  if (max(col.r, max(col.g, col.b)) < 0.004) discard;
  gl_FragColor = vec4(col, 1.0);
}
`})}var Sn=127,Cn=16384,wn=8e6;function Tn(e,t,n){let r=0;for(let t=0;t<e;t++)r+=(1<<t)*(1<<t);let i=0,a=1<<e,o=a>>1;for(;o>0;){let e=+((t&o)>0),r=+((n&o)>0);i+=o*o*(3*e^r),[t,n]=En(a,t,n,e,r),o>>=1}return r+i}function En(e,t,n,r,i){return i===0?(r===1&&(t=e-1-t,n=e-1-n),[n,t]):[t,n]}function G(e,t){let n=0,r=0,i=t;for(;i<e.length&&r<=56;){let t=e[i];if(i+=1,n+=(t&127)*2**r,!(t&128))return{value:n,index:i};r+=7}throw Error(`Bad PMTiles number`)}function Dn(e){let t=0,n=G(e,t);t=n.index;let r=n.value,i=[],a=0;for(let n=0;n<r;n++){let n=G(e,t);t=n.index,a+=n.value,i.push(a)}let o=[];for(let n=0;n<r;n++){let n=G(e,t);t=n.index,o.push(n.value)}let s=[];for(let n=0;n<r;n++){let n=G(e,t);t=n.index,s.push(n.value)}let c=[];for(let n=0;n<r;n++){let r=G(e,t);t=r.index;let a=r.value===0&&n>0?c[n-1].offset+c[n-1].length:r.value-1;c.push({tileId:i[n],runLength:o[n],length:s[n],offset:a})}return c}function On(e,t){let n=0,r=e.length-1,i=null;for(;n<=r;){let a=n+r>>1,o=e[a];o.tileId<=t?(i=o,n=a+1):r=a-1}return i&&(i.runLength===0||t<i.tileId+i.runLength)?i:null}function kn(e){if(e.length<Sn)throw Error(`Short PMTiles header`);if(String.fromCharCode(e[0],e[1],e[2],e[3],e[4],e[5],e[6])!==`PMTiles`||e[7]!==3)throw Error(`Not a PMTiles v3 archive`);let t=new DataView(e.buffer,e.byteOffset,e.byteLength);return{rootOffset:Number(t.getBigUint64(8,!0)),rootLength:Number(t.getBigUint64(16,!0)),leafOffset:Number(t.getBigUint64(40,!0)),tileOffset:Number(t.getBigUint64(56,!0)),internalCompression:e[97],tileCompression:e[98],minZoom:e[100],maxZoom:e[101]}}async function An(e,t){if(t===0||t===1)return e;if(t!==2)throw Error(`Unsupported PMTiles compression`);let n=new Uint8Array(e),r=new Blob([n]).stream().pipeThrough(new DecompressionStream(`gzip`));return new Uint8Array(await new Response(r).arrayBuffer())}async function jn(e,t,n){if(!(n>0)||n>wn)throw Error(`PMTiles range`);let r=t+n-1,i=await fetch(e,{headers:{Range:`bytes=${t}-${r}`},cache:`force-cache`});if(i.status!==206)throw await i.body?.cancel(),Error(`PMTiles range was not partial`);let a=new Uint8Array(await i.arrayBuffer());if(a.byteLength!==n)throw Error(`PMTiles range length`);return a}var Mn=class{url;header=null;root=null;opening=null;leaves=new Map;constructor(e){this.url=e}async ready(){this.root&&this.header||(this.opening||=this.loadHeader().finally(()=>{this.opening=null}),await this.opening)}async loadHeader(){let e=await jn(this.url,0,Cn),t=kn(e),n=t.rootOffset+t.rootLength;if(n>e.length)throw Error(`PMTiles root does not fit`);let r=await An(e.subarray(t.rootOffset,n),t.internalCompression);this.header=t,this.root=Dn(r)}async getTile(e,t,n){await this.ready();let r=this.header,i=this.root;if(!r||!i||e<r.minZoom||e>r.maxZoom)return null;let a=Tn(e,t,n),o=On(i,a);return!o||o.runLength===0&&(o=On(await this.leaf(o.offset,o.length),a),!o||o.runLength===0)?null:An(await jn(this.url,r.tileOffset+o.offset,o.length),r.tileCompression)}leaf(e,t){let n=this.leaves.get(e);if(n)return n;let r=(async()=>{let n=this.header;if(!n)throw Error(`PMTiles header`);return Dn(await An(await jn(this.url,n.leafOffset+e,t),n.internalCompression))})();return this.leaves.set(e,r),r}},Nn=`https://stac.overturemaps.org/catalog.json`,Pn=`https://tiles.overturemaps.org`,Fn=`2026-11-18.0`,In=/^\d{4}-\d{2}-\d{2}\.\d+$/;function Ln(e){return In.test(e)?`${Pn}/${e}/buildings.pmtiles`:null}async function Rn(){let e=await fetch(Nn,{cache:`force-cache`});if(!e.ok)return null;let t=await e.json();return typeof t.latest==`string`?t.latest:null}async function zn(){let e=[];try{let t=await Rn();t&&e.push(t)}catch{}e.includes(Fn)||e.push(Fn);for(let t of e){let e=Ln(t);if(e)try{let t=new Mn(e);return await t.ready(),t}catch{}}return null}function Bn(e){if(!e)return 12;let t=K(e.render_height);if(t!=null)return q(t);let n=K(e.height);if(n!=null)return q(n);let r=K(e.num_floors)??K(e[`building:levels`]);return r==null?12:q(r*3.2)}function Vn(e){return e?K(e.render_height)!=null||K(e.height)!=null||K(e.num_floors)!=null||K(e[`building:levels`])!=null:!1}function Hn(e){if(!e)return!1;let t=e.hide_3d;return t===!0||t===1||t===`true`||t===`1`}function Un(e){if(!e)return 0;let t=K(e.render_min_height);if(t!=null)return Math.max(0,t);let n=K(e.min_height);return n==null?0:Math.max(0,n)}function K(e){if(typeof e==`number`&&Number.isFinite(e)&&e>0)return e;if(typeof e==`string`&&e.trim().length>0){let t=Number(e);if(Number.isFinite(t)&&t>0)return t}return null}function q(e){return Math.min(420,Math.max(2,e))}var Wn=new Set([`roof`,`hut`,`garage`,`shed`,`carport`,`canopy`]);function Gn(e){if(typeof e!=`string`)return!0;let t=e.trim().toLowerCase();return!t||!Wn.has(t)}function Kn(e){let t=Math.sin((Number.isFinite(e)?e:0)*127.1+311.7)*43758.5453;return t-Math.floor(t)}function qn(e,t){if(!Number.isFinite(e)||e<80||e>8e3)return null;let n=Kn(t),r;r=e<180?n<.55?3:4:e<700?n<.45?5:6:e<2e3?5+Math.floor(n*3):4+Math.floor(n*2);let i=(n-.5)*1.4,a=r*3.2+i;return Math.round(q(a)*10)/10}function Jn(e){if(!(e>0)||!Number.isFinite(e))return 0;let t=Math.min(420,e);if(t>=100)return Math.round(t*10)/10;let n=2.1-t/100*1.1;return Math.round(Math.min(420,t*n)*10)/10}function Yn(e,t){if(!(e>0)||!Number.isFinite(e))return 0;if(!Number.isFinite(t)||t>=14)return e;let n=Math.max(16,t*2.8);return Math.min(e,Math.round(n*10)/10)}var Xn=3.4;function Zn(e,t){return!(e>0)||!Number.isFinite(e)?0:!Number.isFinite(t)||t<4||e>16||e<=3.4?e:Xn}var Qn=28;function $n(e,t,n,r,i=0){let a=t&&Number.isFinite(i)&&i>0?i:0,o=t&&Number.isFinite(e)&&e>0?e:qn(n,r)??0;if(!(o>0))return 0;let s=Math.round(Math.min(420,o)*10)/10;return a>0||s>=Qn?s:Jn(o)}var J=111320;function Y(e){if(e.length<3)return 0;let t=e[0].lat*Math.PI/180,n=J*Math.cos(t),r=0;for(let t=0;t<e.length;t++){let i=e[t],a=e[(t+1)%e.length];r+=i.lon*n*(a.lat*J)-a.lon*n*(i.lat*J)}return r/2}function er(e){return e===!0||e===1||e===`true`||e===`1`}function tr(e){let t=e??{},n=typeof t.id==`string`?t.id:null,r=typeof t.building_id==`string`?t.building_id:null,i=typeof t.roof_shape==`string`?t.roof_shape:null,a=typeof t.roof_height==`number`&&Number.isFinite(t.roof_height)?t.roof_height:null;return{skip:er(t.is_underground),hasParts:er(t.has_parts),id:n,parentId:r,height:Bn(t),known:Vn(t),minH:Un(t),roofShape:i,roofHeight:a,colour:t.facade_color??t.colour??t.color}}function nr(e,t,n){return e&&t!=null&&n.has(t)}function rr(e){let t=e.filter(e=>e.length>=3&&Math.abs(Y(e))>=1),n=[],r=[];for(let e of t){let i=Math.abs(Y(e)),a=e[0],o=!1;for(let n of t)if(n!==e&&!(Math.abs(Y(n))<=i)&&X(a,n)){o=!0;break}o?r.push(e.slice()):n.push(e.slice())}if(n.length===0)return[];let i=n.map(e=>({outer:e,holes:[]}));for(let e of r){let t=e[0],n=-1,r=1/0;for(let e=0;e<i.length;e++){let a=Math.abs(Y(i[e].outer));a>=r||X(t,i[e].outer)&&(n=e,r=a)}n>=0&&i[n].holes.push(e)}return i}function X(e,t){let n=!1;for(let r=0,i=t.length-1;r<t.length;i=r++){let a=t[r],o=t[i];if(a.lat>e.lat==o.lat>e.lat)continue;let s=(o.lon-a.lon)*(e.lat-a.lat)/(o.lat-a.lat)+a.lon;e.lon<s&&(n=!n)}return n}function ir(e){let t=Math.abs(Y(e.outer));for(let n of e.holes)t-=Math.abs(Y(n));return t}function ar(e){let t=e.outer;if(t.length===0)return 0;let n=1/0,r=-1/0,i=1/0,a=-1/0;for(let e of t)e.lat<n&&(n=e.lat),e.lat>r&&(r=e.lat),e.lon<i&&(i=e.lon),e.lon>a&&(a=e.lon);let o=(n+r)/2*Math.PI/180,s=Math.abs(r-n)*J,c=Math.abs(a-i)*J*Math.cos(o);if(!Number.isFinite(s)||!Number.isFinite(c))return 0;let l=Math.min(s,c),u=Math.max(s,c),d=Math.abs(Y(t)),f=u>1?d/u:l;return Number.isFinite(f)?Math.min(l,f):l}function or(e,t,n,r,i,a){let o=2**i,s=(t+180)/360*o-n,c=e*Math.PI/180,l=(1-Math.log(Math.tan(c)+1/Math.cos(c))/Math.PI)/2*o-r,u=Math.min(a-1,Math.max(0,Math.floor(s*a)));return Math.min(a-1,Math.max(0,Math.floor(l*a)))*a+u}function sr(e){let t=1/0,n=-1/0,r=1/0,i=-1/0;for(let a of e.outer)a.lat<t&&(t=a.lat),a.lat>n&&(n=a.lat),a.lon<r&&(r=a.lon),a.lon>i&&(i=a.lon);return{minLat:t,maxLat:n,minLon:r,maxLon:i}}function cr(e,t){return e.minLat<=t.maxLat&&e.maxLat>=t.minLat&&e.minLon<=t.maxLon&&e.maxLon>=t.minLon}function lr(e){let t=0,n=0;if(e.length===0)return{lat:0,lon:0};for(let r of e)t+=r.lat,n+=r.lon;return{lat:t/e.length,lon:n/e.length}}function ur(e,t){if(!X(t,e.outer))return!1;for(let n of e.holes)if(X(t,n))return!1;return!0}var Z=.003;function dr(e){let t=Math.floor(e.minLon/Z),n=Math.floor(e.maxLon/Z),r=Math.floor(e.minLat/Z),i=Math.floor(e.maxLat/Z),a=[];if((n-t+1)*(i-r+1)>64)return a;for(let e=t;e<=n;e++)for(let t=r;t<=i;t++)a.push(`${e}:${t}`);return a}function fr(e){let t=[],n=new Map;for(let r of e){if(!r.known)continue;let e=sr(r.shell),i=t.length;t.push({item:r,box:e,probe:lr(r.shell.outer)});for(let t of dr(e)){let e=n.get(t);e?e.push(i):n.set(t,[i])}}let r=[];for(let i of e){if(i.known){r.push(i);continue}let e=sr(i.shell),a=lr(i.shell.outer),o=new Set,s=!1;for(let r of dr(e)){let c=n.get(r);if(c){for(let n of c){if(o.has(n))continue;o.add(n);let r=t[n];if(cr(e,r.box)&&(ur(r.item.shell,a)||ur(i.shell,r.probe))){s=!0;break}}if(s)break}}s||r.push(i)}return r}function pr(e,t,n,r,i,a,o){let s=Number.isFinite(n)?Math.max(0,Math.floor(n)):0,c=Number.isFinite(r)?Math.max(0,Math.floor(r)):0,l=mr(e,s,i,a,o),u=s-l.length;if(u<=0)return l;let d=mr(t,Math.min(u,c),i,a,o);return l.concat(d)}function mr(e,t,n,r,i){if(e.length<=t)return e.slice();let a=Array.from({length:i},()=>[]);for(let t of e){let e=n(t);(!Number.isFinite(e)||e<0||e>=i)&&(e=0),a[e].push(t)}for(let e of a)e.sort((e,t)=>r(t)-r(e));let o=[],s=0;for(;o.length<t;){let e=!1;for(let n of a){let r=n[s];if(r&&(o.push(r),e=!0,o.length>=t))break}if(!e)break;s+=1}return o}var hr=2400,gr=8,_r=16,vr=4e3;async function yr(e,t,n,r,i,a=()=>Promise.resolve()){let[{VectorTile:o},{default:s}]=await Promise.all([f(()=>import(`./vector-tile-Dz4c_bud.js`),[]),f(()=>import(`./pbf-CuBy8heg.js`),[])]),c=new o(new s(new Uint8Array(e))),l=i===`openfreemap`?xr(c,t,n,r):[];return{parts:await br(c,t,n,r,i,a),roads:l}}async function br(e,t,n,r,i,a){let o=i===`overture`?[`building`,`building_part`]:[`building`],s=[],c=0;for(let t of o){let n=e.layers[t];if(n)for(let e=0;e<n.length;e++){c+=1,c%500==0&&await a();let r=n.feature(e);if(r.type!==3)continue;let o=r.properties;i===`openfreemap`&&Hn(o)||s.push({feature:r,props:o,part:t===`building_part`})}}let l=new Set;if(i===`overture`)for(let e of s){if(!e.part)continue;let t=tr(e.props).parentId;t&&l.add(t)}let u=[],d=[];c=0;for(let o of s){c+=1,c%500==0&&await a();let s=tr(o.props);if(s.skip||i===`overture`&&!o.part&&nr(s.hasParts,s.id,l)||!s.known&&!Gn(o.props.class))continue;let f=o.part?`building_part`:`building`,p=e.layers[f]?.extent||4096,m=o.feature.loadGeometry().map(e=>e.map(e=>h(e.x,e.y,t,n,r,p)));for(let e of rr(m)){let t=ir(e);if(t<_r)continue;let n=0;for(let t of e.outer)n+=t.lat*1e3+t.lon;let r=s.known?Math.max(0,s.minH):0,i=ar(e),a=$n(s.height,s.known,t,n,r),o=Zn(Yn(a-r,i),r);if(a=Math.round((r+o)*10)/10,!(a-r>.5))continue;let c={shell:e,known:s.known,ring:e.outer,holes:e.holes,top:a,minH:r,seed:n,colour:s.colour,roofShape:s.roofShape,roofHeight:s.roofHeight};s.known?u.push(c):d.push(c)}}let f=fr([...u,...d]);return pr(f.filter(e=>e.known),f.filter(e=>!e.known),hr,800,e=>{let i=e.ring[0];return i?or(i.lat,i.lon,t,n,r,gr):0},e=>e.top,64)}function xr(e,t,n,r){let i=e.layers.transportation;if(!i)return[];let a=i.extent||4096,o=[];for(let e=0;e<i.length;e++){let s=i.feature(e);if(s.type!==2)continue;let c=s.properties,l=mn(c.class,c.brunnel);if(l)for(let e of s.loadGeometry()){if(!e||e.length<2)continue;let i=e.map(e=>h(e.x,e.y,t,n,r,a));o.push({points:i,glow:l})}}o.sort((e,t)=>t.glow.gain-e.glow.gain);let s=[],c=0;for(let e of o)c+e.points.length>vr||(s.push(e),c+=e.points.length);return s}var Sr=14,Q=2,Cr=25,wr=640;function $(){return new Promise(e=>{setTimeout(e,0)})}function Tr(e,t,n){let r=e.split(`/`),i=Number(r[1]),a=Number(r[2]),o=(Number.isFinite(i)?i:0)-t,s=(Number.isFinite(a)?a:0)-n;return o*o+s*s}var Er=class{parent;sampleElevation;terrainHeightScale;root;tiles=new Map;pending=new Map;inflight=new Set;shadeChain=Promise.resolve();archivePromise=null;material=Zt();streetsMaterial=xn();nightGround;nightGroundMaterial;visible=!1;constructor(e,n,r){this.parent=e,this.sampleElevation=n,this.terrainHeightScale=r,this.root=new t,this.root.name=`osm-buildings`,e.add(this.root),this.root.visible=!1;let i=fn();this.nightGround=i.mesh,this.nightGroundMaterial=i.material,this.root.add(this.nightGround)}shouldShow(e,t){return t>=5&&e>0&&e<200}update(e){let t=this.shouldShow(e.obliqueMpp,e.pitchDeg);if(this.visible=t,this.root.visible=t,this.syncNight(),!t)return;let n=this.terrainHeightScale();this.material.uniforms.uHeightScale.value=n,this.streetsMaterial.uniforms.uHeightScale.value=n,this.material.uniforms.uSunDir.value.copy(Ft());let r=ht(e.lat,Sr,Q);this.material.uniforms.uEdge0.value=r.start,this.material.uniforms.uEdge1.value=r.end;let[i,a]=m(e.lat,e.lon,Sr),o=new Set;for(let e=-2;e<=Q;e++)for(let t=-2;t<=Q;t++)o.add(g(Sr,i+e,a+t));for(let e of this.tiles.keys())o.has(e)||this.dropTile(e);for(let e of this.pending.keys())o.has(e)||this.pending.delete(e);let s=[...o].sort((e,t)=>Tr(e,i,a)-Tr(t,i,a));for(let e of s)if(!(this.tiles.has(e)||this.inflight.has(e)||this.pending.has(e))){if(this.tiles.size+this.inflight.size+this.pending.size>=Cr)break;this.loadTile(e)}for(let e of this.pending.keys())this.materialize(e);this.tickFades(),this.syncTileFade(e.lat,e.lon),this.root.updateMatrixWorld(!0)}dispose(){for(let e of[...this.tiles.keys()])this.dropTile(e);this.pending.clear(),this.nightGround.geometry.dispose(),this.nightGroundMaterial.dispose(),this.material.dispose(),this.streetsMaterial.dispose(),this.parent.remove(this.root)}syncNight(){this.streetsMaterial.uniforms.uNight.value=0;for(let e of this.tiles.values())e.streets&&(e.streets.visible=!1);this.nightGround.visible=!1}dropTile(e){let t=this.tiles.get(e);if(t){if(t.mesh){t.mesh.geometry.dispose();let e=t.mesh.material;e!==this.material&&!Array.isArray(e)&&e.dispose(),this.root.remove(t.mesh)}t.streets&&(t.streets.geometry.dispose(),this.root.remove(t.streets)),this.tiles.delete(e)}}buildingsArchive(){return this.archivePromise||=zn().catch(()=>null),this.archivePromise}async loadTile(e){let[t,n,r]=e.split(`/`).map(Number);this.inflight.add(e);try{let i=this.loadShade(t,n,r),a=await this.fetchFootprints(t,n,r);if(!a||!this.visible||(await $(),!this.visible))return;let o=await this.readOrFallback(a,n,r,t);if(!o||!this.visible)return;let s=await Promise.race([i,$().then(()=>null)]);s&&ln(o.parts,s,n,r,t),this.pending.set(e,o),this.materialize(e),s||this.applyShadeLater(e,n,r,t,i)}catch{}finally{this.inflight.delete(e)}}materialize(e){let t=this.pending.get(e);if(!t||this.tiles.has(e))return;let[n,r,i]=e.split(`/`).map(Number),o=_(r,i,n),s=this.terrainHeightScale(),c=v(this.sampleElevation(o.lat,o.lon),s);if(c==null)return;let l=[];for(let e of t.parts){let t=c,n=e.ring[0];if(n){let e=v(this.sampleElevation(n.lat,n.lon),s);e!=null&&(t=e)}let r=b(e.top,e.minH);r>.5&&l.push({ring:e.ring,holes:e.holes,extrudeM:r,baseRawM:y(t,e.minH),color:ct(e.top,e.seed,en(e.colour)),kind:ot(e.top,e.seed),seedUnit:st(e.seed),roofShape:e.roofShape,roofHeight:e.roofHeight,roof:e.roof??null})}let u=je(l,o.lat,o.lon,Ne(r,i,n)),d=this.buildStreets(t.roads,o,s,c);if(!u&&!d){this.pending.delete(e);return}let f=null,p=null;if(u){let e=this.materialForMesh(),t=r+i&1;e.polygonOffsetFactor=-2-t,e.polygonOffsetUnits=-2-t*4,p=e.uniforms.uFade,f=new a(u,e),f.frustumCulled=!0,f.layers.enable(1),Pe(f,o.lat,o.lon),this.root.add(f)}this.tiles.set(e,{mesh:f,streets:d,key:e,fade:p,born:null,parts:l,origin:o,tx:r,ty:i}),this.pending.delete(e),this.root.updateMatrixWorld(!0)}materialForMesh(){let t=this.material.clone();return t.uniforms.uSunDir=this.material.uniforms.uSunDir,t.uniforms.uHeightScale=this.material.uniforms.uHeightScale,t.uniforms.uEdge0=this.material.uniforms.uEdge0,t.uniforms.uEdge1=this.material.uniforms.uEdge1,t.uniforms.uFade={value:0},t.uniforms.uAim={value:new e},t.transparent=!1,t.depthWrite=!0,t}applyShadeLater(e,t,n,r,i){i.then(i=>{if(!i)return;let a=this.pending.get(e);if(a){ln(a.parts,i,t,n,r);return}let o=this.tiles.get(e);o?.mesh&&o.parts.length!==0&&(ln(o.parts,i,t,n,r),Me(o.mesh.geometry,o.parts))})}loadShade(e,t,n){let r=this.shadeChain.then(async()=>{await $();try{let r=await fetch(nn(e,t,n),{cache:`force-cache`});if(!r.ok)return null;let i=await r.blob(),a=await createImageBitmap(i);try{return un(a)}finally{a.close()}}catch{return null}});return this.shadeChain=r.then(()=>void 0,()=>void 0),r}tickFades(){if(!this.visible)return;let e=performance.now();for(let t of this.tiles.values()){if(!t.fade||t.fade.value>=1||!t.mesh)continue;t.born??=e;let n=Math.min(1,(e-t.born)/wr),r=n*n*(3-2*n);t.fade.value=r}}syncTileFade(t,n){let r=Math.PI/180;for(let i of this.tiles.values()){if(!i.mesh)continue;let a=i.mesh.material;if(!(a instanceof u))continue;let o=a.uniforms.uAim?.value;if(o instanceof e){let e=(t-i.origin.lat)*r*6371e3,a=(n-i.origin.lon)*r*6371e3*Math.cos(i.origin.lat*r);o.set(a,e)}(a.transparent||!a.depthWrite)&&(a.transparent=!1,a.depthWrite=!0,a.needsUpdate=!0)}}buildStreets(e,t,n,r){if(e.length===0)return null;let i=[];for(let t of e){let e=[];for(let i of t.points){let a=r,o=v(this.sampleElevation(i.lat,i.lon),n);o!=null&&(a=o),e.push({lat:i.lat,lon:i.lon,base:a,glow:t.glow})}e.length>=2&&i.push({points:e})}let o=bn(i,t.lat,t.lon);if(!o)return null;let s=new a(o,this.streetsMaterial);s.name=`street-lights`,s.frustumCulled=!0,s.layers.enable(1),s.renderOrder=4;let c=this.streetsMaterial.uniforms.uNight.value;return s.visible=typeof c==`number`&&c>.02,Pe(s,t.lat,t.lon),this.root.add(s),s}async fetchFootprints(e,t,n){let r=await this.buildingsArchive();if(r)try{let i=await r.getTile(e,t,n);if(i){let e=new Uint8Array(i.byteLength);return e.set(i),{bytes:e.buffer,source:`overture`}}}catch{}let i=await this.fetchOpenFreeMap(e,t,n);return i?{bytes:i,source:`openfreemap`}:null}async readOrFallback(e,t,n,r){try{return await yr(e.bytes,t,n,r,e.source,$)}catch{if(e.source!==`overture`)return null}let i=await this.fetchOpenFreeMap(r,t,n);return i?yr(i,t,n,r,`openfreemap`,$):null}async fetchOpenFreeMap(e,t,n){try{let r=await fetch(`https://tiles.openfreemap.org/planet/latest/${e}/${t}/${n}.pbf`);return r.ok?await r.arrayBuffer():null}catch{return null}}};export{g as a,m as i,Pt as n,h as r,Er as t};