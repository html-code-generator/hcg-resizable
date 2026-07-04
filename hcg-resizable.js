/**
 * hcg-resizable
 * A tiny, dependency-free library that makes DOM elements resizable.
 * Supports mouse + touch via Pointer Events, edge/corner handles,
 * min/max sizing, aspect-ratio locking, containment, and lifecycle callbacks.
 *
 * @license MIT
 */
(function (global, factory) {
  if (typeof module === 'object' && typeof module.exports === 'object') {
    module.exports = factory();
  } else if (typeof define === 'function' && define.amd) {
    define(factory);
  } else {
    global.HcgResizable = factory();
  }
})(typeof self !== 'undefined' ? self : this, () => {
  'use strict';

  const ALL_HANDLES = ['n', 'e', 's', 'w', 'ne', 'se', 'sw', 'nw'];
  const INSTANCES = [];
  let resizeBound = false;

  const CURSORS = {
    n: 'ns-resize',
    s: 'ns-resize',
    e: 'ew-resize',
    w: 'ew-resize',
    ne: 'nesw-resize',
    sw: 'nesw-resize',
    se: 'nwse-resize',
    nw: 'nwse-resize'
  };

  const DEFAULTS = {
    handles: ALL_HANDLES.slice(),
    minWidth: 20,
    minHeight: 20,
    maxWidth: Infinity,
    maxHeight: Infinity,
    aspectRatio: false,
    containment: null,
    disabled: false,
    onStart: null,
    onResize: null,
    onEnd: null
  };

  const assign = (target, ...sources) => {
    for (const src of sources) {
      if (!src) continue;
      for (const key in src) {
        if (Object.prototype.hasOwnProperty.call(src, key)) {
          target[key] = src[key];
        }
      }
    }
    return target;
  };

  const toElements = (target) => {
    if (!target) return [];
    if (typeof target === 'string') {
      return [...document.querySelectorAll(target)];
    }
    if (target.nodeType === 1) return [target];
    if (typeof target.length === 'number') {
      return [...target].filter((n) => n && n.nodeType === 1);
    }
    return [];
  };

  const uniqueHandles = (list) => {
    const out = [];
    for (const h of list) {
      if (ALL_HANDLES.includes(h) && !out.includes(h)) out.push(h);
    }
    return out;
  };

  const parseHandles = (value) => {
    if (!value) return null;
    if (Array.isArray(value)) return uniqueHandles(value);
    return uniqueHandles(String(value).split(/[\s,]+/));
  };

  const parseAspectRatio = (value) => {
    if (value === true || value === false || value === null) return value;
    if (typeof value === 'number') return value;
    const str = String(value).trim().toLowerCase();
    if (str === 'true') return true;
    if (str === 'false' || str === '') return false;
    if (str.includes('/')) {
      const parts = str.split('/');
      const num = parseFloat(parts[0]);
      const den = parseFloat(parts[1]);
      if (num > 0 && den > 0) return num / den;
    }
    const n = parseFloat(str);
    return n > 0 ? n : false;
  };

  const parseNumber = (value, fallback) => {
    if (value == null || value === '') return fallback;
    const n = parseFloat(value);
    return Number.isNaN(n) ? fallback : n;
  };

  const optionsFromData = (el) => {
    const d = el.dataset;
    const o = {};

    if (d.hcgHandles != null) {
      const handles = parseHandles(d.hcgHandles);
      if (handles?.length) o.handles = handles;
    }
    if (d.hcgMinWidth != null) o.minWidth = parseNumber(d.hcgMinWidth, DEFAULTS.minWidth);
    if (d.hcgMinHeight != null) o.minHeight = parseNumber(d.hcgMinHeight, DEFAULTS.minHeight);
    if (d.hcgMaxWidth != null) o.maxWidth = parseNumber(d.hcgMaxWidth, DEFAULTS.maxWidth);
    if (d.hcgMaxHeight != null) o.maxHeight = parseNumber(d.hcgMaxHeight, DEFAULTS.maxHeight);
    if (d.hcgAspectRatio != null) o.aspectRatio = parseAspectRatio(d.hcgAspectRatio);
    if (d.hcgContainment != null) o.containment = d.hcgContainment;
    if (d.hcgDisabled != null) o.disabled = d.hcgDisabled !== 'false';

    return o;
  };

  const bindResize = () => {
    if (resizeBound) return;
    resizeBound = true;
    window.addEventListener('resize', () => {
      for (const instance of INSTANCES) {
        if (instance.options.containment) {
          instance._enforceSize();
        }
      }
    });
  };

  const applyOptions = (instance, options) => {
    if (!options || typeof options !== 'object') return;
    for (const key in options) {
      if (Object.prototype.hasOwnProperty.call(options, key)) {
        instance.setOption(key, options[key]);
      }
    }
  };

  function HcgResizable(element, options) {
    if (!(this instanceof HcgResizable)) {
      return createInstances(element, options);
    }

    const el = typeof element === 'string'
      ? document.querySelector(element)
      : element;

    if (!el || el.nodeType !== 1) {
      throw new Error('hcg-resizable: element not found');
    }

    this.el = el;
    this.options = assign({}, DEFAULTS, optionsFromData(el), options);
    this._normalizeAllOptions();

    this.width = 0;
    this.height = 0;

    this._resizing = false;
    this._pointerId = null;
    this._dir = null;
    this._activeHandle = null;
    this._startX = 0;
    this._startY = 0;
    this._startW = 0;
    this._startH = 0;
    this._startLeft = 0;
    this._startTop = 0;
    this._prevBodyCursor = '';
    this._handleEls = {};

    this._onPointerDown = this._onPointerDown.bind(this);
    this._onPointerMove = this._onPointerMove.bind(this);
    this._onPointerUp = this._onPointerUp.bind(this);

    el._hcgResizable = this;
    INSTANCES.push(this);
    bindResize();

    this._init();
  }

  const createInstances = (target, options) => {
    const els = toElements(target);
    if (!els.length) {
      throw new Error('hcg-resizable: element not found');
    }
    const made = els.map((el) => {
      if (el._hcgResizable) {
        if (options) applyOptions(el._hcgResizable, options);
        return el._hcgResizable;
      }
      return el._hcgResizable = new HcgResizable(el, options);
    });
    return made.length === 1 ? made[0] : made;
  };

  HcgResizable.prototype._normalizeAllOptions = function () {
    const o = this.options;
    o.handles = this._normalizeOption('handles', o.handles);
    o.aspectRatio = this._normalizeOption('aspectRatio', o.aspectRatio);
    o.minWidth = this._normalizeOption('minWidth', o.minWidth);
    o.minHeight = this._normalizeOption('minHeight', o.minHeight);
    o.maxWidth = this._normalizeOption('maxWidth', o.maxWidth);
    o.maxHeight = this._normalizeOption('maxHeight', o.maxHeight);
  };

  HcgResizable.prototype._init = function () {
    const el = this.el;

    el.classList.add('hcg-resizable');

    const pos = window.getComputedStyle(el).position;
    if (pos === 'static') {
      el.style.position = 'relative';
    }

    const rect = el.getBoundingClientRect();
    this.width = rect.width;
    this.height = rect.height;

    const stored = el.getAttribute('data-hcg-size');
    if (stored) {
      const parts = stored.split(',');
      this.width = parseFloat(parts[0]) || this.width;
      this.height = parseFloat(parts[1]) || this.height;
    }

    this._buildHandles();

    if (this.options.disabled) {
      el.classList.add('hcg-resizable-disabled');
    }

    this._enforceSize();
  };

  HcgResizable.prototype._buildHandles = function () {
    for (const dir of this.options.handles) {
      if (!ALL_HANDLES.includes(dir) || this._handleEls[dir]) continue;
      const handle = document.createElement('div');
      handle.className = `hcg-resize-handle hcg-resize-handle-${dir}`;
      handle.setAttribute('data-hcg-dir', dir);
      handle.addEventListener('pointerdown', this._onPointerDown);
      this.el.appendChild(handle);
      this._handleEls[dir] = handle;
    }
  };

  HcgResizable.prototype._destroyHandles = function () {
    for (const dir of Object.keys(this._handleEls)) {
      const handle = this._handleEls[dir];
      handle.removeEventListener('pointerdown', this._onPointerDown);
      handle.removeEventListener('pointermove', this._onPointerMove);
      handle.removeEventListener('pointerup', this._onPointerUp);
      handle.removeEventListener('pointercancel', this._onPointerUp);
      handle.remove();
    }
    this._handleEls = {};
    this._activeHandle = null;
  };

  HcgResizable.prototype._onPointerDown = function (e) {
    if (this.options.disabled || this._resizing) return;
    if (e.button != null && e.button !== 0) return;

    const dir = e.currentTarget.getAttribute('data-hcg-dir');
    if (!dir) return;

    this._resizing = true;
    this._pointerId = e.pointerId;
    this._dir = dir;
    this._activeHandle = e.currentTarget;
    this._startX = e.clientX;
    this._startY = e.clientY;

    const rect = this.el.getBoundingClientRect();
    this._startW = rect.width;
    this._startH = rect.height;
    this._startLeft = this.el.offsetLeft;
    this._startTop = this.el.offsetTop;

    this.width = rect.width;
    this.height = rect.height;

    const handle = this._activeHandle;
    if (handle.setPointerCapture) {
      try { handle.setPointerCapture(e.pointerId); } catch (err) { /* noop */ }
    }

    handle.addEventListener('pointermove', this._onPointerMove);
    handle.addEventListener('pointerup', this._onPointerUp);
    handle.addEventListener('pointercancel', this._onPointerUp);

    this.el.classList.add('hcg-resizable-resizing');
    this._prevBodyCursor = document.body.style.cursor;
    document.body.style.cursor = CURSORS[dir] || 'default';

    this._emit('onStart', e);
    e.preventDefault();
    e.stopPropagation();
  };

  HcgResizable.prototype._onPointerMove = function (e) {
    if (!this._resizing || e.pointerId !== this._pointerId) return;

    const dir = this._dir;
    const dx = e.clientX - this._startX;
    const dy = e.clientY - this._startY;

    let w = this._startW;
    let h = this._startH;

    if (dir.includes('e')) w = this._startW + dx;
    if (dir.includes('w')) w = this._startW - dx;
    if (dir.includes('s')) h = this._startH + dy;
    if (dir.includes('n')) h = this._startH - dy;

    const size = this._constrain(w, h, dir);
    w = size.width;
    h = size.height;

    if (dir.includes('w')) {
      this.el.style.left = `${this._startLeft + (this._startW - w)}px`;
    }
    if (dir.includes('n')) {
      this.el.style.top = `${this._startTop + (this._startH - h)}px`;
    }

    this.width = w;
    this.height = h;
    this._applySize();
    this._emit('onResize', e);
  };

  HcgResizable.prototype._onPointerUp = function (e) {
    if (!this._resizing || e.pointerId !== this._pointerId) return;

    const handle = this._activeHandle;
    if (handle) {
      handle.removeEventListener('pointermove', this._onPointerMove);
      handle.removeEventListener('pointerup', this._onPointerUp);
      handle.removeEventListener('pointercancel', this._onPointerUp);
      if (handle.releasePointerCapture) {
        try { handle.releasePointerCapture(e.pointerId); } catch (err) { /* noop */ }
      }
    }

    this._resizing = false;
    this._pointerId = null;
    this._dir = null;
    this._activeHandle = null;

    this.el.classList.remove('hcg-resizable-resizing');
    document.body.style.cursor = this._prevBodyCursor;

    this.el.setAttribute('data-hcg-size', `${this.width},${this.height}`);
    this._emit('onEnd', e);
  };

  HcgResizable.prototype._getRatio = function (refW, refH) {
    const ar = this.options.aspectRatio;
    if (ar === true) {
      const w = refW != null ? refW : (this._resizing ? this._startW : this.width);
      const h = refH != null ? refH : (this._resizing ? this._startH : this.height);
      return h ? w / h : 1;
    }
    if (typeof ar === 'number' && ar > 0) {
      return ar;
    }
    return null;
  };

  HcgResizable.prototype._clampMinMax = function (w, h) {
    const o = this.options;
    return {
      width: Math.min(Math.max(w, o.minWidth), o.maxWidth),
      height: Math.min(Math.max(h, o.minHeight), o.maxHeight)
    };
  };

  HcgResizable.prototype._applyAspect = function (w, h, dir, ratio) {
    if (!ratio) return { width: w, height: h };
    if (dir === 'n' || dir === 's') {
      return { width: h * ratio, height: h };
    }
    return { width: w, height: w / ratio };
  };

  HcgResizable.prototype._fitAspectAndLimits = function (w, h, dir, ratio) {
    ({ width: w, height: h } = this._clampMinMax(w, h));
    if (ratio) {
      ({ width: w, height: h } = this._applyAspect(w, h, dir, ratio));
      ({ width: w, height: h } = this._clampMinMax(w, h));
      ({ width: w, height: h } = this._applyAspect(w, h, dir, ratio));
      ({ width: w, height: h } = this._clampMinMax(w, h));
    }
    return { width: w, height: h };
  };

  HcgResizable.prototype._constrain = function (w, h, dir) {
    const ratio = this._getRatio();
    ({ width: w, height: h } = this._fitAspectAndLimits(w, h, dir, ratio));

    const container = this._getContainer();
    if (container) {
      const cRect = container.getBoundingClientRect();
      const elRect = this.el.getBoundingClientRect();
      if (dir.includes('e')) {
        w = Math.min(w, cRect.right - elRect.left);
      }
      if (dir.includes('w')) {
        w = Math.min(w, elRect.right - cRect.left);
      }
      if (dir.includes('s')) {
        h = Math.min(h, cRect.bottom - elRect.top);
      }
      if (dir.includes('n')) {
        h = Math.min(h, elRect.bottom - cRect.top);
      }
      ({ width: w, height: h } = this._fitAspectAndLimits(w, h, dir, ratio));
    }

    return { width: w, height: h };
  };

  HcgResizable.prototype._getContainer = function () {
    const c = this.options.containment;
    if (!c) return null;
    if (c === 'parent') return this.el.parentElement;
    if (typeof c === 'string') return document.querySelector(c);
    if (c instanceof HTMLElement) return c;
    return null;
  };

  HcgResizable.prototype._clampToContainer = function (w, h, dir) {
    const container = this._getContainer();
    if (!container) return { width: w, height: h };

    const cRect = container.getBoundingClientRect();
    let elRect = this.el.getBoundingClientRect();
    const ratio = this._getRatio(w, h);

    let maxW = cRect.right - elRect.left;
    let maxH = cRect.bottom - elRect.top;
    w = Math.min(w, maxW);
    h = Math.min(h, maxH);
    ({ width: w, height: h } = this._fitAspectAndLimits(w, h, dir, ratio));

    elRect = this.el.getBoundingClientRect();
    if (elRect.right > cRect.right) {
      this.el.style.left = `${this.el.offsetLeft - (elRect.right - cRect.right)}px`;
    }
    if (elRect.bottom > cRect.bottom) {
      this.el.style.top = `${this.el.offsetTop - (elRect.bottom - cRect.bottom)}px`;
    }

    elRect = this.el.getBoundingClientRect();
    maxW = cRect.right - elRect.left;
    maxH = cRect.bottom - elRect.top;

    const o = this.options;
    w = Math.min(w, maxW, o.maxWidth);
    h = Math.min(h, maxH, o.maxHeight);
    w = Math.max(w, Math.min(o.minWidth, maxW));
    h = Math.max(h, Math.min(o.minHeight, maxH));
    ({ width: w, height: h } = this._fitAspectAndLimits(w, h, dir, ratio));

    return { width: w, height: h };
  };

  HcgResizable.prototype._enforceSize = function () {
    let w = this.width;
    let h = this.height;
    const dir = 'se';
    const ratio = this._getRatio(w, h);

    ({ width: w, height: h } = this._fitAspectAndLimits(w, h, dir, ratio));
    ({ width: w, height: h } = this._clampToContainer(w, h, dir));

    this.width = w;
    this.height = h;
    this._applySize();
    this.el.setAttribute('data-hcg-size', `${this.width},${this.height}`);
    return this;
  };

  HcgResizable.prototype._applySize = function () {
    this.el.style.width = `${this.width}px`;
    this.el.style.height = `${this.height}px`;
  };

  HcgResizable.prototype._emit = function (name, e) {
    const fn = this.options[name];
    if (typeof fn === 'function') {
      fn.call(this, e, { width: this.width, height: this.height });
    }
  };

  HcgResizable.prototype._normalizeOption = function (name, value) {
    if (name === 'handles') {
      const handles = parseHandles(value);
      return handles?.length ? handles : ALL_HANDLES.slice();
    }
    if (name === 'aspectRatio') return parseAspectRatio(value);
    if (name === 'minWidth' || name === 'minHeight' || name === 'maxWidth' || name === 'maxHeight') {
      return parseNumber(value, this.options[name]);
    }
    return value;
  };

  // ---- Public API ----------------------------------------------------------

  HcgResizable.prototype.option = function (name, value) {
    if (arguments.length === 1) {
      return this.options[name];
    }
    return this.setOption(name, value);
  };

  HcgResizable.prototype.setOption = function (name, value) {
    if (!Object.prototype.hasOwnProperty.call(DEFAULTS, name) &&
        name !== 'onStart' && name !== 'onResize' && name !== 'onEnd') {
      return this;
    }

    value = this._normalizeOption(name, value);
    this.options[name] = value;

    if (name === 'disabled') {
      return value ? this.disable() : this.enable();
    }
    if (name === 'handles') {
      this._destroyHandles();
      this._buildHandles();
      return this;
    }
    if (name === 'containment' || name === 'minWidth' || name === 'minHeight' ||
        name === 'maxWidth' || name === 'maxHeight' || name === 'aspectRatio') {
      this._enforceSize();
    }
    return this;
  };

  HcgResizable.prototype.contain = function () {
    return this._enforceSize();
  };

  HcgResizable.prototype.enable = function () {
    this.options.disabled = false;
    this.el.classList.remove('hcg-resizable-disabled');
    return this;
  };

  HcgResizable.prototype.disable = function () {
    this.options.disabled = true;
    this.el.classList.add('hcg-resizable-disabled');
    return this;
  };

  HcgResizable.prototype.setSize = function (width, height) {
    this.width = width || 0;
    this.height = height || 0;
    this._enforceSize();
    return this;
  };

  HcgResizable.prototype.getSize = function () {
    return { width: this.width, height: this.height };
  };

  HcgResizable.prototype.destroy = function () {
    if (this._resizing && this._activeHandle) {
      this._activeHandle.removeEventListener('pointermove', this._onPointerMove);
      this._activeHandle.removeEventListener('pointerup', this._onPointerUp);
      this._activeHandle.removeEventListener('pointercancel', this._onPointerUp);
    }
    if (this._resizing) {
      this._resizing = false;
      this._activeHandle = null;
      this.el.classList.remove('hcg-resizable-resizing');
      document.body.style.cursor = this._prevBodyCursor;
    }
    this._destroyHandles();
    this.el.classList.remove(
      'hcg-resizable',
      'hcg-resizable-resizing',
      'hcg-resizable-disabled'
    );
    delete this.el._hcgResizable;
    const i = INSTANCES.indexOf(this);
    if (i > -1) INSTANCES.splice(i, 1);
  };

  HcgResizable.init = (root) => {
    const scope = root || (typeof document !== 'undefined' ? document : null);
    if (!scope?.querySelectorAll) return [];
    const nodes = scope.querySelectorAll('[data-hcg-resizable]');
    const list = [...nodes];
    if (scope.nodeType === 1 && scope.hasAttribute?.('data-hcg-resizable')) {
      if (!list.includes(scope)) list.unshift(scope);
    }
    return list.map((el) => el._hcgResizable || (el._hcgResizable = new HcgResizable(el)));
  };

  HcgResizable.destroyAll = () => {
    INSTANCES.slice().forEach((r) => r.destroy());
  };

  HcgResizable.version = '1.0.0';

  return HcgResizable;
});
