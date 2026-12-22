import { Game } from './core/game';
import { loadDisplayFont } from './core/gfx/display-font';
import { createRenderHost } from './core/gfx/host';
import { watchViewport } from './core/viewport';

const canvas = document.getElementById('game');
if (!(canvas instanceof HTMLCanvasElement)) throw new Error('#game canvas missing');

let onResize: () => void = () => {};
const viewport = watchViewport(() => onResize());
const [gfx] = await Promise.all([createRenderHost(canvas, viewport), loadDisplayFont()]);
onResize = () => gfx.resize(viewport);
const game = new Game(gfx, viewport);
game.boot();
// The loop's first frame paints the Pixi loading screen.
requestAnimationFrame(() => document.getElementById('launch')?.remove());
