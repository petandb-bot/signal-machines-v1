import {DSPModule,clamp} from '../DSPModule';
const SLOTS=8;
const cv=(x:number)=>Number.isFinite(x)?clamp(x):0;
const unit=(x:number)=>clamp(x,0,1);

/** Associative recall: search by a key, not elapsed time or storage order.
 * Fixed storage; no allocation, sorting or unbounded history in process().
 * The response always comes from an earlier association, never the current write.
 */
export class PrivateCollection extends DSPModule{
  private readonly keys=new Float64Array(SLOTS);
  private readonly values=new Float64Array(SLOTS);
  private readonly weights=new Float64Array(SLOTS);
  private readonly occupied=new Uint8Array(SLOTS);
  private readonly preference=this.random.next()*2-1;
  private readonly selectivity=.85+this.random.next()*.3;
  private readonly fade=1/(this.sampleRate*.3);
  private high=false;private resetHigh=false;private value=0;private affinity=0;private count=0;
  process(sample:number){
    const gate=this.inputL[2]>.5,reset=this.inputL[3]>.5,rise=gate&&!this.high;
    this.high=gate;let fire=false;
    if(reset){
      if(!this.resetHigh){
        this.occupied.fill(0);this.weights.fill(0);
        this.value=this.affinity=this.count=this.phase=this.envelope=0;this.triggerSample=-1;
      }
    }else if(rise){
      const key=cv(this.inputL[0]),value=this.inputConnected[1]?cv(this.inputL[1]):key;
      const taste=this.parameters[0],attachment=this.parameters[1];
      const center=clamp(this.preference+(taste-.5)*1.4);
      const radius=(.08+.52*(1-taste))*this.selectivity;
      let match=-1,best=-1,free=-1,weakest=-1,duplicate=-1;
      for(let i=0;i<SLOTS;i++){
        if(!this.occupied[i]){if(free<0)free=i;continue;}
        const distance=Math.abs(key-this.keys[i]);
        if(distance<=.025)duplicate=i;
        const similarity=1-distance/radius;
        if(similarity>=0){
          const rank=similarity*(.8+.2*this.weights[i]);
          if(rank>best){best=rank;match=i;}
        }
        if(weakest<0||this.weights[i]<this.weights[weakest])weakest=i;
      }
      this.affinity=0;
      if(match>=0){
        this.value=this.values[match];this.affinity=unit(1-Math.abs(key-this.keys[match])/radius);
        this.weights[match]=unit(this.weights[match]+.08*attachment);
        this.phase=match/(SLOTS-1);fire=true;
      }
      // Recognition strengthens old memories. New associations must earn a place.
      const appeal=unit(.32+.68*(1-Math.abs(key-center)*.5));
      for(let i=0;i<SLOTS;i++)if(this.occupied[i]&&i!==match)this.weights[i]*=.96+attachment*.035;
      if(duplicate<0){
        const slot=free>=0?free:weakest;
        if(slot>=0&&(this.count<2||appeal>=.35+taste*.36)&&
          (free>=0||appeal>this.weights[slot]*(.7+attachment*.6))){
          if(!this.occupied[slot])this.count++;
          this.occupied[slot]=1;this.keys[slot]=key;this.values[slot]=value;this.weights[slot]=appeal;
        }
      }
    }
    this.resetHigh=reset;
    if(fire){this.envelope=1;this.triggerSample=sample;}else this.envelope=Math.max(0,this.envelope-this.fade);
    this.outputL[0]=this.outputR[0]=this.value;this.outputL[1]=this.outputR[1]=fire?1:0;
    this.outputL[2]=this.outputR[2]=this.affinity;
    this.a=this.count/SLOTS;this.b=this.affinity;
  }
  override telemetry(){return {...super.telemetry(),bands:Array.from(this.weights)};}
}
