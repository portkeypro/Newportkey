"use strict";
(() => {
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __commonJS = (cb, mod) => function __require() {
    return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
  };

  // shared/normalize.ts
  var require_normalize = __commonJS({
    "shared/normalize.ts"(exports, module) {
      "use strict";
      var FIELD_NAME = /^[a-z][a-z0-9_-]{0,31}$/;
      var OPTION_ID = /^[a-z0-9][a-z0-9_.:-]{0,63}$/i;
      var FIELD_TYPES = ["text", "password", "textarea", "number", "range", "checkbox", "select"];
      var LIVE_TYPES = /* @__PURE__ */ new Set(["number", "range", "checkbox", "select"]);
      var tones = /* @__PURE__ */ new Set(["inform", "success", "warning", "error"]);
      function numeric(value) {
        return value !== void 0 && Number.isFinite(Number(value)) ? Number(value) : void 0;
      }
      function clean(value, max) {
        return String(value ?? "").replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, " ").replace(/\r\n?/g, "\n").trim().slice(0, max);
      }
      function finite(value, fallback, min, max) {
        const number = Number(value);
        return Number.isFinite(number) ? Math.max(min, Math.min(max, number)) : fallback;
      }
      function tone(value) {
        return tones.has(value) ? value : "inform";
      }
      function normalizeNotification(raw) {
        const value = typeof raw === "string" ? { description: raw } : raw || { description: "" };
        const description = clean(value.description, 320);
        if (!description) throw new TypeError("notification description is required");
        return {
          title: clean(value.title, 64) || void 0,
          description,
          tone: tone(value.tone),
          duration: Math.trunc(finite(value.duration, 4500, 500, 3e4))
        };
      }
      function normalizeAlert(raw) {
        if (!raw || typeof raw !== "object") throw new TypeError("alert dialog is required");
        const title = clean(raw.title, 80);
        if (!title) throw new TypeError("alert title is required");
        return {
          title,
          content: clean(raw.content, 2e3),
          confirmLabel: clean(raw.confirmLabel, 32) || "Confirm",
          cancelLabel: clean(raw.cancelLabel, 32) || "Cancel",
          cancel: raw.cancel !== false,
          timeoutMs: Math.trunc(finite(raw.timeoutMs, 3e5, 5e3, 9e5))
        };
      }
      function normalizeSelectOptions(raw, limit = 192) {
        const options = [];
        for (const entry of Array.isArray(raw) ? raw.slice(0, limit) : []) {
          if (!entry || typeof entry !== "object") continue;
          const value = entry;
          const label = clean(value.label, 80);
          const optionValue = clean(value.value, 128);
          if (label && optionValue) options.push({ label, value: optionValue, description: clean(value.description, 180) || void 0 });
        }
        return options;
      }
      function normalizeInput(raw) {
        if (!raw || typeof raw !== "object") throw new TypeError("input dialog is required");
        const title = clean(raw.title, 80);
        if (!title) throw new TypeError("input title is required");
        if (!Array.isArray(raw.fields) || !raw.fields.length) throw new TypeError("input fields are required");
        const fields = [];
        const names = /* @__PURE__ */ new Set();
        for (const entry of raw.fields.slice(0, 16)) {
          if (!entry || typeof entry !== "object") continue;
          const name = clean(entry.name, 32).toLowerCase();
          if (!FIELD_NAME.test(name) || names.has(name)) throw new TypeError(`invalid or duplicate input field '${name}'`);
          names.add(name);
          const fieldType = FIELD_TYPES.includes(String(entry.type)) ? entry.type : "text";
          const field = {
            name,
            label: clean(entry.label, 80) || name,
            type: fieldType,
            description: clean(entry.description, 180) || void 0,
            placeholder: clean(entry.placeholder, 120) || void 0,
            required: entry.required === true
          };
          if (fieldType === "checkbox") field.default = entry.default === true;
          else if (fieldType === "number" || fieldType === "range") {
            const min = numeric(entry.min);
            const max = numeric(entry.max);
            const step = numeric(entry.step);
            const fallback = numeric(entry.default);
            if (min !== void 0) field.min = min;
            if (max !== void 0) field.max = max;
            if (step !== void 0 && step > 0) field.step = step;
            if (fieldType === "range") {
              if (min === void 0 || max === void 0 || !(max > min)) throw new TypeError(`range field '${name}' requires min below max`);
              field.default = Math.max(min, Math.min(max, fallback ?? min));
              field.unit = clean(entry.unit, 12) || void 0;
            } else if (fallback !== void 0) field.default = fallback;
          } else if (entry.default !== void 0) field.default = clean(entry.default, 1e3);
          if (fieldType === "select") {
            field.searchable = entry.searchable === true;
            field.options = normalizeSelectOptions(entry.options);
            if (!field.options.length) throw new TypeError(`select field '${name}' requires options`);
          }
          fields.push(field);
        }
        if (!fields.length) throw new TypeError("input fields are required");
        return {
          title,
          fields,
          submitLabel: clean(raw.submitLabel, 32) || "Submit",
          cancelLabel: clean(raw.cancelLabel, 32) || "Cancel",
          allowCancel: raw.allowCancel !== false,
          timeoutMs: Math.trunc(finite(raw.timeoutMs, 3e5, 5e3, 9e5)),
          ...raw.live === true ? { live: true } : {}
        };
      }
      function liveField(field) {
        return LIVE_TYPES.has(field.type || "text");
      }
      function fieldValue(field, current) {
        if (field.type === "checkbox") return current === true;
        if (field.type === "number" || field.type === "range") {
          const number = Number(current);
          if (!Number.isFinite(number)) throw new TypeError(`input field '${field.name}' must be a number`);
          if (field.min !== void 0 && number < field.min) throw new RangeError(`input field '${field.name}' is below its minimum`);
          if (field.max !== void 0 && number > field.max) throw new RangeError(`input field '${field.name}' is above its maximum`);
          if (field.step !== void 0) {
            const steps = (number - (field.min ?? 0)) / field.step;
            if (Math.abs(steps - Math.round(steps)) > 1e-6) throw new RangeError(`input field '${field.name}' is off its step`);
          }
          return number;
        }
        const text = clean(current, field.type === "textarea" ? 1e3 : 256);
        if (field.required && !text) throw new TypeError(`input field '${field.name}' is required`);
        if (field.type === "select" && !field.options?.some((option) => option.value === text)) throw new TypeError(`input field '${field.name}' has an invalid option`);
        return text;
      }
      function normalizeMetadata(raw) {
        const result = [];
        for (const entry of Array.isArray(raw) ? raw.slice(0, 12) : []) {
          if (!entry || typeof entry !== "object") continue;
          const value = entry;
          const label = clean(value.label, 48);
          const text = clean(value.value, 96);
          if (label && text) result.push({ label, value: text });
        }
        return result;
      }
      function iconUrl(value) {
        const url = clean(value, 400);
        return /^(?:https?|fw):\/\//i.test(url) ? url : void 0;
      }
      function normalizeContext(raw) {
        if (!raw || typeof raw !== "object") throw new TypeError("context menu is required");
        const title = clean(raw.title, 80);
        if (!title) throw new TypeError("context title is required");
        if (!Array.isArray(raw.options) || !raw.options.length) throw new TypeError("context options are required");
        const ids = /* @__PURE__ */ new Set();
        const options = [];
        for (const entry of raw.options.slice(0, 32)) {
          if (!entry || typeof entry !== "object") continue;
          const id = clean(entry.id, 64);
          if (!OPTION_ID.test(id) || ids.has(id)) throw new TypeError(`invalid or duplicate context option '${id}'`);
          ids.add(id);
          options.push({
            id,
            title: clean(entry.title, 80) || id,
            icon: iconUrl(entry.icon),
            description: clean(entry.description, 180) || void 0,
            disabled: entry.disabled === true,
            tone: tone(entry.tone),
            metadata: normalizeMetadata(entry.metadata)
          });
        }
        if (!options.length) throw new TypeError("context options are required");
        return {
          title,
          description: clean(raw.description, 320) || void 0,
          options,
          cancelLabel: clean(raw.cancelLabel, 32) || "Close",
          canClose: raw.canClose !== false,
          timeoutMs: Math.trunc(finite(raw.timeoutMs, 3e5, 5e3, 9e5))
        };
      }
      function normalizeProgress(raw) {
        if (!raw || typeof raw !== "object") throw new TypeError("progress definition is required");
        const label = clean(raw.label, 120);
        if (!label) throw new TypeError("progress label is required");
        const duration = Math.trunc(finite(raw.duration, 0, 100, 6e5));
        if (!duration) throw new TypeError("progress duration must be at least 100ms");
        return {
          label,
          duration,
          canCancel: raw.canCancel === true,
          cancelLabel: clean(raw.cancelLabel, 32) || "Cancel",
          timeoutMs: Math.trunc(finite(raw.timeoutMs, duration + 3e4, duration + 1e3, 9e5))
        };
      }
      var CONTEST_RESULTS = /* @__PURE__ */ new Set(["won", "lost", "draw"]);
      var KEY_NAME = /^[a-z0-9]{1,16}$/;
      function normalizeContest(raw) {
        if (!raw || typeof raw !== "object") throw new TypeError("contest is required");
        const left = clean(raw.left, 40), right = clean(raw.right, 40);
        if (!left || !right) throw new TypeError("contest sides are required");
        const result = CONTEST_RESULTS.has(String(raw.result)) ? raw.result : void 0;
        const key = String(raw.key ?? "").trim().toLowerCase();
        return {
          left,
          right,
          value: finite(raw.value, 0.5, 0, 1),
          title: clean(raw.title, 40) || void 0,
          key: KEY_NAME.test(key) ? key : void 0,
          hint: clean(raw.hint, 64) || void 0,
          result,
          detail: clean(raw.detail, 80) || void 0,
          timeoutMs: Math.trunc(finite(raw.timeoutMs, result ? 4e3 : 1e4, 1e3, 6e4))
        };
      }
      module.exports = { clean, normalizeNotification, normalizeAlert, normalizeInput, normalizeContext, normalizeProgress, normalizeContest, liveField, fieldValue };
    }
  });

  // client/ui.ts
  var require_ui = __commonJS({
    "client/ui.ts"(exports, module) {
      "use strict";
      var normalizeModule = require_normalize();
      var { normalizeNotification, normalizeAlert, normalizeInput, normalizeContext, normalizeProgress, normalizeContest, liveField, fieldValue } = normalizeModule;
      function parse(raw) {
        if (typeof raw === "string") {
          try {
            return JSON.parse(raw);
          } catch (_) {
            return {};
          }
        }
        return raw && typeof raw === "object" ? raw : {};
      }
      function createUiClient2(options) {
        const { web, events } = options;
        const url = options.url || "fw://resources/hmp-ui/dist/index.html";
        const retryMs = options.retryMs ?? 1e3;
        const maxRetries = options.maxRetries ?? 20;
        const transitionGraceMs = Math.max(0, Math.trunc(Number(options.transitionGraceMs ?? 160)) || 0);
        const setTimer = options.setTimer || setTimeout;
        const clearTimer = options.clearTimer || clearTimeout;
        const queue = [];
        const notifications = [];
        let view = -1;
        let ready = false;
        let active = null;
        let focused = false;
        let notificationsVisible = false;
        let contestVisible = false;
        let pendingContest = null;
        let contestVersion = 0;
        let retryCount = 0;
        let retryTimer = null;
        let transitionTimer = null;
        let localSequence = 0;
        let stopped = false;
        let controlLease = null;
        function scheduleCreate() {
          if (stopped || retryTimer) return;
          if (retryCount >= maxRetries) {
            retryCount = 0;
            options.game?.notify("[hmp-ui] The interface is unavailable.");
            for (const record of queue.splice(0)) respond(record, cancelValue(record.type));
            notifications.splice(0);
            return;
          }
          retryTimer = setTimer(() => {
            retryTimer = null;
            retryCount++;
            ensureView();
          }, retryMs);
        }
        function ensureView() {
          if (view >= 0) return true;
          if (stopped) return false;
          try {
            view = web.createView(url, { visible: false, focus: false, zIndex: 200 });
          } catch (_) {
            view = -1;
          }
          if (view < 0) {
            scheduleCreate();
            return false;
          }
          retryCount = 0;
          web.on(view, "ready", () => {
            ready = true;
            for (const notification of notifications.splice(0)) showNotification(notification);
            if (pendingContest) {
              const waiting = pendingContest;
              pendingContest = null;
              presentContest(waiting);
            }
            pump();
          });
          web.on(view, "response", onPageResponse);
          web.on(view, "change", onPageChange);
          web.on(view, "idle", (raw) => {
            notificationsVisible = false;
            const seen = Number(parse(raw).contest);
            if (!Number.isFinite(seen) || seen >= contestVersion) contestVisible = false;
            if (!active && !transitionTimer && !contestVisible) web.hideView(view);
          });
          return true;
        }
        function showNotification(notification) {
          if (!ensureView()) {
            notifications.push(notification);
            return;
          }
          if (!ready) {
            notifications.push(notification);
            return;
          }
          notificationsVisible = true;
          web.showView(view);
          web.emit(view, "notify", notification);
        }
        function label(key) {
          try {
            return String(options.keyLabel?.(key) || "") || key.toUpperCase();
          } catch (_) {
            return key.toUpperCase();
          }
        }
        function presentContest(contest) {
          if (!ensureView() || !ready) {
            pendingContest = contest;
            return;
          }
          contestVisible = true;
          web.showView(view);
          web.emit(view, "contest", { ...contest, version: ++contestVersion });
        }
        function showContest(contest) {
          if (!contest) {
            pendingContest = null;
            if (contestVisible && view >= 0 && ready) web.emit(view, "contest", null);
            return true;
          }
          presentContest({ ...contest, keyLabel: contest.key ? label(contest.key) : void 0 });
          return true;
        }
        function receiveContest(raw) {
          const value = typeof raw === "string" ? (() => {
            try {
              return JSON.parse(raw);
            } catch (_) {
              return void 0;
            }
          })() : raw;
          if (value === null) return showContest(null);
          try {
            return showContest(normalizeContest(value));
          } catch (_) {
            return false;
          }
        }
        function releaseFocus() {
          if (view < 0 || !focused) return;
          web.hideView(view);
          focused = false;
          controlLease?.release();
          controlLease = null;
          if (notificationsVisible || contestVisible) web.showView(view);
        }
        function cancelTransition() {
          if (!transitionTimer) return;
          clearTimer(transitionTimer);
          transitionTimer = null;
        }
        function endPresentation(id) {
          cancelTransition();
          const wasFocused = focused;
          releaseFocus();
          if (view < 0) return;
          web.emit(view, "clear", id ? { id } : {});
          if (!wasFocused && !notificationsVisible && !contestVisible) web.hideView(view);
        }
        function bridgePresentation(id) {
          cancelTransition();
          if (transitionGraceMs <= 0) {
            endPresentation(id);
            return;
          }
          transitionTimer = setTimer(() => {
            transitionTimer = null;
            if (active || queue.length) {
              pump();
              return;
            }
            endPresentation(id);
          }, transitionGraceMs);
        }
        function respond(record, result) {
          if (record.remote) events.emitServer("hmp-ui:response", JSON.stringify({ id: record.id, result }));
          else record.resolve?.(result);
        }
        function cancelValue(type) {
          if (type === "progress") return false;
          if (type === "alert") return "cancel";
          return null;
        }
        function finish(result) {
          if (!active) return false;
          const completed = active;
          active = null;
          respond(completed, result);
          const wasFocused = focused;
          if (wasFocused) bridgePresentation(completed.id);
          else endPresentation(completed.id);
          pump();
          return true;
        }
        function onPageResponse(raw) {
          const response = parse(raw);
          if (!active || String(response.id || "") !== active.id) return false;
          return finish(response.result);
        }
        function onPageChange(raw) {
          const change = parse(raw);
          if (!active || active.type !== "input" || String(change.id || "") !== active.id) return false;
          const dialog = active.payload;
          if (!dialog.live) return false;
          if (active.remote) {
            events.emitServer("hmp-ui:change", JSON.stringify({ id: active.id, name: change.name, value: change.value }));
            return true;
          }
          const field = dialog.fields.find((entry) => entry.name === change.name);
          if (!field || !liveField(field) || !active.onChange) return false;
          let value;
          try {
            value = fieldValue(field, change.value);
          } catch (_) {
            return false;
          }
          try {
            active.onChange(field.name, value);
          } catch (_) {
          }
          return true;
        }
        function pump() {
          if (active || !queue.length || !ensureView() || !ready) return;
          cancelTransition();
          active = queue.shift() || null;
          if (!active) return;
          web.showView(view);
          const shouldFocus = active.type !== "progress" || active.payload.canCancel === true;
          if (shouldFocus && !focused) {
            controlLease = options.input?.controls.acquire({ resource: "hmp-ui", id: "dialog" }) || null;
            web.focusView(view);
            focused = true;
          }
          web.emit(view, "request", { id: active.id, type: active.type, payload: active.payload });
        }
        function enqueue(type, payload, onChange) {
          const id = `local:${Date.now().toString(36)}:${(++localSequence).toString(36)}`;
          return new Promise((resolve) => {
            queue.push({ id, type, payload, remote: false, resolve: (value) => resolve(value), onChange });
            pump();
          });
        }
        function input(raw, options2) {
          const onChange = typeof options2?.onChange === "function" ? options2.onChange : void 0;
          return enqueue("input", normalizeInput({ ...raw, live: !!onChange }), onChange);
        }
        function normalizeRequest(type, raw) {
          if (type === "alert") return normalizeAlert(raw);
          if (type === "input") return normalizeInput(raw);
          if (type === "context") return normalizeContext(raw);
          return normalizeProgress(raw);
        }
        function receiveRequest(raw) {
          const envelope = parse(raw);
          const id = String(envelope.id || "");
          const type = String(envelope.type || "");
          if (!id || !["alert", "input", "context", "progress"].includes(type)) return false;
          try {
            queue.push({ id, type, payload: normalizeRequest(type, envelope.payload), remote: true });
          } catch (_) {
            events.emitServer("hmp-ui:response", JSON.stringify({ id, result: type === "progress" ? false : null }));
            return false;
          }
          pump();
          return true;
        }
        function receiveNotification(raw) {
          try {
            showNotification(normalizeNotification(typeof raw === "string" ? parse(raw) : raw));
            return true;
          } catch (_) {
            return false;
          }
        }
        function expire(id) {
          if (active?.id === id) {
            active = null;
            endPresentation(id);
            pump();
            return true;
          }
          const index = queue.findIndex((record) => record.id === id);
          if (index < 0) return false;
          queue.splice(index, 1);
          return true;
        }
        function receiveClose(raw) {
          const id = String(parse(raw).id || "");
          if (id) return expire(id);
          cancelTransition();
          if (active) {
            const current = active;
            active = null;
            respond(current, cancelValue(current.type));
          }
          for (const record of queue.splice(0)) respond(record, cancelValue(record.type));
          const wasFocused = focused;
          releaseFocus();
          if (view >= 0) {
            web.emit(view, "clear", {});
            if (!wasFocused && !notificationsVisible && !contestVisible) web.hideView(view);
          }
          focused = false;
          return true;
        }
        function close(reason = "closed") {
          return receiveClose({ reason });
        }
        function stop() {
          stopped = true;
          receiveClose({ reason: "resource stopped" });
          if (retryTimer) {
            clearTimer(retryTimer);
            retryTimer = null;
          }
          cancelTransition();
          if (view >= 0) web.destroyView(view);
          view = -1;
          ready = false;
          contestVisible = false;
          pendingContest = null;
        }
        return Object.freeze({
          notify(raw) {
            showNotification(normalizeNotification(raw));
            return true;
          },
          alert: (raw) => enqueue("alert", normalizeAlert(raw)),
          input,
          context: (raw) => enqueue("context", normalizeContext(raw)),
          progress: (raw) => enqueue("progress", normalizeProgress(raw)),
          contest: (raw) => showContest(raw === null ? null : normalizeContest(raw)),
          close,
          status: () => ({ ready, queued: queue.length, active: active?.type || null, notificationsVisible, contestVisible }),
          receiveRequest,
          receiveNotification,
          receiveContest,
          receiveClose,
          stop
        });
      }
      module.exports = { createUiClient: createUiClient2, parse };
    }
  });

  // shared/fonts.ts
  var require_fonts = __commonJS({
    "shared/fonts.ts"(exports, module) {
      "use strict";
      var WORLD_FONTS = [
        { name: "display", family: "arcanum-display", faces: "dist/arcanum/fonts/Cinzel-Variable.ttf" },
        { name: "body", family: "arcanum-body", faces: { regular: "dist/arcanum/fonts/Spectral-Regular.ttf", bold: "dist/arcanum/fonts/Spectral-SemiBold.ttf" } }
      ];
      function worldFontNames(enabled) {
        return enabled ? { display: "arcanum-display", body: "arcanum-body" } : { display: "", body: "" };
      }
      module.exports = { WORLD_FONTS, worldFontNames };
    }
  });

  // client/fonts.ts
  var require_fonts2 = __commonJS({
    "client/fonts.ts"(exports, module) {
      "use strict";
      var fontsModule2 = require_fonts();
      var { WORLD_FONTS } = fontsModule2;
      function enabledIn(payload) {
        try {
          const value = typeof payload === "string" ? JSON.parse(payload) : payload;
          return Boolean(value && typeof value === "object" && value.enabled === true);
        } catch (_) {
          return false;
        }
      }
      function createWorldFonts2(options) {
        const registered = [];
        let applied = false;
        function apply(payload) {
          if (applied || !enabledIn(payload)) return false;
          applied = true;
          if (!options.fonts) return false;
          for (const font of WORLD_FONTS) {
            try {
              options.fonts.register(font.family, font.faces);
              registered.push(font.family);
            } catch (error) {
              options.logger.warn(`[hmp-ui] could not register the world font '${font.family}'`, error);
            }
          }
          return registered.length > 0;
        }
        return { apply, registered: () => [...registered] };
      }
      module.exports = { createWorldFonts: createWorldFonts2 };
    }
  });

  // client/main.ts
  var uiModule = require_ui();
  var fontsModule = require_fonts2();
  var { createUiClient } = uiModule;
  var { createWorldFonts } = fontsModule;
  var Hmp = Imports.get("hmp-lib");
  var keyLabel = (key) => {
    try {
      return Key.getLabel(key);
    } catch (_) {
      return key.toUpperCase();
    }
  };
  var ui = createUiClient({ web: Web, events: Events, game: Game, input: Hmp.input, keyLabel });
  var worldFonts = createWorldFonts({ fonts: typeof Fonts === "undefined" || typeof Fonts.register !== "function" ? null : Fonts, logger: console });
  for (const name of ["notify", "alert", "input", "context", "progress", "contest", "close"]) Exports.register(name, ui[name]);
  Exports.register("status", () => ({ ...ui.status(), worldFonts: worldFonts.registered() }));
  Events.on("hmp-ui:request", (payload) => ui.receiveRequest(payload));
  Events.on("hmp-ui:notify", (payload) => ui.receiveNotification(payload));
  Events.on("hmp-ui:contest", (payload) => ui.receiveContest(payload));
  Events.on("hmp-ui:close", (payload) => ui.receiveClose(payload));
  Events.on("hmp-ui:world-fonts", (payload) => worldFonts.apply(payload));
  Events.on("resourceStop", (name) => {
    if (!name || name === "hmp-ui") ui.stop();
  });
  Events.emitServer("hmp-ui:ready", "{}");
  console.info("[hmp-ui] client primitives ready");
})();
