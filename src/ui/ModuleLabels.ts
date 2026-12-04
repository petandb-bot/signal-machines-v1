import type {ModuleType} from '../graph/types';

// Display aliases only. ModuleType, saved JSON, port names and DSP dispatch
// always keep their original canonical names.
const COMPACT_LABELS:Readonly<Partial<Record<ModuleType,string>>>={
  RECURRENCE:'RECUR',
  'PRIVATE COLLECTION':'PRIV.COLL',
  AFTERTHOUGHT:'AFTERTH.',
  INDIFFERENCE:'INDIFF.',
  MISUNDERSTANDING:'MISUND.',
  'DISTANT RELATIVES':'DIST. REL',
};
export function compactModuleLabel(type:ModuleType):string{
  return COMPACT_LABELS[type]??type;
}
