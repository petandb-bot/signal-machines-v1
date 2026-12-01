import {SPECIMEN_MODES,SPECIMEN_FRAMES,SPECIMEN_LENGTHS,SPECIMEN_PACKED} from './SpecimenBank.generated';
export {SPECIMEN_MODES,SPECIMEN_FRAMES,SPECIMEN_LENGTHS};
const offsets:number[]=[];
let stride=0;for(const length of SPECIMEN_LENGTHS){offsets.push(stride);stride+=length;}
const alphabet='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
let shared:readonly Float32Array[]|undefined;
/** One shared decoded bank per JS realm; no allocation in process(). */
export function specimenBanks():readonly Float32Array[]{
  if(shared)return shared;
  shared=SPECIMEN_PACKED.map(encoded=>{
    const table=new Float32Array(stride*SPECIMEN_FRAMES);
    let accumulator=0,bits=0,low=0,half=false,at=0;
    for(let i=0;i<encoded.length;i++){
      const digit=alphabet.indexOf(encoded[i]);if(digit<0)break;
      accumulator=(accumulator<<6)|digit;bits+=6;
      if(bits>=8){
        bits-=8;const byte=(accumulator>>bits)&255;
        if(half){const word=low|(byte<<8);table[at++]=(word>=32768?word-65536:word)/32767;half=false;}
        else{low=byte;half=true;}
        accumulator&=(1<<bits)-1;
      }
    }
    if(at!==table.length||half)throw Error('Invalid specimen bank');
    return table;
  });
  return shared;
}
export function readSpecimenFrame(bank:Float32Array,frame:number,band:number,phase:number){
  const length=SPECIMEN_LENGTHS[band],offset=frame*stride+offsets[band],position=phase*length,index=Math.floor(position),fraction=position-index;
  const a=bank[offset+(index&(length-1))],b=bank[offset+((index+1)&(length-1))];
  return a+(b-a)*fraction;
}
