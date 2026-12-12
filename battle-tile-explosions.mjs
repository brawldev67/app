// Tile destruction effects, libg 70.757 0x842de0 (TileMap view, a tile destroyed at column x, row y):
// - the effect name is the TileSetPrefix of the tile's own theme (0x8b9440 -> 0xf57730) + the tile's
//   BaseExplosionEffect (0xf91c28), or BaseExplosionEffect alone when no effect of that name exists (0x1105690);
// - 0x862638 spawns it with no team at logic (x * 300 + 100, y * 300 + 100, 0);
// - then the tile model switches to its "_destroyed" scene (battle-terrain.mjs).
// The two flagged paths of 0x842de0 (no effect, or the underlying tile's effect) are not modelled.
// Tables from csv_logic/tiles.csv (BaseExplosionEffect) and csv_logic/location_themes.csv (TileSetPrefix), 70.820.1.
const TILE_EXPLOSIONS={"Wall1":"wall1_explo","Wall2":"wall2_explo","Crate":"crate_explo","Barrel":"barrel_explo","Indestructible":"indestructible_explo","Forest":"grass_explo_yellow","RespawningForest":"grass_explo","Themed":"themed_explo","Fragile":"fragile_explo","Fence":"fence_explo","WallyWall":"sprout_def_wall_explo","WallyFillerWall":"sprout_def_wall_explo","ExtraBush":"grass_explo_yellow","RopeFence":"rope_explo","WallyMoonWall":"sprout_002_wall_explo_satellite","WallyMoonFillerWall":"sprout_002_wall_explo","WallyPrinceRedWall":"sprout_003_wall_explo_chroma","WallyPrinceRedFillerWall":"sprout_003_wall_explo_chroma","WallyPrinceGreenWall":"sprout_003_wall_explo","WallyPrinceGreenFillerWall":"sprout_003_wall_explo","WallyWeirdWall":"sprout_004_wall_explosion","WallyWeirdFillerWall":"sprout_004_wall_explosion","Bouncer":"wall1_explo","IndestructibleFence":"indestructible_fence_explo","IndestructibleDeco1":"indestructible_explo_fx","IndestructibleDeco2":"indestructible_explo_fx","IndestructibleDeco3":"indestructible_explo_fx","IndestructibleDeco4":"indestructible_explo_fx","Damageable1":"godzilla_env_score","Damageable2":"godzilla_env_score","Damageable3":"godzilla_env_score","Damageable4":"godzilla_env_score","WallyDeepseaWall":"sprout_005_wall_explo","WallyDeepseaFillerWall":"sprout_005_wall_explo","WallyBathWall":"sprout_006_wall_explo","WallyBathFillerWall":"sprout_006_wall_explo","MeepleWallDefault":"meeple_def_atk_gadget_explo","MeepleWallDefault2":"meeple_def_atk_gadget_explo","MeepleWallDefault3":"meeple_def_atk_gadget_explo","OutOfLineWall":"meeple_def_atk_gadget_explo","OutOfLineWall_lvl3":"meeple_def_atk_gadget_explo","ExtraBushTemp":"grass_explo_yellow","GladiatorWallDefault":"damian_gadget_tile_explo","WallyWindstockWall":"sprout_007_wall_explo","WallyWindstockFillerWall":"sprout_007_wall_explo","GladiatorWallAstronaut":"damian_gadget_tile_astronaut_explo"};
const THEME_PREFIXES={"Retropolis":"retropolis_","OldTown":"town_","OldTownLNY":"town_","OldTownTutorial":"town_","Mine":"mine_","MineTrainTracks":"mine_","Warehouse":"town_","Oasis":"oasis_","OasisBeach":"grassfield_","Mortuary":"mortuary_","MortuaryHW":"mortuary_","MortuaryShowdown":"mortuary_","MortuaryIslandShowdown":"mortuary_","MortuaryShowdownHW":"mortuary_","Grassfield":"oasis_","GrassfieldBeachBall":"grassfield_","DarrylsShip":"darryls_","DarrylsXmas":"darryls_","Arcade":"arcade_","BBArena":"bbarena_","Bazaar":"bazaar_","Minicity":"minicity_","GiftShop":"giftshop_","BandStand":"bandstand_","BandStandHW":"bandstand_","SnowtelXmas":"snowtel_","Snowtel":"snowtel_","Scrapyard":"scrapyard_","StarrForce":"starrforce_","ActionShow":"actionshow_","WaterPark":"waterpark_","BBArenaVolley":"bbarena_","CastleCourtyard":"castlecourtyard_","Brawlywood":"brawlywood_","FightingGame":"fightinggame_","Biodome":"biodome_","StuntShow":"stuntshow_","StuntShowBB":"stuntshow_","DeepSea":"deepsea_","RobotFactory":"robotfactory_","RobotFactoryShowdown":"robotfactory_","GhostMetro":"ghostmetro_","CandyStand":"candystand_","Hub":"hub_","Rooftop":"rooftop_","RumbleJungle":"rumblejungle_","ArcadeShowdown":"arcade_","StuntShowdown":"stuntshow_","StuntShowVolley":"stuntshow_","EnchantedForest":"enchantedforest_","RangerRanch":"rangerranch_","BizarreCircus":"bizarrecircus_","BizarreCircusIslandShowdown":"bizarrecircus_","CoinFactory":"coinfactory_","CoinFactoryBB":"coinfactory_","IceIslandShowdownBB":"iceisland_","IceIslandShowdown":"iceisland_","StarrToonsStudio":"starrtoons_","LoveSwamp":"loveswamp_","BazaarIslandShowdown":"bazaar_","MadEvilManor":"madevilmanor_","MadEvilIslandShowdown":"madevilmanor_","MadEvilDungeonShowdown":"madevilmanor_","Godzilla":"godzilla_","GodzillaIslandShowdown":"godzilla_","MadEvilManorShowdown":"madevilmanor_","Spongebob":"spongebob_","SpongebobBB":"spongebob_","SpongebobShowdown":"spongebob_","SpongebobIslandShowdown":"spongebob_","MortuaryVolley":"mortuary_","OdditiesShop":"odditiesshop_","KatanaKingdom":"katanakingdom_","KatanaKingdomShowdown":"katanakingdom_","KatanaKingdomIslandShowdown":"katanakingdom_","AirHockey":"airhockey_","Skatepark":"skatepark_","Pyramidquest":"pyramidquest_","HockeyIslandShowdownBB":"airhockey_","TropicalIslandShowdown":"tropicalisland_","TropicalIslandShowdownBB":"tropicalisland_","SubwaySurfers":"subwaysurfers_","SubwaySurfersShowdown":"subwaysurfers_","StrangerThings":"strangerthings_","StrangerThingsIslandLabShowdown":"strangerthingslab_","StrangerThingsIslandForestShowdown":"strangerthingsforest_","StrangerThingsIslandLairShowdown":"strangerthingslair_","StrangerThingsLabShowdown":"strangerthingslab_","StrangerThingsForestShowdown":"strangerthingsforest_","StrangerThingsLairShowdown":"strangerthingslair_","SeaMonsters":"seamonsters_","LoveSwampShowdown":"loveswamp_","LoveSwampIslandShowdown":"loveswamp_","StarrToonsStudioShowdown":"starrtoons_","StarrToonsStudioIslandShowdown":"starrtoons_","PyramidquestShowdown":"pyramidquest_","PyramidquestIslandShowdown":"pyramidquest_","BBArenaAdidas":"bbarena_","ScrapyardShowdown":"scrapyard_","SBGrassfield":"oasis_","KatanaKingdomNN":"katanakingdomnn_","KatanaKingdomNN2":"katanakingdomnn2_","KatanaKingdomNNShowdown":"katanakingdomnn_","KatanaKingdomNN2Showdown":"katanakingdomnn2_","KatanaKingdomNNIslandShowdown":"katanakingdomnn_","KatanaKingdomNN2IslandShowdown":"katanakingdomnn2_","BBArenaKatanaKingdomNN2":"katanakingdomnn2_","HubShowdown":"hub_","HubIslandShowdown":"hub_","Windstock":"windstock_","WindstockIslandShowdown":"windstock_","WindstockShowdown":"windstock_","Duolingo":"duolingo_","DuolingoIslandShowdown":"duolingo_","DuolingoShowdown":"duolingo_","DuolingoBB":"duolingo_","DuolingoIslandBB":"duolingo_","DuolingoIslandShowdownBoss":"duolingo_","KatanaKingdomRebuilt":"katanakingdom_","KatanaKingdomRebuiltShowdown":"katanakingdom_","KatanaKingdomRebuiltIslandShowdown":"katanakingdom_","PuzzleWorld":"puzzleworld_","PuzzleWorldShowdown":"puzzleworld_","PuzzleWorldIslandShowdown":"puzzleworld_","SnowtelShowdown":"snowtel_","SnowtelIslandShowdown":"snowtel_","SkateparkShowdown":"skatepark_","SkateparkIslandShowdown":"skatepark_","SeaMonstersShowdown":"seamonsters_","SeaMonstersIslandShowdown":"seamonsters_","GiftShopIslandShowdown":"giftshop_","GiftShopShowdown":"giftshop_"};

