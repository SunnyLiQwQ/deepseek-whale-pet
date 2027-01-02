// Live2D model controller: loads the model, fits it into the window, and exposes
// high-level control (expressions / gestures / gaze) plus an alpha hit-mask used
// for click-through on the transparent parts of the window.
import { Application, Rectangle, RenderTexture } from 'pixi.js';
import { Live2DModel } from 'pixi-live2d-display-lipsyncpatch/cubism4';
import manifest from '../model-manifest.json';

// Visible content bounding box in *model-local* (unscaled canvas) coordinates.
// The moc3 canvas is 3749 x 7697; the character actually only covers this region.
// Values were measured from the model's drawable vertex positions (see prepare-model).
const FULL = { x: 158.98, y: 541.78, w: 3588.9, h: 6792.6 };

// The HEAD/FACE region (crop around the eyes/mouth). The full body is a very tall
// chibi figure with huge twin-tails; showing more makes the face look small and lost
// in hair. We crop to the head + chest (bust-up) so expressions are clearly visible.
// Measured from drawable vertices: head y=542..1920, chest y=1920..2142, x=684..3068.
const HEAD = { x: 684, y: 542, w: 2384, h: 1600 };

// The canvas center equals anchor (0.5, 0.5) -> pivot point.
const PIVOT = { x: 1874.5, y: 3848.5 };

// Which region the window displays. The user controls this with a slider between
// "full body" (全身, z=0) and "head/shoulders" (半身, z=1); lerpView interpolates the
// visible region between the two measured extremes.
function lerpView(z) {
  return {
    x: FULL.x + (HEAD.x - FULL.x) * z,
    y: FULL.y + (HEAD.y - FULL.y) * z,
    w: FULL.w + (HEAD.w - FULL.w) * z,
    h: FULL.h + (HEAD.h - FULL.h) * z
  };
}

// Fraction of the window the view may occupy. The head's top edge coincides with the
// crop's top edge, and gaze sway + idle motions move the head/twin-tails past the
// resting outline, so a near-full fill clips them. A smaller fill leaves headroom so
// the character can move without hitting the window edge.
const FIT = 0.82;

// Default frame caps (normal preset). The 性能优化 settings can lower these; the
// low-power preset uses 15fps idle / 30fps active.
const DEFAULT_IDLE_FPS = 60;
const DEFAULT_ACTIVE_FPS = 60;

export class PetModel {
  constructor({ canvas, modelUrl }) {
    this.canvas = canvas;
    this.modelUrl = modelUrl;
    this.app = null;
    this.model = null;
    this.ready = false;
    this.activeGesture = null;
    this.currentExpression = null;
    this.hitMask = null; // { width, height, alpha: Uint8Array }
    this._scale = 1;
    this._position = { x: 0, y: 0 };
    this.view = HEAD; // visible region; updated by setViewZoom()
    this.expressions = (manifest.expressions || []).map((e) => e.id);
    this.gestures = manifest.gestures || {};
    this.motions = manifest.motions || [];
    // When true, ALL expressions are forced back to the default (neutral) face.
    // Useful for diagnosing model issues: turns off every expression/gesture hold.
    this.lockDefaultExpression = false;
    // Render throttling. The model (with physics) technically animates every frame,
    // but when the cursor is still and no motion/expression is playing, only the slow
    // physics sway changes. We track "activity" and cap the ticker at the configured
    // idle/active frame rates (see setFrameRates).
    this._active = true;
    this._lastActivity = 0;
    this._idleTimer = null;
    this._lastFocus = { x: Infinity, y: Infinity };
    this._idleFps = DEFAULT_IDLE_FPS;
    this._activeFps = DEFAULT_ACTIVE_FPS;
    // Viewport culling of off-screen drawables (see _installDrawableCulling).
    this.cullOffscreen = true;
    this._cullReady = false;
    this._cullFlags = null;
    // 体型 (body size): Clothes2 parameter target value (see setBodyClothes).
    this._bodyClothesValue = 0;
    // 显示尾巴 (show tail): Clothes5 = 1 shows the tail, 0 hides it (see setShowTail).
    this._showTail = false;
  }

