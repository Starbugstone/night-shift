// Single-screen room art (engine merge A3): the props of the L1/L2 rooms at their manifest size, each with a painted
// fallback for missing art, and the Canvas 2D shape helpers the fallbacks and the specimen's fallback parts use.
import type { Container } from 'pixi.js';
import type { GameContext } from '../../contracts';
import { getLang, tr } from '../../i18n';
import { artSprite } from '../../ui/views/art';
import type { Sprite as RoomSprite } from '../rooms/layout';
import { paintSouvenir } from '../souvenir-art';
import { INK, MINT, bitmap } from './pieces';

export function roundBox(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, radius: number, fill: string, stroke?: string): void {
  g.beginPath();
  g.roundRect(x, y, w, h, radius);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.stroke();
  }
}

export function ellipse(g: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, fill: string, stroke?: string): void {
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fillStyle = fill;
  g.fill();
  if (stroke) {
    g.strokeStyle = stroke;
    g.stroke();
  }
}

// Both room layouts can use these props. Never put untranslated asset names on a placeholder.
export function paintCommonProp(g: CanvasRenderingContext2D, key: string, w: number, h: number): boolean {
  switch (key) {
    case 'room/shelf':
    case 'room/shelf_stub': // v0.2 unstretched art: the same prop at another shape
    case 'room/shelf_short':
    case 'room/shelf_long':
      roundBox(g, 2, 3, w - 4, h - 6, 5, '#936c63', INK);
      return true;
    case 'room/cat_sleeping':
    case 'room/cat_awake':
      ellipse(g, w * 0.49, h * 0.70, w * 0.42, h * 0.23, '#d59268', INK);
      ellipse(g, w * 0.72, h * 0.45, 17, 15, '#e5a674', INK);
      g.fillStyle = INK;
      g.font = 'bold 13px system-ui';
      g.fillText(key === 'room/cat_awake' ? '●●' : '⌣⌣', 53, h * 0.52);
      return true;
    case 'room/flour_trolley':
      for (const x of [w * 0.15, w * 0.85]) ellipse(g, x, h - 10, 8, 8, '#674763', INK);
      roundBox(g, 3, h - 29, w - 6, 14, 5, '#ab7465', INK);
      for (const x of [w * 0.07, w * 0.53]) {
        roundBox(g, x, 12, w * 0.4, h - 41, 12, '#edd1a4', INK);
        roundBox(g, x, 5, w * 0.4, 12, 4, '#be915f', INK);
        ellipse(g, x + w * 0.2, h * 0.45, 13, 19, '#b65e57');
      }
      return true;
    default:
      return false;
  }
}

