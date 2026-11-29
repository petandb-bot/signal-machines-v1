import {DSPModule,clamp} from '../DSPModule';

const finiteCV=(n:number)=>Number.isFinite(n)?clamp(n):0;
const unit=(n:number)=>clamp(n,0,1);
const SLOTS=8;

/**
 * 隠れた個性はコンストラクタで一度だけ決定する。
 * 記憶・慣れ・模倣の更新はイベント時または低頻度の状態更新時に限定し、
 * 発音トリガーの立ち上がりは毎サンプルで検出する。
 */
export class Afterthought extends DSPModule {
  private readonly values=new Float64Array(SLOTS);
  private readonly due=new Float64Array(SLOTS).fill(-1);
  private readonly weights=new Float64Array(SLOTS);
  private readonly returns=new Uint8Array(SLOTS);
  private readonly taste=this.random.next()*2-1;
  private readonly tempo=.72+this.random.next()*.8;
  private readonly persistence=.72+this.random.next()*.24;
  private nextDue=Infinity;private value=0;private last=0;
  private high=false;private resetHigh=false;private count=0;
  private readonly fade=1/(this.sampleRate*.4);
  private updateDue(){this.nextDue=Infinity;for(let i=0;i<SLOTS;i++)if(this.due[i]>=0)this.nextDue=Math.min(this.nextDue,this.due[i]);}
  private delay(distance:number){return Math.max(2,Math.round(this.sampleRate*(.35+distance*distance*32)*this.tempo*(.72+this.random.next()*.56)));}
  process(sample:number){
    const trigger=this.inputL[1]>.5,reset=this.inputL[2]>.5,rise=trigger&&!this.high;
    this.high=trigger;
    let fire=false;
    if(reset){
      if(!this.resetHigh){this.due.fill(-1);this.weights.fill(0);this.returns.fill(0);this.nextDue=Infinity;this.value=this.last=this.count=this.envelope=0;}
    }else{
      const retention=this.parameters[0],distance=this.parameters[1];
      if(sample>=this.nextDue){
        let chosen=-1;
        for(let i=0;i<SLOTS;i++)if(this.due[i]>=0&&this.due[i]<=sample&&(chosen<0||this.due[i]<this.due[chosen]))chosen=i;
        if(chosen>=0){
          this.value=this.values[chosen];fire=true;
          // Strong traces can recur, but each is recalled at most three times.
          if(this.returns[chosen]<2&&this.weights[chosen]*retention>.44){
            this.returns[chosen]++;this.weights[chosen]*=this.persistence;
            this.due[chosen]=sample+this.delay(distance)*(2+this.returns[chosen]);
          }else{this.due[chosen]=-1;this.weights[chosen]=0;this.count--;}
        }
        this.updateDue();
      }
      if(rise){
        const cv=finiteCV(this.inputL[0]),novelty=Math.min(1,Math.abs(cv-this.last));this.last=cv;
        const weight=unit(.35+.35*novelty+.3*(1-Math.abs(cv-this.taste)*.5));
        let slot=-1,weakest=this.selectedMode==='KEEP'?2:0;
        for(let i=0;i<SLOTS;i++){if(this.due[i]<0){slot=i;break;}if((this.selectedMode!=='KEEP'||i>=2)&&this.weights[i]<this.weights[weakest])weakest=i;}
        // When full, a familiar weak event cannot erase a stronger surviving trace.
        if(slot<0&&weight>=this.weights[weakest]*(.55+retention*.45))slot=weakest;
        if(slot>=0){
          if(this.due[slot]<0)this.count++;
          this.values[slot]=cv;this.weights[slot]=weight;this.returns[slot]=0;
          this.due[slot]=sample+this.delay(distance);this.updateDue();
        }
      }
    }
    this.resetHigh=reset;
    if(fire){this.envelope=1;this.triggerSample=sample;}else this.envelope=Math.max(0,this.envelope-this.fade);
    this.outputL[0]=this.outputR[0]=this.value;this.outputL[1]=this.outputR[1]=fire?1:0;
    this.outputL[2]=this.outputR[2]=this.envelope;
    this.a=this.count/SLOTS;this.b=this.value;this.phase=this.a;
  }
  override telemetry(){return {...super.telemetry(),bands:Array.from(this.weights)};}
}

