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
    this._transitionUntil = 0;
    this._hideTimer = null;
    this.perfLoading = false;
    this.settings = { sidebarOnHover: true, locked: !!isLocked, zOrder: zOrder ?? 0, passthrough: false, perfEnabled: false };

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
    if (s.passthrough !== undefined) this.settings.passthrough = s.passthrough;
    if (s.perfEnabled !== undefined) this.settings.perfEnabled = !!s.perfEnabled;
    if (s.sidebarPosition !== undefined) this.el.dataset.pos = s.sidebarPosition;
    this.render();
  }

  render() {
    const lockBtn = this.el.querySelector('[data-action="lock"]');
    lockBtn.classList.toggle('active', this.settings.locked);
    // Tooltip names the action of clicking (same convention as 隐身/置顶/电池).
    lockBtn.title = this.settings.locked ? '解除锁定' : '锁定窗口';
    const topmostBtn = this.el.querySelector('[data-action="topmost"]');
    topmostBtn.classList.toggle('active', this.settings.zOrder === 2);
    topmostBtn.title = this.settings.zOrder === 2 ? '取消置顶' : '置顶窗口';
    const ghostBtn = this.el.querySelector('[data-action="passthrough"]');
    ghostBtn.classList.toggle('active', !!this.settings.passthrough);
    ghostBtn.title = this.settings.passthrough ? '取消隐身' : '隐身';
    const batteryBtn = this.el.querySelector('[data-action="lowpower"]');
    batteryBtn.classList.toggle('active', !!this.settings.perfEnabled);
    batteryBtn.disabled = !!this.perfLoading;
    batteryBtn.title = this.perfLoading ? '正在加载贴图' : '性能优化';
  }

  /** Performance settings are locked while textures load. */
  setPerfLoading(loading) {
    this.perfLoading = !!loading;
    this.render();
  }

  show() {
    if (!this.settings.sidebarOnHover) return;
    this._cancelHide();
    const wasVisible = this.visible;
    this.el.classList.add('show');
    this.visible = true;
    this._transitionUntil = Date.now() + 200; // cover the 180ms CSS transition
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
    if (wasVisible) {
      this._transitionUntil = Date.now() + 200; // keep the shape during the fade/slide-out
      if (this.onVisibilityChange) this.onVisibilityChange(false);
    }
  }

  _cancelHide() { if (this._hideTimer) { clearTimeout(this._hideTimer); this._hideTimer = null; } }

  /** True while a show/hide CSS transition is still in flight (used to keep the window shape covering it). */
  isTransitioning() { return Date.now() < this._transitionUntil; }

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
