import {DSPModule,clamp} from '../DSPModule';
import {finiteAudio,finiteUnit} from './MachineSafety';

export const recurrenceSeconds=(value:number)=>.125*Math.pow(16,finiteUnit(value,.6));
export const recurrenceGain=(value:number)=>.98*finiteUnit(value,.84);
const SILENCE=1e-7;

/** 一度取り込んだ断片だけを内部で循環させる。外部入力は次の CAPTURE まで閉じる。 */
export class Recurrence extends DSPModule {
  private readonly capacity=Math.max(2,Math.ceil(this.sampleRate*2));
  private readonly left=[new Float32Array(this.capacity),new Float32Array(this.capacity)];
  private readonly right=[new Float32Array(this.capacity),new Float32Array(this.capacity)];
  private status=0; // 0 idle / 1 capture / 2 return
  private bank=0;private length=0;private cursor=0;private generation=0;
  private peak=0;private gain=1;private morph=.5;private mode='ERODE';
  private lowL=0;private lowR=0;private pole=1;private shiftA=0;private shiftB=0;
  private captureHigh=false;private clearHigh=false;private requested=false;private clearing=false;
  private edge=1;private tailL=0;private tailR=0;private tailFrames=0;
  private readonly fadeFrames=Math.max(1,Math.round(this.sampleRate*.006));
  private readonly meter=1-Math.exp(-1/(this.sampleRate*.018));

  override command(action:string){
    if(action==='capture'){this.requested=true;return;}
    if(action==='clear'){this.clearing=true;return;}
    return super.command(action);
  }

  private fadeOut(){
    this.tailL=this.outputL[0];this.tailR=this.outputR[0];this.tailFrames=this.fadeFrames;
  }
  private resetMemory(capture:boolean){
    // 古いバッファを全消去する必要はない。全区間の書き込み完了まで読まない。
    this.fadeOut();this.status=capture?1:0;this.bank=this.cursor=this.generation=0;
    this.peak=0;this.gain=1;this.lowL=this.lowR=0;
    this.length=capture?Math.min(this.capacity,Math.max(2,Math.round(recurrenceSeconds(this.parameters[0])*this.sampleRate))):0;
    this.edge=Math.max(1,Math.min(this.fadeFrames,Math.floor((this.length-1)/2)));
  }
  private prepareTurn(){
    this.cursor=0;
    const gain=this.generation===0?1:recurrenceGain(this.parameters[1]);
    if(gain<=0||this.peak<=SILENCE){this.status=0;this.peak=0;return;}
    this.generation++;this.gain=gain;this.lowL=this.lowR=0;
    this.mode=this.selectedMode??'ERODE';
    this.morph=clamp(.5+finiteAudio(this.inputL[3])*.5,0,1);
    // 基準カットオフを Hz で定義し、サンプルレート間で音の変化を揃える。
    const cutoff=18000*Math.pow(1/60,this.morph);
    this.pole=1-Math.exp(-2*Math.PI*Math.min(cutoff,this.sampleRate*.45)/this.sampleRate);
    if(this.mode==='SCATTER'&&this.generation>1){
      this.shiftA=Math.max(1,Math.floor(this.length*(.04+.25*this.random.next())));
      this.shiftB=Math.max(1,Math.floor(this.length*(.12+.25*this.random.next())));
    }
    this.status=2;
    this.peak=0;
  }
  process(sample:number){
    const capture=this.inputL[1]>.5,clear=this.inputL[2]>.5;
    const start=(capture&&!this.captureHigh)||this.requested,stop=(clear&&!this.clearHigh)||this.clearing;
    this.captureHigh=capture;this.clearHigh=clear;this.requested=this.clearing=false;
    if(stop)this.resetMemory(false);else if(start)this.resetMemory(true);
    let l=0,r=0,turn=false;
    const i=this.cursor,n=this.length,now=this.status,gen=this.generation;
    if(now===1){
      const w=Math.min(1,i/this.edge,(n-1-i)/this.edge);
      // 入力レベルを制限し、有限値だけを循環メモリへ通す。
      const a=clamp(finiteAudio(this.inputL[0]))*w,b=clamp(finiteAudio(this.inputR[0]))*w;
      this.left[0][i]=a;this.right[0][i]=b;this.peak=Math.max(this.peak,Math.abs(a),Math.abs(b));
      if(++this.cursor===n)this.prepareTurn();
    }else if(now===2){
      turn=i===0;
      const oldL=this.left[this.bank],oldR=this.right[this.bank];
      l=oldL[i];r=oldR[i];
      if(this.generation>1){
        const m=this.morph;
        if(this.mode==='FOLD'){
          const j=n-1-i,fold=m*m;l=l*(1-fold)+oldL[j]*fold;r=r*(1-fold)+oldR[j]*fold;
        }else if(this.mode==='SCATTER'){
          const j=i+this.shiftA>=n?i+this.shiftA-n:i+this.shiftA,k=i-this.shiftB<0?i-this.shiftB+n:i-this.shiftB;
          l=l*(1-m)+(oldL[j]+oldL[k])*.5*m;r=r*(1-m)+(oldR[j]+oldR[k])*.5*m;
        }else{
          this.lowL+=(l-this.lowL)*this.pole;this.lowR+=(r-this.lowR)*this.pole;
          l=l*(1-m)+this.lowL*m;r=r*(1-m)+this.lowR*m;
        }
        // 凸結合と 1 未満のゲインで、全世代の最大振幅を単調に制限する。
        const w=Math.min(1,i/this.edge,(n-1-i)/this.edge)*this.gain;
        l*=w;r*=w;
      }
      const next=1-this.bank;this.left[next][i]=l;this.right[next][i]=r;
      this.peak=Math.max(this.peak,Math.abs(l),Math.abs(r));
      if(++this.cursor===n){this.bank=next;this.prepareTurn();}
    }
    if(this.tailFrames>0){
      const fade=this.tailFrames--/this.fadeFrames;l+=this.tailL*fade;r+=this.tailR*fade;
    }
    this.outputL[0]=clamp(l);this.outputR[0]=clamp(r);
    this.outputL[1]=this.outputR[1]=turn?1:0;
    this.outputL[2]=this.outputR[2]=now===2?Math.min(1,(gen-1)/31):0;
    this.envelope+=(Math.min(1,(Math.abs(l)+Math.abs(r))*2)-this.envelope)*this.meter;
    this.outputL[3]=this.outputR[3]=this.envelope;
    if(turn)this.triggerSample=sample;
    this.a=this.gain;this.b=this.status/2;this.phase=n?Math.min(1,this.cursor/n):0;
  }
  override telemetry(){return {...super.telemetry(),bands:[this.generation,this.morph,this.peak]};}
}
