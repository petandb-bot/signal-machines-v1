import {DSPModule,clamp} from '../DSPModule';
export const leverGain=(value:number)=>4*clamp(value,0,1)-2;
export const leverOffset=(value:number)=>2*clamp(value,0,1)-1;

/** CV の算術、極性とゼロ交差。音声信号には接続しない。 */
export class Lever extends DSPModule {
  private ready=false;private high=false;
  private readonly decay=Math.exp(-1/(this.sampleRate*.12));
  process(sample:number){
    const a=this.inputL[0],b=this.inputL[1];
    let source=a;
    switch(this.selectedMode){
      case 'SUM':source=a+b;break;
      case 'PRODUCT':source=a*b;break;
      case 'MIN':source=Math.min(a,b);break;
      case 'MAX':source=Math.max(a,b);break;
    }
    // 加算の途中ではクリップせず、最後の CV 出力のみを安全範囲に収める。
    const value=clamp(source*leverGain(this.parameters[0])+leverOffset(this.parameters[1]));
    let event=false;
    if(!this.ready){this.ready=true;this.high=value>-.02;}
    else if(value<=-.02)this.high=false;
    else if(value>=.02&&!this.high){this.high=true;event=true;this.triggerSample=sample;}
    this.outputL[0]=this.outputR[0]=value;
    this.outputL[1]=this.outputR[1]=-value;
    this.outputL[2]=this.outputR[2]=event?1:0;
    this.a=a;this.b=value;this.phase=this.high?1:0;
    this.envelope=event?1:Math.max(Math.abs(value),this.envelope*this.decay);
  }
}