  async init() {
    // Render at the physical pixel density (DPR) so the model is sharp on HiDPI screens.
    // Pixi keeps `app.screen` in CSS pixels even when resolution > 1 (the canvas backing
    // store becomes width*resolution), so pointer/cursor coordinates stay CSS-based.
    const dpr = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
    const app = new Application({
      view: this.canvas,
      backgroundAlpha: 0,
      antialias: true,
      resolution: dpr,
      autoDensity: true,
      powerPreference: 'high-performance'
    });
    this.app = app;
    this._resize();

    await this._loadModel(this.modelUrl);

    if (typeof ResizeObserver !== 'undefined') {
      this._ro = new ResizeObserver(() => {
        this._resize();
        this.fit();
        // The window shape is derived from the alpha mask, so it must be rebuilt when
        // the window size changes (otherwise the shape no longer matches the model).
        this._scheduleMaskRebuild();
      });
      this._ro.observe(this.canvas.parentElement);
    } else {
      window.addEventListener('resize', () => { this._resize(); this.fit(); this._scheduleMaskRebuild(); });
    }

    // Build the alpha hit-mask once the first frame has been drawn.
    app.ticker.addOnce(() => this.buildHitMask());
    this.ready = true;
    return this;
  }

  /** Create and configure a Live2D model (not added to the stage yet). */
  async _createModel(url) {
    const app = this.app;
    const model = await Live2DModel.from(url, {
      autoInteract: false,   // we drive focus / hit-testing ourselves
      autoUpdate: true,
      ticker: app.ticker,    // update the model on the same ticker that renders it
      // Point the library's auto-idle at a group that doesn't exist, so it never
      // auto-loops the model's own idle motions. The resting state is just standing
      // and watching the cursor; explicit actions are played via playMotion() using
      // the real "idle"/"gesture" definitions below.
      idleMotionGroup: '__noop__',
      motionPreload: 'NONE',
    });
    model.anchor.set(0.5, 0.5); // pivot at the canvas center

    // CRITICAL: this model uses 49 clipping masks, but Cubism's fast mask mode supports
    // at most 36. When the count is exceeded the library logs "not supported mask count"
    // and silently disables EVERY clipping mask, so masked layers (mouth interior, blush,
    // face shadows, etc.) are drawn unclipped -> the face looks bloated / "double-faced".
    // High-precision mask mode has no mask-count limit; enable it.
    const internal = model.internalModel;
    if (internal && internal.renderer && typeof internal.renderer.useHighPrecisionMask === 'function') {
      internal.renderer.useHighPrecisionMask(true);
    }

    // Add a subtle body sway that follows the gaze. The library's own focus code only
    // nudges the body a little, so the character reads as "only eyes move". We drive the
    // torso/shoulder angle parameters from the (already-interpolated) focus controller
    // value every frame, so the body leans gently in the direction the character looks.
    // Resolve the parameter indices once: addParameterValueById scans the whole parameter
    // list by string on every call, which is wasteful inside the per-frame update.
    const core = internal.coreModel;
    const swayIndex = {
      bodyX: core.getParameterIndex('ParamBodyAngleX'),
      bodyY: core.getParameterIndex('ParamBodyAngleY'),
      bodyZ: core.getParameterIndex('ParamBodyAngleZ'),
      angleX: core.getParameterIndex('ParamAngleX'),
      angleY: core.getParameterIndex('ParamAngleY')
    };
    // 体型 (body size) parameter. Its index is cached here and its value is written
    // every frame below (see setBodyClothes). No motion or click expression touches
    // Clothes2, so this value cannot be overwritten by other model activity.
    const bodyClothesIndex = core.getParameterIndex('Clothes2');
    // 显示尾巴 parameter (Clothes5 = 1 shows the tail, 0 hides it). Same per-frame
    // approach as 体型; no motion or click expression drives Clothes5, so the toggle
    // stays in control.
    const tailClothesIndex = core.getParameterIndex('Clothes5');
    internal.on('beforeModelUpdate', () => {
      const x = internal.focusController.x; // interpolated, in [-1, 1]
      const y = internal.focusController.y;
      const sway = 6;                       // degrees of torso lean at full gaze
      // Adding zero is a no-op; skip the whole block when the gaze is already neutral.
      if (Math.abs(x) > 0.0001 || Math.abs(y) > 0.0001) {
        core.addParameterValueByIndex(swayIndex.bodyX, x * sway, 1);
        core.addParameterValueByIndex(swayIndex.bodyY, y * sway * 0.6, 1);
        core.addParameterValueByIndex(swayIndex.bodyZ, x * sway * 0.3, 1);
        core.addParameterValueByIndex(swayIndex.angleX, x * sway * 0.4, 1);
        core.addParameterValueByIndex(swayIndex.angleY, y * sway * 0.4, 1);
      }
      // Keep the 体型 selection applied every frame (it is a persistent state).
      if (bodyClothesIndex >= 0) {
        core.setParameterValueByIndex(bodyClothesIndex, this._bodyClothesValue, 1);
      }
      // Keep the 显示尾巴 toggle applied every frame (Clothes5 = 1 shows the tail).
      if (tailClothesIndex >= 0) {
        core.setParameterValueByIndex(tailClothesIndex, this._showTail ? 1 : 0, 1);
      }
    });

    // The model's default state has a visible "ahoge" (ArtMesh3, a tuft of hair that
    // sticks up from the top of the head). The reference art does not have it, and it
    // reads as a modeling error, so we force that drawable's opacity to 0 every frame
    // (after coreModel.update recomputes opacities, before it is drawn).
    this._hideDrawables(model, ['ArtMesh3']);
    // Skip uploading/drawing drawables that are entirely outside the window (legs,
    // feet, outer twin-tails in half-body view). See the method for details.
    this._installDrawableCulling(model);
    return model;
  }

