import{t as e}from"./comparePlacesBridge-DpoOb-Fj.js";import{a as t,c as n,i as r,o as i,r as a,s as o,t as s}from"./lookup-C_itMPtF.js";function c(e,t){if(!(e instanceof Date)||Number.isNaN(e.getTime()))return`Not available`;try{let n=new Intl.DateTimeFormat(`en-US`,{timeZone:t,hour:`numeric`,minute:`2-digit`,hour12:!0}).formatToParts(e),r=n.find(e=>e.type===`hour`)?.value,i=n.find(e=>e.type===`minute`)?.value,a=n.find(e=>e.type===`dayPeriod`)?.value?.toLowerCase();return!r||!i||!a?`Not available`:`${r}:${i} ${a}`}catch{return`Not available`}}function l(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function u(e,t,n){return e.length===0?`<p class="country-explorer__empty">No country matches that search.</p>`:`<div class="country-explorer__matches${n.trim()?` is-filtered`:``}" role="list">${e.map(e=>{let n=e.id===t?`true`:`false`;return`<button type="button" class="country-explorer__match" role="listitem" data-country-id="${l(e.id)}" aria-pressed="${n}"><span class="country-explorer__flag" aria-hidden="true">${l(a(e.iso2))}</span> ${l(e.name)}</button>`}).join(``)}</div>`}function d(e,t){return`<div class="country-explorer__fact"><dt>${l(e)}</dt><dd>${l(t)}</dd></div>`}function f(e){let t=e.selected,n=c(e.now,t.timeZone);return`<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${l(e.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${u(e.matches,t.id,e.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${l(a(t.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${l(t.name)}</h3>
          <p class="country-explorer__region">${l(t.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${d(`Capital`,t.capital)}
        ${d(`Local time`,`${n} in ${t.capital}`)}
        ${d(`Population`,r(t.population))}
        ${d(`Languages`,t.languages)}
        ${d(`Money`,t.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${l(t.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`}var p=1.15,m=.42;function h(){let t=document.getElementById(`my-places`);t&&(t.hidden=!0),document.querySelector(`#my-places-button`)?.setAttribute(`aria-expanded`,`false`);let n=document.getElementById(`happening-now-drawer`);n&&(n.hidden=!0),document.querySelector(`#happening-now`)?.setAttribute(`aria-expanded`,`false`),document.querySelector(`.near-here__close`)?.click(),document.querySelector(`[data-close-clocks]`)?.click(),document.querySelector(`[data-close-finder]`)?.click(),document.querySelector(`.extremes__close`)?.click(),document.querySelector(`.aurora-panel__close`)?.click(),document.querySelector(`.guess-where__close`)?.click(),document.querySelector(`.ocean-currents__close`)?.click(),e()}function g(e){let r=document.createElement(`div`);r.className=`country-explorer`,r.id=`country-explorer`,r.hidden=!0,document.body.append(r);let a=``,c=n[0],l,u=document.querySelector(`#countries-button`),d=()=>o(a),g=e=>{let t=r.querySelector(`[data-country-search]`)?.selectionStart??a.length;if(r.innerHTML=f({query:a,matches:d(),selected:c,now:new Date}),e){let e=r.querySelector(`[data-country-search]`);e?.focus(),e?.setSelectionRange(t,t)}},_=()=>{l!==void 0&&(clearInterval(l),l=void 0)},v=()=>{_(),l=setInterval(()=>{if(r.hidden)return;let e=document.activeElement?.matches(`[data-country-search]`)===!0;g(e)},15e3)},y=t=>{e.dismissWelcome(),e.flyTo(t.capitalLat,t.capitalLon,p)},b=(t,n)=>{c=t,d().some(e=>e.id===t.id)||(a=``),g(!1),e.announce(`${t.name}. ${t.knownFor}`),n&&y(t)},x=()=>{r.hidden||(r.hidden=!0,_(),u?.setAttribute(`aria-expanded`,`false`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`false`),u?.focus())},S=()=>{h(),r.hidden=!1,u?.setAttribute(`aria-expanded`,`true`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`true`),g(!1),v(),r.querySelector(`[data-close-countries]`)?.focus()};return r.addEventListener(`click`,n=>{let r=n.target;if(!r)return;if(r.closest(`[data-close-countries]`)){x();return}let a=r.closest(`[data-country-id]`);if(a?.dataset.countryId){let e=s(a.dataset.countryId);e&&b(e,!0)}else r.closest(`[data-fly-capital]`)?(e.dismissWelcome(),e.flyTo(c.capitalLat,c.capitalLon,m),e.announce(`Flying to ${c.capital}`)):r.closest(`[data-next-country]`)?b(t(c.id,d()),!0):r.closest(`[data-random-country]`)&&b(i(c.id,d()),!0)}),r.addEventListener(`input`,e=>{let t=e.target;if(!(t instanceof HTMLInputElement)||!t.matches(`[data-country-search]`))return;a=t.value;let n=d();n.length>0&&!n.some(e=>e.id===c.id)&&(c=n[0],y(c)),g(!0)}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||r.hidden||x()}),{open:S,close:x,toggle(){r.hidden?S():x()},isOpen(){return!r.hidden},openCountry(e){let t=s(e);t&&(a=``,S(),b(t,!1))}}}export{g as mountCountryExplorerDrawer};