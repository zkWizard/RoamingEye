import{n as e,r as t}from"./shareLink-CKwMi7-f.js";import{t as n}from"./comparePlacesBridge-DpoOb-Fj.js";import{i as r,n as i}from"./experienceExclusive-BoeZj5io.js";import{a,c as o,i as s,o as c,r as l,s as u,t as d}from"./lookup-C_itMPtF.js";function f(e,t){if(!(e instanceof Date)||Number.isNaN(e.getTime()))return`Not available`;try{let n=new Intl.DateTimeFormat(`en-US`,{timeZone:t,hour:`numeric`,minute:`2-digit`,hour12:!0}).formatToParts(e),r=n.find(e=>e.type===`hour`)?.value,i=n.find(e=>e.type===`minute`)?.value,a=n.find(e=>e.type===`dayPeriod`)?.value?.toLowerCase();return!r||!i||!a?`Not available`:`${r}:${i} ${a}`}catch{return`Not available`}}function p(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function m(e,t){return`<div class="country-explorer__fact"><dt>${p(e)}</dt><dd>${p(t)}</dd></div>`}function h(e){let t=e.selected,n=f(e.now,t.timeZone);return`<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${p(e.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${function(e,t,n){return e.length===0?`<p class="country-explorer__empty">No country matches that search.</p>`:`<div class="country-explorer__matches${n.trim()?` is-filtered`:``}" role="list">${e.map(e=>{let n=e.id===t?`true`:`false`;return`<button type="button" class="country-explorer__match" role="listitem" data-country-id="${p(e.id)}" aria-pressed="${n}"><span class="country-explorer__flag" aria-hidden="true">${p(l(e.iso2))}</span> ${p(e.name)}</button>`}).join(``)}</div>`}(e.matches,t.id,e.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${p(l(t.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${p(t.name)}</h3>
          <p class="country-explorer__region">${p(t.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${m(`Capital`,t.capital)}
        ${m(`Local time`,`${n} in ${t.capital}`)}
        ${m(`Population`,s(t.population))}
        ${m(`Languages`,t.languages)}
        ${m(`Money`,t.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${p(t.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__share" data-share-country>Share this spot</button>
        <button type="button" class="country-explorer__over-time" data-over-time-country>See it over time</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`}var g=1.15,_=.42;function v(){let e=document.getElementById(`my-places`);e&&(e.hidden=!0),document.querySelector(`#my-places-button`)?.setAttribute(`aria-expanded`,`false`);let t=document.getElementById(`happening-now-drawer`);t&&(t.hidden=!0),document.querySelector(`#happening-now`)?.setAttribute(`aria-expanded`,`false`),document.querySelector(`.near-here__close`)?.click(),document.querySelector(`[data-close-clocks]`)?.click(),document.querySelector(`[data-close-finder]`)?.click(),document.querySelector(`.extremes__close`)?.click(),document.querySelector(`.aurora-panel__close`)?.click(),document.querySelector(`.guess-where__close`)?.click(),document.querySelector(`.ocean-currents__close`)?.click(),n()}function y(n){let s=document.createElement(`div`);s.className=`country-explorer`,s.id=`country-explorer`,s.hidden=!0,document.body.append(s);let l=``,f=o[0],p,m=document.querySelector(`#countries-button`),y=()=>u(l),b=e=>{let t=s.querySelector(`[data-country-search]`)?.selectionStart??l.length;if(s.innerHTML=h({query:l,matches:y(),selected:f,now:new Date}),e){let e=s.querySelector(`[data-country-search]`);e?.focus(),e?.setSelectionRange(t,t)}},x=()=>{p!==void 0&&(clearInterval(p),p=void 0)},S=()=>{x(),p=setInterval(()=>{if(s.hidden)return;let e=document.activeElement?.matches(`[data-country-search]`)===!0;b(e)},15e3)},C=e=>{n.dismissWelcome(),n.flyTo(e.capitalLat,e.capitalLon,g)},w=(e,t)=>{f=e,y().some(t=>t.id===e.id)||(l=``),b(!1),n.announce(`${e.name}. ${e.knownFor}`),t&&C(e)},T=()=>{s.hidden||(s.hidden=!0,x(),m?.setAttribute(`aria-expanded`,`false`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`false`),m?.focus())},E=()=>{r(`countries`,T),i(`countries`),v(),s.hidden=!1,m?.setAttribute(`aria-expanded`,`true`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`true`),b(!1),S(),s.querySelector(`[data-close-countries]`)?.focus()};return s.addEventListener(`click`,r=>{let i=r.target;if(!i)return;if(i.closest(`[data-close-countries]`)){T();return}let o=i.closest(`[data-country-id]`);if(o?.dataset.countryId){let e=d(o.dataset.countryId);e&&w(e,!0)}else if(i.closest(`[data-fly-capital]`))n.dismissWelcome(),n.flyTo(f.capitalLat,f.capitalLon,_),n.announce(`Flying to ${f.capital}`);else if(i.closest(`[data-share-country]`)){let n=i.closest(`[data-share-country]`);t(location.href,f.name).then(t=>{n&&e(n,`Share this spot`,t)})}else i.closest(`[data-over-time-country]`)?window.dispatchEvent(new CustomEvent(`roamingeye:see-over-time`,{detail:{name:f.name,lat:f.capitalLat,lon:f.capitalLon}})):i.closest(`[data-next-country]`)?w(a(f.id,y()),!0):i.closest(`[data-random-country]`)&&w(c(f.id,y()),!0)}),s.addEventListener(`input`,e=>{let t=e.target;if(!(t instanceof HTMLInputElement)||!t.matches(`[data-country-search]`))return;l=t.value;let n=y();n.length>0&&!n.some(e=>e.id===f.id)&&(f=n[0],C(f)),b(!0)}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||s.hidden||T()}),{open:E,close:T,toggle(){s.hidden?E():T()},isOpen(){return!s.hidden},openCountry(e){let t=d(e);t&&(l=``,E(),w(t,!1))}}}export{y as mountCountryExplorerDrawer};