// Effect candidates for the tile at `index`, most specific first (empty when the tile has no explosion).
export function tileExplosionCandidates(scene, terrain, index) {
  const map = scene?.map;
  if (!map || !Number.isInteger(index) || index < 0 || index >= map.width * map.height) return [];
  const row = Math.floor(index / map.width), column = index % map.width;
  const base = TILE_EXPLOSIONS[map.tileTypes?.[[...(map.rows[row] ?? '')][column]]?.name];
  if (!base) return [];
  let theme = terrain?.theme;
  // The cell's own theme (TileTheme1..4 of the location), as battle-otis-tile-hit.mjs resolves BaseHitEffect.
  const digit = terrain && Array.isArray(terrain.tileThemeRows) && terrain.tileThemeRows.length
    ? terrain.tileThemeRows[row]?.[column] : '0';
  if (/^[0-4]$/.test(digit ?? '') && Array.isArray(terrain.tileThemes)) theme = terrain.tileThemes[Number(digit)] || theme;
  const prefix = THEME_PREFIXES[theme];
  return prefix ? [prefix + base, base] : [base];
}

export function tileExplosionPosition(scene, index) {
  const width = scene.map.width;
  return {x: index % width * 300 + 100, y: Math.floor(index / width) * 300 + 100, z: 0};
}

// Tiles that became open on this frame. Only between consecutive complete frames: a seek or a gap shows the
// result without replaying every destruction.
export class TileDestructionWatch {
  constructor() {
    this.lastTick = null;
    this.open = null;
  }

  observe(frame) {
    const contiguous = this.lastTick !== null && frame.tick === this.lastTick + 1 && frame.complete !== false;
    const previous = this.open;
    this.lastTick = frame.tick;
    if (frame.complete === false || !Array.isArray(frame.openTiles)) {
      this.open = null;
      return [];
    }
    this.open = new Set(frame.openTiles);
    if (!contiguous || !previous) return [];
    return frame.openTiles.filter(index => !previous.has(index));
  }
}
