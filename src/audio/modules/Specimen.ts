import {DSPModule,clamp} from '../DSPModule';
import {tunedHz} from '../ToneMath';
import {SPECIMEN_MODES,SPECIMEN_FRAMES,specimenBanks,readSpecimenFrame} from '../SpecimenTables';
import type {ModuleState,ModuleTelemetry} from '../../graph/types';
const modeIndex=(mode?:string)=>Math.max(0,SPECIMEN_MODES.findIndex(m=>m===mode));
/** Periodic abstractions of non-musical signals, generated offline. */
export class Specimen extends DSPModule {
  private readonly banks=specimenBanks();
  private readonly weights=new Float64Array(SPECIMEN_MODES.length);
  private readonly fromWeights=new Float64Array(SPECIMEN_MODES.length);
  private mode=modeIndex(this.selectedMode);
  private readonly modeFade=Math.max(1,Math.round(this.sampleRate*.012));
  private modeRemaining=0;
  private readonly resetFade=Math.max(1,Math.round(this.sampleRate*.004));
  private resetRemaining=0;private oldPhase=0;private resetHigh=false;
  private driftPhase=this.random.next();
  private readonly driftRate=(.018+this.random.next()*.047)/this.sampleRate;
  private readonly driftDepth=.018+this.random.next()*.022;
  private effectiveScan=0;
  private lastTune=NaN;private lastPitch=NaN;private lastWide=false;private frequency=0;
  private band=0;private bandMix=1;
  constructor(...args:ConstructorParameters<typeof DSPModule>){super(...args);this.weights[this.mode]=1;}
  override update(state:ModuleState){
    super.update(state);const mode=modeIndex(state.mode);
    if(mode!==this.mode){this.fromWeights.set(this.weights);this.mode=mode;this.modeRemaining=this.modeFade;}
  }
  private read(phase:number,frame:number,next:number,mix:number){
    let value=0;
    for(let k=0;k<this.weights.length;k++){
      const weight=this.weights[k];if(weight===0)continue;
      const bank=this.banks[k],band=this.band,a=readSpecimenFrame(bank,frame,band,phase);
      let signal=a+(readSpecimenFrame(bank,next,band,phase)-a)*mix;
      if(this.bandMix<1&&band<6){
        const b=readSpecimenFrame(bank,frame,band+1,phase),lower=b+(readSpecimenFrame(bank,next,band+1,phase)-b)*mix;
        signal=lower+(signal-lower)*this.bandMix;
      }
      value+=weight*signal;
    }
    return value;
  }
  process(sample:number){
    const tune=this.parameters[0],pitch=clamp(this.inputL[0]);
    if(tune!==this.lastTune||pitch!==this.lastPitch||this.wide!==this.lastWide){
      this.lastTune=tune;this.lastPitch=pitch;this.lastWide=this.wide;
      this.frequency=Math.max(.000001,Math.min(this.sampleRate*.4,tunedHz(tune,pitch,this.wide)));
      const allowed=.43*this.sampleRate/this.frequency;let band=0,harmonics=64;
      while(allowed<harmonics&&band<6){harmonics/=2;band++;}
      this.band=band;this.bandMix=band===6?1:clamp(allowed/harmonics-1,0,1);
    }
    const step=this.frequency/this.sampleRate,reset=this.inputL[2]>.5;
    if(reset&&!this.resetHigh&&this.resetRemaining===0){this.oldPhase=this.phase;this.phase=0;this.resetRemaining=this.resetFade;this.triggerSample=sample;}
    this.resetHigh=reset;
    if(this.modeRemaining){
      const t=1-this.modeRemaining/this.modeFade;
      for(let k=0;k<this.weights.length;k++)this.weights[k]=this.fromWeights[k]*(1-t)+(k===this.mode?t:0);
      if(--this.modeRemaining===0){this.weights.fill(0);this.weights[this.mode]=1;}
    }
    this.driftPhase+=this.driftRate;if(this.driftPhase>=1)this.driftPhase-=1;
    const scan=this.control(1,1),triangle=1-4*Math.abs(this.driftPhase-.5);
    this.effectiveScan=clamp(scan+triangle*this.driftDepth*4*scan*(1-scan),0,1);
    const position=this.effectiveScan*(SPECIMEN_FRAMES-1),frame=Math.floor(position),next=Math.min(SPECIMEN_FRAMES-1,frame+1),mix=position-frame;
    let value=this.read(this.phase,frame,next,mix);
    if(this.resetRemaining){
      const t=1-this.resetRemaining/this.resetFade;
      value=this.read(this.oldPhase,frame,next,mix)*(1-t)+value*t;
      this.oldPhase+=step;if(this.oldPhase>=1)this.oldPhase-=1;this.resetRemaining--;
    }
    this.phase+=step;if(this.phase>=1)this.phase-=1;
    this.outputL[0]=this.outputR[0]=value*.20;
    this.outputL[1]=this.outputR[1]=clamp(value);
    this.a=this.effectiveScan;this.b=this.mode/(SPECIMEN_MODES.length-1);
    this.envelope+=(Math.abs(value)-this.envelope)*.002;
  }
  override telemetry():ModuleTelemetry{
    const p=this.effectiveScan*(SPECIMEN_FRAMES-1),f=Math.floor(p),n=Math.min(SPECIMEN_FRAMES-1,f+1),bank=this.banks[this.mode];
    const curve=Array.from({length:96},(_,i)=>{const a=readSpecimenFrame(bank,f,0,i/96);return a+(readSpecimenFrame(bank,n,0,i/96)-a)*(p-f);});
    return {...super.telemetry(),curve};
  }
}
