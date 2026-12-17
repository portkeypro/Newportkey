"use strict";
var __getOwnPropNames = Object.getOwnPropertyNames;
var __commonJS = (cb, mod) => function __require() {
  return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
};

// shared/normalize.ts
var require_normalize = __commonJS({
  "shared/normalize.ts"(exports2, module2) {
    "use strict";
    var HOUSES2 = Object.freeze(["gryffindor", "hufflepuff", "ravenclaw", "slytherin"]);
    var HOUSE_SET = new Set(HOUSES2);
    var NATIVE = Object.freeze({
      gryffindor: "Gryffindor",
      hufflepuff: "Hufflepuff",
      ravenclaw: "Ravenclaw",
      slytherin: "Slytherin"
    });
    function house(value) {
      const normalized = String(value || "").trim().toLowerCase();
      if (!HOUSE_SET.has(normalized)) throw new TypeError(`house must be one of ${HOUSES2.join(", ")}`);
      return normalized;
    }
    function nativeHouse2(value) {
      return value ? NATIVE[value] : "Unaffiliated";
    }
    function clean(value, label, maximum) {
      const result = String(value || "").trim();
      if (!result || result.length > maximum) throw new TypeError(`${label} must be a non-empty string up to ${maximum} characters`);
      return result;
    }
    function positiveId(value, label) {
      const result = Number(value);
      if (!Number.isSafeInteger(result) || result <= 0) throw new TypeError(`${label} must be a positive integer`);
      return result;
    }
    function limit(value, fallback = 50) {
      const result = Number(value);
      return Number.isSafeInteger(result) ? Math.max(1, Math.min(200, result)) : fallback;
    }
    function signedAmount(value) {
      const result = Number(value);
      if (!Number.isSafeInteger(result) || result === 0) throw new TypeError("house point amount must be a non-zero safe integer");
      return result;
    }
    function metadata(value) {
      if (value === void 0) return {};
      if (!value || typeof value !== "object" || Array.isArray(value)) throw new TypeError("house point metadata must be an object");
      const encoded = JSON.stringify(value);
      if (encoded.length > 16384) throw new TypeError("house point metadata is too large");
      return JSON.parse(encoded);
    }
    module2.exports = { HOUSES: HOUSES2, house, nativeHouse: nativeHouse2, clean, positiveId, limit, signedAmount, metadata };
  }
});

// server/config.ts
var require_config = __commonJS({
  "server/config.ts"(exports2, module2) {
    "use strict";
    var normalizeModule2 = require_normalize();
    var { HOUSES: HOUSES2 } = normalizeModule2;
    var BANNERS = /* @__PURE__ */ new Set(["game", "none", "leader", ...HOUSES2]);
    function clean(value, label, maximum = 64) {
      const result = String(value || "").trim();
      if (!result || result.length > maximum) throw new TypeError(`${label} must be a non-empty string up to ${maximum} characters`);
      return result;
    }
    function groups(value, label) {
      if (!Array.isArray(value)) throw new TypeError(`hmp-houses ${label} must be an array`);
      return value.map((entry, index) => ({
        key: clean(entry?.key, `${label} ${index} key`).toLowerCase(),
        minimumGrade: Number.isSafeInteger(Number(entry?.minimumGrade)) ? Number(entry.minimumGrade) : 0
      }));
    }
    function loadConfig2(Hmp2, options = {}) {
      const env = options.env || process.env;
      const defaults = {
        enableCommands: true,
        houseCommand: "house",
        pointsCommand: "points",
        adminGroups: [{ key: "admin", minimumGrade: 1 }],
        groupPrefix: "house:",
        allowNegativePoints: true,
        commonRoomGroups: [],
        greatHallBanners: "game",
        hourglasses: false
      };
      const loaded = Hmp2.config.load(env.HMP_HOUSES_CONFIG || "data/hmp-houses.json", {
        cwd: options.cwd || process.cwd(),
        defaults
      });
      const groupPrefix = clean(loaded.groupPrefix || "house:", "hmp-houses groupPrefix", 48).toLowerCase();
      const greatHallBanners = String(loaded.greatHallBanners ?? "game").trim().toLowerCase();
      if (!BANNERS.has(greatHallBanners)) throw new TypeError(`hmp-houses greatHallBanners must be game, none, leader, or one of ${HOUSES2.join(", ")}`);
      return {
        enableCommands: env.HMP_HOUSES_COMMANDS === void 0 ? loaded.enableCommands !== false : Hmp2.config.env.boolean(env.HMP_HOUSES_COMMANDS, true),
        houseCommand: clean(env.HMP_HOUSES_HOUSE_COMMAND || loaded.houseCommand || "house", "house command").toLowerCase(),
        pointsCommand: clean(env.HMP_HOUSES_POINTS_COMMAND || loaded.pointsCommand || "points", "points command").toLowerCase(),
        adminGroups: groups(loaded.adminGroups, "adminGroups"),
        groupPrefix,
        allowNegativePoints: env.HMP_HOUSES_ALLOW_NEGATIVE === void 0 ? loaded.allowNegativePoints !== false : Hmp2.config.env.boolean(env.HMP_HOUSES_ALLOW_NEGATIVE, true),
        commonRoomGroups: groups(loaded.commonRoomGroups, "commonRoomGroups"),
        greatHallBanners,
        hourglasses: env.HMP_HOUSES_HOURGLASSES === void 0 ? loaded.hourglasses === true : Hmp2.config.env.boolean(env.HMP_HOUSES_HOURGLASSES, false)
      };
    }
    module2.exports = { loadConfig: loadConfig2 };
  }
});

