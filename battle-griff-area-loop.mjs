import {scaledAreaLoopSource} from './battle-area-loop-source.mjs';
const resourceId = 17001251;
const source = 'griff_def_buddy_gadget2_area';

export function isGriffAreaLoop(scene, resource) {
  return scene?.assetVersion === '70.820.1' && (resource?.visualResourceId ?? resource?.resourceId) === resourceId &&
    resource.sourceName === 'AssaultShotgunGadgetDamageAreaBuddy' && resource.loopingEffect === source &&
    resource.nativeMetadata?.branches?.progressScaledAreaLoop != null;
}

export function isGriffAreaLoopEvent(event) {
  return event.eventKind === 'area-loop' && event.visualResourceId === resourceId && event.effectiveLoop === true &&
    event.effectName === (event.blue ? source : source + '_red');
}

export function griffAreaLoopSource(scene, frame, object, resource, profile, current) {
  return scaledAreaLoopSource(scene,frame,object,resource,profile,current,16000050,resource.nativeMetadata.branches.progressScaledAreaLoop,'griff-area');
}