  /** Load a model, put it on the stage and fit it (initial load). */
  async _loadModel(url) {
    const model = await this._createModel(url);
    this._attachModel(model, url);
    return model;
  }

  /** Put a configured model on the stage and fit it. */
  _attachModel(model, url) {
    this.model = model;
    this.modelUrl = url;
    this.app.stage.addChild(model);
    this.fit();
  }

  /**
   * Reload the model from a different model3.json (full / 2048px / 1024px texture set).
   * Reloads are strictly serialized: a request arriving while another reload is in
   * progress is coalesced into the next iteration, so two loads can never race and
   * leave an orphaned model/texture on the stage. The caller's settings are locked by
   * the main process while a reload runs; this queue is the last line of defense.
   */
  reload(url) {
    this._reloadWanted = url;
    if (this._reloadPromise) return this._reloadPromise;
    this._reloadPromise = (async () => {
      let firstError = null;
      try {
        while (this._reloadWanted !== null && this._reloadWanted !== undefined) {
          const nextUrl = this._reloadWanted;
          this._reloadWanted = null;
          if (this.ready && this.model && nextUrl === this.modelUrl) continue;
          try {
            await this._reloadOnce(nextUrl);
          } catch (err) {
            firstError = firstError || err;
            console.error('[model] texture reload failed:', err && err.message ? err.message : err);
          }
        }
      } finally {
        this._reloadPromise = null;
        this._reloadWanted = null;
      }
      if (firstError) throw firstError;
    })();
    return this._reloadPromise;
  }

  async _reloadOnce(url) {
    if (!this.app) { this.modelUrl = url; return this.init(); }
    const old = this.model;
    const oldWasReady = this.ready;
    this.ready = false;
    this.hitMask = null;
    this._lastFocus = { x: Infinity, y: Infinity };
    // Culling is re-armed by fit() once the replacement model has a valid transform;
    // until then the replacement's cull flags stay cleared (nothing culled).
    this._cullReady = false;
    let model;
    try {
      // Build the replacement while the old model stays on stage, so the canvas is
      // never emptied; a failed load simply leaves the previous model visible.
      model = await this._createModel(url);
    } catch (err) {
      this.ready = oldWasReady && !!old;
      this._wake();
      if (old && this.app && this.app.ticker) this.app.ticker.addOnce(() => this.buildHitMask());
      throw err;
    }
    // Atomic swap in one tick: attach + fit the new model, then remove and destroy
    // the old model (including its GPU textures). Only the new model can remain.
    this._attachModel(model, url);
    if (old && old !== model) {
      try { this.app.stage.removeChild(old); } catch {}
      try { old.destroy({ children: true, texture: true, baseTexture: true }); } catch {}
    }
    // Wait until the replacement model has been updated and drawn at least once.
    // Drawable vertices (used for the window shape) are stale until then; marking the
    // model ready earlier could shrink the window shape for a few frames.
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    this.ready = true;
    this._lastFocus = { x: Infinity, y: Infinity };
    this._wake();
    // Rebuild the hit mask on the next tick, after the replacement model has been
    // updated and rendered once (matches init(), so the mask reflects the fitted pose).
    this.app.ticker.addOnce(() => this.buildHitMask());
  }

