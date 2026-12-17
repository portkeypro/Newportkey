"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// shared/normalize.ts
var require_normalize = __commonJS({
  "shared/normalize.ts"(exports2, module2) {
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
    module2.exports = { clean, normalizeNotification, normalizeAlert, normalizeInput, normalizeContext, normalizeProgress, normalizeContest, liveField, fieldValue };
  }
});

// server/ui.ts
var require_ui = __commonJS({
  "server/ui.ts"(exports2, module2) {
    "use strict";
    var normalizeModule = require_normalize();
    var { clean, normalizeNotification, normalizeAlert, normalizeInput, normalizeContext, normalizeProgress, normalizeContest, liveField, fieldValue } = normalizeModule;
    var MAX_REQUEST_BYTES = 16 * 1024;
    var MIN_CHANGE_MS = 40;
    var PROGRESS_SLACK_MS = 100;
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
    function inputResult(dialog, raw) {
      if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new TypeError("invalid input response");
      const value = raw;
      const result = {};
      for (const field of dialog.fields) result[field.name] = fieldValue(field, value[field.name]);
      return result;
    }
    function validateResult(pending, raw) {
      if (raw === null || raw === void 0) return pending.type === "progress" ? false : null;
      if (pending.type === "alert") {
        if (raw !== "confirm" && raw !== "cancel") throw new TypeError("invalid alert response");
        return raw;
      }
      if (pending.type === "progress") {
        if (typeof raw !== "boolean") throw new TypeError("invalid progress response");
        return raw;
      }
      if (pending.type === "context") {
        if (typeof raw !== "string") throw new TypeError("invalid context response");
        const menu = pending.payload;
        const option = menu.options.find((entry) => entry.id === raw);
        if (!option || option.disabled) throw new TypeError("context option was not offered");
        return option.id;
      }
      return inputResult(pending.payload, raw);
    }
    function createUiService2(options) {
      const { logger: logger2 } = options;
      const now = options.now || Date.now;
      const startedAt = now();
      const pending = /* @__PURE__ */ new Map();
      const byPlayer = /* @__PURE__ */ new Map();
      let sequence = 0;
      function playerId(player) {
        const id = Number(player?.id);
        if (!Number.isSafeInteger(id) || id < 0 || typeof player?.emit !== "function") throw new TypeError("a connected player is required");
        return id;
      }
      function track(request2) {
        pending.set(request2.id, request2);
        const ids = byPlayer.get(request2.playerId) || /* @__PURE__ */ new Set();
        ids.add(request2.id);
        byPlayer.set(request2.playerId, ids);
      }
      function forget(request2) {
        clearTimeout(request2.timer);
        pending.delete(request2.id);
        const ids = byPlayer.get(request2.playerId);
        ids?.delete(request2.id);
        if (!ids?.size) byPlayer.delete(request2.playerId);
      }
      function request(player, type, payload, onChange2) {
        const owner = playerId(player);
        const id = `hmpui:${owner}:${now().toString(36)}:${(++sequence).toString(36)}`;
        const timeoutMs = Number(payload.timeoutMs) || 3e5;
        const envelope = JSON.stringify({ id, type, payload });
        if (Buffer.byteLength(envelope, "utf8") > MAX_REQUEST_BYTES) {
          throw new RangeError(`hmp-ui ${type} request exceeds the ${MAX_REQUEST_BYTES}-byte safe event payload`);
        }
        return new Promise((resolve, reject) => {
          const record = {
            id,
            playerId: owner,
            type,
            payload,
            resolve,
            reject,
            timer: setTimeout(() => {
              forget(record);
              try {
                player.emit("hmp-ui:close", JSON.stringify({ id, reason: "timed out" }));
              } catch (_) {
              }
              resolve(type === "progress" ? false : null);
            }, timeoutMs)
          };
          if (onChange2) {
            record.onChange = onChange2;
            record.changedAt = /* @__PURE__ */ new Map();
          }
          record.sentAt = now();
          track(record);
          try {
            player.emit("hmp-ui:request", envelope);
          } catch (error) {
            forget(record);
            reject(error);
          }
        });
      }
      function notify(player, raw) {
        playerId(player);
        player.emit("hmp-ui:notify", JSON.stringify(normalizeNotification(raw)));
        return true;
      }
      function alert(player, raw) {
        return request(player, "alert", normalizeAlert(raw));
      }
      function input(player, raw, options2) {
        const onChange2 = typeof options2?.onChange === "function" ? options2.onChange : void 0;
        return request(player, "input", normalizeInput({ ...raw, live: !!onChange2 }), onChange2);
      }
      function context(player, raw) {
        return request(player, "context", normalizeContext(raw));
      }
      function progress(player, raw) {
        return request(player, "progress", normalizeProgress(raw));
      }
      function contest(player, raw) {
        playerId(player);
        player.emit("hmp-ui:contest", JSON.stringify(raw === null ? null : normalizeContest(raw)));
        return true;
      }
      function onResponse(player, raw) {
        const owner = playerId(player);
        const response = parse(raw);
        const id = String(response.id || "");
        const record = pending.get(id);
        if (!record || record.playerId !== owner) return false;
        forget(record);
        if (record.type === "progress" && response.result === true && now() - (record.sentAt ?? 0) < record.payload.duration - PROGRESS_SLACK_MS) {
          logger2.warn(`[hmp-ui] #${owner} finished a ${record.payload.duration}ms progress after ${now() - (record.sentAt ?? 0)}ms; treated as cancelled`);
          record.resolve(false);
          return true;
        }
        try {
          record.resolve(validateResult(record, response.result));
        } catch (error) {
          logger2.warn(`[hmp-ui] rejected invalid ${record.type} response from #${owner}:`, error);
          record.reject(error);
        }
        return true;
      }
      function onChange(player, raw) {
        const owner = playerId(player);
        const change = parse(raw);
        const record = pending.get(String(change.id || ""));
        if (!record || record.playerId !== owner || record.type !== "input" || !record.onChange || !record.changedAt) return false;
        const field = record.payload.fields.find((entry) => entry.name === change.name);
        if (!field || !liveField(field)) return false;
        const at = now();
        const previous = record.changedAt.get(field.name);
        if (previous !== void 0 && at - previous < MIN_CHANGE_MS) return false;
        let value;
        try {
          value = fieldValue(field, change.value);
        } catch (error) {
          logger2.warn(`[hmp-ui] rejected invalid input change from #${owner}:`, error);
          return false;
        }
        record.changedAt.set(field.name, at);
        try {
          record.onChange(field.name, value);
        } catch (error) {
          logger2.warn(`[hmp-ui] input change handler for '${field.name}' failed:`, error);
        }
        return true;
      }
      function settlePlayer(player, emitClose, reason) {
        const owner = playerId(player);
        const ids = [...byPlayer.get(owner) || []];
        for (const id of ids) {
          const record = pending.get(id);
          if (!record) continue;
          forget(record);
          record.resolve(record.type === "progress" ? false : null);
        }
        if (emitClose) player.emit("hmp-ui:close", JSON.stringify({ reason: clean(reason, 120) }));
        return ids.length;
      }
      function close(player, reason = "closed") {
        settlePlayer(player, true, reason);
        return true;
      }
      function disconnect(player) {
        if (!player) return 0;
        try {
          return settlePlayer(player, false, "disconnected");
        } catch (error) {
          logger2.error("[hmp-ui] disconnect cleanup failed", error);
          return 0;
        }
      }
      function stop() {
        const records = [...pending.values()];
        for (const record of records) {
          forget(record);
          record.resolve(record.type === "progress" ? false : null);
        }
        return records.length;
      }
      return Object.freeze({
        notify,
        alert,
        input,
        context,
        progress,
        contest,
        close,
        status: () => ({ pending: pending.size, players: byPlayer.size, uptimeMs: now() - startedAt }),
        onResponse,
        onChange,
        disconnect,
        stop
      });
    }
    module2.exports = { createUiService: createUiService2, inputResult };
  }
});

