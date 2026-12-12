// The two default items_skin rows share type 32 and ActivateEffect sticky_def_atk_hit.
// 865f48..86601c creates it once, only if item+d0 is set as the view is created.
export function stickyActivation(skin, attached) {
  if (attached !== true || (skin?.name !== 'StickyBomb' && skin?.name !== 'StickyBombUlti')) return null;
  return 'sticky_def_atk_hit';
}

