// How a scene owns its Pixi display tree. The scene keeps the logic (update, input, state); a
// separate view class builds the display objects once and `sync()`s them to the scene each frame.
// The view is built lazily on first use, so headless tests (which only call `update`) never touch
// Pixi, the DOM or textures.
import type { Container } from 'pixi.js';

export interface SceneView {
  /** Everything the view draws, in logical 540×960 coordinates. */
  readonly root: Container;
  /** Bring the display objects up to date. Set properties only; build nothing here. */
  sync(): void;
  /** Free anything the view made that is not a child of `root` (render textures, listeners). */
  dispose?(): void;
}

const owners = new WeakMap<Container, ViewSlot<SceneView>>();

/** Free only the graphics. The shift and Field Check wrappers detach their inner room on
 * dispose, so collect both slots before destroying the outer one. */
export function dropView(root: Container): void {
  const slots: ViewSlot<SceneView>[] = [];
  function collect(node: Container): void {
    const owner = owners.get(node);
    if (owner) slots.push(owner);
    for (const child of node.children) collect(child);
  }
  collect(root);
  for (const slot of slots) slot.destroy();
}

/**
 * Lazily built view for a scene:
 *
 *   private readonly look = new ViewSlot(() => new TitleView(this));
 *   get view(): Container { return this.look.get().root; }
 *   render(): void { this.look.peek()?.sync(); }
 *   dispose(): void { this.look.destroy(); }
 */
export class ViewSlot<V extends SceneView> {
  private v: V | null = null;

  constructor(private readonly make: () => V) {}

  /** The view, built on first call. */
  get(): V {
    if (!this.v) {
      this.v = this.make();
      owners.set(this.v.root, this);
    }
    return this.v;
  }

  /** The view if it has been built (render before mount is a no-op). */
  peek(): V | null {
    return this.v;
  }

  /** Destroy the view and its display objects. Shared textures are left alone. */
  destroy(): void {
    const v = this.v;
    if (!v) return;
    this.v = null;
    owners.delete(v.root);
    v.dispose?.();
    v.root.destroy({ children: true });
  }
}
