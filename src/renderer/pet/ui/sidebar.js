// The hover sidebar: a tiny vertical pill with quick actions. Shown only while the
// cursor is over the pet (and settings allow it), fades in/out, and does not block
// click-through on the transparent parts of the window.
export class Sidebar {
  constructor({ container, onAction, isLocked, zOrder, onVisibilityChange }) {
    this.el = container.querySelector('#sidebar');
    this.container = container;
    this.onAction = onAction;
    this.onVisibilityChange = onVisibilityChange;
    this.visible = false;
    this._hideTimer = null;
    this.settings = { sidebarOnHover: true, locked: !!isLocked, zOrder: zOrder ?? 0 };

    this.el.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        e.preventDefault();
        const action = btn.dataset.action;
        if (action) this.onAction(action);
      });
    });
    // hovering the sidebar keeps it open
    this.el.addEventListener('mouseenter', () => this._cancelHide());
    this.el.addEventListener('mouseleave', () => this.scheduleHide());
  }

  applySettings(s) {
    if (s.sidebarOnHover !== undefined) this.settings.sidebarOnHover = s.sidebarOnHover;
    if (s.locked !== undefined) this.settings.locked = s.locked;
    if (s.zOrder !== undefined) this.settings.zOrder = s.zOrder;
    this.render();
  }

  render() {
    const lockBtn = this.el.querySelector('[data-action="lock"]');
    lockBtn.classList.toggle('active', this.settings.locked);
    lockBtn.title = this.settings.locked ? '已锁定（不可拖动）' : '未锁定（可拖动）';
    const topBtn = this.el.querySelector('[data-action="top"]');
    const normBtn = this.el.querySelector('[data-action="normal"]');
    const bottomBtn = this.el.querySelector('[data-action="bottom"]');
    [topBtn, normBtn, bottomBtn].forEach((b) => b.classList.remove('active'));
    if (this.settings.zOrder === 2) topBtn.classList.add('active');
    else if (this.settings.zOrder === 0) bottomBtn.classList.add('active');
    else normBtn.classList.add('active');
  }

  show() {
    if (!this.settings.sidebarOnHover) return;
    this._cancelHide();
    const wasVisible = this.visible;
    this.el.classList.add('show');
    this.visible = true;
    if (!wasVisible && this.onVisibilityChange) this.onVisibilityChange(true);
  }

  scheduleHide() {
    this._cancelHide();
    this._hideTimer = setTimeout(() => this.hide(), 350);
  }

  hide() {
    const wasVisible = this.visible;
    this.el.classList.remove('show');
    this.visible = false;
    if (wasVisible && this.onVisibilityChange) this.onVisibilityChange(false);
  }

  _cancelHide() { if (this._hideTimer) { clearTimeout(this._hideTimer); this._hideTimer = null; } }

  /** Screen-space rect of the sidebar (in DIP, matching cursor coords). */
  screenRect() {
    const r = this.el.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }

  /** Screen-space rect expanded by `pad` px on every side (for the hover hit zone). */
  rectWithPadding(pad = 10) {
    const r = this.screenRect();
    return { x: r.x - pad, y: r.y - pad, width: r.width + pad * 2, height: r.height + pad * 2 };
  }
}
