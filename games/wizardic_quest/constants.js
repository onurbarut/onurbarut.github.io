// constants.js: every shared dimension lives here. Units are world pixels and seconds.

/** Seconds that "Level up!" floats over the wizard before the boon cards open. */
export const LEVEL_UP_TIME = 2;
export const STEP = 1 / 60;            // fixed simulation step, independent of display refresh
export const ART = 0.8;                // art pixels per world pixel; all sprites share this grid

export const TILE = 20;                // 16 art pixels
export const MAP_W = 96;
export const MAP_H = 72;
export const WORLD_W = MAP_W * TILE;
export const WORLD_H = MAP_H * TILE;
export const EDGE = 110;               // depth of the tree line around the clearing

export const WIZARD_HEIGHT = 96;
export const WIZARD_FOOT_OFFSET = 8;   // the sprite's base sits this far below player.y
export const WIZARD_REACH = 0.45;      // pickup reach as a fraction of the wizard's height

export const SHOP_CENTER_X = WORLD_W / 2;
export const SHOP_CENTER_Y = 370;
export const SHOP_INTERACT_RADIUS = 150;

export const ESSENCE_SIZE = 48;        // square drop; half of this counts toward pickup reach

export const MONSTER_BASE_SIZE = 96;   // level 1 sprite and hitbox side
export const MONSTER_LEVEL_DELTA = 2;  // extra pixels per level
export function monsterSize(level) { return MONSTER_BASE_SIZE + (level - 1) * MONSTER_LEVEL_DELTA; }
