import type {ModuleType} from './types';
export const MODULE_GROUPS:ReadonlyArray<{name:string;types:readonly ModuleType[]}>= [
  {name:'Sources',types:['SPECIMEN','ADDRESS','CUTS','FOUND','OSC','OPERATOR','CHIP','NOISE','VENOM','ALLOY','SYMPATHY','RESON','COMB','DRONE','PARTIAL','FORMANT','PRISM','FERAL','FRICTION','SWARM']},
  {name:'Clocks & patterns',types:['RELAY','CONTAGION','ABSENCE','DISTANT RELATIVES','INDIFFERENCE','MISUNDERSTANDING','NERVE','JUMP','PULSE','EDGE','PHRASE','HARMONY','WEFT','LOGIC','CHANCE','BRANCH','COUNT','UNSPENT']},
  {name:'Motion & control',types:['LEVER','PRIVATE COLLECTION','AFTERTHOUGHT','FLOCK','CURVE','TIDE','BOUNCE','PENDULUM','TOUCH','SHAPE','QUANTIZE','SLEW','SIDEWAYS','QUORUM','PARASITE','MAP']},
  {name:'Tone & damage',types:['LOSS','MESH','CLIP','FUZZ','CRUSH','CAUSTIC','SNAP','FAULT LINE','FILTER','SIEVE','RING','SHIFT']},
  {name:'Space & memory',types:['RECURRENCE','REVERSE','MIRAGE','ORBIT','WALLS','TAPE','PLATE','CHAMBER','CHORUS','SMEAR','CLOUD','FRACTURE','LOOP']},
  {name:'Routing & output',types:['LEVEL','VCA','LPG','DUCK','SWITCH','OUTPUT']}
];
