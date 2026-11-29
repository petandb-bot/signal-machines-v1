import {DSPModule,clamp,TAU} from '../DSPModule';
const unit=(v:number)=>clamp(v,0,1);

/** Learn the spacing of events, not their audio level. Bounded response to missing events. */
export class Absence extends DSPModule {
  private readonly learning=.18+this.random.next()*.16;
  private readonly patience=.88+this.random.next()*.24;
  private readonly limit=3;
  private readonly minimum=Math.max(2,Math.round(this.sampleRate*.025));
  private readonly maximum=this.sampleRate*30;
  private readonly fade=1/(this.sampleRate*.3);
  private previous=-1;private period=0;private confidence=0;private expected=Infinity;
  private missed=0;private silent=false;private high=false;private resetHigh=false;
  process(sample:number){
    const gate=this.inputL[0]>.5,reset=this.inputL[1]>.5,edge=gate&&!this.high;
    this.high=gate;let miss=false,returned=false;
    const expectation=this.parameters[0],tolerance=.06+.38*this.parameters[1];
    const needed=2+Math.floor((1-expectation)*4);
    if(reset){
      if(!this.resetHigh){
        this.previous=-1;this.period=this.confidence=this.missed=this.envelope=0;this.expected=Infinity;this.silent=false;this.triggerSample=-1;
      }
    }else if(edge){
      // Real events take priority when they coincide with the deadline.
      returned=this.silent;this.silent=false;
      if(this.previous>=0){
        const gap=sample-this.previous;
        if(gap>=this.minimum&&gap<=this.maximum){
          let interval=gap;
          if(this.period>0&&this.missed>0){
            const steps=Math.max(1,Math.round(gap/this.period));
            if(steps<=this.limit+1&&Math.abs(gap/steps-this.period)<=this.period*(tolerance+.08))interval=gap/steps;
          }
          if(this.period===0){this.period=interval;this.confidence=1;}
          else if(Math.abs(interval-this.period)<=this.period*(tolerance+.08)){
            this.period+=(interval-this.period)*this.learning;this.confidence=Math.min(8,this.confidence+1);
          }else{this.period=interval;this.confidence=1;}
        }else{this.period=this.confidence=0;}
      }
      this.previous=sample;this.missed=0;
      this.expected=this.period>0&&this.confidence>=needed?sample+this.period:Infinity;
    }else if(sample>=this.expected+this.period*tolerance*this.patience){
      miss=true;this.silent=true;this.missed++;
      this.expected=this.missed>=this.limit?Infinity:this.expected+this.period;
    }
    this.resetHigh=reset;
    if(miss||returned){this.envelope=1;this.triggerSample=sample;}else this.envelope=Math.max(0,this.envelope-this.fade);
    const wait=Number.isFinite(this.expected)&&this.period>0?unit((sample-(this.expected-this.period))/(this.period*(1+tolerance*this.patience))):0;
    this.outputL[0]=this.outputR[0]=miss?1:0;
    this.outputL[1]=this.outputR[1]=returned?1:0;
    this.outputL[2]=this.outputR[2]=wait;
    this.a=wait;this.b=unit(this.confidence/Math.max(1,needed));this.phase=wait;
  }
  override capture(){this.wave[this.waveIndex]=this.outputL[0]?1:this.outputL[1]?-.7:this.outputL[2]*.45;this.waveIndex=(this.waveIndex+1)%64;}
}

/** Two bounded phase accumulators. Their coupling changes slowly; events remain sample-exact. */
export class DistantRelatives extends DSPModule {
  private readonly seasonSeconds=14+this.random.next()*18;
  private readonly driftScale=.15+this.random.next()*.14;
  private readonly direction=this.random.next()<.5?-1:1;
  private readonly bias=(this.random.next()-.5)*.035;
  private pa=0;private pb=0;private season=0;private stepA=0;private stepB=0;
  private tick=0;private first=true;private clockHigh=false;private resetHigh=false;
  private lastReference=-1;private referencePeriod=0;
  private difference(){return this.pa-this.pb-Math.floor(this.pa-this.pb+.5);}
  process(sample:number,bpm:number){
    const clock=this.inputL[0]>.5,reset=this.inputL[1]>.5;
    const reference=clock&&!this.clockHigh;this.clockHigh=clock;
    const resetEdge=reset&&!this.resetHigh;this.resetHigh=reset;
    let a=false,b=false;
    if(!this.inputConnected[0]){this.lastReference=-1;this.referencePeriod=0;}
    else if(reference){
      if(this.lastReference>=0){
        const gap=sample-this.lastReference;
        if(gap>=this.sampleRate*.025&&gap<=this.sampleRate*30){
          this.referencePeriod=this.referencePeriod?this.referencePeriod+(gap-this.referencePeriod)*.4:gap;
        }
      }
      this.lastReference=sample;
    }
    if(resetEdge){this.pa=this.pb=this.season=0;this.tick=0;this.first=true;}
    if(reset&&!resetEdge){this.outputL.fill(0);this.outputR.fill(0);this.a=this.b=this.phase=this.envelope=0;return;}
    // The expensive coupling law updates only once per 64 samples; clocks do not.
    if(this.tick++%64===0||reference){
      if(this.tick%64===1)this.season=(this.season+64/(this.sampleRate*this.seasonSeconds))%1;
      const freedom=this.parameters[1],affinity=this.parameters[0];
      const closeness=.5+.5*Math.cos(this.season*TAU);
      const drift=freedom*(this.direction*this.driftScale*Math.sin(this.season*TAU)+this.bias*(1-closeness));
      const correction=this.difference()*affinity*(.025+.95*closeness**4);
      const base=1/(this.referencePeriod||this.sampleRate*60/Math.max(20,bpm));
      this.stepA=base*clamp(1+drift*.25-correction*.25,.55,1.45);
      this.stepB=base*clamp(1-drift+correction,.55,1.45);
    }
    if(this.first){a=b=true;this.first=false;}
    else{
      this.pa+=this.stepA;this.pb+=this.stepB;
      if(this.pa>=1){this.pa-=1;a=true;}
      if(this.pb>=1){this.pb-=1;b=true;}
    }
    if(a||b)this.triggerSample=sample;
    const distance=unit(Math.abs(this.difference())*2);
    this.outputL[0]=this.outputR[0]=a?1:0;this.outputL[1]=this.outputR[1]=b?1:0;
    this.outputL[2]=this.outputR[2]=distance;
    this.a=this.pa;this.b=this.pb;this.phase=this.season;this.envelope=distance;
  }
  override capture(){this.wave[this.waveIndex]=this.outputL[2];this.waveIndex=(this.waveIndex+1)%64;}
}
