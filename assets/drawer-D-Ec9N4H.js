import{a as e,c as t,i as n,o as r,r as i,s as a,t as o}from"./lookup-C_itMPtF.js";function s(e,t){if(!(e instanceof Date)||Number.isNaN(e.getTime()))return`Not available`;try{let n=new Intl.DateTimeFormat(`en-US`,{timeZone:t,hour:`numeric`,minute:`2-digit`,hour12:!0}).formatToParts(e),r=n.find(e=>e.type===`hour`)?.value,i=n.find(e=>e.type===`minute`)?.value,a=n.find(e=>e.type===`dayPeriod`)?.value?.toLowerCase();return!r||!i||!a?`Not available`:`${r}:${i} ${a}`}catch{return`Not available`}}function c(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function l(e,t,n){return e.length===0?`<p class="country-explorer__empty">No country matches that search.</p>`:`<div class="country-explorer__matches${n.trim()?` is-filtered`:``}" role="list">${e.map(e=>{let n=e.id===t?`true`:`false`;return`<button type="button" class="country-explorer__match" role="listitem" data-country-id="${c(e.id)}" aria-pressed="${n}"><span class="country-explorer__flag" aria-hidden="true">${c(i(e.iso2))}</span> ${c(e.name)}</button>`}).join(``)}</div>`}function u(e,t){return`<div class="country-explorer__fact"><dt>${c(e)}</dt><dd>${c(t)}</dd></div>`}function d(e){let t=e.selected,r=s(e.now,t.timeZone);return`<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${c(e.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${l(e.matches,t.id,e.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${c(i(t.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${c(t.name)}</h3>
          <p class="country-explorer__region">${c(t.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${u(`Capital`,t.capital)}
        ${u(`Local time`,`${r} in ${t.capital}`)}
        ${u(`Population`,n(t.population))}
        ${u(`Languages`,t.languages)}
        ${u(`Money`,t.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${c(t.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`}var f=1.15,p=.42;function m(){let e=document.getElementById(`my-places`);e&&(e.hidden=!0),document.querySelector(`#my-places-button`)?.setAttribute(`aria-expanded`,`false`);let t=document.getElementById(`happening-now-drawer`);t&&(t.hidden=!0),document.querySelector(`#happening-now`)?.setAttribute(`aria-expanded`,`false`),document.querySelector(`.near-here__close`)?.click(),document.querySelector(`[data-close-clocks]`)?.click(),document.querySelector(`[data-close-finder]`)?.click(),document.querySelector(`.extremes__close`)?.click(),document.querySelector(`.aurora-panel__close`)?.click(),document.querySelector(`.guess-where__close`)?.click(),document.querySelector(`.ocean-currents__close`)?.click()}function h(n){let i=document.createElement(`div`);i.className=`country-explorer`,i.id=`country-explorer`,i.hidden=!0,document.body.append(i);let s=``,c=t[0],l,u=document.querySelector(`#countries-button`),h=()=>a(s),g=e=>{let t=i.querySelector(`[data-country-search]`)?.selectionStart??s.length;if(i.innerHTML=d({query:s,matches:h(),selected:c,now:new Date}),e){let e=i.querySelector(`[data-country-search]`);e?.focus(),e?.setSelectionRange(t,t)}},_=()=>{l!==void 0&&(clearInterval(l),l=void 0)},v=()=>{_(),l=setInterval(()=>{if(i.hidden)return;let e=document.activeElement?.matches(`[data-country-search]`)===!0;g(e)},15e3)},y=e=>{n.dismissWelcome(),n.flyTo(e.capitalLat,e.capitalLon,f)},b=(e,t)=>{c=e,h().some(t=>t.id===e.id)||(s=``),g(!1),n.announce(`${e.name}. ${e.knownFor}`),t&&y(e)},x=()=>{i.hidden||(i.hidden=!0,_(),u?.setAttribute(`aria-expanded`,`false`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`false`),u?.focus())},S=()=>{m(),i.hidden=!1,u?.setAttribute(`aria-expanded`,`true`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`true`),g(!1),v(),i.querySelector(`[data-close-countries]`)?.focus()};return i.addEventListener(`click`,t=>{let i=t.target;if(!i)return;if(i.closest(`[data-close-countries]`)){x();return}let a=i.closest(`[data-country-id]`);if(a?.dataset.countryId){let e=o(a.dataset.countryId);e&&b(e,!0)}else i.closest(`[data-fly-capital]`)?(n.dismissWelcome(),n.flyTo(c.capitalLat,c.capitalLon,p),n.announce(`Flying to ${c.capital}`)):i.closest(`[data-next-country]`)?b(e(c.id,h()),!0):i.closest(`[data-random-country]`)&&b(r(c.id,h()),!0)}),i.addEventListener(`input`,e=>{let t=e.target;if(!(t instanceof HTMLInputElement)||!t.matches(`[data-country-search]`))return;s=t.value;let n=h();n.length>0&&!n.some(e=>e.id===c.id)&&(c=n[0],y(c)),g(!0)}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||i.hidden||x()}),{open:S,close:x,toggle(){i.hidden?S():x()},isOpen(){return!i.hidden},openCountry(e){let t=o(e);t&&(s=``,S(),b(t,!1))}}}export{h as mountCountryExplorerDrawer};