/** Habituation is local to a stimulus family, unlike a global refractory gate. */
export class Indifference extends DSPModule {
  private readonly familiar=new Float64Array(SLOTS);
  private readonly seen=new Float64Array(SLOTS).fill(-1);
  private readonly bias=(this.random.next()-.5)*.14;
  private readonly recovery=.7+this.random.next()*.9;
  private readonly interest=.85+this.random.next()*.3;
  private high=false;private resetHigh=false;private last=0;private response=0;
  private lastEvent=-1;private interval=0;
  private readonly fade=1/(this.sampleRate*.25);
  process(sample:number){
    const trigger=this.inputL[1]>.5,reset=this.inputL[2]>.5,rise=trigger&&!this.high;this.high=trigger;
    let fire=false;
    if(reset){
      if(!this.resetHigh){this.familiar.fill(0);this.seen.fill(-1);this.last=this.response=this.a=this.b=this.phase=this.envelope=0;this.lastEvent=-1;this.interval=0;}
    }else if(rise){
      const cv=finiteCV(this.inputL[0]),patience=this.parameters[0],sensitivity=this.parameters[1];
      let bin=Math.max(0,Math.min(SLOTS-1,Math.floor((cv+1+this.bias)*SLOTS*.5)));
      let timingNovelty=0;
      if(this.selectedMode==='CADENCE'){
        const gap=this.lastEvent<0?0:Math.max(1,sample-this.lastEvent);
        const ratio=this.interval>0&&gap>0?gap/this.interval:1;
        const family=ratio<.72?0:ratio<1.38?1:ratio<2.15?2:3;
        bin=family*2+(cv-this.last<-.025?1:0);
        timingNovelty=Math.min(1,Math.abs(ratio-1)*.7);
        if(gap>0)this.interval=this.interval?this.interval+(gap-this.interval)*.08:gap;
      }
      this.lastEvent=sample;
      const previous=this.seen[bin],seconds=(.9+patience*patience*24)*this.recovery;
      const old=previous<0?0:this.familiar[bin]*Math.exp(-(sample-previous)/(this.sampleRate*seconds));
      const novelty=this.selectedMode==='CADENCE'?timingNovelty:Math.min(1,Math.abs(cv-this.last)*1.5);this.last=cv;
      this.response=unit((1-old)*this.interest+novelty*.32);
      fire=this.response>=(.73-sensitivity*.6);
      this.familiar[bin]=unit(old+(.18+(1-patience)*.34)*(1-old)*.75);
      this.seen[bin]=sample;this.a=this.response;this.b=this.familiar[bin];this.phase=bin/(SLOTS-1);
    }
    this.resetHigh=reset;
    if(fire){this.envelope=1;this.triggerSample=sample;}else this.envelope=Math.max(0,this.envelope-this.fade);
    this.outputL[0]=this.outputR[0]=this.response;this.outputL[1]=this.outputR[1]=fire?1:0;
  }
  override telemetry(){return {...super.telemetry(),bands:Array.from(this.familiar)};}
}

/** An eight-note rolling phrase, read independently from its learning clock. */
export class Misunderstanding extends DSPModule {
  private readonly notes=new Float64Array(SLOTS);
  private readonly errors=new Int8Array(SLOTS);
  private readonly inclination=this.random.next()<.5?-1:1;
  private readonly favorite=Math.floor(this.random.next()*SLOTS);
  private readonly tendency=.75+this.random.next()*.5;
  private count=0;private write=0;private read=0;private repeats=0;
  private acquired=0;private heldRecalls=0;
  private learnHigh=false;private recallHigh=false;private resetHigh=false;private value=0;private similarity=0;
  private readonly fade=1/(this.sampleRate*.25);
  process(sample:number){
    const learn=this.inputL[1]>.5,recall=this.inputL[2]>.5,reset=this.inputL[3]>.5;
    const learnRise=learn&&!this.learnHigh,recallRise=recall&&!this.recallHigh;
    this.learnHigh=learn;this.recallHigh=recall;let fire=false;
    if(reset){
      if(!this.resetHigh){this.notes.fill(0);this.errors.fill(0);this.count=this.write=this.read=this.repeats=this.value=this.similarity=this.envelope=0;this.phase=0;this.acquired=this.heldRecalls=0;}
    }else{
      const fixation=this.selectedMode==='FIXATION';
      if(!fixation)this.acquired=this.heldRecalls=0;
      const fidelity=this.parameters[0],distortion=this.parameters[1],strength=(1-fidelity)*distortion;
      // Recall before writing on coincident edges, so the reply belongs to earlier input.
      if((recallRise||(!this.inputConnected[2]&&learnRise))&&this.count){
        const slot=this.count===SLOTS?(this.write+this.read)%SLOTS:this.read%this.count;
        const original=this.notes[slot];
        // Bias accumulates only when revisiting a remembered position, not at audio rate.
        if(strength>0&&this.repeats%3===0&&(slot===this.favorite||this.random.next()<strength*.65)){
          this.errors[slot]=clamp(this.errors[slot]+this.inclination,-3,3);
        }
        const offset=Math.round(this.errors[slot]*strength*3*this.tendency)/24;
        this.value=clamp(original+offset);
        this.similarity=unit(1-Math.abs(this.value-original)*4);
        fire=!(strength>.08&&this.random.next()<strength*.28);
        this.phase=this.read/Math.max(1,this.count-1);
        this.read=(this.read+1)%this.count;if(this.read===0)this.repeats++;
        if(fixation&&this.heldRecalls>0)this.heldRecalls--;
      }
      if(learnRise&&(!fixation||this.heldRecalls===0)){
        const incoming=finiteCV(this.inputL[0]);
        if(Math.abs(this.notes[this.write]-incoming)>.015)this.errors[this.write]=0;
        this.notes[this.write]=incoming;this.write=(this.write+1)%SLOTS;this.count=Math.min(SLOTS,this.count+1);
        if(fixation&&++this.acquired>=SLOTS){this.acquired=0;this.heldRecalls=SLOTS*(2+Math.floor(distortion*this.tendency*3));this.read=0;}
      }
    }
    this.resetHigh=reset;
    if(fire){this.envelope=1;this.triggerSample=sample;}else this.envelope=Math.max(0,this.envelope-this.fade);
    this.outputL[0]=this.outputR[0]=this.value;this.outputL[1]=this.outputR[1]=fire?1:0;this.outputL[2]=this.outputR[2]=this.similarity;
    this.a=this.count/SLOTS;this.b=this.similarity;
  }
  override telemetry(){return {...super.telemetry(),bands:Array.from(this.notes)};}
}