  /** Called after a resize rebuilds the hit mask. */
  _scheduleMaskRebuild() {
    if (this._maskRaf) cancelAnimationFrame(this._maskRaf);
    this._maskRaf = requestAnimationFrame(() => {
      this._maskRaf = null;
      this.buildHitMask();
    });
  }

  /** Sync the renderer/canvas to the window's CSS pixel size. */
  _resize() {
    const parent = this.canvas.parentElement;
    const w = Math.max(1, parent.clientWidth || window.innerWidth);
    const h = Math.max(1, parent.clientHeight || window.innerHeight);
    this.canvas.style.width = w + 'px';
    this.canvas.style.height = h + 'px';
    this.app.renderer.resize(w, h);
  }

  /**
   * Force a set of drawables (by id) to opacity 0 every frame. Drawable opacity is
   * recomputed inside coreModel.update(), so we patch that method to zero our targets
   * right after it runs (and before the model is drawn).
   */
  _hideDrawables(model, ids) {
    const core = model.internalModel.coreModel;
    const raw = core.getModel();
    const dids = Array.from(raw.drawables.ids);
    const idxs = ids.map((id) => dids.indexOf(id)).filter((i) => i >= 0);
    if (!idxs.length) return;
    const opacities = raw.drawables.opacities;
    const origUpdate = core.update.bind(core);
    core.update = () => {
      origUpdate();
      for (const i of idxs) opacities[i] = 0;
    };
  }

  /**
   * Skip drawing drawables whose screen-space bounds fall entirely outside the window.
   *
   * The moc3 canvas is 3749x7697 but the window only shows a small crop (head/chest in
   * half-body view), so a large part of the body — legs, feet, the outer twin-tails — is
   * off-screen yet still uploaded and drawn every frame. Each off-screen *clipped*
   * drawable additionally triggers a full clip-mask render pass (bind FBO + clear +
   * redraw mask meshes) because we run in high-precision mask mode. That is pure waste.
   *
   * We cull by patching the per-drawable visibility query the renderer already checks
   * (CoreModel#getDrawableDynamicFlagIsVisible), so the existing draw loop skips the
   * off-screen drawable — including its mask pass. The cull flags are recomputed once
   * per frame immediately after the Cubism Core update, when the deformed vertex
   * positions are final; the transform is read from this live model instance (set by
   * fit()) so it stays correct across texture-reload swaps. Clip-mask *layout* is
   * computed separately from raw vertices and does not consult the visibility flag, so
   * it is unaffected.
   */
  _installDrawableCulling(model) {
    const internal = model.internalModel;
    const core = internal.coreModel;
    const raw = core.getModel();
    const opacities = raw.drawables.opacities;
    const positions = raw.drawables.vertexPositions;
    const count = opacities.length;
    const flags = new Uint8Array(count);
    this._cullFlags = flags;

    const ppu = internal.pixelsPerUnit;
    const halfW = internal.originalWidth / 2;
    const halfH = internal.originalHeight / 2;

    const origUpdate = core.update.bind(core);
    const origVisible = core.getDrawableDynamicFlagIsVisible.bind(core);
    const app = this.app;
    const self = this;

    core.update = () => {
      origUpdate();
      if (!self._cullReady || !self.cullOffscreen) { flags.fill(0); return; }
      // screen = (pos - PIVOT*s) + (v*ppu + half)*s   (matches toShapeRects)
      const s = model.scale.x;
      const ox = model.x - PIVOT.x * s;
      const oy = model.y - PIVOT.y * s;
      const baseX = ox + halfW * s;
      const baseY = oy + halfH * s;
      const kx = ppu * s;
      const ky = -ppu * s;
      const W = app.screen.width;
      const H = app.screen.height;
      // Small slack beyond the viewport so an antialiased edge or a one-frame
      // transform mismatch never culls a drawable that is still (barely) visible.
      const MARGIN = 16;
      const l0 = -MARGIN, t0 = -MARGIN, r1 = W + MARGIN, b1 = H + MARGIN;
      for (let i = 0; i < count; i++) {
        if (opacities[i] <= 0) { flags[i] = 0; continue; }
        const v = positions[i];
        if (!v || v.length < 2) { flags[i] = 0; continue; }
        let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
        for (let j = 0; j < v.length; j += 2) {
          const x = baseX + v[j] * kx;
          const y = baseY + v[j + 1] * ky;
          if (x < left) left = x;
          if (x > right) right = x;
          if (y < top) top = y;
          if (y > bottom) bottom = y;
        }
        flags[i] = (right < l0 || left > r1 || bottom < t0 || top > b1) ? 1 : 0;
      }
    };

    core.getDrawableDynamicFlagIsVisible = (i) => {
      if (!origVisible(i)) return false;
      return !flags[i];
    };
  }

