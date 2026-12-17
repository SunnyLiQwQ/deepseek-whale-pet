// Speech bubble. Shows a short line near the pet and auto-hides.
// The window shape is trimmed to the opaque areas (setShape), so the bubble's rect
// must be reported to the shape or it would be clipped away. `onShow`/`onHide` let
// main.js recompute the shape while the bubble is visible.
export class Bubble {
  constructor(el, { onShow, onHide } = {}) {
    this.el = el;
    this._timer = null;
    this._onShow = onShow;
    this._onHide = onHide;
    this.visible = false;
  }

  say(text, ms = 1600) {
    if (!text) return this.hide();
    if (this._timer) clearTimeout(this._timer);
    this.el.textContent = text;
    this.el.classList.add('show');
    this.visible = true;
    if (this._onShow) this._onShow();
    this._timer = setTimeout(() => this.hide(), ms);
  }

  hide() {
    const wasVisible = this.visible;
    this.el.classList.remove('show');
    this.visible = false;
    if (this._timer) { clearTimeout(this._timer); this._timer = null; }
    if (wasVisible && this._onHide) this._onHide();
  }

  /** Window-relative CSS rect of the bubble (for the window shape). */
  layoutRect() {
    const r = this.el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }
}
