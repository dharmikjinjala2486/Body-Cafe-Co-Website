/* Art direction continues onto browsing and product pages; editorial art carries no product claims. */
(function(){'use strict';const S=window.BCCSite,assets={b:'ritual-detail'};
function panel(design){return '<section class="df-editorial"><img src="/web/media/campaign/'+assets[design]+'.webp" alt="Body Café Co. campaign study of everyday life" width="1536" height="1024" loading="lazy" decoding="async"><div><p class="df-kicker">Body Café Co. / Everyday studies</p><h2>'+'The everyday,<br>considered.'+'</h2><p>Knowing what’s in a product is a good place to start. Our approach makes room for clear details and better questions.</p><a href="/story">Discover our approach ↗</a></div></section>';}
for(const key of ['b']){const old=S.themes[key];if(!old)continue;S.themes[key]={...old,home:ctx=>{const html=old.home(ctx),markers={b:'<section id="shop"'},i=html.indexOf(markers[key]);return i<0?html+panel(key):html.slice(0,i)+panel(key)+html.slice(i);},shop:ctx=>old.shop(ctx)+panel(key)};}
const oldPdp=window.BCCProductPage;function render(ctx){return oldPdp(ctx)+(assets[ctx.design]?panel(ctx.design):'');}window.BCCProductPage=Object.assign(render,oldPdp);
})();