  /**
   * Fit the visible region (head/shoulders) into the window, centered.
   * All coordinates here are CSS pixels (Pixi resolution is 1).
   */
  fit() {
    const app = this.app;
    if (!app || !this.model) return;
    const W = app.screen.width;
    const H = app.screen.height;
    if (W <= 0 || H <= 0) return;
    const view = this.view || HEAD;
    const s = Math.min((W * FIT) / view.w, (H * FIT) / view.h);
    this.model.scale.set(s);
    const tx = W / 2;
    const ty = H * 0.5;
    const cx = view.x + view.w / 2;
    const cy = view.y + view.h / 2;
    const modelX = tx - (cx - PIVOT.x) * s;
    const modelY = ty - (cy - PIVOT.y) * s;
    this.model.x = modelX;
    this.model.y = modelY;
    this._scale = s;
    this._position = { x: modelX, y: modelY };
    // The transform is now valid: off-screen drawable culling can start.
    this._cullReady = true;
    this._wake();
  }

  /**
   * Set how much of the model is shown: 0 = full body (全身), 1 = head/shoulders (半身).
   * Interpolates the visible region and re-fits the model (and rebuilds the hit mask)
   * so the change applies immediately. Safe to call before the model is loaded.
   */
  setViewZoom(z) {
    const n = Number(z);
    const val = Number.isFinite(n) ? n : 1; // default 100% (half-body)
    // viewZoom spans 0 (0%, full body) .. 1 (100%, head/chest bust-up).
    const p = Math.min(1, Math.max(0, val));
    this.view = lerpView(p);
    if (this.model && this.app) {
      this.fit();
      this._scheduleMaskRebuild();
      this._wake();
    }
  }

  /**
   * Set the 体型 (body size) by writing the Clothes2 parameter value directly
   * (0 = 大肥鱼/default, 0.4 = 小肥鱼, 1 = 迷你肥鱼). This is a persistent state:
   * the value is re-applied every frame in beforeModelUpdate and is independent of
   * the transient click expressions and motions (none of which touch Clothes2).
   * Safe to call before the model finishes loading.
   */
  setBodyClothes(value) {
    const n = Number(value);
    this._bodyClothesValue = Number.isFinite(n) ? n : 0;
    if (this.model) this._wake();
  }

  /**
   * Show or hide the tail (Clothes5 = 1 shows it, 0 hides it). Persistent state:
   * re-applied every frame in beforeModelUpdate, independent of click expressions
   * and motions. Safe to call before the model finishes loading.
   */
  setShowTail(on) {
    this._showTail = !!on;
    if (this.model) this._wake();
  }

