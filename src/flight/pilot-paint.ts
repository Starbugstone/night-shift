// The pilot's static surfaces. Keep the brows, eye whites and pupils separate so the
// existing blink, panic, dizzy spirals and heavy lids all play on the same face.
import { Sprite } from 'pixi.js';
import { paintedTexture } from '../core/gfx/textures';
import { C } from '../ui/theme';

export function pilotHead(): Sprite {
  const sprite = new Sprite(paintedTexture('zib|head', 38, 40, g => {
    g.translate(19, 20);
    const skin = g.createRadialGradient(-6, -10, 1, -2, -2, 20);
    skin.addColorStop(0, '#d4ffd0');
    skin.addColorStop(0.35, '#97f7b7');
    skin.addColorStop(0.62, '#5dd6a7');
    skin.addColorStop(0.88, '#248178');
    skin.addColorStop(1, '#66e5c4');
    g.beginPath();
    g.moveTo(-16, 3);
    g.bezierCurveTo(-19, -10, -11, -18, 0, -18);
    g.bezierCurveTo(13, -18, 19, -9, 16, 3);
    g.bezierCurveTo(14, 11, 8, 16.5, 1, 16.5);
    g.bezierCurveTo(-7, 16.5, -14, 12, -16, 3);
    g.fillStyle = skin;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 1.8;
    g.stroke();
    g.beginPath();
    g.ellipse(-7, -13.6, 4.1, 1.45, -0.44, 0, Math.PI * 2);
    g.fillStyle = '#e6ffdd';
    g.fill();
    g.lineCap = 'round';
    g.lineWidth = 1.4;
    g.beginPath();
    g.moveTo(-10, -11);
    g.quadraticCurveTo(-8, -12.9, -5, -12);
    g.moveTo(4.4, -11.8);
    g.quadraticCurveTo(7.4, -12.8, 10.2, -10.6);
    g.strokeStyle = '#205555';
    g.stroke();
    for (const side of [-1, 1]) {
      g.beginPath();
      g.ellipse(10.5 * side, 5.2, 3.8, 2.2, -0.28 * side, 0, Math.PI * 2);
      g.fillStyle = 'rgba(255,154,141,0.65)';
      g.fill();
    }
  }, 3));
  sprite.anchor.set(0.5);
  return sprite;
}

export function pilotEye(rx: number, ry: number): Sprite {
  const eye = new Sprite(paintedTexture('zib|eye', 18, 20, g => {
    g.translate(9, 10);
    const white = g.createRadialGradient(-2, -3, 1, 0, 0, 8);
    white.addColorStop(0, '#fffffa');
    white.addColorStop(0.62, '#fff5db');
    white.addColorStop(1, '#9dabc6');
    g.beginPath();
    g.ellipse(0, 0, 7, 8, 0, 0, Math.PI * 2);
    g.fillStyle = white;
    g.fill();
    g.strokeStyle = C.ink;
    g.lineWidth = 1.4;
    g.stroke();
  }, 3));
  eye.anchor.set(0.5);
  eye.scale.set(rx / 7, ry / 8);
  return eye;
}
