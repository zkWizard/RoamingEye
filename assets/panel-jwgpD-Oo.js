import{n as e}from"./copy-C70GB8it.js";function t(t){let n=document.createElement(`aside`);n.id=`aurora-panel`,n.className=`aurora-panel`,n.hidden=!0,n.setAttribute(`aria-label`,`Northern Lights tonight`),document.getElementById(`app`)?.append(n);let r=(t,r,i)=>{let a=t?.ratingLine??`Checking tonight`,o=t?.summary??`Looking up tonight's sky. The glow will appear in a moment.`,s=t?.solar??``,c=t?.bestTime??`Best after 10 PM local time`,l=t?.spots??[];n.innerHTML=`
      <div class="aurora-panel__head">
        <div>
          <p class="aurora-panel__kicker">Live aurora forecast</p>
          <h2 class="aurora-panel__title">Northern Lights</h2>
        </div>
        <button type="button" class="aurora-panel__close" aria-label="Close Northern Lights">Close</button>
      </div>
      <p class="aurora-panel__rating">${a}</p>
      <p class="aurora-panel__summary">${o}</p>
      <p class="aurora-panel__meta">${c}</p>
      ${s?`<p class="aurora-panel__meta aurora-panel__solar">${s}</p>`:``}
      ${r?`<p class="aurora-panel__preview-note">${e}</p>`:``}
      <div class="aurora-panel__toggle" role="group" aria-label="Tonight or a strong storm">
        <button type="button" class="aurora-panel__mode" data-preview="false" aria-pressed="${r?`false`:`true`}">Tonight</button>
        <button type="button" class="aurora-panel__mode" data-preview="true" aria-pressed="${r?`true`:`false`}">Strong storm preview</button>
      </div>
      <ul class="aurora-panel__spots">
        ${l.map(e=>`
          <li class="aurora-panel__spot">
            <div>
              <p class="aurora-panel__place">${e.spot.name}</p>
              <p class="aurora-panel__chance">${e.line}, ${e.spot.region}</p>
            </div>
            <button type="button" class="aurora-panel__fly" data-lat="${e.spot.lat}" data-lon="${e.spot.lon}" data-name="${e.spot.name}">Fly there</button>
          </li>`).join(``)}
      </ul>
      ${i?`<p class="aurora-panel__meta">Updating the live sky…</p>`:``}
    `},i=null,a=!1;return r(null,!1,!0),n.addEventListener(`click`,e=>{let n=e.target;if(!(n instanceof Element))return;if(n.closest(`.aurora-panel__close`)){t.onClose();return}let r=n.closest(`.aurora-panel__mode`);if(r){a=r.dataset.preview===`true`,t.onPreview(a);return}let i=n.closest(`.aurora-panel__fly`);if(!i)return;let o=Number(i.dataset.lat),s=Number(i.dataset.lon),c=i.dataset.name??`this place`;Number.isFinite(o)&&Number.isFinite(s)&&t.onFly(o,s,c)}),{root:n,show(){n.hidden=!1},hide(){n.hidden=!0},setLoading(e){r(i,a,e)},render(e,t){i=e,a=t,r(e,t,!1)}}}export{t as mountAuroraPanel};