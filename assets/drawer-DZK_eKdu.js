import{t as e}from"./comparePlacesBridge-DpoOb-Fj.js";import{n as t,t as n}from"./experienceExclusive-BJwqMGRM.js";import{a as r,c as i,i as a,o,r as s,s as c,t as l}from"./lookup-C_itMPtF.js";function u(e,t){if(!(e instanceof Date)||Number.isNaN(e.getTime()))return`Not available`;try{let n=new Intl.DateTimeFormat(`en-US`,{timeZone:t,hour:`numeric`,minute:`2-digit`,hour12:!0}).formatToParts(e),r=n.find(e=>e.type===`hour`)?.value,i=n.find(e=>e.type===`minute`)?.value,a=n.find(e=>e.type===`dayPeriod`)?.value?.toLowerCase();return!r||!i||!a?`Not available`:`${r}:${i} ${a}`}catch{return`Not available`}}function d(e){return e.replace(/&/g,`&amp;`).replace(/</g,`&lt;`).replace(/>/g,`&gt;`).replace(/"/g,`&quot;`)}function f(e,t,n){return e.length===0?`<p class="country-explorer__empty">No country matches that search.</p>`:`<div class="country-explorer__matches${n.trim()?` is-filtered`:``}" role="list">${e.map(e=>{let n=e.id===t?`true`:`false`;return`<button type="button" class="country-explorer__match" role="listitem" data-country-id="${d(e.id)}" aria-pressed="${n}"><span class="country-explorer__flag" aria-hidden="true">${d(s(e.iso2))}</span> ${d(e.name)}</button>`}).join(``)}</div>`}function p(e,t){return`<div class="country-explorer__fact"><dt>${d(e)}</dt><dd>${d(t)}</dd></div>`}function m(e){let t=e.selected,n=u(e.now,t.timeZone);return`<div class="country-explorer__panel" role="dialog" aria-modal="false" aria-labelledby="country-explorer-title">
    <div class="country-explorer__head">
      <div>
        <h2 id="country-explorer-title" class="country-explorer__title">Countries</h2>
        <p class="country-explorer__lead">Quick facts for everyday travel curiosity.</p>
      </div>
      <button type="button" class="country-explorer__close" data-close-countries aria-label="Close countries">Close</button>
    </div>
    <label class="country-explorer__search">
      <span class="country-explorer__search-label">Find a country</span>
      <input class="country-explorer__input" type="search" data-country-search value="${d(e.query)}" placeholder="Search by country or capital" autocomplete="off" />
    </label>
    ${f(e.matches,t.id,e.query)}
    <article class="country-explorer__card" aria-live="polite">
      <div class="country-explorer__identity">
        <p class="country-explorer__hero-flag" aria-hidden="true">${d(s(t.iso2))}</p>
        <div>
          <h3 class="country-explorer__name">${d(t.name)}</h3>
          <p class="country-explorer__region">${d(t.region)}</p>
        </div>
      </div>
      <dl class="country-explorer__facts">
        ${p(`Capital`,t.capital)}
        ${p(`Local time`,`${n} in ${t.capital}`)}
        ${p(`Population`,a(t.population))}
        ${p(`Languages`,t.languages)}
        ${p(`Money`,t.currency)}
      </dl>
      <p class="country-explorer__known-label">What it is known for</p>
      <p class="country-explorer__known">${d(t.knownFor)}</p>
      <div class="country-explorer__actions">
        <button type="button" class="country-explorer__fly" data-fly-capital>Fly to capital</button>
        <button type="button" class="country-explorer__next" data-next-country>Next country</button>
        <button type="button" class="country-explorer__random" data-random-country>Random country</button>
      </div>
    </article>
  </div>`}var h=1.15,g=.42;function _(){let t=document.getElementById(`my-places`);t&&(t.hidden=!0),document.querySelector(`#my-places-button`)?.setAttribute(`aria-expanded`,`false`);let n=document.getElementById(`happening-now-drawer`);n&&(n.hidden=!0),document.querySelector(`#happening-now`)?.setAttribute(`aria-expanded`,`false`),document.querySelector(`.near-here__close`)?.click(),document.querySelector(`[data-close-clocks]`)?.click(),document.querySelector(`[data-close-finder]`)?.click(),document.querySelector(`.extremes__close`)?.click(),document.querySelector(`.aurora-panel__close`)?.click(),document.querySelector(`.guess-where__close`)?.click(),document.querySelector(`.ocean-currents__close`)?.click(),e()}function v(e){let a=document.createElement(`div`);a.className=`country-explorer`,a.id=`country-explorer`,a.hidden=!0,document.body.append(a);let s=``,u=i[0],d,f=document.querySelector(`#countries-button`),p=()=>c(s),v=e=>{let t=a.querySelector(`[data-country-search]`)?.selectionStart??s.length;if(a.innerHTML=m({query:s,matches:p(),selected:u,now:new Date}),e){let e=a.querySelector(`[data-country-search]`);e?.focus(),e?.setSelectionRange(t,t)}},y=()=>{d!==void 0&&(clearInterval(d),d=void 0)},b=()=>{y(),d=setInterval(()=>{if(a.hidden)return;let e=document.activeElement?.matches(`[data-country-search]`)===!0;v(e)},15e3)},x=t=>{e.dismissWelcome(),e.flyTo(t.capitalLat,t.capitalLon,h)},S=(t,n)=>{u=t,p().some(e=>e.id===t.id)||(s=``),v(!1),e.announce(`${t.name}. ${t.knownFor}`),n&&x(t)},C=()=>{a.hidden||(a.hidden=!0,y(),f?.setAttribute(`aria-expanded`,`false`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`false`),f?.focus())},w=()=>{t(`countries`,C),n(`countries`),_(),a.hidden=!1,f?.setAttribute(`aria-expanded`,`true`),document.querySelector(`#explore-countries`)?.setAttribute(`aria-pressed`,`true`),v(!1),b(),a.querySelector(`[data-close-countries]`)?.focus()};return a.addEventListener(`click`,t=>{let n=t.target;if(!n)return;if(n.closest(`[data-close-countries]`)){C();return}let i=n.closest(`[data-country-id]`);if(i?.dataset.countryId){let e=l(i.dataset.countryId);e&&S(e,!0)}else n.closest(`[data-fly-capital]`)?(e.dismissWelcome(),e.flyTo(u.capitalLat,u.capitalLon,g),e.announce(`Flying to ${u.capital}`)):n.closest(`[data-next-country]`)?S(r(u.id,p()),!0):n.closest(`[data-random-country]`)&&S(o(u.id,p()),!0)}),a.addEventListener(`input`,e=>{let t=e.target;if(!(t instanceof HTMLInputElement)||!t.matches(`[data-country-search]`))return;s=t.value;let n=p();n.length>0&&!n.some(e=>e.id===u.id)&&(u=n[0],x(u)),v(!0)}),document.addEventListener(`keydown`,e=>{e.key!==`Escape`||a.hidden||C()}),{open:w,close:C,toggle(){a.hidden?w():C()},isOpen(){return!a.hidden},openCountry(e){let t=l(e);t&&(s=``,w(),S(t,!1))}}}export{v as mountCountryExplorerDrawer};