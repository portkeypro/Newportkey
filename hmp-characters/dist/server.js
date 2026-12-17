"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// server/cosmetics.ts
var require_cosmetics = __commonJS({
  "server/cosmetics.ts"(exports2, module2) {
    "use strict";
    var COSMETICS_KEY = "cosmetics";
    var MAX_SLOTS = 8;
    var MAX_MESHES = 4;
    var MAX_HIDES = 8;
    var MAX_MATERIALS = 4;
    var SLOT = /^[A-Za-z][A-Za-z0-9_]{0,31}$/;
    var GEAR_SLOTS = /* @__PURE__ */ new Set(["head", "face", "neck", "hand", "back", "outfit"]);
    var GEAR_ID_REFUSED = /["'`\u0000-\u001f\u007f]/;
    function isObject(value) {
      return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }
    function slotName(value) {
      if (typeof value !== "string") throw new TypeError("cosmetic slot must be a string");
      const name = value.trim();
      if (!SLOT.test(name)) throw new RangeError(`'${name}' is not a cosmetic slot name: use 1-32 letters, digits and underscores, starting with a letter`);
      if (GEAR_SLOTS.has(name.toLowerCase())) throw new RangeError(`'${name}' is a gear slot, not a cosmetic slot`);
      return name;
    }
    function isSlotName(value) {
      try {
        slotName(value);
        return true;
      } catch (_) {
        return false;
      }
    }
    function assetPath(value, field) {
      const path = typeof value === "string" ? value.trim() : "";
      if (!path.startsWith("/") || path.length > 256 || path.includes("..")) throw new RangeError(`cosmetic ${field} must be an asset path`);
      return path;
    }
    function clamp(value, limit) {
      const number = Number(value);
      if (value === void 0 || value === null || !Number.isFinite(number)) return void 0;
      return Math.min(limit, Math.max(-limit, number));
    }
    function scaleAxis(value) {
      const number = Number(value);
      if (value === void 0 || value === null || !Number.isFinite(number)) return void 0;
      const size = Math.min(100, Math.max(0.01, Math.abs(number)));
      return number < 0 ? -size : size;
    }
    function normalizeOffset(raw) {
      if (raw === void 0 || raw === null) return void 0;
      if (!isObject(raw)) throw new TypeError("cosmetic mesh offset must be an object");
      const offset = {};
      for (const axis of ["pitch", "yaw", "roll"]) {
        const value = clamp(raw[axis], 360);
        if (value !== void 0) offset[axis] = value;
      }
      for (const axis of ["x", "y", "z"]) {
        const value = clamp(raw[axis], 500);
        if (value !== void 0) offset[axis] = value;
      }
      if (isObject(raw.scale)) {
        const scale = {};
        for (const axis of ["x", "y", "z"]) {
          const value = scaleAxis(raw.scale[axis]);
          if (value !== void 0) scale[axis] = value;
        }
        offset.scale = scale;
      } else {
        const scale = scaleAxis(raw.scale);
        if (scale !== void 0) offset.scale = scale;
      }
      return Object.keys(offset).length ? offset : void 0;
    }
    function normalizeMaterials(raw) {
      if (raw === void 0 || raw === null) return void 0;
      if (!isObject(raw)) throw new Error("cosmetic mesh materials must be an object of slot index to material path");
      const entries = Object.entries(raw);
      if (entries.length > MAX_MATERIALS) throw new Error(`a cosmetic mesh takes at most ${MAX_MATERIALS} materials`);
      const materials = {};
      for (const [index, path] of entries) {
        const slot = Number(index);
        if (!Number.isInteger(slot) || slot < 0 || slot > 63 || String(slot) !== index) throw new Error(`cosmetic material slot '${index}' must be 0-63`);
        materials[slot] = assetPath(path, "material");
      }
      return entries.length ? materials : void 0;
    }
    function normalizeMesh(raw) {
      if (!isObject(raw) || typeof raw.path !== "string") throw new TypeError("a cosmetic mesh must be an object with a string path");
      const mesh = { path: assetPath(raw.path, "mesh path") };
      if (raw.socket !== void 0) {
        const socket = typeof raw.socket === "string" ? raw.socket.trim() : "";
        if (!socket || socket.length > 64 || /[\u0000-\u001f\u007f]/.test(socket)) throw new RangeError("a cosmetic mesh socket must be 1-64 characters");
        mesh.socket = socket;
      }
      const offset = normalizeOffset(raw.offset);
      if (offset) mesh.offset = offset;
      const materials = normalizeMaterials(raw.materials);
      if (materials) mesh.materials = materials;
      return mesh;
    }
    function normalizeHides(slot, raw) {
      if (raw === void 0 || raw === null) return void 0;
      if (!Array.isArray(raw)) throw new TypeError("cosmetic hides must be an array of slot names");
      const hides = [];
      const seen = /* @__PURE__ */ new Set();
      for (const entry of raw) {
        const name = slotName(entry);
        if (name.toLowerCase() === slot.toLowerCase()) throw new RangeError(`cosmetic slot '${slot}' cannot hide itself`);
        if (seen.has(name.toLowerCase())) continue;
        seen.add(name.toLowerCase());
        hides.push(name);
      }
      if (hides.length > MAX_HIDES) throw new RangeError(`a cosmetic hides at most ${MAX_HIDES} slots`);
      return hides.length ? hides : void 0;
    }
    function normalizeCosmetic(slot, raw) {
      if (!isObject(raw)) throw new TypeError("a cosmetic is { gear } or { meshes }");
      const hasGear = raw.gear !== void 0;
      const hasMeshes = raw.meshes !== void 0;
      if (hasGear === hasMeshes) throw new TypeError("a cosmetic is { gear } or { meshes }");
      const hides = normalizeHides(slot, raw.hides);
      if (hasGear) {
        if (typeof raw.gear !== "string") throw new TypeError("cosmetic gear must be a GearID string");
        const gear = raw.gear.trim();
        if (!gear || gear.length > 96 || GEAR_ID_REFUSED.test(gear)) throw new RangeError("cosmetic gear must be a GearID of 1-96 characters without quotes");
        return hides ? { gear, hides } : { gear };
      }
      if (!Array.isArray(raw.meshes)) throw new TypeError("cosmetic meshes must be an array");
      if (raw.meshes.length < 1 || raw.meshes.length > MAX_MESHES) throw new RangeError(`a cosmetic holds 1-${MAX_MESHES} meshes`);
      const meshes = raw.meshes.map(normalizeMesh);
      return hides ? { meshes, hides } : { meshes };
    }
    function findSlot(set, slot) {
      const wanted = slot.toLowerCase();
      return Object.keys(set).find((name) => name.toLowerCase() === wanted);
    }
    function createCosmetics2(options) {
      const core2 = options.core;
      const logger2 = options.logger || console;
      const config2 = options.config || {};
      const enabled = config2.cosmetics !== false;
      const allowed = new Set((Array.isArray(config2.cosmeticSlots) ? config2.cosmeticSlots : []).map((slot) => String(slot).toLowerCase()));
      const worn = /* @__PURE__ */ new Map();
      const queues = /* @__PURE__ */ new Map();
      const warned = /* @__PURE__ */ new Set();
      const playerId = (player) => Number(player?.id);
      function warn(message) {
        if (logger2 && typeof logger2.warn === "function") logger2.warn(message);
      }
      function supported(player) {
        return enabled && typeof player?.setCosmetic === "function";
      }
      function track(player, slot, filled) {
        const id = playerId(player);
        const slots = worn.get(id) || /* @__PURE__ */ new Map();
        if (filled) slots.set(slot.toLowerCase(), slot);
        else slots.delete(slot.toLowerCase());
        if (slots.size) worn.set(id, slots);
        else worn.delete(id);
      }
      function serial(characterId, task) {
        const previous = queues.get(characterId) || Promise.resolve();
        const run = previous.then(task, task);
        const settled = run.then(() => void 0, () => void 0);
        queues.set(characterId, settled);
        settled.then(() => {
          if (queues.get(characterId) === settled) queues.delete(characterId);
        });
        return run;
      }
      function activeCharacterId(player) {
        const session = core2.sessions.get(player);
        const character = session?.character || core2.characters.active(player);
        if (!session || !character) throw new Error("That player has no active character.");
        return character.id;
      }
      function checkAllowed(slot) {
        if (allowed.size && !allowed.has(slot.toLowerCase())) throw new RangeError(`'${slot}' is not one of this server's cosmetic slots`);
      }
      async function stored(characterId) {
        let raw = await core2.metadata.getCharacter(characterId, COSMETICS_KEY);
        if (typeof raw === "string") {
          try {
            raw = JSON.parse(raw);
          } catch (_) {
            raw = null;
          }
        }
        const set2 = {};
        if (!isObject(raw)) return set2;
        for (const [slot, value] of Object.entries(raw)) {
          if (Object.keys(set2).length >= MAX_SLOTS) break;
          try {
            const name = slotName(slot);
            if (findSlot(set2, name)) continue;
            set2[name] = normalizeCosmetic(name, value);
          } catch (error) {
            if (!warned.has(characterId)) {
              warned.add(characterId);
              warn(`Character ${characterId} has a saved cosmetic '${slot}' that no longer passes: ${error instanceof Error ? error.message : String(error)}`);
            }
          }
        }
        return set2;
      }
      async function save(characterId, set2) {
        if (Object.keys(set2).length) await core2.metadata.setCharacter(characterId, COSMETICS_KEY, set2);
        else await core2.metadata.deleteCharacter(characterId, COSMETICS_KEY);
      }
      async function get(player) {
        return stored(activeCharacterId(player));
      }
      async function set(player, rawSlot, rawCosmetic) {
        const slot = slotName(rawSlot);
        checkAllowed(slot);
        const cosmetic = rawCosmetic === null ? null : normalizeCosmetic(slot, rawCosmetic);
        const characterId = activeCharacterId(player);
        if (!supported(player)) return false;
        return serial(characterId, async () => {
          const current = await stored(characterId);
          const existing = findSlot(current, slot);
          const previous = existing ? current[existing] : null;
          const next = { ...current };
          if (existing) delete next[existing];
          if (cosmetic) next[slot] = cosmetic;
          if (Object.keys(next).length > MAX_SLOTS) throw new RangeError(`a character wears at most ${MAX_SLOTS} cosmetic slots`);
          player.setCosmetic?.(slot, cosmetic);
          track(player, slot, Boolean(cosmetic));
          try {
            await save(characterId, next);
          } catch (error) {
            try {
              player.setCosmetic?.(existing || slot, previous);
              track(player, existing || slot, Boolean(previous));
            } catch (_) {
            }
            throw error;
          }
          return true;
        });
      }
      async function clear(player) {
        const characterId = activeCharacterId(player);
        if (!supported(player)) return false;
        return serial(characterId, async () => {
          const current = await stored(characterId);
          for (const slot of Object.keys(current)) {
            try {
              player.setCosmetic?.(slot, null);
            } catch (_) {
            }
            track(player, slot, false);
          }
          await core2.metadata.deleteCharacter(characterId, COSMETICS_KEY);
          return Object.keys(current).length > 0;
        });
      }
      function release(player) {
        const slots = worn.get(playerId(player));
        worn.delete(playerId(player));
        if (!slots || typeof player?.setCosmetic !== "function") return;
        for (const slot of slots.values()) {
          try {
            player.setCosmetic(slot, null);
          } catch (_) {
          }
        }
      }
      async function apply(payload) {
        const player = payload?.session?.player;
        const character = payload?.character;
        if (!player || !character) return 0;
        release(player);
        if (!supported(player)) return 0;
        const set2 = await stored(character.id);
        let filled = 0;
        for (const [slot, cosmetic] of Object.entries(set2)) {
          if (allowed.size && !allowed.has(slot.toLowerCase())) continue;
          try {
            player.setCosmetic?.(slot, cosmetic);
            track(player, slot, true);
            filled++;
          } catch (error) {
            warn(`Could not wear cosmetic '${slot}' on character ${character.id}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        return filled;
      }
      function forget(player) {
        worn.delete(playerId(player));
      }
      return Object.freeze({ get, set, clear, apply, release, forget, supported });
    }
    module2.exports = { COSMETICS_KEY, assetPath, createCosmetics: createCosmetics2, isSlotName, normalizeCosmetic, normalizeMaterials, normalizeOffset };
  }
});

// server/config.ts
var require_config = __commonJS({
  "server/config.ts"(exports2, module2) {
    "use strict";
    var cosmeticsModule2 = require_cosmetics();
    var { isSlotName } = cosmeticsModule2;
    var DEFAULT_STARTING_GEAR = Object.freeze([
      { itemId: "Head_034_Basic", identified: true, equipped: false },
      { itemId: "Neck_043_Basic", identified: true, equipped: false },
      { itemId: "Hand_007_Basic", identified: true, equipped: false },
      { itemId: "Face_005_Basic", identified: true, equipped: false }
    ]);
    function normalizeStartingGear(raw) {
      const source = Array.isArray(raw) ? raw : DEFAULT_STARTING_GEAR;
      const entries = [];
      for (const candidate of source) {
        if (!candidate || typeof candidate !== "object") continue;
        const value = candidate;
        const itemId = String(value.itemId || "").trim().slice(0, 96);
        if (!itemId) continue;
        const entry = { itemId };
        const count = Math.trunc(Number(value.count));
        if (value.count !== void 0 && Number.isSafeInteger(count) && count > 0) entry.count = count;
        if (value.variation !== void 0 && value.variation !== null && String(value.variation)) entry.variation = String(value.variation).slice(0, 96);
        for (const key of ["identified", "equipped", "hoodUp", "unique"]) {
          if (typeof value[key] === "boolean") entry[key] = value[key];
        }
        entries.push(entry);
      }
      return entries;
    }
    function normalizeCosmeticSlots(raw) {
      if (!Array.isArray(raw)) return [];
      const slots = [];
      for (const entry of raw) {
        const slot = typeof entry === "string" ? entry.trim() : "";
        if (isSlotName(slot) && !slots.some((name) => name.toLowerCase() === slot.toLowerCase())) slots.push(slot);
      }
      return slots;
    }
    function loadConfig2(Hmp2, options = {}) {
      const env = options.env || process.env;
      const cwd = options.cwd || process.cwd();
      const defaults = {
        autoOpenOnJoin: true,
        allowDelete: true,
        allowCloseWithActiveCharacter: true,
        command: "characters",
        appearanceTimeoutMs: 6e3,
        startingGear: DEFAULT_STARTING_GEAR.map((entry) => ({ ...entry })),
        title: "Choose Your Wizard",
        subtitle: "Every story begins with a name.",
        cosmetics: true,
        cosmeticSlots: [],
        keyedProps: true
      };
      const config2 = Hmp2.config.load(env.HMP_CHARACTERS_CONFIG || "data/hmp-characters.json", { cwd, defaults });
      if (env.HMP_CHARACTERS_AUTO_OPEN) config2.autoOpenOnJoin = Hmp2.config.env.boolean(env.HMP_CHARACTERS_AUTO_OPEN);
      if (env.HMP_CHARACTERS_ALLOW_DELETE) config2.allowDelete = Hmp2.config.env.boolean(env.HMP_CHARACTERS_ALLOW_DELETE);
      if (env.HMP_CHARACTERS_COMMAND) config2.command = String(env.HMP_CHARACTERS_COMMAND).trim().toLowerCase();
      config2.appearanceTimeoutMs = Math.max(500, Math.min(15e3, Math.trunc(Number(config2.appearanceTimeoutMs)) || 6e3));
      config2.startingGear = normalizeStartingGear(config2.startingGear);
      if (env.HMP_CHARACTERS_COSMETICS) config2.cosmetics = Hmp2.config.env.boolean(env.HMP_CHARACTERS_COSMETICS);
      config2.cosmetics = config2.cosmetics !== false;
      config2.cosmeticSlots = normalizeCosmeticSlots(config2.cosmeticSlots);
      if (env.HMP_CHARACTERS_KEYED_PROPS) config2.keyedProps = Hmp2.config.env.boolean(env.HMP_CHARACTERS_KEYED_PROPS);
      config2.keyedProps = config2.keyedProps !== false;
      return config2;
    }
    module2.exports = { DEFAULT_STARTING_GEAR, loadConfig: loadConfig2, normalizeCosmeticSlots, normalizeStartingGear };
  }
});

// server/transmogs.ts
var require_transmogs = __commonJS({
  "server/transmogs.ts"(exports2, module2) {
    "use strict";
    var TRANSMOG_IDS = Object.freeze([
      "RuthSinger",
      "T2AuthorityFemale1",
      "T2AuthorityFemale2",
      "T2AuthorityMale1",
      "T2AuthorityMale2",
      "AnneThisbe",
      "CarriageDriver",
      "IgnatiaFlooTravel",
      "IsidoraBrother",
      "IsidoraMorganachFather",
      "NiamhFitzgerald",
      "PensieveStudent",
      "StudentVictim",
      "GenericGryffindorPrefectBoy",
      "GenericGryffindorPrefectGirl",
      "GenericHufflepuffPrefectBoy",
      "GenericHufflepuffPrefectGirl",
      "GenericRavenclawPrefectBoy",
      "GenericRavenclawPrefectGirl",
      "GenericSlytherinPrefectBoy",
      "GenericSlytherinPrefectGirl",
      "HectorFawley",
      "AbrahamRonen",
      "AesopSharp",
      "AesopSharpTeen",
      "BaiHowin",
      "ChiyoKogawa",
      "CuthbertBinns",
      "DinahHecat",
      "EleazarFig",
      "GeorgeOsric",
      "MatildaWeasley",
      "MirabelGarlick",
      "MudiwaOnai",
      "PhineasBlack",
      "PhineasBlack_NoGloves_Look",
      "SatyavatiShah",
      "AgnesScriven",
      "GladwinMoon",
      "NoreenBlainey",
      "AdelaideOakes",
      "AmitKakkar",
      "AndrewLarson",
      "AnneSallow",
      "ArthurSiggs",
      "AstoriaCrickett",
      "BennyStokes",
      "Bully1",
      "Bully2",
      "CharlotteMorrison",
      "ConstanceDagworth",
      "CressidaBlume",
      "DuncanHobhouse",
      "EricNorthcott",
      "EvangelineBardsley",
      "EverettClopton",
      "FrancisDoyle",
      "GarrethWeasley",
      "GertrudeWigley",
      "GraceWaldegrave",
      "HectorWeasley",
      "HerbertFleming",
      "HildaLoddington",
      "ImeldaReyes",
      "LawrenceDavies",
      "LeanderPrewett",
      "LenoraAbbott",
      "LucanBrattleby",
      "MahendraKapoor",
      "NatsaiOnai",
      "NellieOggspire",
      "NeridaRoberts",
      "OminisGaunt",
      "OwenWynn",
      "PoppySweeting",
      "PriscillaWakefield",
      "SacharissaTugwood",
      "SamanthaDale",
      "SebastianSallow",
      "SophroniaFranklin",
      "VioletMcDowell",
      "ZenobiaNoke",
      "AesopSharp_Young",
      "AgabusPhilbert",
      "AlexandraRicketts",
      "AlfredLawley",
      "AlmaHall",
      "AltheaTwiddle",
      "AnabelCalhoun",
      "ArchieBickle",
      "BettyBowditch",
      "CassandraMason",
      "CassiusWillardsey",
      "CillianHawksworth",
      "ClementineWillardsey",
      "DaisyAbril",
      "DorothyDencourt",
      "ErnieLark",
      "HansHoode",
      "HelenThistlewood",
      "HubertGray",
      "HyacinthOlivier",
      "IskoAbril",
      "JasperTrout",
      "JemimaCollins",
      "JohannaBickle",
      "LottieFeatherbottom",
      "MarianneMoffett",
      "NoraTreadwell",
      "OttoDibble",
      "PadraicHanks",
      "PatrickRedding",
      "PerditaStrix",
      "PiersPemberton",
      "RowlandOakes",
      "RunoCalhoun",
      "Sirona",
      "SolomonSallow",
      "ThaddeusTravers",
      "VENDORCauldronShop",
      "VENDORJokeShop",
      "VENDORMusicShop",
      "VENDORQuillShop",
      "VENDORSecondHandShop1",
      "VENDORTeaShop",
      "WigotSpitchwick",
      "AgnesCoffey",
      "AlbieWeekes",
      "AugustusHill",
      "BernardNdiaye",
      "CalliopeSnelling",
      "ClaireBeaumont",
      "CliffordCromwell",
      "CrispinDunn",
      "EddieThistlewood",
      "EdgarAdley",
      "EwartMacquod",
      "FatimahLawang",
      "FlorenceGreen",
      "GerboldOllivander",
      "HermenegildaNavarro",
      "IndiraWolff",
      "JalalSehmi",
      "LeonaPeck",
      "LeopoldBabcocke",
      "PadraicHaggarty",
      "PercivalPippin",
      "PriyaTreadwell",
      "RohanPrakash",
      "ThomasBrown",
      "TimothyTeasdale"
    ]);
    module2.exports = { TRANSMOG_IDS };
  }
});

// shared/look.ts
var require_look = __commonJS({
  "shared/look.ts"(exports2, module2) {
    "use strict";
    var PRONOUN_LOOK_VERSION = 5;
    var HEX_COLOUR = /^#[0-9a-f]{6}$/i;
    function pronounOf(value) {
      return value === "witch" || value === "wizard" ? value : "";
    }
    function hexColourOf(value) {
      return typeof value === "string" && HEX_COLOUR.test(value) ? value.toLowerCase() : "";
    }
    function withPronoun(look, value) {
      const pronoun = pronounOf(value);
      return pronoun && Number(look.version) >= PRONOUN_LOOK_VERSION ? { ...look, pronoun } : look;
    }
    module2.exports = { PRONOUN_LOOK_VERSION, pronounOf, hexColourOf, withPronoun };
  }
});

// server/characters.ts
var require_characters = __commonJS({
  "server/characters.ts"(exports2, module2) {
    "use strict";
    var transmogsModule = require_transmogs();
    var lookModule = require_look();
    var { TRANSMOG_IDS } = transmogsModule;
    var { pronounOf, withPronoun } = lookModule;
    var MAX_LOOK_BYTES = 6e4;
    var LOOK_KEY = "look";
    var LEGACY_APPEARANCE_KEY = "appearance";
    function appearanceError(value) {
      if (value instanceof Error) return value;
      const message = value && typeof value === "object" && "message" in value ? String(value.message) : String(value);
      return Object.assign(new Error(message), value && typeof value === "object" ? value : {});
    }
    var LOOK_FORMATS = ["arcanemp-look", "hogwartsmp-look"];
    function parseLook(value) {
      let look = value;
      if (typeof look === "string") {
        try {
          look = JSON.parse(look);
        } catch (_) {
          return null;
        }
      }
      if (!look || typeof look !== "object" || Array.isArray(look)) return null;
      const candidate = look;
      if (!LOOK_FORMATS.includes(candidate.format) || !Number.isSafeInteger(candidate.version) || Number(candidate.version) < 1) return null;
      if (candidate.gender !== "male" && candidate.gender !== "female") return null;
      if (!candidate.presets || typeof candidate.presets !== "object" || Array.isArray(candidate.presets)) return null;
      if (!Array.isArray(candidate.gear)) return null;
      return candidate;
    }
    function applyLook(player, look) {
      return new Promise((resolve, reject) => {
        if (typeof player?.setLook !== "function") {
          reject(Object.assign(new Error("native appearance application is unavailable"), { code: "HMP_CHARACTERS_APPEARANCE_UNAVAILABLE" }));
          return;
        }
        let settled = false;
        const done = (error, result) => {
          if (settled) return;
          settled = true;
          if (error) reject(appearanceError(error));
          else if (result) resolve(result);
          else reject(Object.assign(new Error("native appearance application returned no result"), { code: "HMP_CHARACTERS_APPEARANCE_INVALID_RESULT" }));
        };
        try {
          player.setLook(look, done);
        } catch (error) {
          settled = true;
          reject(error);
        }
      });
    }
    function createCharacterFlow2(options) {
      const core2 = options.core;
      const events = options.events || null;
      const logger2 = options.logger || console;
      const config2 = options.config || {};
      const isTransmogAllowed = options.isTransmogAllowed || (() => false);
      if (!core2?.sessions || !core2?.characters || !core2?.metadata) throw new TypeError("hmp-core API is required");
      const worldReady = /* @__PURE__ */ new Set();
      const loadingDone = /* @__PURE__ */ new Set();
      const initialOpened = /* @__PURE__ */ new Set();
      const pendingCreation = /* @__PURE__ */ new Map();
      const legacyBlobWarnings = /* @__PURE__ */ new Set();
      const playerId = (player) => Number(player?.id);
      const connected = (player) => Boolean(core2.sessions.get(player));
      function send(player, event, payload = {}) {
        if (!player || typeof player.emit !== "function") return false;
        player.emit(event, JSON.stringify(payload));
        return true;
      }
      function notifyError(player, error) {
        const message = error instanceof Error ? error.message : String(error);
        send(player, "hmp-characters:error", { message });
        if (logger2 && typeof logger2.warn === "function") logger2.warn(`Character action for #${playerId(player)} failed: ${message}`);
      }
      function clearPending(player) {
        const id = playerId(player);
        const pending = pendingCreation.get(id) || null;
        if (pending?.timer) clearTimeout(pending.timer);
        pendingCreation.delete(id);
        return pending;
      }
      async function storedLook(characterId) {
        const current = parseLook(await core2.metadata.getCharacter(characterId, LOOK_KEY));
        if (current) return current;
        const legacyValue = await core2.metadata.getCharacter(characterId, LEGACY_APPEARANCE_KEY);
        if (legacyValue === void 0 || legacyValue === null || legacyValue === "") return null;
        const legacyLook = parseLook(legacyValue);
        if (!legacyLook) {
          if (!legacyBlobWarnings.has(characterId) && logger2 && typeof logger2.warn === "function") {
            legacyBlobWarnings.add(characterId);
            logger2.warn(`Character ${characterId} has a legacy appearance blob that the JSON-only look API cannot import`);
          }
          return null;
        }
        try {
          await core2.metadata.setCharacter(characterId, LOOK_KEY, legacyLook);
          await core2.metadata.deleteCharacter(characterId, LEGACY_APPEARANCE_KEY);
        } catch (error) {
          if (logger2 && typeof logger2.warn === "function") {
            logger2.warn(`Could not migrate the stored JSON look for character ${characterId}: ${error instanceof Error ? error.message : String(error)}`);
          }
        }
        return legacyLook;
      }
      async function askMaySwitch(player, character) {
        const active = core2.characters.active(player);
        if (!active || active.id === character.id || !events || typeof events.emit !== "function") return;
        const request = { player, from: active, to: character, allow: true, reason: "" };
        try {
          await events.emit("hmp:character:may-switch", request);
        } catch (error) {
          if (logger2 && typeof logger2.error === "function") logger2.error(`Character switch policy failed: ${error instanceof Error ? error.message : String(error)}`);
        }
        if (request.allow === false) {
          const denied = new Error(String(request.reason || "You cannot change character right now."));
          throw Object.assign(denied, { code: "HMP_CHARACTERS_SWITCH_DENIED" });
        }
      }
      async function model(player, mode) {
        const session = core2.sessions.get(player);
        if (!session) throw new Error("Your account session is not ready yet.");
        const characters = await core2.characters.list(player);
        const active = core2.characters.active(player);
        const lastCharacterId = Number(await core2.metadata.getAccount(session.account.id, "hmp-characters:last")) || null;
        const limit = core2.characters.limit();
        return {
          mode,
          title: String(config2.title || "Choose Your Wizard"),
          subtitle: String(config2.subtitle || "Every story begins with a name."),
          characters: characters.map((character) => ({
            id: character.id,
            slot: character.slot,
            name: character.name
          })),
          activeCharacterId: active?.id || null,
          lastCharacterId,
          limit,
          full: characters.length >= limit,
          allowDelete: config2.allowDelete !== false,
          canClose: mode !== "join" && mode !== "create" && Boolean(active) && config2.allowCloseWithActiveCharacter === true
        };
      }
      async function sendLooks(player, characters) {
        for (const character of characters) {
          let look = null;
          let transmog = "";
          try {
            look = await storedLook(character.id);
            transmog = String(await core2.metadata.getCharacter(character.id, "transmog") || "");
          } catch (error) {
            if (logger2 && typeof logger2.warn === "function") {
              logger2.warn(`Could not load portrait data for character ${character.id}: ${error instanceof Error ? error.message : String(error)}`);
            }
          }
          if (!connected(player)) return;
          if (look && Buffer.byteLength(JSON.stringify(look), "utf8") > MAX_LOOK_BYTES) {
            if (logger2 && typeof logger2.warn === "function") {
              logger2.warn(`Character ${character.id} look exceeds the portrait event limit; using the initials fallback`);
            }
            look = null;
            transmog = "";
          }
          send(player, "hmp-characters:look", { characterId: character.id, look, transmog });
        }
      }
      async function open(player, openOptions = {}) {
        let mode = String(openOptions.mode || "wardrobe");
        const characters = await core2.characters.list(player);
        if (!characters.length && openOptions.autoCreate !== false) mode = "create";
        const payload = await model(player, mode);
        send(player, "hmp-characters:open", payload);
        await sendLooks(player, payload.characters);
        return payload;
      }
      function close(player) {
        clearPending(player);
        send(player, "hmp-characters:close");
        return true;
      }
      async function tryInitialOpen(player) {
        const id = playerId(player);
        if (!config2.autoOpenOnJoin || initialOpened.has(id) || !worldReady.has(id) || !loadingDone.has(id) || !connected(player)) return false;
        if (core2.characters.active(player)) {
          initialOpened.add(id);
          return false;
        }
        initialOpened.add(id);
        try {
          await open(player, { mode: "join" });
          return true;
        } catch (error) {
          initialOpened.delete(id);
          throw error;
        }
      }
      async function onWorldReady(player) {
        worldReady.add(playerId(player));
        return tryInitialOpen(player);
      }
      async function onLoadingFinished(player) {
        const id = playerId(player);
        loadingDone.add(id);
        return tryInitialOpen(player);
      }
      async function onSessionReady(session) {
        return tryInitialOpen(session.player);
      }
      async function select(player, characterId) {
        const wanted = Number(characterId);
        const character = (await core2.characters.list(player)).find((entry) => entry.id === wanted);
        if (!character) throw new Error("That character is no longer available.");
        await askMaySwitch(player, character);
        const selected = await core2.characters.select(player, wanted);
        const session = core2.sessions.get(player);
        await core2.metadata.setAccount(session.account.id, "hmp-characters:last", selected.id);
        close(player);
        return selected;
      }
      async function beginCreate(player) {
        const list = await core2.characters.list(player);
        if (list.length >= core2.characters.limit()) throw new Error("All character slots are already in use.");
        clearPending(player);
        pendingCreation.set(playerId(player), { confirming: false });
        send(player, "hmp-characters:create");
        return true;
      }
      function cleanPart(value) {
        return String(value ?? "").normalize("NFKC").replace(/[^\p{L}\p{M}' -]/gu, "").replace(/\s+/g, " ").trim().slice(0, 32);
      }
      function characterName(player, input) {
        const first = cleanPart(input?.first);
        const last = cleanPart(input?.last);
        const creatorName = `${first} ${last}`.trim();
        const fallback = cleanPart(player?.nickname) || "New Student";
        return (creatorName || fallback).slice(0, 80);
      }
      async function confirmCreate(player, input) {
        const id = playerId(player);
        const pending = pendingCreation.get(id);
        if (!pending || pending.confirming) throw new Error("No character creation is pending.");
        pending.confirming = true;
        pending.name = characterName(player, input);
        pending.pronoun = pronounOf(input?.pronoun);
        pending.revision = Math.max(0, Math.trunc(Number(player.appearanceRevision)) || 0);
        pending.timer = setTimeout(() => {
          if (pendingCreation.get(id) !== pending) return;
          pendingCreation.delete(id);
          if (connected(player)) notifyError(player, new Error("Your look did not finish applying, so the character was not saved."));
        }, Number(config2.appearanceTimeoutMs || 6e3));
        return true;
      }
      async function onAppearanceChanged(player, look, revision) {
        const pending = pendingCreation.get(playerId(player));
        const publishedRevision = Math.max(0, Math.trunc(Number(revision)) || 0);
        if (!pending?.confirming || !pending.name || publishedRevision <= Number(pending.revision || 0)) return null;
        const publishedLook = parseLook(look);
        if (!publishedLook) return null;
        clearPending(player);
        try {
          if (!connected(player)) return null;
          const character = await core2.characters.create(player, { name: pending.name });
          await core2.metadata.setCharacter(character.id, LOOK_KEY, withPronoun(publishedLook, pending.pronoun));
          let transmog = "";
          try {
            transmog = String(player.getTransmog?.() || "");
          } catch (_) {
            transmog = "";
          }
          if (transmog) await core2.metadata.setCharacter(character.id, "transmog", transmog);
          await select(player, character.id);
          send(player, "hmp-characters:saved", { character: { id: character.id, slot: character.slot, name: character.name } });
          return character;
        } catch (error) {
          if (connected(player)) await open(player, { mode: core2.characters.active(player) ? "wardrobe" : "join", autoCreate: false });
          throw error;
        }
      }
      async function cancelCreate(player) {
        clearPending(player);
        return open(player, { mode: core2.characters.active(player) ? "wardrobe" : "join", autoCreate: false });
      }
      async function remove(player, characterId) {
        if (config2.allowDelete === false) throw new Error("Character deletion is disabled.");
        const wanted = Number(characterId);
        const active = core2.characters.active(player);
        if (active?.id === wanted) throw new Error("Switch characters before deleting this one.");
        const deleted = await core2.characters.delete(player, wanted);
        if (!deleted) throw new Error("That character is no longer available.");
        const session = core2.sessions.get(player);
        const activeSession = session;
        const last = Number(await core2.metadata.getAccount(activeSession.account.id, "hmp-characters:last"));
        if (last === wanted) await core2.metadata.deleteAccount(activeSession.account.id, "hmp-characters:last");
        return open(player, { mode: active ? "wardrobe" : "join" });
      }
      async function applyAppearance(payload) {
        const player = payload?.session?.player;
        const character = payload?.character;
        if (!player || !character) return false;
        const look = await storedLook(character.id);
        const transmog = await core2.metadata.getCharacter(character.id, "transmog");
        if (look) await applyLook(player, look);
        if (typeof player.setTransmog === "function") player.setTransmog(transmog ? String(transmog) : "");
        return Boolean(look || transmog);
      }
      function activeCharacter(player) {
        const session = core2.sessions.get(player);
        const character = session?.character || core2.characters.active(player);
        if (!session || !character) throw new Error("That player has no active character.");
        return character;
      }
      async function getTransmog(player) {
        const character = activeCharacter(player);
        return String(await core2.metadata.getCharacter(character.id, "transmog") || "");
      }
      function listTransmogs() {
        return TRANSMOG_IDS.filter((characterId) => isTransmogAllowed(characterId));
      }
      async function changeTransmog(player, transmog) {
        const character = activeCharacter(player);
        if (typeof player.setTransmog !== "function") throw new Error("Native player transmog is unavailable.");
        const previous = String(await core2.metadata.getCharacter(character.id, "transmog") || "");
        let livePrevious = previous;
        try {
          livePrevious = String(player.getTransmog?.() || previous);
        } catch (_) {
        }
        player.setTransmog(transmog);
        try {
          if (transmog) await core2.metadata.setCharacter(character.id, "transmog", transmog);
          else await core2.metadata.deleteCharacter(character.id, "transmog");
        } catch (error) {
          try {
            player.setTransmog(livePrevious);
          } catch (_) {
          }
          throw error;
        }
        return previous !== transmog;
      }
      async function setTransmog(player, rawTransmog) {
        const transmog = String(rawTransmog || "").trim();
        if (!transmog) throw new TypeError("transmog character id is required");
        if (!isTransmogAllowed(transmog)) throw new TypeError(`Unknown or disallowed transmog character '${transmog}'`);
        return changeTransmog(player, transmog);
      }
      async function clearTransmog(player) {
        return changeTransmog(player, "");
      }
      function disconnect(player) {
        const id = playerId(player);
        worldReady.delete(id);
        loadingDone.delete(id);
        initialOpened.delete(id);
        clearPending(player);
      }
      return Object.freeze({
        open,
        close,
        select,
        beginCreate,
        confirmCreate,
        onAppearanceChanged,
        cancelCreate,
        remove,
        applyAppearance,
        getTransmog,
        listTransmogs,
        setTransmog,
        clearTransmog,
        onWorldReady,
        onLoadingFinished,
        onSessionReady,
        disconnect,
        notifyError,
        pending: (player) => pendingCreation.has(playerId(player))
      });
    }
    module2.exports = { createCharacterFlow: createCharacterFlow2 };
  }
});

// server/starting-gear.ts
var require_starting_gear = __commonJS({
  "server/starting-gear.ts"(exports2, module2) {
    "use strict";
    function inventoryError(value) {
      if (value instanceof Error) return value;
      const message = value && typeof value === "object" && "message" in value ? String(value.message) : String(value);
      return Object.assign(new Error(message), value && typeof value === "object" ? value : {});
    }
    function patchStartingGear(payload, entries) {
      if (!entries.length) return Promise.resolve(false);
      const inventory2 = payload?.session?.player?.inventory;
      if (!inventory2 || typeof inventory2.patch !== "function" || typeof inventory2.waitForRevision !== "function") {
        return Promise.reject(Object.assign(new Error("native inventory patching is unavailable"), { code: "HMP_CHARACTERS_INVENTORY_UNAVAILABLE" }));
      }
      const operations = entries.map((entry) => ({ ...entry, op: "give" }));
      return new Promise((resolve, reject) => {
        let settled = false;
        const done = (error, result) => {
          if (settled) return;
          settled = true;
          if (error) reject(inventoryError(error));
          else if (result) resolve(result);
          else reject(Object.assign(new Error("native inventory patch returned no result"), { code: "HMP_CHARACTERS_INVENTORY_INVALID_RESULT" }));
        };
        try {
          inventory2.patch(operations, {}, done);
        } catch (error) {
          settled = true;
          reject(error);
        }
      }).then(async (result) => {
        await inventory2.waitForRevision(result.revision);
        return true;
      });
    }
    function createStartingGearGrant2(entries, native) {
      const configured = entries.map((entry) => ({ ...entry }));
      const pending = /* @__PURE__ */ new Set();
      function created(payload) {
        const characterId = Number(payload?.character?.id);
        if (!configured.length || !Number.isSafeInteger(characterId) || characterId <= 0) return false;
        pending.add(characterId);
        return true;
      }
      async function loaded(payload) {
        const characterId = Number(payload?.character?.id);
        if (!pending.has(characterId)) return false;
        await patchStartingGear(payload, configured);
        if (!await native.save(payload.session.player, payload.character)) {
          throw Object.assign(new Error("starting gear inventory snapshot was not saved"), { code: "HMP_CHARACTERS_INVENTORY_SAVE_FAILED" });
        }
        pending.delete(characterId);
        return true;
      }
      function deleted(payload) {
        return pending.delete(Number(payload?.character?.id));
      }
      return Object.freeze({ created, loaded, deleted, pending: (characterId) => pending.has(Number(characterId)) });
    }
    module2.exports = { createStartingGearGrant: createStartingGearGrant2, patchStartingGear };
  }
});

// server/props.ts
var require_props = __commonJS({
  "server/props.ts"(exports2, module2) {
    "use strict";
    var cosmeticsModule2 = require_cosmetics();
    var { assetPath, normalizeMaterials, normalizeOffset } = cosmeticsModule2;
    var MAX_PROPS = 6;
    var MAX_KEY = 32;
    function isObject(value) {
      return Boolean(value) && typeof value === "object" && !Array.isArray(value);
    }
    function propKey(value) {
      if (value === void 0 || value === null) return "";
      if (typeof value !== "string") throw new TypeError("prop key must be a string");
      if (value.length > MAX_KEY) throw new RangeError(`prop key must be at most ${MAX_KEY} characters`);
      if (/[\u0000-\u001f\u007f]/.test(value)) throw new RangeError("prop key must not hold control characters");
      return value;
    }
    function createProps2(options = {}) {
      const keyedOn = options.config?.keyedProps !== false;
      const held = /* @__PURE__ */ new Map();
      const playerId = (player) => Number(player?.id);
      function track(player, key, holding) {
        const id = playerId(player);
        const keys = held.get(id) || /* @__PURE__ */ new Set();
        if (holding) keys.add(key);
        else keys.delete(key);
        if (keys.size) held.set(id, keys);
        else held.delete(id);
      }
      function keyed(player) {
        return keyedOn && typeof player?.equipProp === "function" && typeof player.getProps === "function";
      }
      function list(player) {
        if (typeof player?.getProps !== "function") return [];
        try {
          return player.getProps();
        } catch (_) {
          return [];
        }
      }
      function equip(player, rawPath, rawOptions = {}) {
        if (rawOptions !== void 0 && rawOptions !== null && !isObject(rawOptions)) throw new TypeError("prop options must be an object");
        const raw = rawOptions || {};
        const path = assetPath(rawPath, "prop path");
        const key = propKey(raw.key);
        let socket;
        if (raw.socket !== void 0) {
          socket = typeof raw.socket === "string" ? raw.socket.trim() : "";
          if (!socket || socket.length > 64 || /[\u0000-\u001f\u007f]/.test(socket)) throw new RangeError("prop socket must be 1-64 characters");
        }
        const offset = normalizeOffset(raw.offset);
        const materials = normalizeMaterials(raw.materials);
        if (typeof player?.equipProp !== "function") return false;
        if (key && !keyed(player)) return false;
        if (typeof player.getProps !== "function") {
          const plain = {};
          if (socket) plain.socket = socket;
          if (offset) {
            const { scale, ...rest } = offset;
            plain.offset = typeof scale === "number" ? { ...rest, scale } : rest;
          }
          player.equipProp(path, plain);
          track(player, key, true);
          return true;
        }
        const keys = new Set(list(player).map((prop) => prop.key));
        for (const tracked of held.get(playerId(player)) || []) keys.add(tracked);
        if (!keys.has(key) && keys.size >= MAX_PROPS) return false;
        const options2 = {};
        if (key) options2.key = key;
        if (socket) options2.socket = socket;
        if (offset) options2.offset = offset;
        if (materials) options2.materials = materials;
        player.equipProp(path, options2);
        track(player, key, true);
        return true;
      }
      function clear(player, rawKey) {
        const key = propKey(rawKey);
        if (typeof player?.clearProp !== "function") return false;
        if (key && !keyed(player)) return false;
        if (key) player.clearProp(key);
        else player.clearProp();
        track(player, key, false);
        return true;
      }
      function release(player) {
        const keys = held.get(playerId(player));
        held.delete(playerId(player));
        if (!keys || typeof player?.clearProp !== "function") return;
        for (const key of keys) {
          try {
            if (key) player.clearProp(key);
            else player.clearProp();
          } catch (_) {
          }
        }
      }
      function forget(player) {
        held.delete(playerId(player));
      }
      return Object.freeze({ keyed, equip, clear, list, release, forget });
    }
    module2.exports = { MAX_PROPS, createProps: createProps2, propKey };
  }
});

// server/main.ts
var configModule = require_config();
var charactersModule = require_characters();
var startingGearModule = require_starting_gear();
var cosmeticsModule = require_cosmetics();
var propsModule = require_props();
var { loadConfig } = configModule;
var { createCharacterFlow } = charactersModule;
var { createStartingGearGrant } = startingGearModule;
var { createCosmetics } = cosmeticsModule;
var { createProps } = propsModule;
var Hmp = Imports.get("hmp-lib");
var core = Imports.get("hmp-core");
var inventory = Imports.get("hmp-inventory");
var logger = Hmp.logger.create("hmp-characters");
var config = loadConfig(Hmp);
var flow = createCharacterFlow({ core, events: Events, logger, config, isTransmogAllowed: (characterId) => Character.isAllowed(characterId) });
var cosmetics = createCosmetics({ core, logger, config });
var props = createProps({ config });
var startingGear = createStartingGearGrant(config.startingGear, inventory.native);
var actions = Hmp.rateLimit.create({ limit: 8, windowMs: 2e3 });
var ui = Object.freeze({ open: flow.open, close: flow.close });
Exports.register("ui", ui);
var appearance = Object.freeze({
  getTransmog: flow.getTransmog,
  listTransmogs: flow.listTransmogs,
  setTransmog: flow.setTransmog,
  clearTransmog: flow.clearTransmog,
  getCosmetics: cosmetics.get,
  setCosmetic: cosmetics.set,
  clearCosmetics: cosmetics.clear
});
Exports.register("appearance", appearance);
Exports.register("props", Object.freeze({ keyed: props.keyed, equip: props.equip, clear: props.clear, list: props.list }));
function action(handler) {
  return (player, payload) => {
    if (!actions.allow(player.id)) return flow.notifyError(player, new Error("Please slow down."));
    const data = payload && typeof payload === "object" ? payload : {};
    Promise.resolve(handler(player, data)).catch((error) => flow.notifyError(player, error));
  };
}
Events.on("hmp:session:ready", (session) => {
  const value = session;
  flow.onSessionReady(value).catch((error) => flow.notifyError(value.player, error));
});
Events.on("hmp:character:loading", async (payload) => {
  await flow.applyAppearance(payload);
  await cosmetics.apply(payload);
});
Events.on("hmp:character:unloading", (payload) => {
  const player = payload?.session?.player;
  if (!player) return;
  cosmetics.release(player);
  props.release(player);
});
Events.on("hmp:character:created", (payload) => startingGear.created(payload));
Events.on("hmp:character:loaded", async (payload) => {
  const value = payload;
  try {
    await startingGear.loaded(value);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    logger.error(`Could not grant starting gear to character ${value?.character?.id}: ${message}`);
    flow.notifyError(value?.session?.player, new Error("Your character was saved, but their starting gear could not be granted. Please reconnect or contact a server administrator."));
  }
});
Events.on("hmp:character:deleted", (payload) => startingGear.deleted(payload));
Events.on("playerAppearanceChanged", (player, look, revision) => {
  flow.onAppearanceChanged(player, look, revision).catch((error) => flow.notifyError(player, error));
});
Events.on("worldReady", (player) => flow.onWorldReady(player).catch((error) => flow.notifyError(player, error)));
Events.on("playerDisconnect", (player) => {
  flow.disconnect(player);
  cosmetics.forget(player);
  props.forget(player);
});
Events.on("loadingFinished", (player) => flow.onLoadingFinished(player));
Events.onClient("hmp-characters:select", action((player, payload) => flow.select(player, payload?.characterId)));
Events.onClient("hmp-characters:create", action((player) => flow.beginCreate(player)));
Events.onClient("hmp-characters:confirmed", action((player, payload) => flow.confirmCreate(player, payload)));
Events.onClient("hmp-characters:cancelled", action((player) => flow.cancelCreate(player)));
Events.onClient("hmp-characters:delete", action((player, payload) => flow.remove(player, payload?.characterId)));
Events.onClient("hmp-characters:close", action((player) => {
  if (!core.characters.active(player) || config.allowCloseWithActiveCharacter !== true) throw new Error("Choose a character before entering the world.");
  flow.close(player);
}));
if (config.command) {
  const commands = Hmp.command.createRouter({ logger, prefix: "[characters]" });
  commands.register(config.command, { description: "Open character selection." }, ({ player }) => flow.open(player, { mode: "wardrobe" }));
  Events.on("chatCommand", commands.handle);
}
logger.info("Character selection flow ready");