  /** Convert a window-pixel coordinate into model-local (canvas) coordinates. */
  toLocal(px, py) {
    return {
      x: (px - this._position.x) / this._scale + PIVOT.x,
      y: (py - this._position.y) / this._scale + PIVOT.y
    };
  }

  /**
   * Render the model to a window-sized offscreen texture and read back an alpha mask
   * used for hit-testing (the moc3 has no HitAreas). The mask is in WINDOW CSS pixels,
   * so isOpaqueAt maps 1:1 to the window. Built once at load and on resize; it does NOT
   * need to track motion because the window shape now comes from drawable vertices.
   *
   * We render the whole stage (no `region` crop) to avoid corrupting Live2D clipping
   * masks, at the window's current CSS size.
   */
  buildHitMask() {
    if (!this.app || !this.model) return;
    try {
      // Render the whole stage into a CSS-pixel-sized texture (resolution 1) so the
      // mask is 1:1 with window CSS pixels, regardless of the renderer DPR. No `region`
      // crop (preserves Live2D clipping masks).
      const renderer = this.app.renderer;
      const W = this.app.screen.width;
      const H = this.app.screen.height;
      const rt = RenderTexture.create({ width: W, height: H, resolution: 1 });
      renderer.render(this.app.stage, { renderTexture: rt });
      const pixels = renderer.extract.pixels(rt);
      const alpha = new Uint8Array(W * H);
      for (let i = 0; i < W * H; i++) {
        alpha[i] = pixels[i * 4 + 3];
      }
      this.hitMask = { width: W, height: H, alpha };
      rt.destroy(true);
    } catch (err) {
      console.warn('[model] hit-mask build failed:', err.message);
      this.hitMask = null;
    }
  }

  /**
   * Alpha test at a window-pixel coordinate. Returns true if the pixel is on the
   * character (opaque enough to interact with).
   */
  isOpaqueAt(px, py) {
    const mask = this.hitMask;
    if (!mask) return false;
    const gx = Math.floor(px);
    const gy = Math.floor(py);
    if (gx < 0 || gy < 0 || gx >= mask.width || gy >= mask.height) return false;
    return mask.alpha[gy * mask.width + gx] > 24;
  }

  /**
   * Return the window shape as the on-screen bounding box of the character's drawables.
   * Computed from the *deformed* drawable vertices on every call (cheap, no GPU readback)
   * so it tracks the current pose — gaze sway, idle motions, the click squash — without
   * clipping the head/twin-tails. Off-screen parts (the body below the crop, the outer
   * twin-tails) are clipped to the window bounds, mirroring what is actually rendered.
   * A single rect keeps some transparent margin but avoids multi-rect outline gaps.
   */
  toShapeRects() {
    const model = this.model;
    if (!model || !this.app) return [];
    const internal = model.internalModel;
    const core = internal && internal.coreModel;
    if (!core) return [];
    let drawables = null;
    try {
      const raw = core.getModel();
      if (raw && raw.drawables && raw.drawables.opacities) drawables = raw.drawables;
    } catch {
      drawables = null;
    }
    if (!drawables) return [];
    const opacities = drawables.opacities;
    const positions = drawables.vertexPositions;
    const count = opacities ? opacities.length : 0;
    if (!count || !positions) return [];
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const s = this._scale;
    // screen = position + (local - PIVOT) * scale  =>  screen = (pos - PIVOT*s) + local*s
    const ox = this._position.x - PIVOT.x * s;
    const oy = this._position.y - PIVOT.y * s;
    // Same transform as InternalModel.getDrawableVertices, folded into screen space:
    // localX = vx * pixelsPerUnit + originalWidth/2, localY = -vy * pixelsPerUnit + originalHeight/2
    // Read the raw vertex arrays directly instead of calling getDrawableBounds() for every
    // drawable (that path allocates a sliced array per drawable on every shape refresh).
    const ppu = internal.pixelsPerUnit;
    const baseX = ox + (internal.originalWidth / 2) * s;
    const baseY = oy + (internal.originalHeight / 2) * s;
    const kx = ppu * s;
    const ky = -ppu * s;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      if (opacities && opacities[i] <= 0) continue; // hidden drawable (e.g. forced-off ahoge)
      const v = positions[i];
      if (!v || v.length < 2) continue;
      let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
      for (let j = 0; j < v.length; j += 2) {
        const x = baseX + v[j] * kx;
        const y = baseY + v[j + 1] * ky;
        if (x < left) left = x;
        if (x > right) right = x;
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
      const x0 = Math.max(0, left);
      const y0 = Math.max(0, top);
      const x1 = Math.min(W, right);
      const y1 = Math.min(H, bottom);
      if (x1 <= x0 || y1 <= y0) continue; // entirely off-screen
      if (x0 < minX) minX = x0;
      if (y0 < minY) minY = y0;
      if (x1 > maxX) maxX = x1;
      if (y1 > maxY) maxY = y1;
    }
    if (maxX < 0 || maxY < 0) return [];
    // Slight outward pad so a single antialiased edge doesn't clip the visible outline;
    // the extra pixel also covers the small tolerance in the renderer's shape dedupe.
    const pad = 2;
    const x = Math.max(0, minX - pad);
    const y = Math.max(0, minY - pad);
    const w = Math.min(W, maxX + pad) - x;
    const h = Math.min(H, maxY + pad) - y;
    return [{ x: Math.round(x), y: Math.round(y), width: Math.round(w), height: Math.round(h) }];
  }

