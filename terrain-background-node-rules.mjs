// 70.757 loads every GroundModel at 83e1c8..83e208. 84029c..840448 collects
// named meshes to hide across background placements at 841018..8410e8.
export const backgroundNodeRules = [
  {groundModelContains: 'bgr_siege_3v3_ground_lines_geo', exceptVariation: 11, nodes: ['siege_3v3_ground_lines']},
  {groundModelContains: 'bgr_bb_arena_ground_geo', onlyVariation: 23, nodes: ['red_goal', 'red_goal_net', 'blue_goal', 'blue_goal_net']},
];
