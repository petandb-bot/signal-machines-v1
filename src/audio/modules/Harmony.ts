import {DSPModule,clamp} from '../DSPModule';
import {CLOCK_RATIOS} from '../Dynamics';
import {CHORD_INTERVALS,defaultHarmony} from '../../graph/MusicalData';
import type {HarmonyData,ModuleState} from '../../graph/types';
/** Four CV voices with ordered voice leading and opt-in suspensions. */
export class Harmony extends DSPModule{
  private data:HarmonyData;private target=new Float64Array(4);private current=new Float64Array(4);private previous=new Float64Array(4);
  private step=-1;private clockHigh=false;private resetHigh=false;private remaining=0;private period=1;private lastTick=-1;private ready=false;
  private heldVoice=-1;private holdUntil=0;private readonly slew=1-Math.exp(-1/(this.sampleRate*.014));
  constructor(...args:ConstructorParameters<typeof DSPModule>){super(...args);this.data=this.state.harmony??defaultHarmony();}
  override update(state:ModuleState){super.update(state);this.data=state.harmony??defaultHarmony();}
  private chooseVoices(root:number,intervals:readonly number[]){
    for(let i=0;i<4;i++){
      const raw=root+intervals[i];let best=clamp(raw,-24,24),cost=Infinity;
      for(let oct=-2;oct<=2;oct++){
        const candidate=raw+oct*12;
        if(candidate < -24||candidate >24||(i&&candidate<=this.target[i-1]))continue;
        const anchor=this.ready?this.previous[i]:raw;
        const distance=Math.abs(candidate-anchor)+Math.abs(candidate-raw)*.07;
        if(distance<cost){cost=distance;best=candidate;}
      }
      // 従来の近接声部進行を優先し、後続声部の置き場がないときだけ全体を再探索する。
      if(cost===Infinity){this.chooseOrderedVoices(root,intervals);return;}
      this.target[i]=best;
    }
  }
  private chooseOrderedVoices(root:number,intervals:readonly number[]){
    // 有効なコードの原位置は常に範囲内。最小移動量の昇順4声を探す。
    // この探索はコード変更時の例外経路のみで、毎サンプルの処理には入らない。
    const r0=root+intervals[0],r1=root+intervals[1],r2=root+intervals[2],r3=root+intervals[3];
    const distance=(voice:number,n:number,raw:number)=>Math.abs(n-(this.ready?this.previous[voice]:raw))+Math.abs(n-raw)*.07;
    let best=Infinity;
    for(let a=r0-24;a<=r0+24;a+=12){
      if(a< -24||a>24)continue;
      for(let b=r1-24;b<=r1+24;b+=12){
        if(b<=a||b>24)continue;
        for(let c=r2-24;c<=r2+24;c+=12){
          if(c<=b||c>24)continue;
          for(let d=r3-24;d<=r3+24;d+=12){
            if(d<=c||d>24)continue;
            const cost=distance(0,a,r0)+distance(1,b,r1)+distance(2,c,r2)+distance(3,d,r3);
            if(cost<best){best=cost;this.target[0]=a;this.target[1]=b;this.target[2]=c;this.target[3]=d;}
          }
        }
      }
    }
  }
  process(sample:number,bpm:number){
    const clock=this.inputL[0]>.5,reset=this.inputL[2]>.5;
    if(reset&&!this.resetHigh){this.step=-1;this.remaining=0;this.lastTick=-1;this.heldVoice=-1;}
    this.resetHigh=reset;this.outputL[4]=this.outputR[4]=0;
    const fire=this.inputConnected[0]?clock&&!this.clockHigh:this.remaining<=0;this.clockHigh=clock;
    if(fire){
      if(this.inputConnected[0]){if(this.lastTick>=0)this.period=Math.max(1,sample-this.lastTick);}
      else{const n=Math.min(6,Math.round(this.parameters[0]*6));this.period=this.sampleRate*60/Math.max(20,bpm)/CLOCK_RATIOS[n];this.remaining+=this.period;}
      this.lastTick=sample;this.step=(this.step+1)%(this.selectedMode==='4'?4:8);
      const chord=this.data.chords[this.step],intervals=CHORD_INTERVALS[chord.quality];this.previous.set(this.target);this.chooseVoices(chord.root,intervals);
      if(!this.ready){this.current.set(this.target);this.previous.set(this.target);this.ready=true;}
      this.heldVoice=-1;
      if(this.parameters[1]>0&&this.random.next()<this.parameters[1]*.6){this.heldVoice=1+Math.floor(this.random.next()*3);this.holdUntil=sample+Math.round(this.period*.33);}
      this.outputL[4]=this.outputR[4]=1;this.triggerSample=sample;this.envelope=1;this.phase=this.step/(this.selectedMode==='4'?4:8);
    }
    if(!this.inputConnected[0])this.remaining--;
    const shift=clamp(this.inputL[1],-1,1)*12;
    for(let i=0;i<4;i++){
      const target=i===this.heldVoice&&sample<this.holdUntil?this.previous[i]:this.target[i];
      this.current[i]+=(target-this.current[i])*this.slew;
      this.outputL[i]=this.outputR[i]=clamp((this.current[i]+shift)/24,-1,1);
    }
    this.envelope*=1-1/(this.sampleRate*.18);this.a=this.current[0]/24;this.b=this.current[3]/24;
  }
  override capture(){this.wave[this.waveIndex]=this.outputL[0];this.waveIndex=(this.waveIndex+1)%64;}
}