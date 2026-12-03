import {DSPModule,clamp} from '../DSPModule';
import {foundRef} from '../../samples/FoundData';
import type {FoundAudio} from '../../samples/FoundData';
import type {ModuleState} from '../../graph/types';

const unit=(v:number)=>Number.isFinite(v)?clamp(v,0,1):0;
const signed=(v:number)=>Number.isFinite(v)?clamp(v):0;
export const addressSeconds=(v:number)=>.02*Math.pow(200,unit(v));

/** 外部イベントで指定区間を再生する。再生中の位置・ピッチは固定し、PCMは共有する。 */
export class Address extends DSPModule {
  reference=foundRef(this.state.sample);
  private audio?:FoundAudio;
  private high=false;private requested=false;
  private start=0;private end=0;private position=0;private step=1;
  private age=0;private frames=0;private edge=1;
  private tailL=0;private tailR=0;
  override update(state:ModuleState){super.update(state);this.reference=foundRef(state.sample);}
  attach(audio?:FoundAudio){
    if(this.audio===audio)return;
    this.audio=audio;this.frames=this.age=0;this.tailL=this.tailR=0;
    this.requested=false;this.a=this.b=this.phase=this.envelope=0;
    this.outputL.fill(0);this.outputR.fill(0);
  }
  override command(action:string){
    if(action==='play'){if(!this.audio)throw Error('Sample is not loaded.');this.requested=true;return;}
    return super.command(action);
  }
  private begin(audio:FoundAudio){
    // 位置は有効な開始範囲に写像する。両端でも指定区間を再生できる。
    const length=Math.min(audio.left.length,Math.max(2,Math.round(addressSeconds(this.parameters[1])*audio.sampleRate)));
    const pos=clamp(unit(this.parameters[0])+signed(this.inputL[1]),0,1);
    this.start=Math.round(pos*(audio.left.length-length));this.end=this.start+length-1;
    const ratio=Math.pow(2,2*signed(this.inputL[2]));
    this.step=ratio*audio.sampleRate/this.sampleRate*(this.selectedMode==='REV'?-1:1);
    this.position=this.step<0?this.end:this.start;
    this.frames=Math.max(2,Math.floor((length-1)/Math.abs(this.step))+1);this.age=0;
    this.edge=Math.max(1,Math.min(Math.round(this.sampleRate*.006),Math.floor((this.frames-1)/2)));
    // 再トリガーの直前出力を短く減衰させる。高速連打でも声部を増やさない。
    this.tailL=this.outputL[0];this.tailR=this.outputR[0];
    this.a=this.start/(audio.left.length-1);this.b=this.end/(audio.left.length-1);
  }
  private read(buffer:Float32Array,pos:number){
    const i=Math.floor(pos),f=pos-i;
    const a=buffer[i],b=buffer[Math.min(this.end,i+1)];
    const value=a+(b-a)*f;return signed(value);
  }
  process(sample:number){
    const high=this.inputL[0]>.5,rise=high&&!this.high;this.high=high;
    const audio=this.audio,fire=(rise||this.requested)&&!!audio;this.requested=false;
    if(fire){this.begin(audio!);this.triggerSample=sample;}
    let l=0,r=0,active=0,ended=false;
    if(audio&&this.age<this.frames){
      const at=clamp(this.position,this.start,this.end);
      const attack=Math.min(1,this.age/this.edge);
      const release=Math.min(1,(this.frames-1-this.age)/this.edge);
      // 線形窓は端点を厳密にゼロにし、再生境界でのクリックを抑える。
      const env=attack*release;
      l=this.read(audio.left,at)*env+this.tailL*(1-attack);
      r=this.read(audio.right,at)*env+this.tailR*(1-attack);
      this.phase=at/(audio.left.length-1);this.position+=this.step;
      this.age++;ended=this.age===this.frames;active=ended?0:1;
    }
    this.outputL[0]=l;this.outputR[0]=r;
    this.outputL[1]=this.outputR[1]=fire?1:0;
    this.outputL[2]=this.outputR[2]=ended?1:0;
    this.outputL[3]=this.outputR[3]=active;this.envelope=active;
  }
  override telemetry(){return {...super.telemetry(),curve:this.audio?.peaks};}
}
