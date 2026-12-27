// The part of pixelfx's core this game draws with, live (see ../LICENSE; https://github.com/patch-gg/pixelfx).
export * from "./math.js";
export * from "./color.js";
export * from "./particles.js";
export * from "./shapes.js";
export { Particles, Bits, Lights, Blazes, P, PF, B, GRAVITY, FIRE_RAMP, SMOKE_RAMP, sparkle, flare, band, crystal } from "./sim.js";
export { Painter } from "./painter.js";
export { createFrame, clearFrame, mark, wipeFrame, boxOf, createFx, painterFor, resolveOptions } from "./fx.js";
// poses.js' stance, which the effects' act tables name (this game plays no acts: its own Pokemon do the acting)
export const READY = { crouch: 3, fx: 11, fy: -21, bx: 9, by: -21, ffx: 7, fbx: -7 };
