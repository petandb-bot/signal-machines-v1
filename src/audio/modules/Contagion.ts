import {DSPModule,clamp} from '../DSPModule';
const N=4;
const cv=(x:number)=>Number.isFinite(x)?clamp(x):0;

/**
 * Learn four recent donor intervals and signed changes. On a host edge,
 * temporarily replace the host's clock with an immutable learned pattern.
 * No donor input is required during that episode. Recovery returns the
 * original host and clears exposure; immunity requires fresh encounters.
 * Memory and work per event are bounded. Edges remain sample accurate.
 */
export class Contagion extends DSPModule {
  private readonly intervals=new Float64Array(N);
  private readonly changes=new Float64Array(N);
  private readonly adoptedIntervals=new Float64Array(N);
  private readonly adoptedChanges=new Float64Array(N);
  private readonly susceptibility=.85+this.random.next()*.3;
  private readonly temperament=.8+this.random.next()*.4;
  private readonly incubation=1+Math.floor(this.random.next()*2);
  private readonly minimum=Math.max(2,Math.round(this.sampleRate*.08));
  private readonly maximum=Math.round(this.sampleRate*4);
  private write=0;private count=0;private dose=0;
  private lastDonor=-1;private lastDonorCV=0;
  private donorHigh=false;private hostHigh=false;private resetHigh=false;
  private immuneUntil=0;private due=Infinity;private end=Infinity;private lastFire=-Infinity;
  private remaining=0;private total=0;private length=0;private index=0;
  private anchor=0;private value=0;private strength=0;private offset=0;

  private recover(sample:number){
    this.remaining=this.total=this.length=this.index=this.strength=this.offset=this.dose=0;
    this.due=this.end=Infinity;
    this.immuneUntil=sample+Math.round(this.sampleRate*(2+16*this.parameters[1])*this.temperament);
  }
  private clear(){
    this.intervals.fill(0);this.changes.fill(0);this.adoptedIntervals.fill(0);this.adoptedChanges.fill(0);
    this.write=this.count=this.dose=0;this.lastDonor=-1;this.lastDonorCV=0;
    this.immuneUntil=0;this.due=this.end=Infinity;this.lastFire=-Infinity;
    this.remaining=this.total=this.length=this.index=0;this.anchor=this.value=this.strength=this.offset=0;
    this.triggerSample=-1;
  }
  private observe(sample:number,exposure:number){
    const value=cv(this.inputL[0]);
    if(this.lastDonor>=0){
      const gap=sample-this.lastDonor;
      if(gap>=this.minimum&&gap<=this.maximum){
        this.intervals[this.write]=gap;this.changes[this.write]=clamp(value-this.lastDonorCV,-.5,.5);
        this.write=(this.write+1)%N;this.count=Math.min(N,this.count+1);
        if(!this.remaining&&sample>=this.immuneUntil&&exposure>0)this.dose=Math.min(12,this.dose+1);
      }else if(gap>this.maximum){
        this.count=this.write=this.dose=0;
      }else return; // Ignore too-close events, including their reference timestamp.
    }
    this.lastDonor=sample;this.lastDonorCV=value;
  }
  private acquire(sample:number,exposure:number,immunity:number){
    this.length=this.count;
    const oldest=(this.write-this.count+N)%N;
    for(let i=0;i<this.length;i++){
      const slot=(oldest+i)%N;
      this.adoptedIntervals[i]=this.intervals[slot];this.adoptedChanges[i]=this.changes[slot];
    }
    this.anchor=cv(this.inputL[2]);this.value=this.anchor;this.offset=0;this.index=0;
    this.strength=clamp(exposure*this.susceptibility,0,1);
    this.total=this.remaining=Math.max(4,Math.min(12,Math.round(4+8*(1-immunity)*this.temperament)));
    this.due=sample+this.adoptedIntervals[0];this.end=sample+Math.round(this.sampleRate*24);this.dose=0;
  }
  process(sample:number){
    const donor=this.inputL[1]>.5,host=this.inputL[3]>.5,reset=this.inputL[4]>.5;
    const donorEdge=donor&&!this.donorHigh,hostEdge=host&&!this.hostHigh;
    this.donorHigh=donor;this.hostHigh=host;
    const exposure=this.parameters[0],immunity=this.parameters[1];
    let fire=false;
    if(reset){
      if(!this.resetHigh)this.clear();
    }else{
      if(this.remaining&&(exposure===0||sample>=this.end))this.recover(sample);
      if(donorEdge)this.observe(sample,exposure);
      if(this.remaining){
        if(sample>=this.due){
          const fraction=this.remaining/this.total;
          this.offset=clamp(this.offset+this.adoptedChanges[this.index]*this.strength,-.5,.5);
          this.value=clamp(this.anchor+this.offset*fraction);fire=true;
          this.remaining--;this.index=(this.index+1)%this.length;
          if(this.remaining)this.due=sample+this.adoptedIntervals[this.index];
          else this.recover(sample);
        }
      }else if(hostEdge){
        const needed=this.incubation+Math.ceil(5*(1-exposure*this.susceptibility));
        const fresh=this.lastDonor>=0&&sample-this.lastDonor<=this.maximum;
        if(exposure>0&&sample>=this.immuneUntil&&fresh&&this.count>=2&&this.dose>=Math.max(2,needed))this.acquire(sample,exposure,immunity);
        else this.value=cv(this.inputL[2]);
        fire=true;
      }
    }
    this.resetHigh=reset;
    // Separate adjacent pulses so downstream edge detectors never merge events.
    if(fire&&sample-this.lastFire>1){this.lastFire=sample;this.triggerSample=sample;}
    else fire=false;
    const trace=this.remaining?this.strength*this.remaining/this.total:0;
    this.outputL[0]=this.outputR[0]=this.value;
    this.outputL[1]=this.outputR[1]=fire?1:0;
    this.outputL[2]=this.outputR[2]=trace;
    this.a=trace;this.b=this.dose/12;this.phase=this.remaining?.5:sample<this.immuneUntil?1:0;
    this.envelope=trace;
  }
  override capture(){this.wave[this.waveIndex]=this.outputL[0];this.waveIndex=(this.waveIndex+1)%64;}
  override telemetry(){return {...super.telemetry(),bands:Array.from(this.intervals,n=>Math.min(1,n/this.maximum))};}
}