  /**
   * Aim the eyes/head toward a point in window CSS pixels. The offset from the window
   * centre is normalised to [-1, 1] (the range the Cubism focus controller expects), so
   * gaze follows the cursor proportionally instead of snapping to the maximum.
   */
  focusAt(px, py) {
    if (!this.model) return;
    const W = this.app.screen.width;
    const H = this.app.screen.height;
    const gain = 1.6;
    const nx = Math.max(-1, Math.min(1, ((px - W / 2) / (W / 2)) * gain));
    const ny = Math.max(-1, Math.min(1, (-(py - H / 2) / (H / 2)) * gain));
    // Ignore sub-threshold updates: the target is already there, so re-applying it would
    // only wake the renderer and re-run the focus interpolation for no visible change.
    if (Math.abs(nx - this._lastFocus.x) <= 0.01 && Math.abs(ny - this._lastFocus.y) <= 0.01) return;
    this._lastFocus.x = nx;
    this._lastFocus.y = ny;
    this._wake();
    this.model.internalModel.focusController.focus(nx, ny);
  }

  /** Look straight ahead / neutral. */
  lookNeutral() {
    if (!this.model) return;
    this._lastFocus.x = 0;
    this._lastFocus.y = 0;
    this.model.internalModel.focusController.focus(0, 0);
    this._wake();
  }

  /** Set (name) or clear (null) a persistent expression. */
  async setExpression(name) {
    if (!this.model) return false;
    this._wake();
    // When locked to default, reject any named expression (keep the neutral face).
    if (this.lockDefaultExpression && name) {
      this._resetExpressionManager();
      this.currentExpression = null;
      return true;
    }
    this.currentExpression = name || null;
    if (!name) { this._resetExpressionManager(); return true; }
    return this.model.expression(name);
  }

  /**
   * Reset the expression visually AND clear the library's bookkeeping.
   * The library's resetExpression() applies an empty expression but deliberately
   * keeps `currentExpression` (documented in its source). Its setExpression()
   * then early-returns `false` when asked to re-apply that same expression, so
   * a repeated expression silently stops working. Clear it here so the next
   * application always takes effect.
   */
  _resetExpressionManager() {
    const mgr = this.model?.internalModel.motionManager.expressionManager;
    if (!mgr) return;
    mgr.resetExpression();
    if (mgr.currentExpression !== mgr.defaultExpression) mgr.currentExpression = mgr.defaultExpression;
  }

  /** Clear an expression only if it is still the active one (stale-timer guard). */
  clearExpression(name) {
    if (!this.model || !name || this.currentExpression !== name) return;
    this.setExpression(null);
  }

