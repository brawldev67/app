import {modelYawFromLogicRadians} from './battle-timeline.mjs';

export const CHARACTER_PARENT_ANGLE_REFERENCE='displayed unsmoothed base-facing in native row-down axes; original model1e4 history is not recovered';

// The same heading policy currently drives ModelBattleRenderer's root. This is
// an explicitly named viewer reference, not a recovered native model field.
export function referenceCharacterModelAngle(object){
  if(!Number.isFinite(object?.headingRadians)||object.headingEvidence!=='native-base-facing-without-turn-smoothing')
    throw Error('Explicit displayed Character heading reference required');
  const degrees=modelYawFromLogicRadians(object.headingRadians,'row-down')*180/Math.PI;
  return Math.fround((degrees%360+360)%360);
}
