/**
 * Keeps the landing header (`header.s-nav`) in step with the page: `data-scrolled` once the page moves,
 * `data-tone` from the `[data-nav-tone]` section under it, and exactly one logo shown (the `hidden`
 * attribute, so a stale stylesheet can't show both).
 *
 * It is a plain inline script in the root layout's <head>, not a React effect: it listens on the window
 * and looks the header up each time, so it works from the first scroll, across client navigations, and
 * even when the React bundle is slow or one of its chunks fails to load.
 */
export const navScript = `(function(){var raf=0;function update(){raf=0;var h=document.querySelector('header.s-nav');if(!h)return;h.setAttribute('data-scrolled',String(window.scrollY>8));var mid=h.offsetHeight/2,tone='light',m=document.querySelectorAll('[data-nav-tone]');for(var i=0;i<m.length;i++){var r=m[i].getBoundingClientRect();if(r.top<=mid&&r.bottom>mid){tone=m[i].getAttribute('data-nav-tone')||'light';break}}h.setAttribute('data-tone',tone);var imgs=h.querySelectorAll('.s-brand img');for(var j=0;j<imgs.length;j++){var onDark=(imgs[j].getAttribute('src')||'').indexOf('on-dark')>-1;imgs[j].hidden=onDark!==(tone!=='light')}}function schedule(){if(!raf)raf=requestAnimationFrame(update)}addEventListener('scroll',schedule,{passive:true});addEventListener('resize',schedule);addEventListener('pageshow',schedule);document.addEventListener('DOMContentLoaded',schedule)})();`;