  /** Play a named motion (manifest id) at FORCE priority. */
  async playMotion(id, priority = 3) {
    if (!this.model) return Promise.resolve(false);
    const meta = this.motions.find((m) => m.id === id);
    if (!meta) return Promise.resolve(false);
    const defs = this.model.internalModel.motionManager.definitions[meta.group];
    if (!defs) return Promise.resolve(false);
    const index = defs.findIndex((d) => d.Name === id || (d.File && d.File.endsWith(id + '.motion3.json')));
    if (index < 0) return Promise.resolve(false);
    this._wake();
    return this.model.motion(meta.group, index, priority);
  }

  /** Play a random idle motion (the "idle" group: IDLE / 脱捕). */
  playRandomIdle() {
    if (!this.model) return Promise.resolve(false);
    const mgr = this.model.internalModel.motionManager;
    if (!mgr) return Promise.resolve(false);
    this._wake();
    return mgr.startRandomMotion('idle', 1);
  }

  /** Toggle a gesture (举手 / 竖手指 / 狗尾草). */
  async setGesture(name, enabled) {
    const g = this.gestures[name];
    if (!g) return;
    const motionId = enabled ? g.on : g.off;
    if (!motionId) return;
    this.activeGesture = enabled ? name : null;
    // Clear any stale hold expression BEFORE starting the motion. Applying the hold
    // at the same time as the motion made the arm snap straight to its end pose
    // (read as a bug). We wait until the motion has nearly finished, then apply it.
    const mgr = this.model.internalModel.motionManager;
    mgr.expressionManager?.resetExpression();
    await this.playMotion(motionId, 3);

    // Cancel a pending hold from a previous toggle so rapid on/off can't stack.
    if (this._holdTimer) { clearTimeout(this._holdTimer); this._holdTimer = null; }
    if (enabled && g.hold && !this.lockDefaultExpression) {
      const meta = this.motions.find((m) => m.id === motionId);
      const durationMs = meta && meta.duration ? meta.duration * 1000 : 1200;
      this._holdTimer = setTimeout(() => {
        this._holdTimer = null;
        // Only keep the pose if this gesture is still the active one.
        if (this.activeGesture === name) this.model.expression(g.hold);
      }, durationMs * 0.85);
    }
  }

  /** Report activity so the renderer stays at full speed; called by any model change. */
  _wake() {
    this._lastActivity = Date.now();
    if (!this._active) {
      this._active = true;
      this._applyActive();
    }
    if (!this._idleTimer) {
      this._idleTimer = setTimeout(() => this._settleCheck(), 1000);
    }
  }

  _applyActive() {
    const t = this.app && this.app.ticker;
    if (!t) return;
    t.maxFPS = this._active ? this._activeFps : this._idleFps;
  }

  /**
   * Apply the configured frame caps (性能优化). The ticker runs at activeFps while a
   * motion/expression/gaze change is being handled and at idleFps once settled.
   * The texture switch is separate (see reload()).
   */
  setFrameRates(idleFps, activeFps) {
    const idle = Number(idleFps);
    const active = Number(activeFps);
    if (Number.isFinite(idle) && idle > 0) this._idleFps = idle;
    if (Number.isFinite(active) && active > 0) this._activeFps = active;
    this._applyActive();
  }

  /** True while the Live2D motion manager is still playing a motion. */
  _isMotionPlaying() {
    const mgr = this.model && this.model.internalModel && this.model.internalModel.motionManager;
    return !!(mgr && mgr.playing);
  }

  _settleCheck() {
    this._idleTimer = null;
    // A motion is still running, or something happened just now — keep watching.
    if (this._isMotionPlaying() || Date.now() - this._lastActivity < 800) {
      this._idleTimer = setTimeout(() => this._settleCheck(), 500);
      return;
    }
    if (this._active) {
      this._active = false;
      this._applyActive();
    }
  }

  /** External "something changed" signal (e.g. the click squash in the behavior layer). */
  wake() { this._wake(); }

  /** How long the renderer may wait between window-shape refreshes. */
  shapeRefreshDelay() {
    if (this._active) return 50;
    if (this._idleFps <= 20) return 200;
    if (this._idleFps <= 30) return 100;
    return 50;
  }

  destroy() {
    this._ro?.disconnect();
    this.app?.destroy(true, { children: true, texture: true, baseTexture: true });
  }
}
