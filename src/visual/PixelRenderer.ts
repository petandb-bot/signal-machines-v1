import p5 from 'p5';
import type {StateStore} from '../app/StateStore';
import type {ModuleTelemetry,ModuleType} from '../graph/types';
import {drawModule} from './ModuleVisuals';
import {VISUAL_WIDTH as W,VISUAL_HEIGHT as H} from './SignalMotion';

type BufferFrame={buffer:p5.Graphics;type:ModuleType;telemetry?:ModuleTelemetry;lively:boolean;revision:number};
const containsCanvas=(node:Node)=>node instanceof Element&&(node.matches('canvas[data-visual]')||!!node.querySelector('canvas[data-visual]'));

/** Visibility and caching affect only display work; never the DSP graph. */
export class PixelRenderer {
  private buffers=new Map<string,BufferFrame>();
  constructor(store:StateStore,root:HTMLElement,onFrame:()=>void,onVisibility:(ids:string[],hidden:boolean)=>void=()=>{}){
    let rate=24,dirty=true,lastSignature='',revision=0;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const canvases=new Set<HTMLCanvasElement>(),intersections=new Map<HTMLCanvasElement,boolean>();
    const copied=new WeakMap<HTMLCanvasElement,number>();
    const contexts=new WeakMap<HTMLCanvasElement,CanvasRenderingContext2D>();
    const observer=typeof IntersectionObserver==='undefined'?undefined:new IntersectionObserver(entries=>{
      for(const entry of entries)if(canvases.has(entry.target as HTMLCanvasElement))intersections.set(entry.target as HTMLCanvasElement,entry.isIntersecting);
    });
    const refreshTargets=()=>{
      if(!dirty)return;
      dirty=false;
      const next=new Set(root.querySelectorAll<HTMLCanvasElement>('canvas[data-visual]'));
      for(const canvas of canvases)if(!next.has(canvas)){observer?.unobserve(canvas);intersections.delete(canvas);canvases.delete(canvas);}
      for(const canvas of next)if(!canvases.has(canvas)){canvases.add(canvas);observer?.observe(canvas);}
    };
    const mutations=new MutationObserver(records=>{
      if(records.some(r=>r.type==='attributes'||Array.from(r.addedNodes).some(containsCanvas)||Array.from(r.removedNodes).some(containsCanvas)))dirty=true;
    });
    mutations.observe(root,{childList:true,subtree:true,attributes:true,attributeFilter:['data-visual']});
    const visibleTargets=()=>{
      refreshTargets();
      const targets=new Map<string,HTMLCanvasElement[]>();
      if(document.hidden)return targets;
      const editorOpen=root.classList.contains('editor-visible');
      for(const canvas of canvases){
        if(!canvas.isConnected||intersections.get(canvas)===false||(!editorOpen&&canvas.closest('.editor')))continue;
        const id=canvas.dataset.visual;if(!id)continue;
        const list=targets.get(id);if(list)list.push(canvas);else targets.set(id,[canvas]);
      }
      return targets;
    };
    const publish=(ids:string[],hidden:boolean)=>{
      ids.sort();const signature=(hidden?'hidden:':'visible:')+ids.join(',');
      if(signature!==lastSignature){lastSignature=signature;onVisibility(ids,hidden);}
    };
    document.addEventListener('visibilitychange',()=>publish([...visibleTargets().keys()],document.hidden));
    new p5(p=>{
      p.setup=()=>{p.noCanvas();p.frameRate(24);p.pixelDensity(1);publish([...visibleTargets().keys()],document.hidden);};
      p.draw=()=>{
        if(document.hidden){publish([],true);return;}
        const lively=root.dataset.visuals!=='quiet'&&!reduced.matches;
        const targetRate=root.classList.contains('is-running')?(lively?24:12):6;
        if(rate!==targetRate){p.frameRate(targetRate);rate=targetRate;}
        root.classList.toggle('motion-reduced',!lively);
        const targets=visibleTargets();publish([...targets.keys()],false);
        const modules=new Map(store.patch.modules.map(m=>[m.id,m]));
        for(const [id,frame] of this.buffers)if(!modules.has(id)){frame.buffer.remove();this.buffers.delete(id);}
        for(const [id,visible] of targets){
          const module=modules.get(id);if(!module)continue;
          let frame=this.buffers.get(id);
          const telemetry=store.telemetry?.modules[id];
          // A newly revealed chip may have only scalar telemetry until the next packet.
          // Keep its last full frame if available; no blank flash on pan/zoom.
          const detail=telemetry&&telemetry.wave.length===0&&frame?.telemetry?frame.telemetry:telemetry;
          if(!frame){
            const buffer=p.createGraphics(W,H);buffer.pixelDensity(1);buffer.noSmooth();
            frame={buffer,type:module.type,telemetry:detail,lively,revision:0};this.buffers.set(id,frame);
          }
          if(!frame.revision||frame.type!==module.type||frame.telemetry!==detail||frame.lively!==lively){
            drawModule(frame.buffer,module.type,detail,lively);
            frame.type=module.type;frame.telemetry=detail;frame.lively=lively;frame.revision=++revision;
          }
          for(const canvas of visible){
            if(copied.get(canvas)===frame.revision)continue;
            let ctx=contexts.get(canvas);if(!ctx){const next=canvas.getContext('2d');if(!next)continue;ctx=next;contexts.set(canvas,ctx);}
            ctx.imageSmoothingEnabled=false;ctx.clearRect(0,0,canvas.width,canvas.height);
            ctx.drawImage((frame.buffer as unknown as {canvas:HTMLCanvasElement}).canvas,0,0,canvas.width,canvas.height);
            copied.set(canvas,frame.revision);
          }
        }
        onFrame();
      };
    });
  }
}