// server/repository.ts
var require_repository = __commonJS({
  "server/repository.ts"(exports2, module2) {
    "use strict";
    var normalizeModule2 = require_normalize();
    var { house: normalizeHouse2 } = normalizeModule2;
    var MEMBERSHIP_SELECT = `SELECT membership.*, character_row.name AS character_name
    FROM hmp_house_memberships membership
    JOIN hmp_characters character_row ON character_row.id = membership.character_id`;
    function safeInteger(value, label) {
      const result = Number(value);
      if (!Number.isSafeInteger(result)) throw new Error(`${label} exceeds the JavaScript safe integer range`);
      return result;
    }
    function parseMetadata(raw) {
      if (!raw) return {};
      try {
        const value = JSON.parse(raw);
        return value && typeof value === "object" && !Array.isArray(value) ? value : {};
      } catch {
        return {};
      }
    }
    function mapMembership(row) {
      return {
        characterId: safeInteger(row.character_id, "house character id"),
        characterName: row.character_name,
        house: normalizeHouse2(row.house_id),
        assignedByCharacterId: row.assigned_by_character_id === null ? null : safeInteger(row.assigned_by_character_id, "house actor id"),
        resource: row.source_resource,
        reason: row.reason_text || "",
        createdAt: row.created_at,
        updatedAt: row.updated_at
      };
    }
    function mapMembershipAudit(row) {
      return {
        id: safeInteger(row.id, "house membership audit id"),
        characterId: safeInteger(row.character_id, "house membership audit character id"),
        fromHouse: row.from_house_id ? normalizeHouse2(row.from_house_id) : null,
        toHouse: row.to_house_id ? normalizeHouse2(row.to_house_id) : null,
        actorCharacterId: row.actor_character_id === null ? null : safeInteger(row.actor_character_id, "house membership audit actor id"),
        resource: row.source_resource,
        reason: row.reason_text || "",
        createdAt: row.created_at
      };
    }
    function mapStanding(row) {
      return { house: normalizeHouse2(row.house_id), points: safeInteger(row.points, "house points"), updatedAt: row.updated_at };
    }
    function mapPoint(row) {
      return {
        id: safeInteger(row.id, "house point transaction id"),
        reference: row.reference_id,
        house: normalizeHouse2(row.house_id),
        amount: safeInteger(row.amount, "house point amount"),
        balanceAfter: row.balance_after === null ? null : safeInteger(row.balance_after, "house point balance"),
        actorCharacterId: row.actor_character_id === null ? null : safeInteger(row.actor_character_id, "house point actor id"),
        resource: row.source_resource,
        reason: row.reason_text || "",
        metadata: parseMetadata(row.metadata_json),
        status: row.status,
        error: row.error_text || "",
        createdAt: row.created_at,
        completedAt: row.completed_at
      };
    }
    function createRepository2(database2) {
      if (!database2 || typeof database2.transaction !== "function") throw new TypeError("database API is required");
      async function membershipWith(tx, characterId, lock = false) {
        const row = await tx.single(`${MEMBERSHIP_SELECT} WHERE membership.character_id = ?${lock ? " FOR UPDATE" : ""}`, [characterId]);
        return row ? mapMembership(row) : null;
      }
      async function membership(characterId) {
        return membershipWith(database2, characterId);
      }
      async function insertMembershipAudit(tx, characterId, fromHouse, toHouse, actorCharacterId, resource, reason) {
        await tx.insert(
          `INSERT INTO hmp_house_membership_audit
                (character_id, from_house_id, to_house_id, actor_character_id, source_resource, reason_text)
             VALUES (?, ?, ?, ?, ?, ?)`,
          [characterId, fromHouse, toHouse, actorCharacterId, resource, reason]
        );
      }
      async function setMembership(mutation) {
        return database2.transaction(async (tx) => {
          const existing = await membershipWith(tx, mutation.characterId, true);
          if (existing?.house === mutation.house) return { membership: existing, previousHouse: existing.house };
          await tx.update(
            `INSERT INTO hmp_house_memberships
                    (character_id, house_id, assigned_by_character_id, source_resource, reason_text)
                 VALUES (?, ?, ?, ?, ?)
                 ON DUPLICATE KEY UPDATE house_id = VALUES(house_id), assigned_by_character_id = VALUES(assigned_by_character_id), source_resource = VALUES(source_resource), reason_text = VALUES(reason_text)`,
            [mutation.characterId, mutation.house, mutation.actorCharacterId, mutation.resource, mutation.reason]
          );
          await insertMembershipAudit(tx, mutation.characterId, existing?.house || null, mutation.house, mutation.actorCharacterId, mutation.resource, mutation.reason);
          const result = await membershipWith(tx, mutation.characterId, true);
          if (!result) throw new Error("house membership could not be written");
          return { membership: result, previousHouse: existing?.house || null };
        });
      }
      async function clearMembership(characterId, actorCharacterId, resource, reason) {
        return database2.transaction(async (tx) => {
          const existing = await membershipWith(tx, characterId, true);
          if (!existing) return null;
          await tx.update("DELETE FROM hmp_house_memberships WHERE character_id = ?", [characterId]);
          await insertMembershipAudit(tx, characterId, existing.house, null, actorCharacterId, resource, reason);
          return existing.house;
        });
      }
      async function members(house, limit) {
        const rows = await database2.query(`${MEMBERSHIP_SELECT} WHERE membership.house_id = ? ORDER BY character_row.name, membership.character_id LIMIT ${limit}`, [house]);
        return rows.map(mapMembership);
      }
      async function membershipHistory(characterId, limit) {
        const rows = await database2.query("SELECT * FROM hmp_house_membership_audit WHERE character_id = ? ORDER BY id DESC LIMIT " + limit, [characterId]);
        return rows.map(mapMembershipAudit);
      }
      async function standing(house, tx = database2, lock = false) {
        const row = await tx.single(`SELECT * FROM hmp_house_standings WHERE house_id = ?${lock ? " FOR UPDATE" : ""}`, [house]);
        if (!row) throw new Error(`house standing '${house}' was not initialized`);
        return mapStanding(row);
      }
      async function standings() {
        const rows = await database2.query("SELECT * FROM hmp_house_standings ORDER BY house_id");
        return rows.map(mapStanding);
      }
      async function pointTransaction(reference, tx = database2, lock = false) {
        const row = await tx.single(`SELECT * FROM hmp_house_point_transactions WHERE reference_id = ?${lock ? " FOR UPDATE" : ""}`, [reference]);
        return row ? mapPoint(row) : null;
      }
      async function beginPoint(draft) {
        const created = await database2.update(
          `INSERT IGNORE INTO hmp_house_point_transactions
                (reference_id, house_id, amount, actor_character_id, source_resource, reason_text, metadata_json)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [draft.reference, draft.house, draft.amount, draft.actorCharacterId, draft.resource, draft.reason, JSON.stringify(draft.metadata)]
        ) > 0;
        const transaction = await pointTransaction(draft.reference);
        if (!transaction) throw new Error(`house point transaction '${draft.reference}' was not found`);
        return { created, transaction };
      }
      async function applyPoint(reference, allowNegative) {
        return database2.transaction(async (tx) => {
          const transaction = await pointTransaction(reference, tx, true);
          if (!transaction) throw new Error(`house point transaction '${reference}' was not found`);
          if (transaction.status === "completed") return { applied: false, transaction };
          if (transaction.status === "failed") throw new Error(`house point transaction '${reference}' failed: ${transaction.error}`);
          const current = await standing(transaction.house, tx, true);
          const next = current.points + transaction.amount;
          if (!Number.isSafeInteger(next)) throw new Error("house point balance would exceed the JavaScript safe integer range");
          if (!allowNegative && next < 0) throw new Error(`${transaction.house} cannot have a negative House Cup balance`);
          await tx.update("UPDATE hmp_house_standings SET points = ? WHERE house_id = ?", [next, transaction.house]);
          await tx.update("UPDATE hmp_house_point_transactions SET status = 'completed', balance_after = ?, completed_at = CURRENT_TIMESTAMP WHERE reference_id = ?", [next, reference]);
          return { applied: true, transaction: await pointTransaction(reference, tx, true) };
        });
      }
      async function failPoint(reference, error) {
        await database2.update(
          "UPDATE hmp_house_point_transactions SET status = 'failed', error_text = ?, completed_at = CURRENT_TIMESTAMP WHERE reference_id = ? AND status = 'pending'",
          [String(error || "unknown error").slice(0, 191), reference]
        );
        const transaction = await pointTransaction(reference);
        if (!transaction) throw new Error(`house point transaction '${reference}' was not found`);
        return transaction;
      }
      function pointWhere(clauses, values, house, filter) {
        if (house) {
          clauses.push("house_id = ?");
          values.push(house);
        }
        if (filter.resource) {
          clauses.push("source_resource = ?");
          values.push(filter.resource);
        }
        if (filter.ageSeconds !== void 0) {
          clauses.push("created_at >= CURRENT_TIMESTAMP - INTERVAL ? SECOND");
          values.push(filter.ageSeconds);
        }
        return clauses.length ? ` WHERE ${clauses.join(" AND ")}` : "";
      }
      async function pointHistory(house, limit, filter = {}) {
        const values = [];
        const rows = await database2.query(`SELECT * FROM hmp_house_point_transactions${pointWhere([], values, house, filter)} ORDER BY id DESC LIMIT ${limit}`, values);
        return rows.map(mapPoint);
      }
      async function pointTotal(house, filter = {}) {
        const values = [];
        const total = await database2.scalar(`SELECT COALESCE(SUM(amount), 0) FROM hmp_house_point_transactions${pointWhere(["status <> 'failed'"], values, house, filter)}`, values);
        return safeInteger(total ?? 0, "house point total");
      }
      async function pendingPoints(limit) {
        const rows = await database2.query(`SELECT * FROM hmp_house_point_transactions WHERE status = 'pending' ORDER BY id LIMIT ${limit}`);
        return rows.map(mapPoint);
      }
      return Object.freeze({
        migrate: (migrations2) => database2.migrate("hmp-houses", migrations2),
        membership,
        setMembership,
        clearMembership,
        members,
        membershipHistory,
        standing,
        standings,
        pointTransaction,
        beginPoint,
        applyPoint,
        failPoint,
        pointHistory,
        pointTotal,
        pendingPoints
      });
    }
    module2.exports = { createRepository: createRepository2, mapMembership, mapMembershipAudit, mapStanding, mapPoint };
  }
});

// server/schema.ts
var require_schema = __commonJS({
  "server/schema.ts"(exports2, module2) {
    "use strict";
    var migrations2 = [
      {
        version: 1,
        name: "create house membership and house cup ledgers",
        statements: [
          `CREATE TABLE IF NOT EXISTS hmp_house_memberships (
                character_id BIGINT UNSIGNED NOT NULL,
                house_id VARCHAR(16) NOT NULL,
                assigned_by_character_id BIGINT UNSIGNED NULL,
                source_resource VARCHAR(64) NOT NULL,
                reason_text VARCHAR(191) NOT NULL DEFAULT '',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (character_id),
                KEY idx_hmp_house_memberships_house (house_id, character_id),
                CONSTRAINT fk_hmp_house_membership_character FOREIGN KEY (character_id) REFERENCES hmp_characters (id) ON DELETE CASCADE,
                CONSTRAINT fk_hmp_house_membership_actor FOREIGN KEY (assigned_by_character_id) REFERENCES hmp_characters (id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS hmp_house_membership_audit (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                character_id BIGINT UNSIGNED NOT NULL,
                from_house_id VARCHAR(16) NULL,
                to_house_id VARCHAR(16) NULL,
                actor_character_id BIGINT UNSIGNED NULL,
                source_resource VARCHAR(64) NOT NULL,
                reason_text VARCHAR(191) NOT NULL DEFAULT '',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                PRIMARY KEY (id),
                KEY idx_hmp_house_membership_audit_character (character_id, id),
                CONSTRAINT fk_hmp_house_membership_audit_character FOREIGN KEY (character_id) REFERENCES hmp_characters (id) ON DELETE CASCADE,
                CONSTRAINT fk_hmp_house_membership_audit_actor FOREIGN KEY (actor_character_id) REFERENCES hmp_characters (id) ON DELETE SET NULL
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `CREATE TABLE IF NOT EXISTS hmp_house_standings (
                house_id VARCHAR(16) NOT NULL,
                points BIGINT NOT NULL DEFAULT 0,
                updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
                PRIMARY KEY (house_id)
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,
          `INSERT IGNORE INTO hmp_house_standings (house_id, points) VALUES
                ('gryffindor', 0), ('hufflepuff', 0), ('ravenclaw', 0), ('slytherin', 0)`,
          `CREATE TABLE IF NOT EXISTS hmp_house_point_transactions (
                id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
                reference_id VARCHAR(96) NOT NULL,
                house_id VARCHAR(16) NOT NULL,
                amount BIGINT NOT NULL,
                balance_after BIGINT NULL,
                actor_character_id BIGINT UNSIGNED NULL,
                source_resource VARCHAR(64) NOT NULL,
                reason_text VARCHAR(191) NOT NULL DEFAULT '',
                metadata_json LONGTEXT NULL,
                status VARCHAR(16) NOT NULL DEFAULT 'pending',
                error_text VARCHAR(191) NOT NULL DEFAULT '',
                created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP NULL DEFAULT NULL,
                PRIMARY KEY (id),
                UNIQUE KEY uq_hmp_house_points_reference (reference_id),
                KEY idx_hmp_house_points_house (house_id, id),
                KEY idx_hmp_house_points_status (status, id),
                CONSTRAINT fk_hmp_house_points_actor FOREIGN KEY (actor_character_id) REFERENCES hmp_characters (id) ON DELETE SET NULL,
                CONSTRAINT fk_hmp_house_points_standing FOREIGN KEY (house_id) REFERENCES hmp_house_standings (house_id) ON DELETE RESTRICT
            ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
        ]
      }
    ];
    module2.exports = { migrations: migrations2 };
  }
});

// server/service.ts
var require_service = __commonJS({
  "server/service.ts"(exports2, module2) {
    "use strict";
    var normalizeModule2 = require_normalize();
    var { HOUSES: HOUSES2, house: normalizeHouse2, nativeHouse: nativeHouse2, clean, positiveId, limit, signedAmount, metadata } = normalizeModule2;
    var COMMON_ROOMS_KEY = "hmp-houses:commonRooms";
    var BARRED_ROOMS_KEY = "hmp-houses:commonRoomsBarred";
    var HOURGLASS_LIMIT = 1e6;
    function messageOf2(error) {
      return error instanceof Error ? error.message : String(error);
    }
    function leader(standings) {
      const top = Math.max(...standings.map((row) => row.points));
      const leaders = standings.filter((row) => row.points === top);
      return leaders.length === 1 ? leaders[0].house : null;
    }
    function grantedRooms(value) {
      return Array.isArray(value) ? HOUSES2.filter((entry) => value.includes(entry)) : [];
    }
    function createHousesService2(dependencies) {
      const { repository: repository2, core: core2, events, logger: logger2, config: config2, migrations: migrations2 } = dependencies;
      function emit(eventName, payload) {
        void Promise.resolve(events.emit(eventName, payload)).catch((error) => {
          logger2.warn(`[hmp-houses] a ${eventName} listener failed: ${messageOf2(error)}`);
        });
      }
      const now = dependencies.now || Date.now;
      const startedAt = now();
      const syncedPlayers = /* @__PURE__ */ new Set();
      const commonRoomPlayers = /* @__PURE__ */ new Map();
      const barredPlayers = /* @__PURE__ */ new Map();
      let state = "starting";
      let lastError = "";
      let pendingTransactions = 0;
      let startPromise = null;
      let warnedCommonRooms = false;
      let warnedBarred = false;
      let warnedBanners = false;
      let hungBanners = null;
      let bannerQueue = Promise.resolve();
      let hourglassQueue = Promise.resolve();
      const roomChanges = /* @__PURE__ */ new Map();
      function start() {
        if (state === "stopped") return Promise.reject(new Error("hmp-houses is stopped"));
        if (startPromise) return startPromise;
        state = "starting";
        startPromise = repository2.migrate(migrations2).then(async () => {
          pendingTransactions = (await repository2.pendingPoints(200)).length;
          state = "ready";
          lastError = "";
          await queueBanners();
          await queueHourglasses();
        }).catch((error) => {
          state = "degraded";
          lastError = messageOf2(error).slice(0, 191);
          startPromise = null;
          throw error;
        });
        return startPromise;
      }
      function playerId(player) {
        const id = Number(player?.id);
        if (!Number.isSafeInteger(id) || id < 0) throw new TypeError("a connected player is required");
        return id;
      }
      function activeCharacter(player) {
        playerId(player);
        const character = core2.characters.active(player);
        if (!character) throw new Error("Select a character before using houses");
        return character;
      }
      function characterId(target) {
        return typeof target === "number" ? positiveId(target, "character id") : activeCharacter(target).id;
      }
      function actorCharacterId(actor) {
        if (actor === void 0 || actor === null) return null;
        return characterId(actor);
      }
      function onlinePlayer(characterId2) {
        return core2.sessions.all().find((session) => session.character?.id === characterId2)?.player || null;
      }
      function optionalText(value, maximum) {
        return String(value || "").trim().slice(0, maximum);
      }
      function resource(value) {
        return clean(value, "source resource", 64);
      }
      async function project(characterId2, house) {
        const groups = await core2.groups.listCharacter(characterId2);
        const ownedKeys = new Set(HOUSES2.map((entry) => `${config2.groupPrefix}${entry}`));
        for (const group of groups) if (ownedKeys.has(group.key.toLowerCase()) && group.key.toLowerCase() !== (house ? `${config2.groupPrefix}${house}` : "")) await core2.groups.removeCharacter(characterId2, group.key);
        if (house) await core2.groups.setCharacter(characterId2, `${config2.groupPrefix}${house}`, 0, { source: "hmp-houses", house });
      }
      function applyNative(player, house) {
        player.house = nativeHouse2(house);
        syncedPlayers.add(playerId(player));
      }
      async function sync(player) {
        await start();
        const character = activeCharacter(player);
        const membership = await repository2.membership(character.id);
        await project(character.id, membership?.house || null);
        applyNative(player, membership?.house || null);
        return membership;
      }
      async function getMembership(target) {
        await start();
        return repository2.membership(characterId(target));
      }
      async function setMembership(target, rawHouse, options) {
        await start();
        if (!options) throw new TypeError("house mutation options are required");
        const targetCharacterId = characterId(target);
        const house = normalizeHouse2(rawHouse);
        const result = await repository2.setMembership({
          characterId: targetCharacterId,
          house,
          actorCharacterId: actorCharacterId(options.actor),
          resource: resource(options.resource),
          reason: optionalText(options.reason, 191)
        });
        await project(targetCharacterId, house);
        const player = typeof target === "number" ? onlinePlayer(targetCharacterId) : target;
        if (player) applyNative(player, house);
        if (result.previousHouse !== house) emit("hmp:houses:changed", { player, character: player ? core2.characters.active(player) : null, membership: result.membership, previousHouse: result.previousHouse });
        return result.membership;
      }
      async function clearMembership(target, options) {
        await start();
        if (!options) throw new TypeError("house mutation options are required");
        const targetCharacterId = characterId(target);
        const previousHouse = await repository2.clearMembership(targetCharacterId, actorCharacterId(options.actor), resource(options.resource), optionalText(options.reason, 191));
        await project(targetCharacterId, null);
        const player = typeof target === "number" ? onlinePlayer(targetCharacterId) : target;
        if (player) applyNative(player, null);
        if (previousHouse) emit("hmp:houses:changed", { player, character: player ? core2.characters.active(player) : null, membership: null, previousHouse });
        return previousHouse !== null;
      }
      function pointReference(value) {
        const reference = clean(value, "house point reference", 96);
        if (!/^[A-Za-z0-9_.:-]+$/.test(reference)) throw new TypeError("house point reference may contain only letters, numbers, dot, underscore, colon, and dash");
        return reference;
      }
      function pointDraft(rawHouse, rawAmount, options) {
        if (!options) throw new TypeError("house point options are required");
        return {
          reference: pointReference(options.reference),
          house: normalizeHouse2(rawHouse),
          amount: signedAmount(rawAmount),
          actorCharacterId: actorCharacterId(options.actor),
          resource: resource(options.resource),
          reason: optionalText(options.reason, 191),
          metadata: metadata(options.metadata)
        };
      }
      function pointFilter(filter) {
        if (filter === void 0 || filter === null) return {};
        if (typeof filter !== "object") throw new TypeError("house point filter must be an object");
        const result = {};
        if (filter.resource !== void 0) result.resource = resource(filter.resource);
        if (filter.since !== void 0) {
          const since = new Date(filter.since).getTime();
          if (!Number.isFinite(since)) throw new TypeError("house point filter since must be a date");
          result.ageSeconds = Math.max(0, Math.ceil((now() - since) / 1e3));
        }
        return result;
      }
      function assertReplay(transaction, draft) {
        if (transaction.house !== draft.house || transaction.amount !== draft.amount || transaction.actorCharacterId !== draft.actorCharacterId || transaction.resource !== draft.resource) {
          throw Object.assign(new Error(`House point reference '${draft.reference}' was reused for a different operation`), { code: "HMP_HOUSES_REFERENCE" });
        }
      }
      async function adjust(rawHouse, rawAmount, options) {
        await start();
        const draft = pointDraft(rawHouse, rawAmount, options);
        const begun = await repository2.beginPoint(draft);
        assertReplay(begun.transaction, draft);
        if (begun.transaction.status === "failed") throw new Error(`House point transaction '${draft.reference}' failed: ${begun.transaction.error}`);
        let applied = false;
        let transaction = begun.transaction;
        try {
          if (begun.transaction.status !== "completed") ({ applied, transaction } = await repository2.applyPoint(draft.reference, config2.allowNegativePoints));
        } catch (error) {
          if (begun.transaction.status === "pending") await repository2.failPoint(draft.reference, messageOf2(error));
          pendingTransactions = (await repository2.pendingPoints(200)).length;
          throw error;
        }
        pendingTransactions = (await repository2.pendingPoints(200)).length;
        if (applied) {
          emit("hmp:houses:points", { transaction, standing: await repository2.standing(transaction.house) });
          await followLeader();
          await queueHourglasses();
        }
        return transaction;
      }
      async function recover(rawReference) {
        await start();
        const reference = pointReference(rawReference);
        const existing = await repository2.pointTransaction(reference);
        if (!existing) throw new Error(`House point transaction '${reference}' does not exist`);
        if (existing.status === "failed") throw new Error(`House point transaction '${reference}' failed: ${existing.error}`);
        const { applied, transaction } = existing.status === "completed" ? { applied: false, transaction: existing } : await repository2.applyPoint(reference, config2.allowNegativePoints);
        pendingTransactions = (await repository2.pendingPoints(200)).length;
        if (applied) {
          emit("hmp:houses:points", { transaction, standing: await repository2.standing(transaction.house), recovered: true });
          await followLeader();
          await queueHourglasses();
        }
        return transaction;
      }
      function queueBanners() {
        bannerQueue = bannerQueue.then(hangBanners).catch((error) => {
          logger2.warn(`[hmp-houses] could not hang the Great Hall banners: ${messageOf2(error)}`);
        });
        return bannerQueue;
      }
      function followLeader() {
        return config2.greatHallBanners === "leader" ? queueBanners() : Promise.resolve();
      }
      async function hangBanners() {
        if (config2.greatHallBanners === "game") return;
        const world = dependencies.world;
        if (typeof world?.setGreatHallBanners !== "function") {
          if (!warnedBanners) {
            warnedBanners = true;
            logger2.warn("[hmp-houses] greatHallBanners needs a HogwartsMP host with World.setGreatHallBanners; the Great Hall keeps the game's banners");
          }
          return;
        }
        const banners = config2.greatHallBanners === "leader" ? leader(await repository2.standings()) : config2.greatHallBanners;
        if (!banners || banners === hungBanners || state === "stopped") return;
        if (world.setGreatHallBanners(banners === "none" ? "none" : nativeHouse2(banners))) hungBanners = banners;
      }
      function queueHourglasses() {
        if (!config2.hourglasses || typeof dependencies.housePoints?.setAll !== "function") return Promise.resolve();
        hourglassQueue = hourglassQueue.then(fillHourglasses).catch((error) => {
          logger2.warn(`[hmp-houses] could not fill the Reception Hall hourglasses: ${messageOf2(error)}`);
        });
        return hourglassQueue;
      }
      async function fillHourglasses() {
        const standings = await repository2.standings();
        if (state === "stopped") return;
        dependencies.housePoints?.setAll?.(Object.fromEntries(standings.map((row) => [nativeHouse2(row.house), Math.max(-HOURGLASS_LIMIT, Math.min(HOURGLASS_LIMIT, row.points))])));
      }
      function releaseBanners() {
        if (hungBanners === null) return;
        hungBanners = null;
        try {
          dependencies.world?.setGreatHallBanners?.("game");
        } catch (error) {
          logger2.warn(`[hmp-houses] could not release the Great Hall banners: ${messageOf2(error)}`);
        }
      }
      async function listCommonRooms(target) {
        await start();
        return grantedRooms(await core2.metadata.getCharacter(characterId(target), COMMON_ROOMS_KEY));
      }
      function inCommonRoomGroups(groups) {
        const grades = new Map(groups.map((group) => [group.key.toLowerCase(), Number(group.grade) || 0]));
        return config2.commonRoomGroups.some((required) => (grades.get(required.key) ?? Number.NEGATIVE_INFINITY) >= required.minimumGrade);
      }
      async function syncCommonRooms(player) {
        await start();
        const character = activeCharacter(player);
        const granted = grantedRooms(await core2.metadata.getCharacter(character.id, COMMON_ROOMS_KEY));
        const access = config2.commonRoomGroups.length && granted.length < HOUSES2.length && inCommonRoomGroups(await core2.groups.effective(player)) ? [...HOUSES2] : granted;
        if (!Array.isArray(player.commonRooms)) {
          if (access.length && !warnedCommonRooms) {
            warnedCommonRooms = true;
            logger2.warn("[hmp-houses] common-room access needs a HogwartsMP host with player.commonRooms; players enter only their own house's");
          }
          return null;
        }
        player.commonRooms = access.map((house) => nativeHouse2(house));
        if (access.length) commonRoomPlayers.set(playerId(player), player);
        else commonRoomPlayers.delete(playerId(player));
        await syncBarredRooms(player);
        return access;
      }
      async function listBarredRooms(target) {
        await start();
        return grantedRooms(await core2.metadata.getCharacter(characterId(target), BARRED_ROOMS_KEY));
      }
      async function syncBarredRooms(player) {
        const barred = grantedRooms(await core2.metadata.getCharacter(activeCharacter(player).id, BARRED_ROOMS_KEY));
        if (!Array.isArray(player.commonRoomsBarred)) {
          if (barred.length && !warnedBarred) {
            warnedBarred = true;
            logger2.warn("[hmp-houses] barring a common room needs a HogwartsMP host with player.commonRoomsBarred; every entrance opens as the game decides");
          }
          return null;
        }
        player.commonRoomsBarred = barred.map((house) => nativeHouse2(house));
        if (barred.length) barredPlayers.set(playerId(player), player);
        else barredPlayers.delete(playerId(player));
        return barred;
      }
      function changeRooms(target, change) {
        const id = characterId(target);
        const result = (roomChanges.get(id) || Promise.resolve()).then(() => change(id));
        const settled = result.then(() => void 0, () => void 0);
        roomChanges.set(id, settled);
        void settled.then(() => {
          if (roomChanges.get(id) === settled) roomChanges.delete(id);
        });
        return result;
      }
      async function writeBarredRooms(target, rooms) {
        const id = characterId(target);
        await core2.metadata.setCharacter(id, BARRED_ROOMS_KEY, rooms);
        const player = typeof target === "number" ? onlinePlayer(id) : target;
        if (player) await syncBarredRooms(player);
      }
      async function barCommonRoom(target, rawHouse) {
        const house = normalizeHouse2(rawHouse);
        return changeRooms(target, async (id) => {
          const rooms = await listBarredRooms(id);
          if (rooms.includes(house)) return false;
          await writeBarredRooms(id, HOUSES2.filter((entry) => entry === house || rooms.includes(entry)));
          return true;
        });
      }
      async function unbarCommonRoom(target, rawHouse) {
        const house = normalizeHouse2(rawHouse);
        return changeRooms(target, async (id) => {
          const rooms = await listBarredRooms(id);
          if (!rooms.includes(house)) return false;
          await writeBarredRooms(id, rooms.filter((entry) => entry !== house));
          return true;
        });
      }
      async function writeCommonRooms(target, rooms) {
        const id = characterId(target);
        await core2.metadata.setCharacter(id, COMMON_ROOMS_KEY, rooms);
        const player = typeof target === "number" ? onlinePlayer(id) : target;
        if (player) await syncCommonRooms(player);
      }
      async function grantCommonRoom(target, rawHouse) {
        const house = normalizeHouse2(rawHouse);
        return changeRooms(target, async (id) => {
          const rooms = await listCommonRooms(id);
          if (rooms.includes(house)) return false;
          await writeCommonRooms(id, HOUSES2.filter((entry) => entry === house || rooms.includes(entry)));
          return true;
        });
      }
      async function revokeCommonRoom(target, rawHouse) {
        const house = normalizeHouse2(rawHouse);
        return changeRooms(target, async (id) => {
          const rooms = await listCommonRooms(id);
          if (!rooms.includes(house)) return false;
          await writeCommonRooms(id, rooms.filter((entry) => entry !== house));
          return true;
        });
      }
      async function clearCommonRooms(target) {
        return changeRooms(target, async (id) => {
          const rooms = await listCommonRooms(id);
          if (rooms.length) await writeCommonRooms(id, []);
          return rooms.length;
        });
      }
      async function groupsChanged(change) {
        if (!config2.commonRoomGroups.length || state === "stopped") return;
        const value = change && typeof change === "object" ? change : {};
        const key = String(value.group?.key ?? value.key ?? "").toLowerCase();
        if (key && !config2.commonRoomGroups.some((group) => group.key === key)) return;
        await Promise.all(core2.sessions.all().filter((session) => session.character && session.player).map(async (session) => {
          try {
            await syncCommonRooms(session.player);
          } catch (error) {
            logger2.warn(`[hmp-houses] could not refresh common rooms for #${session.player.id}: ${messageOf2(error)}`);
          }
        }));
      }
      async function resume() {
        await start();
        await Promise.all(core2.sessions.all().filter((session) => session.character && session.player).map(async (session) => {
          try {
            await syncCommonRooms(session.player);
          } catch (error) {
            logger2.warn(`[hmp-houses] could not reapply common rooms for #${session.player.id}: ${messageOf2(error)}`);
          }
        }));
      }
      async function characterLoaded(player) {
        try {
          await sync(player);
        } catch (error) {
          logger2.warn(`[hmp-houses] could not synchronize #${player.id}: ${messageOf2(error)}`);
        }
        try {
          await syncCommonRooms(player);
        } catch (error) {
          logger2.warn(`[hmp-houses] could not apply common rooms for #${player.id}: ${messageOf2(error)}`);
        }
      }
      function disconnect(player) {
        syncedPlayers.delete(Number(player.id));
        commonRoomPlayers.delete(Number(player.id));
        barredPlayers.delete(Number(player.id));
        return true;
      }
      async function stop() {
        state = "stopped";
        syncedPlayers.clear();
        for (const player of commonRoomPlayers.values()) {
          try {
            player.commonRooms = [];
          } catch (error) {
            logger2.warn(`[hmp-houses] could not take common rooms back from #${player.id}: ${messageOf2(error)}`);
          }
        }
        commonRoomPlayers.clear();
        for (const player of barredPlayers.values()) {
          try {
            player.commonRoomsBarred = [];
          } catch (error) {
            logger2.warn(`[hmp-houses] could not lift the common-room bars on #${player.id}: ${messageOf2(error)}`);
          }
        }
        barredPlayers.clear();
        releaseBanners();
      }
      return Object.freeze({
        membership: Object.freeze({
          get: getMembership,
          set: setMembership,
          clear: clearMembership,
          members: async (rawHouse, rawLimit = 50) => {
            await start();
            return repository2.members(normalizeHouse2(rawHouse), limit(rawLimit));
          },
          history: async (rawCharacterId, rawLimit = 50) => {
            await start();
            return repository2.membershipHistory(positiveId(rawCharacterId, "character id"), limit(rawLimit));
          },
          sync
        }),
        points: Object.freeze({
          get: async (rawHouse) => {
            await start();
            return repository2.standing(normalizeHouse2(rawHouse));
          },
          standings: async () => {
            await start();
            return repository2.standings();
          },
          adjust,
          award: (house, amount, options) => {
            const value = signedAmount(amount);
            if (value < 0) throw new TypeError("award amount must be positive");
            return adjust(house, value, options);
          },
          deduct: (house, amount, options) => {
            const value = signedAmount(amount);
            if (value < 0) throw new TypeError("deduct amount must be positive");
            return adjust(house, -value, options);
          },
          transaction: async (reference) => {
            await start();
            return repository2.pointTransaction(pointReference(reference));
          },
          history: async (rawHouse, rawLimit = 50, filter) => {
            await start();
            return repository2.pointHistory(rawHouse ? normalizeHouse2(rawHouse) : void 0, limit(rawLimit), pointFilter(filter));
          },
          total: async (rawHouse, filter) => {
            await start();
            return repository2.pointTotal(normalizeHouse2(rawHouse), pointFilter(filter));
          },
          pending: async (rawLimit = 50) => {
            await start();
            const rows = await repository2.pendingPoints(limit(rawLimit));
            pendingTransactions = rows.length;
            return rows;
          },
          recover
        }),
        commonRooms: Object.freeze({
          list: listCommonRooms,
          grant: grantCommonRoom,
          revoke: revokeCommonRoom,
          clear: clearCommonRooms,
          sync: syncCommonRooms,
          barred: listBarredRooms,
          bar: barCommonRoom,
          unbar: unbarCommonRoom
        }),
        status: () => ({ state, lastError, syncedPlayers: syncedPlayers.size, pendingTransactions, uptimeMs: Math.max(0, now() - startedAt) }),
        start,
        resume,
        characterLoaded,
        groupsChanged,
        disconnect,
        stop
      });
    }
    module2.exports = { createHousesService: createHousesService2, leader, COMMON_ROOMS_KEY, BARRED_ROOMS_KEY };
  }
});

// server/main.ts
var configModule = require_config();
var repositoryModule = require_repository();
var schemaModule = require_schema();
var serviceModule = require_service();
var normalizeModule = require_normalize();
var { loadConfig } = configModule;
var { createRepository } = repositoryModule;
var { migrations } = schemaModule;
var { createHousesService } = serviceModule;
var { HOUSES, house: normalizeHouse, nativeHouse } = normalizeModule;
var messageOf = (error) => error instanceof Error ? error.message : String(error);
var Hmp = Imports.get("hmp-lib");
var database = Imports.get("hmp-mysql");
var core = Imports.get("hmp-core");
var logger = Hmp.logger.create("hmp-houses");
var config = loadConfig(Hmp);
var repository = createRepository(database);
var houses = createHousesService({
  repository,
  core,
  events: Events,
  logger,
  config,
  migrations,
  world: typeof World === "undefined" ? void 0 : World,
  housePoints: typeof HousePoints === "undefined" ? void 0 : HousePoints
});
Exports.register("membership", houses.membership);
Exports.register("points", houses.points);
Exports.register("commonRooms", houses.commonRooms);
Exports.register("status", houses.status);
function loadedPlayer(payload) {
  if (!payload || typeof payload !== "object" || !("session" in payload)) return null;
  const session = payload.session;
  return session && typeof session === "object" && "player" in session ? session.player : null;
}
Events.on("hmp:character:loaded", (payload) => {
  const player = loadedPlayer(payload);
  if (player) void houses.characterLoaded(player);
});
Events.on("hmp:character:unloaded", (payload) => {
  const player = loadedPlayer(payload);
  if (!player) return;
  try {
    player.house = "Unaffiliated";
    if (Array.isArray(player.commonRooms)) player.commonRooms = [];
    if (Array.isArray(player.commonRoomsBarred)) player.commonRoomsBarred = [];
  } catch (error) {
    logger.debug(`Skipped native house reset for #${player.id}: ${messageOf(error)}`);
  }
  houses.disconnect(player);
});
Events.on("hmp:groups:changed", (change) => houses.groupsChanged(change).catch((error) => logger.warn(`Could not refresh common rooms: ${messageOf(error)}`)));
Events.on("playerDisconnect", (player) => houses.disconnect(player));
if (config.hourglasses) Events.on("housePointsRequest", () => false);
Events.on("resourceStop", (name) => {
  if (!name || name === "hmp-houses") houses.stop().catch((error) => logger.error(`Shutdown failed: ${messageOf(error)}`));
});
async function isAdmin(player) {
  if (!config.adminGroups.length) return false;
  return (await Promise.all(config.adminGroups.map((group) => core.groups.has(player, group.key, group.minimumGrade)))).some(Boolean);
}
var commandSequence = 0;
function standingsLine(rows) {
  return rows.map((row) => `${nativeHouse(row.house)}: ${row.points}`).join(" | ");
}
if (config.enableCommands) Events.on("chatCommand", (player, _message, rawCommand, rawArgs) => {
  const command = String(rawCommand || "").toLowerCase();
  if (command !== config.houseCommand && command !== config.pointsCommand) return;
  const args = Array.isArray(rawArgs) ? rawArgs.map(String) : [];
  const reply = (message) => player.sendChat?.(`[houses] ${message}`);
  void (async () => {
    if (command === config.houseCommand) {
      const target = Hmp.player.find(args[0] || "me", player);
      if (!target) {
        reply(`Usage: /${config.houseCommand} [me|nick|#id] [${HOUSES.join("|")}|clear]`);
        return;
      }
      if (!args[1]) {
        const membership2 = await houses.membership.get(target);
        reply(`${target.nickname || `#${target.id}`}: ${membership2 ? nativeHouse(membership2.house) : "Unaffiliated"}`);
        return;
      }
      if (!await isAdmin(player)) {
        reply("You do not have permission to assign houses.");
        return;
      }
      const options = { resource: "hmp-houses:command", actor: player, reason: "closed-testing command" };
      if (args[1].toLowerCase() === "clear" || args[1].toLowerCase() === "unaffiliated") {
        const changed = await houses.membership.clear(target, options);
        reply(`${changed ? "cleared" : "already had no"} house assignment for ${target.nickname || `#${target.id}`}`);
        return;
      }
      const membership = await houses.membership.set(target, normalizeHouse(args[1]), options);
      reply(`${membership.characterName} is now ${nativeHouse(membership.house)}`);
      return;
    }
    if (!args.length) {
      reply(standingsLine(await houses.points.standings()));
      return;
    }
    if (args[0].toLowerCase() === "history") {
      const rawHouse = args[1] && args[1].toLowerCase() !== "all" ? normalizeHouse(args[1]) : void 0;
      const rows = await houses.points.history(rawHouse, Number(args[2]) || 10);
      reply(rows.length ? rows.map((row) => `${row.reference}:${nativeHouse(row.house)} ${row.amount >= 0 ? "+" : ""}${row.amount}=${row.balanceAfter ?? "pending"}`).join(" | ") : "No House Cup transactions found.");
      return;
    }
    if (!await isAdmin(player)) {
      reply("You do not have permission to change House Cup points.");
      return;
    }
    if (args[0].toLowerCase() === "recover") {
      if (!args[1]) {
        reply(`Usage: /${config.pointsCommand} recover <reference>`);
        return;
      }
      const transaction2 = await houses.points.recover(args[1]);
      reply(`${transaction2.reference} is ${transaction2.status}; ${nativeHouse(transaction2.house)}=${transaction2.balanceAfter}`);
      return;
    }
    const house = normalizeHouse(args[0]);
    const amount = Number(args[1]);
    if (!Number.isSafeInteger(amount) || amount === 0) {
      reply(`Usage: /${config.pointsCommand} <house> <signedAmount> [reference]`);
      return;
    }
    const reference = args[2] || `houses:command:${Date.now().toString(36)}:${(++commandSequence).toString(36)}`;
    const transaction = await houses.points.adjust(house, amount, { reference, resource: "hmp-houses:command", actor: player, reason: "closed-testing command" });
    reply(`${nativeHouse(house)} ${amount >= 0 ? "+" : ""}${amount} -> ${transaction.balanceAfter} (${transaction.reference})`);
  })().catch((error) => {
    logger.warn(`House command failed: ${messageOf(error)}`);
    reply(messageOf(error));
  });
});
Events.on("resourceStart", async (name) => {
  if (name && name !== "hmp-houses") return;
  try {
    await houses.start();
  } catch (error) {
    logger.error(`Could not start; the next call tries again: ${messageOf(error)}`);
    return;
  }
  await houses.resume();
  logger.info("Character houses, native synchronization and House Cup ledger ready");
});