// shared/fonts.ts
var require_fonts = __commonJS({
  "shared/fonts.ts"(exports2, module2) {
    "use strict";
    var WORLD_FONTS = [
      { name: "display", family: "arcanum-display", faces: "dist/arcanum/fonts/Cinzel-Variable.ttf" },
      { name: "body", family: "arcanum-body", faces: { regular: "dist/arcanum/fonts/Spectral-Regular.ttf", bold: "dist/arcanum/fonts/Spectral-SemiBold.ttf" } }
    ];
    function worldFontNames(enabled) {
      return enabled ? { display: "arcanum-display", body: "arcanum-body" } : { display: "", body: "" };
    }
    module2.exports = { WORLD_FONTS, worldFontNames };
  }
});

// server/fonts.ts
var require_fonts2 = __commonJS({
  "server/fonts.ts"(exports2, module2) {
    "use strict";
    var fontsModule2 = require_fonts();
    var { worldFontNames } = fontsModule2;
    function loadConfig2(Hmp2, options = {}) {
      const env = options.env || process.env;
      const loaded = Hmp2.config.load(env.HMP_UI_CONFIG || "data/hmp-ui.json", {
        cwd: options.cwd || process.cwd(),
        defaults: { worldFonts: true }
      });
      return {
        worldFonts: env.HMP_UI_WORLD_FONTS === void 0 ? loaded.worldFonts !== false : Hmp2.config.env.boolean(env.HMP_UI_WORLD_FONTS, true)
      };
    }
    function createWorldFontsService2(options) {
      const answered = /* @__PURE__ */ new Set();
      const payload = () => JSON.stringify({ enabled: options.enabled });
      function ready(player) {
        if (!player || !Number.isSafeInteger(player.id) || answered.has(player.id)) return false;
        answered.add(player.id);
        player.emit("hmp-ui:world-fonts", payload());
        return true;
      }
      return {
        fonts: () => worldFontNames(options.enabled),
        payload,
        ready,
        disconnect: (player) => {
          if (player) answered.delete(player.id);
        }
      };
    }
    module2.exports = { loadConfig: loadConfig2, createWorldFontsService: createWorldFontsService2 };
  }
});

// server/main.ts
var uiModule = require_ui();
var fontsModule = require_fonts2();
var { createUiService } = uiModule;
var { loadConfig, createWorldFontsService } = fontsModule;
var Hmp = Imports.get("hmp-lib");
var logger = Hmp.logger.create("hmp-ui");
var config = loadConfig(Hmp);
var ui = createUiService({ logger });
var worldFonts = createWorldFontsService({ enabled: config.worldFonts });
for (const name of ["notify", "alert", "input", "context", "progress", "contest", "close", "status"]) Exports.register(name, ui[name]);
Exports.register("fonts", worldFonts.fonts);
Events.onClient("hmp-ui:response", (player, payload) => ui.onResponse(player, payload));
Events.onClient("hmp-ui:change", (player, payload) => ui.onChange(player, payload));
Events.onClient("hmp-ui:ready", (player) => worldFonts.ready(player));
Events.emitAllClients("hmp-ui:world-fonts", worldFonts.payload());
Events.on("playerDisconnect", (player) => {
  ui.disconnect(player);
  worldFonts.disconnect(player);
});
Events.on("resourceStop", (name) => {
  if (!name || name === "hmp-ui") ui.stop();
});
logger.info(`UI primitives ready; world fonts=${config.worldFonts}`);