export function paintSingleRoomFallback(g: CanvasRenderingContext2D, key: string, w: number, h: number, labels: ReturnType<typeof tr>['abduct']): void {
  g.save();
  g.lineWidth = 3;
  if (paintCommonProp(g, key, w, h)) { g.restore(); return; }
  switch (key) {
    case 'room/exit_window':
    case 'room/exit_chimney_top':
    case 'room/exit_skylight':
    case 'room/exit_loading_door':
      roundBox(g, 2, 2, w - 4, h - 4, 12, '#372d4d', '#75668c');
      roundBox(g, 15, 13, w - 30, h - 26, 7, '#12182f', '#9283a0');
      ellipse(g, w * 0.62, h * 0.28, 12, 12, '#e5daae');
      g.fillStyle = '#303653';
      g.fillRect(17, h * 0.67, w - 34, h * 0.25);
      break;
    case 'room/bed':
      roundBox(g, 10, 20, 66, 72, 6, '#8e625a', INK);
      roundBox(g, 21, 107, 15, 30, 4, '#6c4548', INK);
      roundBox(g, w - 37, 107, 15, 30, 4, '#6c4548', INK);
      roundBox(g, 16, 69, w - 31, 46, 9, '#6c4548', INK);
      roundBox(g, 27, 51, 66, 25, 10, '#c8b1a6', INK);
      roundBox(g, 76, 60, w - 91, 44, 11, '#695d88', INK);
      g.fillStyle = '#84759d';
      g.fillRect(135, 65, 9, 34);
      g.fillRect(224, 65, 9, 34);
      break;
    case 'room/nightstand':
      roundBox(g, 4, 4, w - 8, h - 8, 6, '#84564e', INK);
      roundBox(g, 10, 14, w - 20, 38, 4, '#a56d5c', INK);
      roundBox(g, 10, 56, w - 20, 36, 4, '#a56d5c', INK);
      ellipse(g, w / 2, 33, 5, 4, '#e0a775');
      ellipse(g, w / 2, 74, 5, 4, '#e0a775');
      break;
    case 'room/lamp':
      g.fillStyle = '#d99e71';
      g.fillRect(27, 31, 6, 51);
      ellipse(g, 30, 82, 24, 6, '#b2776c', INK);
      g.beginPath();
      g.moveTo(15, 4);
      g.lineTo(45, 4);
      g.lineTo(57, 43);
      g.lineTo(3, 43);
      g.closePath();
      g.fillStyle = '#edbb79';
      g.fill();
      g.strokeStyle = INK;
      g.stroke();
      break;
    case 'room/hanging_plant':
      g.fillStyle = '#998182';
      g.fillRect(38, 0, 4, 75);
      ellipse(g, 22, 74, 19, 29, '#467d69', INK);
      ellipse(g, 55, 80, 20, 24, '#4f9876', INK);
      roundBox(g, 12, 92, 56, 43, 10, '#bc7962', INK);
      break;
    case 'room/portrait_cow':
      roundBox(g, 3, 3, w - 6, h - 6, 5, '#b48766', INK);
      roundBox(g, 11, 11, w - 22, h - 22, 3, '#595774');
      ellipse(g, 28, 33, 13, 7, '#c7b2ad', INK);
      ellipse(g, 85, 33, 13, 7, '#c7b2ad', INK);
      ellipse(g, 56, 48, 25, 26, '#e9dbc7', INK);
      ellipse(g, 57, 62, 19, 11, '#bd8690', INK);
      ellipse(g, 91, 71, 8, 9, '#ecae5e');
      ellipse(g, 47, 45, 3, 3, INK);
      ellipse(g, 65, 45, 3, 3, INK);
      break;
    case 'room/fireplace':
    case 'room/fireplace_narrow': // v0.2 unstretched art: the same prop at another shape
      roundBox(g, 6, 15, w - 12, h - 17, 8, '#7b535d', INK);
      roundBox(g, 51, 62, w - 102, h - 66, 32, '#291f35', INK);
      roundBox(g, 3, 3, w - 6, 27, 4, '#a27573', INK);
      ellipse(g, w / 2, h - 12, 49, 6, '#a76862');
      break;
    case 'room/pot_rack':
      roundBox(g, 4, 5, w - 8, 14, 5, '#ad8477', INK);
      for (let i = 0; i < 4; i++) {
        g.fillStyle = '#b69088';
        g.fillRect(33 + i * 50, 15, 4, 24);
        ellipse(g, 35 + i * 50, 52 + (i % 2) * 7, 19, 17, '#ad7267', INK);
      }
      break;
    case 'room/washer':
      roundBox(g, 3, 3, w - 6, h - 6, 10, '#a7a1b1', INK);
      g.fillStyle = '#625d7b';
      g.fillRect(7, 29, w - 14, 4);
      ellipse(g, w / 2, 78, w * 0.3, 35, '#77748e', INK);
      ellipse(g, w / 2, 78, w * 0.217, 25, '#3c3f63', INK);
      ellipse(g, w * 0.42, 69, 9, 4, '#737fa0');
      ellipse(g, w * 0.82, 17, 6, 6, '#e2bc89', INK);
      break;
    case 'room/office_chair':
      roundBox(g, 3, 3, 54, 90, 18, '#615472', INK);
      roundBox(g, 20, 69, 88, 20, 8, '#80728e', INK);
      g.fillStyle = '#a093a3';
      g.fillRect(57, 88, 7, 45);
      g.fillRect(26, 128, 70, 5);
      ellipse(g, 27, 137, 8, 7, '#494059');
      ellipse(g, 94, 137, 8, 7, '#494059');
      break;
    case 'room/mayor_chair':
    case 'room/dj_throne':
    case 'room/bollard_seat': {
      const cloth = key === 'room/mayor_chair' ? '#8a3b52' : key === 'room/dj_throne' ? '#8d5aa8' : '#bb9161';
      if (key === 'room/mayor_chair') roundBox(g, 10, 4, 56, 138, 14, cloth, INK);
      else ellipse(g, 52, 62, 46, 46, key === 'room/dj_throne' ? '#222440' : '#f0dfc3', INK);
      g.fillStyle = '#a093a3';
      g.fillRect(81, h - 60, 8, 48);
      g.fillRect(50, h - 14, 72, 7);
      roundBox(g, 38, h - 72, 94, 19, 8, cloth, INK);
      break;
    }
    case 'room/towel_cart':
    case 'room/towel_cart_narrow': // v0.2 unstretched art: the same prop at another shape
      roundBox(g, 3, 23, w - 6, 87, 14, '#b48d74', INK);
      for (let i = 0; i < 3; i++) {
        const inset = w * 0.16 + i * 4;
        roundBox(g, inset, 5 + i * 17, w - inset * 2, 21, 5, i % 2 ? '#9a839b' : '#b5a6be', INK);
      }
      ellipse(g, w * 0.2, 115, 10, 12, '#52455e', INK);
      ellipse(g, w * 0.8, 115, 10, 12, '#52455e', INK);
      break;
    case 'room/fan_blade':
      roundBox(g, 2, 3, w - 4, h - 6, 9, '#9b7575', INK);
      g.fillStyle = '#c09a8d';
      g.fillRect(70, 7, w - 90, 3);
      break;
    case 'room/fan_hub':
      ellipse(g, w / 2, h / 2, 23, 23, '#b0918f', INK);
      ellipse(g, w / 2, h / 2, 11, 11, '#d3b5a3', INK);
      break;
    case 'room/sign_no_sleeping':
      roundBox(g, 2, 2, w - 4, h - 4, 6, '#e0c090', INK);
      g.fillStyle = INK;
      g.font = 'bold 17px system-ui';
      g.textAlign = 'center';
      g.fillText(labels.noSleeping, w / 2, 30, w - 16);
      g.fillText(labels.onDuty, w / 2, 52, w - 16);
      break;
    case 'room/coffee_mug':
      ellipse(g, 24, 14, 5, 7, '#d6c0a5', INK);
      roundBox(g, 2, 4, 21, 23, 6, '#e4c9a9', INK);
      ellipse(g, 12, 7, 8, 3, '#674343');
      break;
    case 'room/slipper':
      roundBox(g, 2, 8, w - 4, h - 9, 5, '#9391b3', INK);
      roundBox(g, 5, 2, 21, 11, 7, '#a5a5c8', INK);
      break;
    case 'ui/zzz':
      g.fillStyle = MINT;
      g.font = 'bold 24px system-ui';
      g.fillText(labels.zzz, 1, 27);
      break;
    case 'ui/dream_sheep':
      ellipse(g, 27, 27, 21, 14, '#e8e2db', INK);
      ellipse(g, 41, 22, 11, 9, '#8c778d', INK);
      g.fillStyle = INK;
      g.fillRect(16, 38, 4, 8);
      g.fillRect(35, 38, 4, 8);
      break;
    case 'ui/dream_sandwich':
      roundBox(g, 8, 10, 44, 31, 12, '#e8ba80', INK);
      roundBox(g, 6, 25, 48, 9, 4, '#77ac83', INK);
      break;
    case 'ui/dream_taxform':
      roundBox(g, 15, 4, 30, 42, 3, '#f2ddc8', INK);
      g.fillStyle = '#8c667f';
      g.fillRect(21, 14, 18, 3);
      g.fillRect(21, 22, 18, 3);
      g.fillRect(21, 30, 13, 3);
      break;
    default:
      paintSouvenir(g, key, w, h); // v4 items & recap humour
  }
  g.restore();
}

export function art(ctx: GameContext, key: string, x: number, y: number, w: number, h: number): Container {
  const lang = getLang();
  const sprite = lang !== 'en' && key === 'room/sign_no_sleeping' ? null : artSprite(ctx.assets, key, w, h);
  if (sprite) {
    sprite.anchor.set(0);
    sprite.position.set(x, y);
    return sprite;
  }
  const labels = tr().abduct;
  return bitmap(key + '|' + lang + '|' + w + '|' + h, x, y, w, h, g => paintSingleRoomFallback(g, key, w, h, labels));
}

export function prop(ctx: GameContext, s: RoomSprite): Container {
  return art(ctx, s.key, s.x, s.y, s.w, s.h);
}
