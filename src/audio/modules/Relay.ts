import {DSPModule,clamp} from '../DSPModule';
export const relaySpan=(value:number)=>1+Math.round(63*clamp(value,0,1));
export const relayFadeSeconds=(value:number)=>12*clamp(value,0,1)**2;

/** 四つの場面をイベント単位で進める。音響グラフの再構築は行わない。 */
export class Relay extends DSPModule {
  private stage=0;private count=0;private direction=1;
  private clockHigh=false;private advanceHigh=false;private resetHigh=false;
  private fadeLeft=0;private fadeTotal=0;
  private readonly decay=Math.exp(-1/(this.sampleRate*.15));
  private targetStage=0;private targetA=0;private targetB=0;
  private stageValue=0;private laneA=0;private laneB=0;
  private setStage(stage:number){
    this.stage=stage;this.targetStage=stage/3;
    // Gray code: 隣接場面ごとに一方のレーンだけが切り替わる。
    this.targetA=stage===1||stage===2?1:0;
    this.targetB=stage>=2?1:0;
    this.fadeTotal=this.fadeLeft=Math.round(relayFadeSeconds(this.parameters[1])*this.sampleRate);
  }
  private next(){
    const mode=this.selectedMode??'LOOP';
    if(mode==='ONESHOT'&&this.stage===3)return false;
    let next:number;
    if(mode==='PINGPONG'){
      if(this.stage===3)this.direction=-1;
      else if(this.stage===0)this.direction=1;
      next=this.stage+this.direction;
    }else{this.direction=1;next=(this.stage+1)%4;}
    this.setStage(next);return true;
  }
  process(sample:number){
    const clock=this.inputL[0]>.5,advance=this.inputL[1]>.5,reset=this.inputL[2]>.5;
    const tick=clock&&!this.clockHigh,forced=advance&&!this.advanceHigh,restart=reset&&!this.resetHigh;
    this.clockHigh=clock;this.advanceHigh=advance;this.resetHigh=reset;
    let changed=false;
    // 同時イベントの優先順位を固定し、二重進行を防ぐ。RESET は CHANGE を発行しない。
    if(restart){this.count=0;this.direction=1;this.setStage(0);this.envelope=0;}
    else if(forced){this.count=0;changed=this.next();}
    else if(tick&&!(this.selectedMode==='ONESHOT'&&this.stage===3)){
      if(++this.count>=relaySpan(this.parameters[0])){this.count=0;changed=this.next();}
    }
    if(this.fadeLeft>0){
      const n=this.fadeLeft--;
      this.stageValue+=(this.targetStage-this.stageValue)/n;
      this.laneA+=(this.targetA-this.laneA)/n;this.laneB+=(this.targetB-this.laneB)/n;
    }else{this.stageValue=this.targetStage;this.laneA=this.targetA;this.laneB=this.targetB;}
    this.outputL[0]=this.outputR[0]=this.stageValue;
    this.outputL[1]=this.outputR[1]=this.laneA;
    this.outputL[2]=this.outputR[2]=this.laneB;
    this.outputL[3]=this.outputR[3]=changed?1:0;
    if(changed){this.triggerSample=sample;this.envelope=1;}else this.envelope*=this.decay;
    this.phase=this.stage/3;this.a=this.laneA;this.b=this.laneB;
  }
  override telemetry(){return {...super.telemetry(),bands:[clamp(this.count/relaySpan(this.parameters[0]),0,1),this.fadeTotal?this.fadeLeft/this.fadeTotal:0]};}
}
