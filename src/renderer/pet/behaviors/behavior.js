// Idle behaviour: continuously lets the eyes/head follow the cursor (when enabled),
// and plays one of the enabled idle actions (motion / gesture) on a timer. Driven by settings.
export class BehaviorController {
  constructor(model) {
    this.model = model;
    this.settings = {
      idleMoves: true,
      idleActions: [],
      idleIntervalSeconds: 20,
      lookAtCursor: true,
      reactionLevel: 0.7
    };
    this._idleTimer = null;
    this._lastCursor = { x: -1, y: -1, t: 0 };
    // gesture names -> { on, off } so we can hold then release them.
    this._gestures = {
      '举手': { on: true, off: false },
      '狗尾草': { on: true, off: false },
      '竖手指': { on: true, off: false }
    };
  }

  applySettings(s) {
    if (s.idleMoves !== undefined) this.settings.idleMoves = s.idleMoves;
    if (s.idleActions !== undefined) this.settings.idleActions = Array.isArray(s.idleActions) ? s.idleActions.slice() : [];
    if (s.idleIntervalSeconds !== undefined) this.settings.idleIntervalSeconds = s.idleIntervalSeconds;
    if (s.lookAtCursor !== undefined) this.settings.lookAtCursor = s.lookAtCursor;
    if (s.reactionLevel !== undefined) this.settings.reactionLevel = s.reactionLevel;
    if (!this.settings.lookAtCursor) this.model.lookNeutral();
    this._scheduleIdle();
  }

  _scheduleIdle() {
    if (this._idleTimer) clearTimeout(this._idleTimer);
    this._idleTimer = null;
    if (!this.settings.idleMoves) return;
    // interval is the base seconds between actions, with a little jitter.
    const base = this.settings.idleIntervalSeconds * 1000;
    const delay = base * (0.7 + Math.random() * 0.6);
    this._idleTimer = setTimeout(() => this._doIdle(), delay);
  }

  async _doIdle() {
    this._idleTimer = null;
    if (!this.model.ready) { this._scheduleIdle(); return; }
    try {
      const action = this._pickAction();
      if (action) {
        if (action.type === 'motion') {
          await this.model.playMotion(action.id, 1);
        } else if (action.type === 'gesture') {
          // hold the gesture briefly, then release it
          await this.model.setGesture(action.id, true);
          setTimeout(() => { this.model.setGesture(action.id, false); }, 1800);
        }
      }
    } catch (err) {
      console.warn('[behavior] idle failed:', err && err.message);
    }
    this._scheduleIdle();
  }

  _pickAction() {
    const enabled = this.settings.idleActions || [];
    if (!enabled.length) return null;
    // Only pick from the actions the user enabled. "脱捕" is a motion; the rest are
    // gestures. (The always-on resting idle is NOT an action and is never picked here.)
    const pool = ['脱捕', '举手', '狗尾草', '竖手指'].filter((id) => enabled.includes(id));
    if (!pool.length) return null;
    const id = pool[Math.floor(Math.random() * pool.length)];
    if (id === '脱捕') return { id, type: 'motion' };
    return { id, type: 'gesture' };
  }

  /** Called with the main-process cursor payload (~30Hz). */
  onCursor(c) {
    if (!this.model.ready) return;
    const dx = c.x - this._lastCursor.x;
    const dy = c.y - this._lastCursor.y;
    const moved = Math.hypot(dx, dy) >= 2;
    this._lastCursor = { x: c.x, y: c.y, t: c.at };

    if (!this.settings.lookAtCursor) return;
    // Cursor position relative to the pet window, in CSS pixels (same space as the model).
    const px = c.x - c.windowX;
    const py = c.y - c.windowY;
    this.model.focusAt(px, py);
    void moved;
  }

  /** A normal click reaction (bubble + expression + squash). */
  async react() {
    if (!this.model.ready) return;
    const level = this.settings.reactionLevel;
    const m = this.model.model;
    const base = this.model._scale;
    const k = 0.5 + 0.5 * level;
    m.scale.set(base * (1 + 0.05 * k), base * (1 - 0.05 * k));
    setTimeout(() => m.scale.set(base, base), 120);
    return { level };
  }
}
