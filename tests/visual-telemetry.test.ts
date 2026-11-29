import {describe,it,expect,vi} from 'vitest';
import {DSPGraph} from '../src/audio/DSPGraph';
import {createModule} from '../src/graph/PatchGraph';
import {metalDrift} from '../src/state/presets';
import type {EngineTelemetry} from '../src/graph/types';

describe('display-only telemetry optimization',()=>{
  it('keeps scalar state, output diagnostics and LOOP status without allocating offscreen waveforms',()=>{
    const osc=createModule('OSC',0,0,1,'osc'),loop=createModule('LOOP',0,200,2,'loop'),out=createModule('OUTPUT',200,0,3,'out');
    const patch={...metalDrift(),modules:[osc,loop,out],connections:[{id:'wire',from:{module:'osc',port:'audio'},to:{module:'out',port:'audio'}}]};
    const g=new DSPGraph(48000);g.setPatch(patch);
    g.process(new Float32Array(128),new Float32Array(128));
    const full=g.telemetry(),hidden=g.telemetry(new Set(['out']));
    expect(hidden.modules.osc).toEqual({...full.modules.osc,wave:[]});
    expect(hidden.modules.out.wave).toEqual(full.modules.out.wave);
    expect(hidden.modules.loop.loop).toEqual(full.modules.loop.loop);
    expect(hidden.faults).toBe(0);expect(hidden.integrity).toBeDefined();
  });
  it('renders sample-identical stereo and master capture across visible, culled and hidden telemetry modes',async()=>{
    type Message={type:string;data?:EngineTelemetry;id?:number;left?:Float32Array;right?:Float32Array;frames?:number};
    type Instance={port:{onmessage:(event:{data:unknown})=>void};process:(input:Float32Array[][],output:Float32Array[][])=>boolean};
    let Constructor:new()=>Instance;
    const inbox=new WeakMap<object,Message[]>();
    vi.stubGlobal('sampleRate',48000);
    vi.stubGlobal('AudioWorkletProcessor',class{
      port={onmessage:(_event:unknown)=>{},postMessage:(m:Message)=>inbox.get(this)!.push(m)};
      constructor(){inbox.set(this,[]);}
    });
    vi.stubGlobal('registerProcessor',(_name:string,ctor:typeof Constructor)=>{Constructor=ctor;});
    try{
      await import('../src/audio/worklets/processor');
      const a=new Constructor!(),b=new Constructor!(),patch=metalDrift(),visible=patch.modules[0].id;
      for(const p of [a,b]){
        p.port.onmessage({data:{type:'patch',patch,reset:true}});
        p.port.onmessage({data:{type:'recordStart',id:1}});
      }
      b.port.onmessage({data:{type:'visualTelemetry',ids:[visible],hidden:false}});
      const l=new Float32Array(128),r=new Float32Array(128),x=new Float32Array(128),y=new Float32Array(128);
      for(let i=0;i<750;i++){
        if(i===375)b.port.onmessage({data:{type:'visualTelemetry',ids:[],hidden:true}});
        a.process([] ,[[l,r]]);b.process([],[[x,y]]);
        for(let j=0;j<128;j++)if(l[j]!==x[j]||r[j]!==y[j])throw Error('Display configuration altered audio');
        // Return transferred blocks, like the browser host.
        for(const p of [a,b])for(const m of inbox.get(p)!){
          if(m.type==='recordData'&&m.left&&m.right&&m.frames===8192&&!recycled.has(m)){
            recycled.add(m);
            // Keep a copy for comparison because the capture pool reuses these arrays.
            const left=m.left,right=m.right;m.left=left.slice();m.right=right.slice();
            p.port.onmessage({data:{type:'recordRecycle',id:1,left,right}});
          }
        }
      }
      for(const p of [a,b])p.port.onmessage({data:{type:'recordStop'}});
      const messagesA=inbox.get(a)!,messagesB=inbox.get(b)!;
      const records=(messages:Message[])=>messages.filter(m=>m.type==='recordData').map(m=>({frames:m.frames,left:Array.from(m.left!.subarray(0,m.frames)),right:Array.from(m.right!.subarray(0,m.frames))}));
      expect(records(messagesA)).toEqual(records(messagesB));
      expect(records(messagesA).reduce((n,m)=>n+m.frames!,0)).toBe(96000);
      const telemetryA=messagesA.filter(m=>m.type==='telemetry'),telemetryB=messagesB.filter(m=>m.type==='telemetry');
      expect(telemetryB.length).toBeLessThan(telemetryA.length);
      expect(telemetryB[0].data!.modules[visible].wave).toHaveLength(64);
      expect(telemetryB.at(-1)!.data!.modules[visible].wave).toHaveLength(0);
      expect(messagesB.some(m=>m.type==='error')).toBe(false);
    }finally{vi.unstubAllGlobals();}
  },20000);
});
const recycled=new WeakSet<object>();
