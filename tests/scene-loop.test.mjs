import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFileSync } from 'node:fs';
const source = readFileSync(new URL('../map/IPX/JS/scene-loop.js', import.meta.url), 'utf8');
const flush = async () => { for(let i=0;i<12;i++) await Promise.resolve(); };
async function setup({hidden=false,fail=false,blocked=false}={}) {
    const win={}, events={}, media={}; let finish, calls=0, signal, downloaded=false, revoked=false;
    const gate=new Promise(resolve=>{finish=resolve;});
    const video={dataset:{video:'selected-web30.mp4'},style:{},paused:true,readyState:4,
        classList:{add(){},remove(){}}, addEventListener(n,f){media[n]=f;},removeEventListener(n){delete media[n];},
        removeAttribute(n){delete this[n];},load(){},pause(){this.paused=true;},
        async play(){assert.ok(downloaded);if(blocked){blocked=false;throw Object.assign(new Error(),{name:'NotAllowedError'});}this.paused=false;media.playing?.();}};
    const img={src:'poster.webp',offsetWidth:384,offsetHeight:583,getAttribute:n=>n==='data-full'?'poster.jpg':'poster.webp',classList:{add(){}},addEventListener(){},removeEventListener(){}};
    const doc={dispatchEvent(){},hidden,getElementById:()=>img,querySelector:s=>s==='video.scene-video'?video:null,addEventListener(n,f){events[n]=f;},removeEventListener(n){delete events[n];}};
    vm.runInNewContext(source,{document:doc,window:{addEventListener(n,f){win[n]=f;},removeEventListener(){}},AbortController,CustomEvent:class{constructor(type,options){this.type=type;this.detail=options.detail;}},
        Image:class{set src(v){queueMicrotask(()=>this.onload?.());}},
        URL:{createObjectURL:()=> 'blob:complete',revokeObjectURL(){revoked=true;}},
        fetch:async(url,options)=>{assert.equal(url,video.dataset.video);calls++;signal=options.signal;return{ok:!fail,blob:async()=>{await gate;downloaded=true;return {};}};}
        // No canvas, animation timer, or cloning APIs: the loader must not use them.
    });
    const pending=win.DOMContentLoaded(); await flush();
    return{video,img,doc,win,events,media,pending,calls:()=>calls,signal:()=>signal,revoked:()=>revoked,finish:async()=>{finish();await flush();}};
}
test('image first, complete download, then native looping without extra players',async()=>{
    const a=await setup(); assert.equal(a.video.src,undefined);assert.equal(a.video.style.opacity,'0');assert.equal(a.img.src,'poster.jpg');
    await a.finish();await a.pending;assert.equal(a.video.loop,true);assert.equal(a.video.paused,false);assert.equal(a.video.style.opacity,'1');assert.equal(a.calls(),1);assert.equal(a.media.ended,undefined);
});
test('leaving cancels an unfinished download',async()=>{
    const a=await setup();a.win.pagehide();assert.equal(a.signal().aborted,true);await a.finish();await a.pending;assert.equal(a.video.src,undefined);assert.equal(a.video.paused,true);
});
test('hidden pages wait for selection and release media when hidden again',async()=>{
    const a=await setup({hidden:true});assert.equal(a.calls(),0);a.doc.hidden=false;a.events.visibilitychange();await flush();await a.finish();assert.equal(a.video.paused,false);
    a.doc.hidden=true;a.events.visibilitychange();assert.equal(a.video.paused,true);assert.equal(a.revoked(),true);assert.equal(a.video.src,undefined);
});
test('failed video keeps the image visible',async()=>{
    const a=await setup({fail:true});await a.pending;assert.equal(a.video.style.opacity,'0');assert.equal(a.img.src,'poster.jpg');
});
test('blocked autoplay retries on a gesture without downloading again',async()=>{
    const a=await setup({blocked:true});await a.finish();await a.pending;assert.equal(a.video.paused,true);await a.events.pointerdown();assert.equal(a.video.paused,false);assert.equal(a.calls(),1);
});

test('selecting another scene releases the old video and downloads only the requested source',async()=>{
    const a=await setup();await a.finish();await a.pending;
    a.events['scene:select']({detail:{source:'future.mp4'}});await flush();
    assert.equal(a.video.dataset.video,'future.mp4');assert.equal(a.calls(),2);assert.equal(a.revoked(),true);assert.equal(a.video.paused,false);
});
