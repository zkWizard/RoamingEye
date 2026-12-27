import{n as e}from"./analytics-BWMq46a4.js";import{i as t,s as n}from"./shareLink-Cmkqo9Gh.js";import{t as r}from"./comparePlacesBridge-DpoOb-Fj.js";import{a as i,n as a}from"./experienceExclusive-C7ldnfiL.js";import{a as o,c as s,i as c,o as l,r as u,s as d,t as f}from"./lookup-C_itMPtF.js";function p(e,t){if(!(e instanceof Date)||Number.isNaN(e.getTime()))return`Not available`;try{let n=new Intl.DateTimeFormat(`en-US`,{timeZone:t,hour:`numeric`,minute:`2-digit`,hour12:!0}).formatToParts(e),r=n.find(e=>e.type===`hour`)?.value,i=n.find(e=>e.type===`minute`)?.value,a=n.find(e=>e.type===`dayPeriod`)?.value?.toLowerCase();return!r||!i||!a?`Not available`:`${r}:${i} ${a}`}catch{return`Not available`}}function m(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function h(e,t){return`<div class="country-explorer__fact"><dt>${m(e)}</dt><dd>${m(t)}</dd></div>`}function g(e){let t=e.selected,n=p(e.now,t.timeZone);return`<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${m(e.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${function(e,t,n){return e.length===0?`<p class="country-explorer__empty">No country matches that search.</p>`:`<div class="country-explorer__matches${n.trim()?` is-filtered`:``}" role="list">${e.map(e=>{let n=e.id===t?`true`:`false`;return`<button type="button" class="country-explorer__match" role="listitem" data-country-id="${m(e.id)}" aria-pressed="${n}"><span class="country-explorer__flag" aria-hidden="true">${m(u(e.iso2))}</span> ${m(e.name)}</button>`}).join(``)}</div>`}(e.matches,t.id,e.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${m(u(t.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${m(t.name)}</h3>
          <p class="country-explorer__region">${m(t.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${h(`Capital`,t.capital)}
        ${h(`Local time`,`${n} in ${t.capital}`)}
        ${h(`Population`,c(t.population))}
        ${h(`Languages`,t.languages)}
        ${h(`Money`,t.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${m(t.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__share" data-share-country>Share this spot</button>
        <button type="button" class="country-explorer__over-time" data-over-time-country>See it over time</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`}var _=1.15,v=.42;function y(){let e=document.getElementById(`my-places`);e&&(e.hidden=!0),document.querySelector(`#my-places-button`)?.setAttribute(`aria-expanded`,`false`);let t=document.getElementById(`happening-now-drawer`);t&&(t.hidden=!0);let n=document.getElementById(`happening-now-detail`);n&&(n.hidden=!0),document.querySelector(`#happening-now`)?.setAttribute(`aria-expanded`,`false`),document.querySelector(`.near-here__close`)?.click(),document.querySelector(`[data-close-clocks]`)?.click(),document.querySelector(`[data-close-finder]`)?.click(),document.querySelector(`.extremes__close`)?.click(),document.querySelector(`.aurora-panel__close`)?.click(),document.querySelector(`.guess-where__close`)?.click(),document.querySelector(`.ocean-currents__close`)?.click(),r()}function b(r){let c=document.createElement(`div`);c.className=`country-explorer`,c.id=`country-explorer`,c.hidden=!0,document.body.append(c);let u=``,p=s[0],m,h=document.querySelector(`#countries-button`),b=()=>d(u),x=e=>{let t=c.querySelector(`[data-country-search]`)?.selectionStart??u.length;if(c.innerHTML=g({query:u,matches:b(),selected:p,now:new Date}),e){let e=c.querySelector(`[data-country-search]`);e?.focus(),e?.setSelectionRange(t,t)}},S=()=>{m!==void 0&&(clearInterval(m),m=void 0)},C=()=>{S(),m=setInterval(()=>{if(c.hidden)return;let e=document.activeElement?.matches(`[data-country-search]`)===!0;x(e)},15e3)},w=e=>{r.dismissWelcome(),r.flyTo(e.capitalLat,e.capitalLon,_)},T=(e,t)=>{p=e,b().some(t=>t.id===e.id)||(u=``),x(!1),r.announce(`${e.name}. ${e.knownFor}`),t&&w(e)},E=()=>{c.hidden||(c.hidden=!0,S(),h?.setAttribute(`aria-expanded`,`false`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`false`),h?.focus())},D=()=>{i(`countries`,E),a(`countries`),y(),c.hidden=!1,h?.setAttribute(`aria-expanded`,`true`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`true`),x(!1),C(),c.querySelector(`[data-close-countries]`)?.focus()};return c.addEventListener(`click`,i=>{let a=i.target;if(!a)return;if(a.closest(`[data-close-countries]`)){E();return}let s=a.closest(`[data-country-id]`);if(s?.dataset.countryId){let e=f(s.dataset.countryId);e&&T(e,!0)}else if(a.closest(`[data-fly-capital]`))r.dismissWelcome(),r.flyTo(p.capitalLat,p.capitalLon,v),r.announce(`Flying to ${p.capital}`);else if(a.closest(`[data-share-country]`)){let r=a.closest(`[data-share-country]`);n(location.href,p.name).then(n=>{n!==`cancelled`&&(e(`share`),r&&t(r,`Share this spot`,n))})}else a.closest(`[data-over-time-country]`)?window.dispatchEvent(new CustomEvent(`roamingeye:see-over-time`,{detail:{name:p.name,lat:p.capitalLat,lon:p.capitalLon}})):a.closest(`[data-next-country]`)?T(o(p.id,b()),!0):a.closest(`[data-random-country]`)&&T(l(p.id,b()),!0)}),c.addEventListener(`input`,e=>{let t=e.target;if(!(t instanceof HTMLInputElement)||!t.matches(`[data-country-search]`))return;u=t.value;let n=b();n.length>0&&!n.some(e=>e.id===p.id)&&(p=n[0],w(p)),x(!0)}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||c.hidden||E()}),{open:D,close:E,toggle(){c.hidden?D():E()},isOpen(){return!c.hidden},openCountry(e){let t=f(e);t&&(u=``,D(),T(t,!1))}}}export{b as mountCountryExplorerDrawer};