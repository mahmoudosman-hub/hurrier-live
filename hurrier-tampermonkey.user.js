// ==UserScript==
// @name         Hurrier Live Sync
// @namespace    https://mahmoudosman-hub.github.io/hurrier-live/
// @version      11.6
// @description  [v11.0-test] Parts shape: an opt-in session gets the board split into per-order core/live parts with a version on each and one digest per write, so a status change costs about 250 bytes instead of a whole record. Nothing changes for a session that does not ask for it. [v10.57] Zone name resolution ON: an order that does not resolve to one of a session's own zones is not published to that session. The filter drops only an order that positively names a zone that is not the session's: orders with no zone data, and orders whose zone name exists in two cities, are kept and counted. Both legs of a split order stay together, and a session whose zone names cannot all be resolved is left untouched. config/zoneFilterMode "off" restores v10.53 behaviour, "resolve" drops the cross-status leg pairing.
// @author       Mahmoud Mohammed
// @match        https://eg.me.logisticsbackoffice.com/*
// @match        https://*.logisticsbackoffice.com/*
// @match        https://mahmoudosman-hub.github.io/hurrier-live/*
// @grant        GM_xmlhttpRequest
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_openInTab
// @connect      hurrier-live-default-rtdb.europe-west1.firebasedatabase.app
// @connect      securetoken.googleapis.com
// @connect      raw.githubusercontent.com
// @connect      eg.me.logisticsbackoffice.com
// @run-at       document-idle
// @noframes
// ==/UserScript==

(function () {
  "use strict";

  // Never run inside hidden same-origin iframes (prevents false 2nd-tab standby lock)
  if (window.top !== window.self) return;

  const SCRIPT_VERSION = "11.6";
  const GITHUB_SCRIPT_RAW_URL =
    "https://raw.githubusercontent.com/mahmoudosman-hub/hurrier-live/main/hurrier-tampermonkey.user.js";
  const FIREBASE_DB_URL =
    "https://hurrier-live-default-rtdb.europe-west1.firebasedatabase.app";
  const AUTH_BRIDGE_STORAGE_KEY = "hurrier_fb_bridge_auth";
  const GM_AUTH_BRIDGE_KEY = "hurrier_gm_fb_auth_v1";

  const IS_DASHBOARD_HOST =
    location.hostname.includes("mahmoudosman-hub.github.io") ||
    location.pathname.includes("/hurrier-live");
  const IS_HURRIER_HOST = location.hostname.includes("logisticsbackoffice.com");

  // ============================================================================
  // 1) DASHBOARD -> HURRIER AUTH BRIDGE SYNC
  // ============================================================================
  function syncAuthBridgeFromDashboardPage() {
    if (!IS_DASHBOARD_HOST) return;
    try {
      const raw = window.localStorage.getItem(AUTH_BRIDGE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.idToken && typeof GM_setValue === "function") {
        GM_setValue(GM_AUTH_BRIDGE_KEY, parsed);
      }
    } catch {}
  }

  if (IS_DASHBOARD_HOST) {
    syncAuthBridgeFromDashboardPage();
    setInterval(syncAuthBridgeFromDashboardPage, 4000);
    window.addEventListener("storage", (e) => {
      if (e.key === AUTH_BRIDGE_STORAGE_KEY) syncAuthBridgeFromDashboardPage();
    });
    return;
  }

  if (!IS_HURRIER_HOST) return;

  // ============================================================================
  // 2) FLOATING STATUS & AUTO-UPDATE BADGE UI
  // ============================================================================
  let badgeEl = null;
  let updateAvailableVersion = "";

  function ensureBadge() {
    if (badgeEl && document.body && document.body.contains(badgeEl)) return badgeEl;
    if (!document.body) return null;
    badgeEl = document.createElement("div");
    badgeEl.id = "hurrier-live-sync-badge";
    Object.assign(badgeEl.style, {
      position: "fixed",
      bottom: "14px",
      right: "16px",
      zIndex: "2147483647",
      padding: "7px 14px",
      borderRadius: "9999px",
      backgroundColor: "#15803d",
      color: "#ffffff",
      fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
      fontSize: "12px",
      fontWeight: "700",
      boxShadow: "0 6px 18px rgba(0,0,0,0.22)",
      cursor: "pointer",
      userSelect: "none",
      transition: "all 0.2s ease",
      letterSpacing: "0.01em"
    });
    badgeEl.textContent = `v${SCRIPT_VERSION} • Initializing...`;
    badgeEl.addEventListener("click", () => {
      if (updateAvailableVersion) {
        if (typeof GM_openInTab === "function") {
          GM_openInTab(GITHUB_SCRIPT_RAW_URL, { active: true });
        } else {
          window.open(GITHUB_SCRIPT_RAW_URL, "_blank");
        }
      } else {
        window.open("https://mahmoudosman-hub.github.io/hurrier-live/", "_blank");
      }
    });
    document.body.appendChild(badgeEl);
    return badgeEl;
  }

  function setBadge(bgColor, text) {
    const el = ensureBadge();
    if (!el) return;
    if (updateAvailableVersion) {
      el.style.backgroundColor = "#1d4ed8";
      el.textContent = `⬆ Update v${updateAvailableVersion} Ready (Click to Update)`;
      return;
    }
    el.style.backgroundColor = bgColor;
    el.textContent = text;
  }

  // v10.51: does this session's dashboard build understand the keyed bundle shape?
  // Missing, empty or unparseable version means no — an unknown tab always gets the array.
  function supportsKeyedShape(sess) {
    const raw = String((sess && sess.dashVersion) || "").trim();
    if (!raw) return false;
    const have = raw.split(".").map((n) => parseInt(n, 10) || 0);
    const need = KEYED_SHAPE_MIN_DASH_VERSION.split(".").map((n) => parseInt(n, 10) || 0);
    const len = Math.max(have.length, need.length);
    for (let i = 0; i < len; i++) {
      const a = have[i] || 0;
      const b = need[i] || 0;
      if (a !== b) return a > b;
    }
    return true;
  }

  // ============================================================================
  // v11.0-test — PARTS SHAPE (opt-in per session; nothing below runs for a
  // session that has not asked for it, so the array and keyed shapes are
  // untouched). The canonical copy of the hashing and splitting rules lives in
  // test/v11/parts-protocol.js; the block between the markers is that file's
  // body inlined, and test/v11/parts.test.mjs fails if the two drift apart.
  // ---- BEGIN parts-protocol ----
  const PARTS_SHAPE = "parts-v1";
  const PARTS_SCHEMA = 1;
  const PARTS_LIVE_FIELDS = [
    "status",
    "courier_id",
    "courier_name",
    "distance",
    "capacity",
    "starting_points"
  ];

  function partsSafeKey(value) {
    return String(value == null ? "" : value)
      .trim()
      .replace(/[.#$/[\]]/g, "_");
  }

  function partsHash32(input) {
    const s = String(input);
    let h = 0x811c9dc5;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = (h + ((h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24))) >>> 0;
    }
    return ("0000000" + h.toString(16)).slice(-8);
  }

  function partsRecordId(rec) {
    return String(rec && rec.id != null ? rec.id : "").trim();
  }

  function partsSplitRecord(rec, orderSeq) {
    const core = {};
    const live = {};
    const keys = Object.keys(rec || {});
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (PARTS_LIVE_FIELDS.indexOf(k) === -1) core[k] = rec[k];
      else live[k] = rec[k];
    }
    live.o = orderSeq;
    return { core: core, live: live };
  }

  function partsVersion(part) {
    const copy = {};
    const keys = Object.keys(part || {});
    for (let i = 0; i < keys.length; i++) {
      if (keys[i] !== "_v") copy[keys[i]] = part[keys[i]];
    }
    return partsHash32(JSON.stringify(copy));
  }

  function partsDigestOfEntries(entries) {
    const lines = [];
    for (let i = 0; i < entries.length; i++) {
      lines.push(entries[i][0] + ":" + entries[i][1] + ":" + entries[i][2]);
    }
    lines.sort();
    return partsHash32(lines.join("|"));
  }

  function partsDigestOfParts(parts) {
    const ids = Array.from(parts.keys());
    const entries = [];
    for (let i = 0; i < ids.length; i++) {
      const p = parts.get(ids[i]);
      entries.push([ids[i], p.cV, p.lV]);
    }
    return partsDigestOfEntries(entries);
  }
  // ---- END parts-protocol ----

  // ---- BEGIN parts-writer ----
  // Diagnostic: which fields actually changed since the last cycle, counted per
  // field. It answers "where do the bytes go" on a real board before anyone
  // commits to the split. Off unless /config/parts_test.diagFields is true.
  function flattenPart(value, prefix, out) {
    const keys = Object.keys(value || {});
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (k === "_v") continue;
      const v = value[k];
      if (v && typeof v === "object" && !Array.isArray(v)) {
        flattenPart(v, prefix + k + ".", out);
      } else {
        out[prefix + k] = JSON.stringify(v);
      }
    }
    return out;
  }

  function noteFieldChanges(state, kind, prevPart, nextPart) {
    if (!state.fieldChanges) return;
    const before = flattenPart(prevPart, "", {});
    const after = flattenPart(nextPart, "", {});
    const keys = new Set(Object.keys(before).concat(Object.keys(after)));
    keys.forEach((k) => {
      if (before[k] === after[k]) return;
      const mapKey = kind + "." + k;
      state.fieldChanges.set(mapKey, (state.fieldChanges.get(mapKey) || 0) + 1);
    });
  }

  // A dashboard build that reports bundleShape "parts-v1" and at least this
  // version in its session heartbeat gets the parts shape. Anything else keeps
  // exactly the shape it has today.
  const PARTS_MIN_DASH_VERSION = "11.0";
  // The parts live INSIDE the session node the feeder already writes, under one
  // child, not in a new top-level node. Firebase rules are written per node, and
  // a brand new top-level path is refused with a permission error; a child of a
  // node that already accepts nested writes is not.
  const PARTS_SUBTREE = "v11";

  function partsSessionPath(sessionId) {
    return `/session_bundles/${encodeURIComponent(sessionId)}`;
  }
  // A full rewrite of every part, as a belt-and-braces resync. 180 cycles is
  // about half an hour at a 10 s cycle; the digest check is what actually
  // catches drift, this only covers a bug in the digest itself.
  const PARTS_SNAPSHOT_EVERY_N_CYCLES = 180;
  // How many of this status's own cycles an order can be missing from the
  // fetch before its parts are deleted. Dispatched/Queued are only fetched
  // every third cycle, so this has to be comfortably more than 3.
  const PARTS_UNSEEN_DELETE_CYCLES = 6;
  // Every status this feeder publishes for a session. A parts tree is only
  // "complete" once each of these has been written at least once since the
  // feeder started. Until then the dashboard keeps showing the old bundle: a
  // half-built tree must never be rendered as a whole board.
  const PARTS_STATUS_KEYS = ["Active", "Dispatched", "Queued"];

  // sessionId -> { parts: Map(id -> {cV,lV,key,status,missed}), orderSeq: Map(id -> n),
  //                nextOrderSeq, cycle, digest, activeViewersJson, sideJson: Map,
  //                forceFullNext, lastResyncAt, wroteFlags }
  const partsStateBySession = new Map();
  // Latest /config/resync_reqs snapshot, read once per cycle for every session.
  let latestResyncReqs = {};

  function supportsPartsShape(sess) {
    if (!sess) return false;
    if (String(sess.bundleShape || "").trim() !== PARTS_SHAPE) return false;
    return compareVersions(String(sess.dashVersion || "0"), PARTS_MIN_DASH_VERSION) >= 0;
  }

  function getPartsState(sessionId) {
    let st = partsStateBySession.get(sessionId);
    if (!st) {
      st = {
        parts: new Map(),
        orderSeq: new Map(),
        nextOrderSeq: 1,
        cycle: 0,
        digest: "",
        activeViewersJson: "",
        sideJson: new Map(),
        forceFullNext: true,
        lastResyncAt: 0,
        wroteFlags: false,
        seeded: false,
        seededOk: false,
        statusesWritten: new Set(),
        complete: false,
        everSucceeded: false,
        cleanupPending: false,
        fallbackLegacy: false
      };
      partsStateBySession.set(sessionId, st);
    }
    return st;
  }

  function isPartsResyncRequested(sessionId) {
    const req = latestResyncReqs && latestResyncReqs[sessionId];
    if (!req) return false;
    const at = Number(req.at || 0);
    const st = getPartsState(sessionId);
    if (at > Number(st.lastResyncAt || 0)) {
      st.lastResyncAt = at;
      return true;
    }
    return false;
  }

  // Builds the PATCH for one status round under the parts shape.
  //
  // The parts, the versions inside them, the digest of every part this feeder
  // holds, the per-status count and the per-status timestamp all go out in ONE
  // multi-path PATCH. Firebase applies a multi-path update atomically and the
  // dashboard receives it as one batch, so it can never observe a new status
  // next to an old digest — which is what makes the digest safe to check.
  //
  // Returns { patch, stats }. Mutates `state` (that is the point: it is the
  // feeder's memory of what Firebase now holds for this session).
  function buildPartsPatch(opts) {
    const statusKey = opts.statusKey;
    const records = opts.records || [];
    const cycleStamp = opts.cycleStamp;
    const forceFull = Boolean(opts.forceFull);
    const state = opts.state;
    const patch = {};
    const stats = { written: 0, unchanged: 0, deleted: 0, parts: 0 };
    const seen = new Set();

    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const id = partsRecordId(rec);
      if (!id) continue;
      const key = partsSafeKey(id);
      let seqNo = state.orderSeq.get(id);
      if (!seqNo) {
        seqNo = state.nextOrderSeq++;
        state.orderSeq.set(id, seqNo);
      }
      const split = partsSplitRecord(rec, seqNo);
      // The tab an order belongs to is the feeder's status key (Active,
      // Dispatched, Queued), NOT the order's own status field: that one carries
      // the raw Hurrier status (accepted, left_pickup, ...) and grouping a board
      // by it puts every row on a tab the dashboard does not have.
      split.live._tab = statusKey;
      const cV = partsVersion(split.core);
      const lV = partsVersion(split.live);
      const prev = state.parts.get(id);
      seen.add(id);
      if (state.fieldChanges && prev && prev.coreJson && prev.liveJson) {
        let prevCore = null;
        let prevLive = null;
        try {
          prevCore = JSON.parse(prev.coreJson);
          prevLive = JSON.parse(prev.liveJson);
        } catch {}
        if (prevCore) noteFieldChanges(state, "core", prevCore, split.core);
        if (prevLive) noteFieldChanges(state, "live", prevLive, split.live);
      }
      if (forceFull || !prev || prev.cV !== cV) {
        patch[`parts/${key}/c`] = Object.assign({}, split.core, { _v: cV });
        stats.written += 1;
      } else {
        stats.unchanged += 1;
      }
      if (forceFull || !prev || prev.lV !== lV || prev.status !== statusKey) {
        patch[`parts/${key}/l`] = Object.assign({}, split.live, { _v: lV });
        stats.written += 1;
      } else {
        stats.unchanged += 1;
      }
      state.parts.set(id, {
        cV: cV,
        lV: lV,
        key: key,
        status: statusKey,
        missed: 0,
        coreJson: state.fieldChanges ? JSON.stringify(split.core) : "",
        liveJson: state.fieldChanges ? JSON.stringify(split.live) : ""
      });
    }

    // An order that was in this status and is not any more. It has either moved
    // to another status (whose own round will claim it) or left the board. It
    // is left visible in its old tab until one of those happens; only after
    // PARTS_UNSEEN_DELETE_CYCLES rounds of not being seen anywhere are both its
    // parts deleted, and always together, so a row can never point at a missing
    // core.
    const toDelete = [];
    // No part is deleted while the tree is still being built. Deletion is the
    // only irreversible step here, and a half-built tree that also drops rows
    // is the one state a board cannot recover from on its own.
    if (state.complete) state.parts.forEach((entry, id) => {
      if (seen.has(id)) return;
      // A part whose stored status is not one of the round keys was seeded by a
      // build that stored the raw Hurrier status. It can never match its own
      // round, so it is aged on the Active round - the one that runs every
      // cycle - instead of sitting in the tree forever.
      const knownStatus = PARTS_STATUS_KEYS.indexOf(entry.status) !== -1;
      if (entry.status !== statusKey && !(statusKey === "Active" && !knownStatus)) return;
      entry.missed = Number(entry.missed || 0) + 1;
      if (entry.missed >= PARTS_UNSEEN_DELETE_CYCLES) toDelete.push(id);
    });
    for (let i = 0; i < toDelete.length; i++) {
      const id = toDelete[i];
      const entry = state.parts.get(id);
      patch[`parts/${entry.key}`] = null;
      state.parts.delete(id);
      state.orderSeq.delete(id);
      stats.deleted += 1;
    }

    stats.parts = state.parts.size;

    patch["meta/seq"] = state.cycle;
    patch["meta/updatedAt"] = cycleStamp;
    patch["meta/cycleDurationMs"] = lastCompletedCycleDurationMs;
    patch["meta/scriptVersion"] = SCRIPT_VERSION;
    patch[`meta/at/${statusKey}`] = cycleStamp;
    patch[`meta/counts/${statusKey}`] = records.length;
    patch["meta/parts"] = stats.parts;
    // Only publish a digest when this feeder knows every part of the session.
    // Half a map would describe a board the dashboard is not looking at, and
    // the dashboard would read that as drift and ask for a resync it does not
    // need.
    if (state.seededOk) {
      const digest = partsDigestOfParts(state.parts);
      state.digest = digest;
      patch["meta/digest"] = digest;
      patch["meta/digestAt"] = cycleStamp;
    }
    if (!state.wroteFlags) {
      patch["meta/schema"] = PARTS_SCHEMA;
      patch["meta/shape"] = PARTS_SHAPE;
      state.wroteFlags = true;
    }
    // Once per cycle (the Active round), the field histogram of what moved.
    if (state.fieldChanges && statusKey === "Active") {
      const fields = {};
      state.fieldChanges.forEach((count, fieldKey) => {
        fields[fieldKey] = count;
      });
      patch["diag/fields"] = fields;
      patch["diag/at"] = cycleStamp;
      patch["diag/parts"] = state.parts.size;
      state.fieldChanges.clear();
    }
    return { patch: partsUnderSubtree(patch), stats: stats };
  }

  // Every key the parts writer builds is relative to the parts subtree.
  function partsUnderSubtree(patch) {
    const out = {};
    Object.keys(patch).forEach((key) => {
      out[`${PARTS_SUBTREE}/${key}`] = patch[key];
    });
    return out;
  }

  // The audit rollup is diagnostic and the board never renders it on the hot
  // path, so it gets its own node and is only written when its content changes.
  function buildPartsSidePatch(state, statusKey, audit) {
    const patch = {};
    const json = JSON.stringify(audit);
    const prev = state.sideJson.get(statusKey);
    if (prev !== json) {
      patch[`${PARTS_SUBTREE}/side/${statusKey}`] = { audit: audit, _v: partsHash32(json) };
      state.sideJson.set(statusKey, json);
    }
    return patch;
  }
  // ---- END parts-writer ----

  // Test switch: keep the old /session_bundles write alive beside the parts
  // write, so an old dashboard and a new one can watch the same board at the
  // same time. Off means a parts session is written to the parts node only.
  let partsDualWrite = false;
  // The parts block keeps its own last-write error. It cannot use the one inside
  // mainSyncLoop: that variable is scoped to the loop, and assigning to it from
  // here is a ReferenceError under "use strict" that would mask the very failure
  // it was meant to report.
  let partsWriteError = "";
  // Diagnostic switch: count which fields changed, once per cycle. Off by default.
  let partsDiagFields = false;

  // A feeder tab that has just started does not know what the parts node already
  // holds. One read seeds its map, so the first digest it publishes describes
  // the whole board rather than only the parts it happened to rewrite. A failed
  // seed is retried next cycle and no digest is published until it succeeds.
  async function seedPartsState(sess, partsState) {
    if (partsState.seededOk) return;
    if (partsState.seeded) return;
    partsState.seeded = true;
    try {
      const existing = await firebaseReq(
        "GET",
        `${partsSessionPath(sess.sessionId)}/${PARTS_SUBTREE}/parts`
      );
      if (existing && typeof existing === "object") {
        for (const [key, entry] of Object.entries(existing)) {
          if (!entry || typeof entry !== "object") continue;
          const id = partsRecordId(entry.c) || key;
          partsState.parts.set(id, {
            cV: (entry.c && entry.c._v) || "",
            lV: (entry.l && entry.l._v) || "",
            key: key,
            // The round key, not the raw Hurrier status: the aging loop compares
            // this against "Active"/"Dispatched"/"Queued", and a raw status like
            // "near_pickup" never matches, which left every part that was on the
            // board at feeder start frozen in the tree for good.
            status: (entry.l && entry.l._tab) || "",
            missed: 0
          });
        }
      }
      partsState.seededOk = true;
    } catch (err) {
      partsState.seeded = false;
      partsState.forceFullNext = true;
    }
  }

  // One status round's parts write. Returns Promise<boolean>, and never throws:
  // a rejected write marks the session for a full rewrite next cycle, so a
  // payload that Firebase refused is never treated as published.
  async function writePartsForSession(
    sess,
    statusKey,
    sessRecords,
    audit,
    sessTotal,
    res,
    cycleStamp,
    activeViewersSummary
  ) {
    const partsState = getPartsState(sess.sessionId);
    await seedPartsState(sess, partsState);
    if (partsDiagFields && !partsState.fieldChanges) partsState.fieldChanges = new Map();
    if (!partsDiagFields && partsState.fieldChanges) partsState.fieldChanges = null;
    partsState.cycle = completedCycleCount;
    const forced =
      partsState.forceFullNext ||
      isPartsResyncRequested(sess.sessionId) ||
      (completedCycleCount > 0 && completedCycleCount % PARTS_SNAPSHOT_EVERY_N_CYCLES === 0);
    const built = buildPartsPatch({
      statusKey: statusKey,
      records: sessRecords,
      cycleStamp: cycleStamp,
      state: partsState,
      forceFull: forced
    });
    const patch = Object.assign({}, built.patch);
    Object.assign(patch, buildPartsSidePatch(partsState, statusKey, audit));
    // Completeness: every status this feeder publishes has landed at least
    // once, and this feeder knows what the node already held. Only then is the
    // tree a whole board. The marker is written in the same atomic PATCH as the
    // data it describes, so the dashboard can never see a complete tree that
    // is not complete.
    const written = new Set(partsState.statusesWritten || []);
    written.add(statusKey);
    const missingStatuses = PARTS_STATUS_KEYS.filter((k) => !written.has(k));
    const willBeComplete = missingStatuses.length === 0 && partsState.seededOk;
    // Everything added here belongs to the parts tree, and buildPartsPatch has
    // already prefixed its own keys. These have to be prefixed the same way or
    // they land at the session root: the feeder would believe it had written a
    // whole tree while the dashboard saw one that was missing its totals, its
    // viewer list and its completeness marker.
    patch[`${PARTS_SUBTREE}/meta/serverTotals/${statusKey}`] = sessTotal;
    patch[`${PARTS_SUBTREE}/meta/fetchedTotals/${statusKey}`] = sessRecords.length;
    patch[`${PARTS_SUBTREE}/meta/dataIntegrity/${statusKey}`] = (res && res.dataIntegrity) || "complete";
    const viewersJson = JSON.stringify(activeViewersSummary);
    if (partsState.activeViewersJson !== viewersJson) {
      patch[`${PARTS_SUBTREE}/meta/activeViewers`] = activeViewersSummary;
      partsState.activeViewersJson = viewersJson;
    }
    if (willBeComplete) patch[`${PARTS_SUBTREE}/meta/complete`] = true;
    partsState.lastStats = built.stats;
    return firebaseReq("PATCH", partsSessionPath(sess.sessionId), patch)
      .then(() => {
        partsState.forceFullNext = false;
        partsWriteError = "";
        partsState.statusesWritten = written;
        partsState.everSucceeded = true;
        if (willBeComplete) partsState.complete = true;
        // The old bundle is only removed once the parts tree is complete, not
        // as soon as one status round has landed. A complete copy stays on the
        // node until there is a complete replacement for it.
        if (partsState.complete) partsState.cleanupPending = true;
        partsState.fallbackLegacy = false;
        return true;
      })
      .catch((err) => {
        partsWriteError = err && err.message ? err.message : "ERR";
        partsState.forceFullNext = true;
        // A refused or broken parts write must never leave the board empty: go
        // back to writing the old bundle for this session until parts work.
        partsState.fallbackLegacy = true;
        return false;
      });
  }

  // Once a session's parts are being written successfully, the old bundle fields
  // it used to carry are removed in one small PATCH, so the dashboard is not
  // paying for two copies of the same board.
  const PARTS_LEGACY_KEYS = [
    "tabRecords",
    "tabOrder",
    "counts",
    "serverTotals",
    "fetchedTotals",
    "dataIntegrity",
    "zoneAudit",
    "activeViewers",
    "couriers",
    "zoneStats",
    "courierPhones",
    "courierPhoneStats",
    "scriptVersion",
    "updatedAt",
    "cycleDurationMs"
  ];

  function cleanupLegacyAfterParts(sess, partsState) {
    if (!partsState.cleanupPending) return;
    if (!partsState.complete) return;
    if (partsState.fallbackLegacy) return;
    partsState.cleanupPending = false;
    const patch = {};
    PARTS_LEGACY_KEYS.forEach((key) => {
      patch[key] = null;
    });
    firebaseReq("PATCH", partsSessionPath(sess.sessionId), patch).catch(() => {
      // If the cleanup is refused, the leftover fields are only wasted bytes,
      // never wrong data. Try again on a later cycle.
      partsState.cleanupPending = true;
    });
  }

  // The courier round for a parts session. Couriers, zone stats, phones and the
  // viewer list change far less often than the board does, so each one is
  // written only when its JSON actually differs from what this feeder last sent.
  function writePartsCouriers(
    sess,
    sessCouriers,
    sessZoneStats,
    courierPhones,
    phoneStats,
    activeViewersSummary,
    cycleStamp
  ) {
    const partsState = getPartsState(sess.sessionId);
    const patch = {
      "meta/updatedAt": cycleStamp,
      "meta/cycleDurationMs": lastCompletedCycleDurationMs
    };
    const couriersJson = JSON.stringify(sessCouriers);
    if (partsState.couriersJson !== couriersJson) {
      patch["couriers/list"] = sessCouriers;
      partsState.couriersJson = couriersJson;
    }
    const zoneStatsJson = JSON.stringify(sessZoneStats);
    if (partsState.zoneStatsJson !== zoneStatsJson) {
      patch["couriers/zoneStats"] = sessZoneStats;
      partsState.zoneStatsJson = zoneStatsJson;
    }
    const phonesJson = JSON.stringify(courierPhones);
    if (partsState.phonesJson !== phonesJson) {
      patch["couriers/phones"] = courierPhones;
      partsState.phonesJson = phonesJson;
    }
    const statsJson = JSON.stringify(phoneStats);
    if (partsState.phoneStatsJson !== statsJson) {
      patch["couriers/phoneStats"] = phoneStats;
      partsState.phoneStatsJson = statsJson;
    }
    const viewersJson = JSON.stringify(activeViewersSummary);
    if (partsState.activeViewersJson !== viewersJson) {
      patch["meta/activeViewers"] = activeViewersSummary;
      partsState.activeViewersJson = viewersJson;
    }
    return firebaseReq("PATCH", partsSessionPath(sess.sessionId), partsUnderSubtree(patch))
      .then(() => {
        partsWriteError = "";
        return true;
      })
      .catch((err) => {
        partsWriteError = err && err.message ? err.message : "ERR";
        return false;
      });
  }
  // ---- END parts-write-path ----

  function compareVersions(a, b) {
    const pa = String(a || "0")
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
    const pb = String(b || "0")
      .split(".")
      .map((n) => parseInt(n, 10) || 0);
    const len = Math.max(pa.length, pb.length);
    for (let i = 0; i < len; i++) {
      const na = pa[i] || 0;
      const nb = pb[i] || 0;
      if (na > nb) return 1;
      if (na < nb) return -1;
    }
    return 0;
  }

  function checkGitHubForScriptUpdates() {
    if (typeof GM_xmlhttpRequest !== "function") return;
    GM_xmlhttpRequest({
      method: "GET",
      url: `${GITHUB_SCRIPT_RAW_URL}?t=${Date.now()}`,
      onload: (res) => {
        if (res.status >= 200 && res.status < 300 && res.responseText) {
          const m = /@version\s+([0-9]+(?:\.[0-9]+)*)/.exec(res.responseText);
          if (m && m[1] && compareVersions(m[1], SCRIPT_VERSION) > 0) {
            updateAvailableVersion = m[1];
            setBadge("#1d4ed8", `⬆ Update v${m[1]} Ready (Click to Update)`);
          }
        }
      }
    });
  }

  setTimeout(checkGitHubForScriptUpdates, 4000);
  setInterval(checkGitHubForScriptUpdates, 90000);

  // ============================================================================
  // 3) FIREBASE AUTH TOKEN BRIDGE & GM_xmlhttpRequest CLIENT
  // ============================================================================
  function readStoredAuthBridge() {
    try {
      if (typeof GM_getValue === "function") {
        const gmVal = GM_getValue(GM_AUTH_BRIDGE_KEY, null);
        if (gmVal && gmVal.idToken) return gmVal;
      }
    } catch {}
    try {
      const lsRaw = window.localStorage.getItem(AUTH_BRIDGE_STORAGE_KEY);
      if (lsRaw) {
        const parsed = JSON.parse(lsRaw);
        if (parsed && parsed.idToken) return parsed;
      }
    } catch {}
    return null;
  }

  function writeStoredAuthBridge(obj) {
    try {
      if (typeof GM_setValue === "function") {
        GM_setValue(GM_AUTH_BRIDGE_KEY, obj);
      }
    } catch {}
    try {
      window.localStorage.setItem(AUTH_BRIDGE_STORAGE_KEY, JSON.stringify(obj));
    } catch {}
  }

  function getBridgedLeaderEmail() {
    const b = readStoredAuthBridge();
    return b?.email || "";
  }

  function gmHttpRequest(method, url, headers = {}, body = undefined, timeoutMs = 25000) {
    if (typeof GM_xmlhttpRequest !== "function") {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), timeoutMs);
      return fetch(url, {
        method,
        headers,
        body,
        signal: ctrl.signal
      })
        .then(async (res) => ({
          status: res.status,
          ok: res.ok,
          responseText: await res.text()
        }))
        .finally(() => clearTimeout(timer));
    }

    return new Promise((resolve, reject) => {
      GM_xmlhttpRequest({
        method,
        url,
        headers,
        data: body,
        timeout: timeoutMs,
        onload: (res) =>
          resolve({
            status: Number(res.status || 0),
            ok: res.status >= 200 && res.status < 300,
            responseText: res.responseText || ""
          }),
        onerror: () => reject(new Error("GM_NET_ERR")),
        ontimeout: () => reject(new Error("GM_TIMEOUT"))
      });
    });
  }

  async function refreshFirebaseIdToken(bridge) {
    if (!bridge?.refreshToken || !bridge?.apiKey) return bridge?.idToken || "";
    try {
      const res = await gmHttpRequest(
        "POST",
        `https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(bridge.apiKey)}`,
        { "Content-Type": "application/x-www-form-urlencoded" },
        `grant_type=refresh_token&refresh_token=${encodeURIComponent(bridge.refreshToken)}`,
        15000
      );
      if (!res.ok || !res.responseText) return bridge?.idToken || "";
      const data = JSON.parse(res.responseText);
      if (data && data.id_token) {
        const updated = {
          ...bridge,
          idToken: data.id_token,
          refreshToken: data.refresh_token || bridge.refreshToken,
          updatedAt: Date.now()
        };
        writeStoredAuthBridge(updated);
        return data.id_token;
      }
    } catch {}
    return bridge?.idToken || "";
  }

  async function getValidFirebaseIdToken(forceRefresh = false) {
    const bridge = readStoredAuthBridge();
    if (!bridge || !bridge.idToken) return "";
    const ageMs = Date.now() - Number(bridge.updatedAt || 0);
    if (forceRefresh || ageMs > 45 * 60 * 1000) {
      return await refreshFirebaseIdToken(bridge);
    }
    return bridge.idToken;
  }

  async function firebaseReq(method, path, bodyObj = undefined) {
    let token = await getValidFirebaseIdToken(false);
    if (!token) throw new Error("NO_FIREBASE_TOKEN");
    const sep = path.includes("?") ? "&" : "?";
    const buildUrl = (tok) =>
      `${FIREBASE_DB_URL}${path}.json${tok ? `${sep}auth=${encodeURIComponent(tok)}` : ""}`;
    const headers = { "Content-Type": "application/json" };
    const bodyStr = bodyObj !== undefined ? JSON.stringify(bodyObj) : undefined;

    let res = await gmHttpRequest(method, buildUrl(token), headers, bodyStr, 25000);
    if (res.status === 401 || res.status === 403) {
      token = await getValidFirebaseIdToken(true);
      if (token) {
        res = await gmHttpRequest(method, buildUrl(token), headers, bodyStr, 25000);
      }
    }
    if (!res.ok) throw new Error(`FB_${res.status || "ERR"}`);
    if (method === "DELETE" || !res.responseText) return null;
    try {
      return JSON.parse(res.responseText);
    } catch {
      return null;
    }
  }

  // ============================================================================
  // 4) HURRIER BACKOFFICE API CLIENT (Exact 64-bit ID Preservation + JWT Auth)
  // ============================================================================
  const HURRIER_API_BASE = "https://eg.me.logisticsbackoffice.com/api";

  function getHurrierBearerToken() {
    const candidateKeys = [
      "dhhToken",
      "token",
      "access_token",
      "jwt",
      "authToken",
      "id_token"
    ];
    const extractJwt = (val) => {
      if (!val || typeof val !== "string") return "";
      const clean = val.replace(/^Bearer\s+/i, "").replace(/^"|"$/g, "").trim();
      if (/^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(clean)) return clean;
      const m = clean.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
      return m ? m[0] : "";
    };
    for (const store of [window.localStorage, window.sessionStorage]) {
      try {
        for (const k of candidateKeys) {
          const tok = extractJwt(store.getItem(k));
          if (tok) return tok;
        }
        for (let i = 0; i < store.length; i++) {
          const k = store.key(i);
          if (!k || k === AUTH_BRIDGE_STORAGE_KEY) continue;
          const tok = extractJwt(store.getItem(k));
          if (tok) return tok;
        }
      } catch {}
    }
    try {
      const m = document.cookie.match(/eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/);
      if (m) return m[0];
    } catch {}
    return "";
  }

  function preserveLargeJsonIntegers(rawText) {
    return String(rawText || "").replace(
      /(:\s*)(\d{15,22})(?=\s*[,}\]])/g,
      '$1"$2"'
    );
  }

  async function hurrierGet(path) {
    const url = path.startsWith("http")
      ? path
      : `${HURRIER_API_BASE}${path.startsWith("/") ? path : `/${path}`}`;
    const jwt = getHurrierBearerToken();
    const headers = { Accept: "application/json" };
    if (jwt) {
      headers.Authorization = `Bearer ${jwt}`;
    }
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 15000);
    try {
      const res = await fetch(url, {
        method: "GET",
        credentials: "include",
        headers,
        signal: ctrl.signal
      });
      if (!res.ok) {
        throw new Error(`HURRIER_${res.status}`);
      }
      const rawText = await res.text();
      if (!rawText) return {};
      return JSON.parse(preserveLargeJsonIntegers(rawText));
    } finally {
      clearTimeout(timer);
    }
  }

  async function hurrierGetWithRetry(path, retries = 2, delayMs = 150) {
    let lastErr = null;
    for (let attempt = 0; attempt <= retries; attempt++) {
      try {
        return await hurrierGet(path);
      } catch (err) {
        lastErr = err;
        const msg = String(err?.message || "");
        if (msg === "HURRIER_404" || msg === "HURRIER_401" || msg === "HURRIER_403") {
          throw err;
        }
        if (attempt < retries) {
          await new Promise((r) => setTimeout(r, delayMs * (attempt + 1)));
        }
      }
    }
    throw lastErr;
  }

  let discoveredOrderEndpointPrefix = "";
  async function fetchFirstValidOrderEndpoint(buildSuffixFn, validatorFn) {
    const prefixes = Array.from(
      new Set(
        [
          discoveredOrderEndpointPrefix,
          "/dispatcher-dashboard/orders",
          "/hurrier/orders",
          "/hurrier/v1/orders",
          "/orders"
        ].filter(Boolean)
      )
    );
    for (const prefix of prefixes) {
      try {
        const data = await hurrierGet(`${prefix}${buildSuffixFn()}`);
        if (validatorFn(data)) {
          discoveredOrderEndpointPrefix = prefix;
          return { prefix, data };
        }
      } catch {}
    }
    return null;
  }

  // ============================================================================
  // 5) SHARED HELPERS, RECORD COMPACTORS & PRIORITY YIELDING
  // ============================================================================
  let priorityUrgentUntil = 0;

  function isPriorityUrgentActive() {
    return Date.now() < priorityUrgentUntil;
  }

  async function waitWhilePriorityUrgent(maxWaitMs = 2200) {
    const start = Date.now();
    while (isPriorityUrgentActive() && Date.now() - start < maxWaitMs) {
      await new Promise((r) => setTimeout(r, 120));
    }
  }

  function normalizeText(v) {
    return String(v || "")
      .replace(/&#39;/g, "'")
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, " ")
      .trim();
  }

  function safeFbKey(val) {
    return String(val || "")
      .trim()
      .replace(/[.#$/[\]]/g, "_");
  }

  function compactDeliveryRecord(rec) {
    if (!rec || typeof rec !== "object") return rec;
    const o = rec.order || {};
    const drop = o.dropoff_address || o.drop_off_address || {};
    const pick = o.pickup_address || {};
    const hasTopSps = Array.isArray(rec.starting_points) && rec.starting_points.length > 0;

    return {
      id: rec.id,
      is_primary: rec.is_primary,
      status: rec.status,
      capacity: rec.capacity,
      distance: rec.distance,
      courier_id: rec.courier_id,
      courier_name: rec.courier_name,
      starting_points: rec.starting_points || [],
      order: {
        id: o.id,
        code: o.code,
        confirmation_number: o.confirmation_number,
        order_code: o.order_code,
        vendor_order_number: o.vendor_order_number,
        vendor_name: o.vendor_name,
        restaurant_name: o.restaurant_name,
        vendor_code: o.vendor_code,
        vertical_type: o.vertical_type,
        vendor_vertical_type: o.vendor_vertical_type,
        is_pre_order: o.is_pre_order,
        is_preorder: o.is_preorder,
        is_cash_collection: o.is_cash_collection,
        is_card_on_delivery: o.is_card_on_delivery,
        scheduled_dropoff_at: o.scheduled_dropoff_at,
        scheduled_drop_off_at: o.scheduled_drop_off_at,
        scheduled_pickup_at: o.scheduled_pickup_at,
        placed_at: o.placed_at,
        send_to_restaurant_at: o.send_to_restaurant_at,
        restaurant_confirmed_at: o.restaurant_confirmed_at,
        order_value: o.order_value,
        total: o.total,
        tags: o.tags || [],
        dropoff_address: {
          city: drop.city,
          city_name: drop.city_name,
          street_address: drop.street_address,
          district: drop.district,
          building: drop.building,
          floor: drop.floor,
          apartment_number: drop.apartment_number,
          special_instructions: drop.special_instructions,
          ...(hasTopSps ? {} : { starting_points: drop.starting_points || [] })
        },
        pickup_address: {
          street_address: pick.street_address,
          district: pick.district,
          city: pick.city,
          city_name: pick.city_name
        },
        ...(o.customer ? { customer: o.customer } : {}),
        ...(o.customer_name ? { customer_name: o.customer_name } : {}),
        ...(o.customer_phone_number ? { customer_phone_number: o.customer_phone_number } : {})
      }
    };
  }

  function buildStartingPointQueryParams(zoneIds) {
    const clean = Array.from(
      new Set((Array.isArray(zoneIds) ? zoneIds : []).map(Number).filter((n) => n > 0))
    );
    if (clean.length === 0) return "";
    return clean.map((id) => `starting_point_id%5B%5D=${encodeURIComponent(id)}`).join("&");
  }

  // Orders farther than this many minutes from their deadline are dropped — on Mahmoud's
  // request, across Queued/Dispatched/Active alike. Overdue orders (negative minutes) are
  // always kept, with no cap. A record with no parseable deadline is kept too (Infinity),
  // since we'd rather show something we can't classify than silently hide it.
  const DELAY_CUTOFF_MINUTES = 15;

  function minutesUntilDeadline(rec) {
    const o = rec?.order || {};
    const iso = o.scheduled_dropoff_at || o.scheduled_drop_off_at || o.scheduled_pickup_at || "";
    if (!iso) return Infinity;
    const ms = new Date(iso).getTime();
    if (Number.isNaN(ms)) return Infinity;
    return (ms - Date.now()) / 60000;
  }

  function isWithinDelayCutoff(rec) {
    const mins = minutesUntilDeadline(rec);
    if (!Number.isFinite(mins)) return true;
    return mins <= DELAY_CUTOFF_MINUTES;
  }

  // ============================================================================
  // 6) LIVE DELIVERIES FETCHER (Queued / Dispatched / Active - All Pages)
  // ============================================================================
  const lastKnownGoodStatusSnapshots = new Map();

  async function fetchAllPagesForDeliveryStatus(statusSlug, zoneIds) {
    const spQuery = buildStartingPointQueryParams(zoneIds);
    if (!spQuery) return { records: [], serverTotal: 0 };

    if (isPriorityUrgentActive()) {
      await waitWhilePriorityUrgent(2200);
    }

    const p1 = await hurrierGetWithRetry(
      `/dispatcher-dashboard/deliveries/${statusSlug}?${spQuery}&page=1&per_page=50`,
      2,
      150
    );
    const firstRecords = Array.isArray(p1?.records) ? p1.records : [];
    const explicitTotalCount = Number(
      p1?.total_count ?? p1?.meta?.total_count ?? p1?.pagination?.total_count ?? 0
    );
    const explicitTotalPages = Number(
      p1?.total_pages ??
        p1?.meta?.total_pages ??
        p1?.pagination?.total_pages ??
        (explicitTotalCount > 0 ? Math.ceil(explicitTotalCount / 50) : 0)
    );

    const allRecords = [...firstRecords];
    const seenIds = new Set(
      firstRecords.map((r) => String(r?.id || r?.order?.id || "")).filter(Boolean)
    );
    let hadFetchError = false;
    // True once we've actually seen a short page (<50 records) — that's the one reliable
    // signal that we've reached the real end of the list, regardless of what Hurrier's own
    // declared total_count/total_pages said. If we never see this, we can't be sure the
    // declared total was right OR that our own fetched count is complete.
    let reachedNaturalEnd = firstRecords.length < 50;
    let hitPageCap = false;
    let pagesFetched = 1;
    // Pages come back sorted most-urgent-first, so once a page's LAST record is already
    // beyond the 15-minute cutoff, every record on every later page is guaranteed to be
    // at least as far away — there is no point fetching further pages for this status.
    let pastDelayCutoff =
      firstRecords.length > 0 && !isWithinDelayCutoff(firstRecords[firstRecords.length - 1]);

    const appendUniqueRecords = (recs) => {
      for (const r of recs) {
        const rid = String(r?.id || r?.order?.id || "");
        if (rid) {
          if (seenIds.has(rid)) continue;
          seenIds.add(rid);
        }
        allRecords.push(r);
      }
    };

    if (explicitTotalPages > 1) {
      const cappedPages = Math.min(45, explicitTotalPages);
      hitPageCap = explicitTotalPages > 45;
      let nextPage = 2;
      while (nextPage <= cappedPages && !reachedNaturalEnd && !pastDelayCutoff) {
        if (isPriorityUrgentActive()) {
          await waitWhilePriorityUrgent(2200);
        }
        const batchPages = [];
        for (let p = nextPage; p < nextPage + 6 && p <= cappedPages; p++) {
          batchPages.push(p);
        }
        const results = await Promise.all(
          batchPages.map((pageNum) =>
            hurrierGetWithRetry(
              `/dispatcher-dashboard/deliveries/${statusSlug}?${spQuery}&page=${pageNum}&per_page=50`,
              2,
              150
            )
              .then((data) => ({
                ok: true,
                records: Array.isArray(data?.records) ? data.records : []
              }))
              .catch(() => {
                hadFetchError = true;
                return { ok: false, records: [] };
              })
          )
        );
        for (const r of results) {
          if (!r.ok) continue;
          if (r.records.length > 0) appendUniqueRecords(r.records);
          if (r.records.length < 50) reachedNaturalEnd = true;
          if (r.records.length > 0 && !isWithinDelayCutoff(r.records[r.records.length - 1])) {
            pastDelayCutoff = true;
          }
        }
        pagesFetched += batchPages.length;
        nextPage += batchPages.length;
      }
    } else if (firstRecords.length >= 50) {
      let nextPage = 2;
      const maxPagesCap = 45;
      while (nextPage <= maxPagesCap && !reachedNaturalEnd && !pastDelayCutoff) {
        if (isPriorityUrgentActive()) {
          await waitWhilePriorityUrgent(2200);
        }
        const batchPages = [];
        for (let p = nextPage; p < nextPage + 6 && p <= maxPagesCap; p++) {
          batchPages.push(p);
        }
        const results = await Promise.all(
          batchPages.map((pageNum) =>
            hurrierGetWithRetry(
              `/dispatcher-dashboard/deliveries/${statusSlug}?${spQuery}&page=${pageNum}&per_page=50`,
              2,
              150
            )
              .then((data) => ({
                pageNum,
                ok: true,
                records: Array.isArray(data?.records) ? data.records : []
              }))
              .catch(() => {
                hadFetchError = true;
                return { pageNum, ok: false, records: [] };
              })
          )
        );
        for (const res of results) {
          if (!res.ok) continue;
          if (res.records.length > 0) {
            appendUniqueRecords(res.records);
          }
          if (res.records.length < 50) {
            reachedNaturalEnd = true;
          }
          if (res.records.length > 0 && !isWithinDelayCutoff(res.records[res.records.length - 1])) {
            pastDelayCutoff = true;
          }
        }
        pagesFetched += batchPages.length;
        nextPage += batchPages.length;
      }
      if (!reachedNaturalEnd && !pastDelayCutoff && nextPage > maxPagesCap) hitPageCap = true;
    }

    // Now that pagination has stopped (naturally, at the cap, at an error, or because we
    // crossed the delay cutoff), drop anything beyond the cutoff — including from a page
    // that straddled the boundary (some records within 15 minutes, some beyond it).
    const beforeCutoffCount = allRecords.length;
    const cutoffRecords = allRecords.filter(isWithinDelayCutoff);
    const droppedByCutoff = beforeCutoffCount - cutoffRecords.length;

    // Honest completeness verdict:
    // - "fetch_error": one or more page requests failed even after retries — both our
    //   fetched count AND Hurrier's declared total are suspect.
    // - "capped": every request succeeded, but we stopped at the 45-page safety limit
    //   without ever seeing a short page — there may genuinely be more beyond what we grabbed.
    // - "complete": we actually walked to a short page, OR deliberately stopped at the
    //   delay cutoff, with no errors either way — our own fetched (and cutoff-filtered)
    //   count IS the true count we care about, whatever Hurrier's total_count claimed.
    const stoppedOnPurpose = reachedNaturalEnd || pastDelayCutoff;
    const dataIntegrity = hadFetchError ? "fetch_error" : stoppedOnPurpose ? "complete" : "capped";

    const snapKey = `${statusSlug}:${spQuery}`;
    const prevSnap = lastKnownGoodStatusSnapshots.get(snapKey);
    if (
      hadFetchError &&
      prevSnap &&
      prevSnap.records.length > cutoffRecords.length &&
      Date.now() - prevSnap.ts < 30000
    ) {
      return {
        records: prevSnap.records,
        serverTotal: prevSnap.serverTotal,
        fetchedCount: prevSnap.records.length,
        declaredTotal: explicitTotalCount,
        dataIntegrity: "fetch_error"
      };
    }

    // Only trust Hurrier's own declared total_count when we know our walk was incomplete
    // (capped or errored) — when we genuinely reached the end ourselves (naturally or via
    // the deadline cutoff), our own count is the one we actually verified AND the one we
    // actually want to show, so it overrides a declared number that counts far-future
    // orders we're intentionally not fetching anymore.
    const finalTotal =
      dataIntegrity === "complete" ? cutoffRecords.length : Math.max(explicitTotalCount, cutoffRecords.length);

    if (!hadFetchError || cutoffRecords.length >= (prevSnap?.records?.length || 0)) {
      lastKnownGoodStatusSnapshots.set(snapKey, {
        records: cutoffRecords,
        serverTotal: finalTotal,
        ts: Date.now()
      });
    }

    return {
      records: cutoffRecords,
      serverTotal: finalTotal,
      fetchedCount: cutoffRecords.length,
      declaredTotal: explicitTotalCount,
      pagesFetched,
      hitPageCap,
      dataIntegrity,
      droppedByDelayCutoff: droppedByCutoff
    };
  }

  // ============================================================================
  // 7) COURIERS & ZONE STATS FETCHER
  // ============================================================================
  let latestCachedCouriersById = new Map();

  function normalizeCourierObject(rawRec, fallbackSpId = null) {
    const c = rawRec?.courier || rawRec || {};
    const cid = String(c.id || c.courier_id || "").trim();
    if (!cid) return null;
    const meta = rawRec?.current_state_metadata || c.current_state_metadata || {};
    const veh = rawRec?.vehicle || c.vehicle || {};
    const vehTypeName =
      typeof veh === "string" ? veh : veh.vehicle_type_name || veh.icon || "Bike";
    const vehBagName =
      typeof veh === "object" && veh.vehicle_bag_type_name ? veh.vehicle_bag_type_name : "";
    const vehFull = [vehTypeName, vehBagName].filter(Boolean).join("-");

    let stateTime24h = "";
    const stateTs =
      meta.ended_at ||
      meta.scheduled_break_requested_at ||
      rawRec?.active_shift_started_at ||
      "";
    if (stateTs && !String(stateTs).startsWith("0001-01-01")) {
      const d = new Date(stateTs);
      if (!Number.isNaN(d.getTime())) {
        stateTime24h = d.toLocaleTimeString("en-GB", {
          hour: "2-digit",
          minute: "2-digit",
          hour12: false
        });
      }
    }

    return {
      id: cid,
      courier_id: cid,
      user_id: String(c.user_id || c.userId || ""),
      name: normalizeText(c.name || c.courier_name || `Courier #${cid}`),
      phone_number: normalizeText(c.phone_number || c.phone || c.mobile || ""),
      status: String(c.status || rawRec?.status || "working").toLowerCase(),
      status_until: meta.ended_at || "",
      performed_by: meta.performed_by || "",
      status_reason: meta.reason || "",
      contract_type: c.contract_type || "",
      contract_name: c.contract_name || "",
      vehicle_type: vehTypeName,
      vehicle_full: vehFull || vehTypeName,
      active_orders_count: Number(
        rawRec?.active_delivery_count ?? c.active_delivery_count ?? 0
      ),
      starting_point_id: Number(meta.starting_point_id || fallbackSpId || 0),
      state_time_24h: stateTime24h
    };
  }

  async function fetchCouriersAndStatsForZones(zoneIds) {
    const cleanZoneIds = Array.from(
      new Set((Array.isArray(zoneIds) ? zoneIds : []).map(Number).filter((n) => n > 0))
    );
    const zoneStats = [];
    const dynamicZones = [];

    try {
      const statsRes = await hurrierGet("/dispatcher-dashboard/stats");
      const cities = Array.isArray(statsRes?.cities) ? statsRes.cities : [];
      for (const cityObj of cities) {
        const cName = cityObj.city_name || "Cairo";
        const zones = Array.isArray(cityObj?.zones) ? cityObj.zones : [];
        for (const zObj of zones) {
          const parentZoneDelay = Math.round(Number(zObj?.stat?.delay || 0) * 10) / 10;
          const sps = Array.isArray(zObj?.starting_points) ? zObj.starting_points : [];
          for (const sp of sps) {
            const spId = Number(sp.id);
            if (!spId) continue;
            dynamicZones.push({ id: spId, name: sp.name, city: cName });
            const st = sp.stat || {};
            const spDelay = Math.round(Number(st.delay || 0) * 10) / 10;
            zoneStats.push({
              id: spId,
              name: sp.name,
              city: cName,
              zone_name: zObj.zone_name || "",
              delay: spDelay > 0 ? spDelay : parentZoneDelay,
              zone_delay: parentZoneDelay,
              stat: st
            });
          }
        }
      }
    } catch {}

    const couriersOut = [];
    const seenKeys = new Set();

    for (let i = 0; i < cleanZoneIds.length; i += 6) {
      if (isPriorityUrgentActive()) {
        await waitWhilePriorityUrgent(2200);
      }
      const chunk = cleanZoneIds.slice(i, i + 6);
      const responses = await Promise.all(
        chunk.map((zid) =>
          hurrierGet(`/dispatcher-dashboard/couriers?starting_point_id=${encodeURIComponent(zid)}`)
            .then((data) => ({ zid, list: Array.isArray(data?.couriers) ? data.couriers : [] }))
            .catch(() => ({ zid, list: [] }))
        )
      );
      for (const { zid, list } of responses) {
        for (const rawC of list) {
          const norm = normalizeCourierObject(rawC, zid);
          if (!norm) continue;
          latestCachedCouriersById.set(norm.id, norm);
          const uniqKey = `${zid}:${norm.id}`;
          if (!seenKeys.has(uniqKey)) {
            seenKeys.add(uniqKey);
            couriersOut.push(norm);
          }
        }
      }
    }

    return { couriers: couriersOut, zoneStats, dynamicZones };
  }

  // ============================================================================
  // 9) ULTRA-FAST ON-DEMAND ORDER DETAILS, DELIVERIES (TRANSITIONS) & COURIER
  // ============================================================================
  function isValidOrderObj(d) {
    if (!d || typeof d !== "object") return false;
    const o = d.order || d;
    return Boolean(o.id || o.code || o.order_code || o.status);
  }

  function extractDeliveriesList(d) {
    if (!d) return [];
    if (Array.isArray(d)) return d;
    if (Array.isArray(d.deliveries)) return d.deliveries;
    if (Array.isArray(d.records)) return d.records;
    if (Array.isArray(d.order?.deliveries)) return d.order.deliveries;
    return [];
  }

  const processedOrderReqTimestamps = new Map();
  let lastRiderSearchReqId = "";

  async function processOnDemandRequests() {
    // A) Order Details & Deliveries (Transitions) Requests
    try {
      const reqs = await firebaseReq("GET", "/config/order_detail_reqs");
      if (reqs && typeof reqs === "object") {
        const pendingEntries = Object.entries(reqs).filter(([key, req]) => {
          if (!req || typeof req !== "object") return false;
          const reqAt = Number(req.requestedAt || 0);
          return reqAt > (processedOrderReqTimestamps.get(key) || 0);
        });

        if (pendingEntries.length > 0) {
          priorityUrgentUntil = Date.now() + 2500;
        }

        await Promise.all(
          pendingEntries.map(async ([key, req]) => {
            const reqAt = Number(req.requestedAt || Date.now());
            processedOrderReqTimestamps.set(key, reqAt);

            const code = String(req.code || key || "").trim();
            const safeCodeKey = safeFbKey(code);
            const orderCode = String(req.orderCode || (code ? `HF_EG${code}` : "")).trim();
            const internalOrderId = String(req.internalOrderId || "").trim();
            const explicitDeliveryId = String(req.deliveryId || "").trim();
            const idsToProbe = Array.from(
              new Set([internalOrderId, code, orderCode].filter(Boolean))
            );

            const fetchOrderDetailAnyId = async () => {
              const codesToTry = [];
              if (code) codesToTry.push(code);
              if (orderCode && !codesToTry.includes(orderCode)) codesToTry.push(orderCode);
              for (const cVal of codesToTry) {
                try {
                  const res = await hurrierGetWithRetry(
                    `/dispatcher-dashboard/orders/detail?code=${encodeURIComponent(cVal)}`,
                    2,
                    120
                  );
                  if (isValidOrderObj(res)) return res;
                } catch {}
              }
              for (const probeId of idsToProbe) {
                const hit = await fetchFirstValidOrderEndpoint(
                  () => `/${encodeURIComponent(probeId)}`,
                  isValidOrderObj
                );
                if (hit?.data) return hit.data;
              }
              return null;
            };

            const fetchOrderDeliveriesAnyId = async () => {
              const codesToTry = [];
              if (orderCode) codesToTry.push(orderCode);
              if (code && !codesToTry.includes(code)) codesToTry.push(code);
              for (const cVal of codesToTry) {
                try {
                  const res = await hurrierGetWithRetry(
                    `/dispatcher-dashboard/orders/detail/deliveries?code=${encodeURIComponent(cVal)}`,
                    2,
                    120
                  );
                  if (extractDeliveriesList(res).length > 0) return res;
                } catch {}
              }
              for (const probeId of idsToProbe) {
                const hit = await fetchFirstValidOrderEndpoint(
                  () => `/${encodeURIComponent(probeId)}/deliveries`,
                  (d) => extractDeliveriesList(d).length > 0
                );
                if (hit?.data) return hit.data;
              }
              if (explicitDeliveryId) {
                const delPrefixes = [
                  "/hurrier/deliveries",
                  "/hurrier/v1/deliveries",
                  "/dispatcher-dashboard/deliveries",
                  "/deliveries"
                ];
                for (const dp of delPrefixes) {
                  try {
                    const singleDel = await hurrierGet(
                      `${dp}/${encodeURIComponent(explicitDeliveryId)}`
                    );
                    const dObj = singleDel?.delivery || singleDel;
                    if (dObj && (Array.isArray(dObj.transitions) || dObj.id)) {
                      return { deliveries: [dObj] };
                    }
                  } catch {}
                }
              }
              return null;
            };

            // Both requests are started together (they're independent Hurrier API calls),
            // but we no longer wait for both before writing anything: whichever resolves
            // first — normally the deliveries/transitions log, which Mahmoud wants shown
            // first — gets written to Firebase immediately as its own partial update, so
            // the dashboard can render the movement log before the rest of the modal
            // arrives, instead of the whole modal waiting on everything together.
            const existingCachedPromise = firebaseReq(
              "GET",
              `/order_details/${encodeURIComponent(safeCodeKey)}`
            ).catch(() => null);
            const deliveriesPromise = fetchOrderDeliveriesAnyId().catch(() => null);
            const detailPromise = fetchOrderDetailAnyId().catch(() => null);

            const prevEntry = (await existingCachedPromise) || {};

            // 1) Deliveries / full movement log — highest priority, write the instant
            // it's ready rather than waiting on order detail too.
            let freshDeliveries = await deliveriesPromise;
            if (freshDeliveries) {
              const earlyList = extractDeliveriesList(freshDeliveries);
              const earlyHasDeliveries = earlyList.some(
                (d) => Array.isArray(d?.transitions) && d.transitions.length > 0
              );
              firebaseReq("PUT", `/order_details/${encodeURIComponent(safeCodeKey)}`, {
                code,
                detail: prevEntry.detail || null,
                deliveries: freshDeliveries,
                deliveriesFetched: Boolean(earlyHasDeliveries),
                notFound: false,
                notes: prevEntry.notes || { dispatcher_notes: [] },
                updatedAt: Date.now()
              }).catch(() => {});
            }

            // 2) Order detail — rider/courier, customer, order items, time checks and
            // important details all come back in this single response, so they
            // necessarily arrive together as one group right after the movement log.
            const freshDetail = await detailPromise;

            const embeddedDeliveries =
              freshDetail?.deliveries || freshDetail?.order?.deliveries || null;
            if (
              !freshDeliveries &&
              Array.isArray(embeddedDeliveries) &&
              embeddedDeliveries.length > 0
            ) {
              freshDeliveries = { deliveries: embeddedDeliveries };
            }

            const resolvedOidFromDetail = String(
              freshDetail?.order?.id || freshDetail?.id || ""
            ).trim();
            if (
              !freshDeliveries &&
              resolvedOidFromDetail &&
              !idsToProbe.includes(resolvedOidFromDetail)
            ) {
              const hit2 = await fetchFirstValidOrderEndpoint(
                () => `/${encodeURIComponent(resolvedOidFromDetail)}/deliveries`,
                (d) => extractDeliveriesList(d).length > 0
              );
              if (hit2?.data) freshDeliveries = hit2.data;
            }

            const finalDetail = freshDetail || prevEntry.detail || null;
            const finalDeliveries = freshDeliveries || prevEntry.deliveries || null;
            const embeddedNotes =
              freshDetail?.dispatcher_notes || freshDetail?.order?.dispatcher_notes || null;
            const finalNotes =
              (Array.isArray(embeddedNotes) ? { dispatcher_notes: embeddedNotes } : null) ||
              prevEntry.notes || { dispatcher_notes: [] };

            const delListCheck = extractDeliveriesList(finalDeliveries);
            const hasDeliveries = delListCheck.some(
              (d) => Array.isArray(d?.transitions) && d.transitions.length > 0
            );

            const payload = {
              code,
              detail: finalDetail,
              deliveries: finalDeliveries,
              deliveriesFetched: Boolean(hasDeliveries || finalDetail),
              notFound: false,
              notes: finalNotes,
              updatedAt: Date.now()
            };
            await firebaseReq("PUT", `/order_details/${encodeURIComponent(safeCodeKey)}`, payload);
            priorityUrgentUntil = 0;
            firebaseReq("DELETE", `/config/order_detail_reqs/${encodeURIComponent(key)}`).catch(
              () => {}
            );

            // Non-blocking background notes check
            (async () => {
              try {
                const notePaths = [
                  `/dispatcher-dashboard/orders/detail/notes?code=${encodeURIComponent(orderCode)}`,
                  `/dispatcher-dashboard/orders/detail/notes?code=${encodeURIComponent(code)}`
                ];
                for (const np of notePaths) {
                  try {
                    const nData = await hurrierGet(np);
                    const nArr = Array.isArray(nData?.dispatcher_notes)
                      ? nData.dispatcher_notes
                      : Array.isArray(nData)
                      ? nData
                      : null;
                    if (nArr && nArr.length > 0) {
                      await firebaseReq("PATCH", `/order_details/${encodeURIComponent(safeCodeKey)}`, {
                        notes: { dispatcher_notes: nArr },
                        updatedAt: Date.now()
                      });
                      break;
                    }
                  } catch {}
                }
              } catch {}
            })();
          })
        );
      }
    } catch {}

    // B) On-Demand Courier Profile Requests (queue, not a single slot)
    // This used to be ONE shared key (/config/courier_detail_req): fine for one courier
    // card at a time, but when the dashboard needs several DIFFERENT couriers' phone
    // numbers at once (bulk-copying a follow-up message for multiple selected orders),
    // each request would overwrite the previous one before the feeder's next 120ms tick —
    // so most of those lookups were silently lost and the dashboard just burned its full
    // ~6s polling timeout waiting for a response that was never coming, one order at a
    // time, which is exactly what made bulk-copy of several orders take a minute or more.
    // Each request now gets its own slot keyed by courier ID, so distinct lookups can't
    // clobber each other and several can be resolved together in the same tick.
    try {
      const cReqs = await firebaseReq("GET", "/config/courier_detail_reqs");
      if (cReqs && typeof cReqs === "object") {
        const pending = Object.entries(cReqs).filter(
          ([, v]) => v && v.courierId && Number(v.requestedAt || 0) > 0
        );
        // Cap per tick so a very large bulk-select doesn't fire a huge burst of Hurrier
        // requests all at once — the rest are simply picked up on the next 120ms tick.
        const batch = pending.slice(0, 6);
        await Promise.all(
          batch.map(async ([reqKey, v]) => {
            const cid = String(v.courierId).trim();
            const safeCidKey = safeFbKey(cid);
            const cachedC = latestCachedCouriersById.get(cid);
            let detailData = null;

            if (!cachedC) {
              const detailCandidates = [
                `/dispatcher-dashboard/couriers/${encodeURIComponent(cid)}`,
                `/couriers/${encodeURIComponent(cid)}`
              ];
              for (const p of detailCandidates) {
                try {
                  const res = await hurrierGet(p);
                  if (res && (res.id || res.courier?.id || res.user_id || res.courier?.user_id)) {
                    detailData = res;
                    break;
                  }
                } catch {}
              }
            }

            const unwrapped = detailData?.courier || detailData || cachedC || {};
            const norm = normalizeCourierObject({ courier: unwrapped }, cachedC?.starting_point_id);

            await firebaseReq("PUT", `/courier_details/${encodeURIComponent(safeCidKey)}`, {
              courier: unwrapped,
              balance: null,
              normalized: norm
                ? {
                    courierId: norm.id,
                    userId: norm.user_id,
                    name: norm.name,
                    phone: norm.phone_number,
                    rawStatus: norm.status,
                    status: norm.status,
                    statusUntil: norm.status_until,
                    performedBy: norm.performed_by,
                    statusReason: norm.status_reason,
                    contract: norm.contract_type,
                    vehicle: norm.vehicle_full,
                    balance: null
                  }
                : null,
              requestedAt: Number(v.requestedAt),
              updatedAt: Date.now()
            }).catch(() => {});

            firebaseReq("DELETE", `/config/courier_detail_reqs/${reqKey}`).catch(() => {});
          })
        );
      }
    } catch {}

    // C) Live Rider Search Request
    try {
      const rsReq = await firebaseReq("GET", "/config/rider_search_req");
      if (rsReq && rsReq.reqId && rsReq.reqId !== lastRiderSearchReqId && rsReq.query) {
        lastRiderSearchReqId = rsReq.reqId;
        const rawQ = String(rsReq.query).trim();
        const qLower = rawQ.toLowerCase();
        const resultsMap = new Map();

        const addMatch = (norm) => {
          if (!norm || resultsMap.has(norm.id)) return;
          resultsMap.set(norm.id, {
            courierId: norm.id,
            userId: norm.user_id,
            name: norm.name,
            phone: norm.phone_number,
            status: norm.status,
            statusUntil: norm.status_until,
            statusReason: norm.status_reason
          });
        };

        for (const norm of latestCachedCouriersById.values()) {
          if (
            norm.id === rawQ ||
            norm.user_id === rawQ ||
            (norm.phone_number && norm.phone_number.includes(rawQ.replace(/^0+/, ""))) ||
            norm.name.toLowerCase().includes(qLower)
          ) {
            addMatch(norm);
          }
        }

        try {
          const apiSearch = await hurrierGet(
            `/dispatcher-dashboard/couriers?search=${encodeURIComponent(rawQ)}`
          );
          const arr = Array.isArray(apiSearch?.couriers)
            ? apiSearch.couriers
            : Array.isArray(apiSearch?.records)
            ? apiSearch.records
            : [];
          for (const item of arr) {
            const norm = normalizeCourierObject(item);
            if (norm) {
              latestCachedCouriersById.set(norm.id, norm);
              addMatch(norm);
            }
          }
        } catch {}

        await firebaseReq("PUT", "/config/rider_search_res", {
          reqId: rsReq.reqId,
          results: Array.from(resultsMap.values()),
          updatedAt: Date.now()
        });
      }
    } catch {}
  }

  // ============================================================================
  // 10) MULTI-TAB LOCK, LEADER ELECTION & MAIN 2-SECOND LIVE SYNC LOOP
  // ============================================================================
  const TAB_ID = `tab_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const FEEDER_ID = `feeder_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const FEEDER_STARTED_AT = Date.now();
  // How long a feeder is still trusted as "healthy" after its last successful write before
  // another feeder (e.g. a second admin's Hurrier tab) takes over its sessions. Lowered from
  // 20000ms — that window meant a feeder whose tab had already been closed/navigated away
  // could still be picked as the leader for up to 20s, during which nothing got refreshed.
  const STALE_DATA_FAILOVER_MS = 10000;
  const LOCAL_LOCK_KEY = "hurrier_live_sync_local_tab_lock";
  // How fresh the lock's timestamp must be to be respected, how long since the lock
  // owner's last successful Firebase write before it's considered stalled, and how often
  // a dedicated heartbeat (independent of the heavier mainSyncLoop) refreshes it. Lowered
  // from the previous 9000/15000ms so a second Hurrier tab in the same browser takes over
  // within a few seconds of the active tab being closed or navigated away, instead of up
  // to ~9-15s of "errors"/no feeder while switching between tabs.
  const LOCAL_LOCK_FRESH_MS = 4000;
  const LOCAL_LOCK_STALLED_MS = 7000;
  const LOCAL_LOCK_HEARTBEAT_MS = 1200;
  // v10.50 traffic controls (no effect on the bundle shape):
  // - Dispatched and Queued are published every Nth cycle; Active every cycle.
  // - A status array identical to the last accepted write is left out of the PATCH.
  const FAST_ON_DEMAND_POLL_MS = 1000;
  const SLOW_STATUS_WRITE_EVERY_N_CYCLES = 3;
  // Safety belt for the skip above: every Nth cycle the array is sent whether or not it
  // matches, so any drift between "what we think Firebase holds" and what it actually holds
  // heals itself inside two minutes. Costs about 1.7 percent of the array traffic.
  const FULL_ARRAY_RESYNC_EVERY_N_CYCLES = 60;
  // v10.51: a dashboard build that reports at least this version in its heartbeat gets the
  // keyed bundle shape. Anything older, or a session that has not reported a version at all
  // (a tab opened seconds ago, or a build from before this change), keeps the array.
  const KEYED_SHAPE_MIN_DASH_VERSION = "10.51";
  // A full rewrite of every record, for the same reason as the array resync above.
  const KEYED_RESYNC_EVERY_N_CYCLES = 60;
  let ownsLocalTabLock = true;
  let isCurrentLeader = true;
  let isRelayLeader = true;
  let lastDataSuccessAt = 0;
  let latestUnionZoneIds = [];
  let latestActiveSessionsSnapshot = [];
  // Reported in every bundle write instead of the live Date.now()-mainLoopStartedAt: that
  // live value restarts near 0 at the beginning of every new cycle (Active round writes
  // first), so the dashboard's "feeder busy" message kept flickering off and restarting its
  // count instead of showing one steady number. This holds the PREVIOUS fully-completed
  // cycle's total duration, which only changes once per cycle, right at the end of it —
  // so it stays constant and readable throughout the whole following cycle.
  let lastCompletedCycleDurationMs = 0;

  // Couriers/zoneStats change far less often than live order queues, and fetching them
  // for every zone on every 2s tick was the single heaviest part of each cycle when many
  // zones are selected. Cache the result and only refetch every COURIERS_REFRESH_INTERVAL_MS
  // (or immediately if the set of zones being served changes), freeing most cycles to focus
  // purely on Queued/Dispatched/Active — which is what actually needs to stay near-live.
  const COURIERS_REFRESH_INTERVAL_MS = 6000;
  let cachedCouriersResult = { couriers: [], zoneStats: [], dynamicZones: [] };

  // v10.59: which couriers are actually on the board. The zone-matched courier list only
  // contains riders whose own starting_point_id is one of the session's zones, so a rider
  // from another zone who is holding one of his orders never reached the dashboard and its
  // phone could not be shown. These ids come from the records that were just published.
  // sessionId -> Map(courierId -> lastSeenMs)
  const assignedCouriersBySession = new Map();
  // Courier ids whose detail came back without a phone, or failed: do not ask again for a
  // while, or we would hammer the endpoint every two seconds for a number that does not exist.
  const courierPhoneCooldown = new Map();
  const ASSIGNED_COURIER_TTL_MS = 10 * 60 * 1000;
  const COURIER_PHONE_COOLDOWN_MS = 10 * 60 * 1000;
  const COURIER_PHONE_FETCH_PER_CYCLE = 8;
  // What we last wrote per session, so an unchanged map is not resent every cycle.
  const lastCourierPhonesJson = new Map();
  const lastCourierPhoneStats = new Map();
  let cachedCouriersZonesKey = "";
  let cachedCouriersAt = 0;

  function acquireLocalTabLock(refreshOnlyIfOwned = false) {
    try {
      const now = Date.now();
      const raw = window.localStorage.getItem(LOCAL_LOCK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.tabId && parsed.tabId !== TAB_ID) {
          const lockAge = now - Number(parsed.ts || 0);
          const otherLastOk = Number(parsed.lastOk || 0);
          const otherStalled = otherLastOk > 0 && now - otherLastOk > LOCAL_LOCK_STALLED_MS;
          const iAmVisibleOtherHidden = !document.hidden && parsed.isVisible === false;
          if (lockAge < LOCAL_LOCK_FRESH_MS && !otherStalled && !iAmVisibleOtherHidden) {
            ownsLocalTabLock = false;
            return false;
          }
        }
      }
      if (!refreshOnlyIfOwned || ownsLocalTabLock) {
        window.localStorage.setItem(
          LOCAL_LOCK_KEY,
          JSON.stringify({
            tabId: TAB_ID,
            ts: now,
            isVisible: !document.hidden,
            lastOk: lastDataSuccessAt
          })
        );
        ownsLocalTabLock = true;
      }
      return ownsLocalTabLock;
    } catch {
      ownsLocalTabLock = true;
      return true;
    }
  }

  function releaseThisTabLockAndFeeder() {
    try {
      const raw = window.localStorage.getItem(LOCAL_LOCK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.tabId === TAB_ID) {
          window.localStorage.removeItem(LOCAL_LOCK_KEY);
        }
      }
    } catch {}
    try {
      firebaseReq("DELETE", `/config/feeders/${encodeURIComponent(FEEDER_ID)}`).catch(() => {});
    } catch {}
  }

  // beforeunload is not fired reliably for every way a tab can go away (e.g. a backgrounded
  // tab discarded by Chrome to save memory, or bfcache navigations). pagehide fires in more
  // of those cases, so register both — releaseThisTabLockAndFeeder() is idempotent either way.
  window.addEventListener("beforeunload", releaseThisTabLockAndFeeder);
  window.addEventListener("pagehide", releaseThisTabLockAndFeeder);

  // ---------------------------------------------------------------------------------------
  // v10.54 ZONE NAME RESOLUTION, SHIPPED SWITCHED OFF.
  //
  // Hurrier's live feed gives each order its zone as a NAME and no zone id, so an id-only
  // filter can never tell one captain's work from another's: it sees no id, keeps the
  // record, and every session receives the union. This resolves the name to a zone using
  // the name list the dashboard publishes for its own session (the exact list it matches
  // with), falling back to Hurrier's own /stats catalog, and fails closed on anything it
  // cannot place.
  //
  //   off     - identical to v10.53. Ids only, keep when unknown. Counters still run.
  //   resolve - keep only records that resolve to one of the session's own zones.
  //   order   - resolve, and also keep every leg of an order that resolves.
  //
  // Nothing here filters unless config/zoneFilterMode says resolve or order.
  // ---------------------------------------------------------------------------------------
  let zoneFilterMode = "order";
  const ZONE_FILTER_MODES = ["off", "resolve", "order"];

  function stripSpSuffix(v) {
    return String(v || "").replace(/\s+sp$/i, "").trim();
  }
  function zoneNameKey(v) {
    return normalizeText(v).toLowerCase();
  }
  function zoneCityKey(v) {
    const c = zoneNameKey(v);
    if (!c) return "";
    if (c.includes("alex") || c.includes("إسكندر") || c.includes("اسكندر")) return "alexandria";
    if (
      c.includes("cairo") ||
      c.includes("قاهر") ||
      c.includes("giza") ||
      c.includes("جيز") ||
      c.includes("october") ||
      c.includes("أكتوبر") ||
      c.includes("اكتوبر") ||
      c.includes("حلوان") ||
      c.includes("معادي")
    ) {
      return "cairo";
    }
    return c;
  }
  function recordStartingPoints(rec) {
    const order = rec?.order || {};
    if (Array.isArray(rec?.starting_points)) return rec.starting_points;
    if (Array.isArray(order?.drop_off_address?.starting_points)) return order.drop_off_address.starting_points;
    if (Array.isArray(order?.dropoff_address?.starting_points)) return order.dropoff_address.starting_points;
    return [];
  }
  function recordZoneIds(rec) {
    return recordStartingPoints(rec)
      .map((sp) => (sp && typeof sp === "object" && sp.id ? Number(sp.id) : 0))
      .filter((n) => n > 0);
  }
  function recordZoneNames(rec) {
    return recordStartingPoints(rec)
      .map((sp) => zoneNameKey(typeof sp === "string" ? sp : sp?.name))
      .filter(Boolean);
  }
  function recordCityKey(rec) {
    const order = rec?.order || {};
    const drop = order.dropoff_address || order.drop_off_address || {};
    return zoneCityKey(drop.city || drop.city_name || "");
  }
  function recordOrderKey(rec) {
    return String(rec?.order?.id || rec?.id || "").trim();
  }

  function buildZoneContext(sess) {
    const ids = Array.isArray(sess?.zoneIds) ? sess.zoneIds.map(Number).filter((n) => n > 0) : [];
    const idSet = new Set(ids);
    const publishedNames = Array.isArray(sess?.zoneNames)
      ? sess.zoneNames.map(zoneNameKey).filter(Boolean)
      : [];
    const flags = sess?.zoneNameFlags && typeof sess.zoneNameFlags === "object" ? sess.zoneNameFlags : {};
    const catalog = Array.isArray(cachedCouriersResult?.dynamicZones) ? cachedCouriersResult.dynamicZones : [];
    const nameCities = new Map();
    const myNameCities = new Map();
    for (const z of catalog) {
      const nk = zoneNameKey(z?.name);
      if (!nk) continue;
      const ck = zoneCityKey(z?.city);
      if (!nameCities.has(nk)) nameCities.set(nk, new Set());
      if (ck) nameCities.get(nk).add(ck);
      if (idSet.has(Number(z?.id))) {
        if (!myNameCities.has(nk)) myNameCities.set(nk, new Set());
        if (ck) myNameCities.get(nk).add(ck);
      }
    }
    // Does the catalog name EVERY zone this session has? A partial list would silently
    // drop the zones it does not know, so it is only trusted when it is complete.
    const catalogNamedIds = new Set(
      catalog
        .filter((z) => zoneNameKey(z?.name))
        .map((z) => Number(z?.id))
        .filter((n) => n > 0)
    );
    const catalogComplete = ids.every((id) => catalogNamedIds.has(id));
    let names = publishedNames;
    let source = publishedNames.length > 0 ? "session" : "none";
    if (names.length === 0) {
      const fromCatalog = [];
      for (const z of catalog) {
        if (idSet.has(Number(z?.id))) {
          const nk = zoneNameKey(z?.name);
          if (nk && !fromCatalog.includes(nk)) fromCatalog.push(nk);
        }
      }
      names = catalogComplete ? fromCatalog : [];
      source = names.length > 0 ? "catalog" : "none";
    }
    // v10.58: which zone names did he actually select? The published list can carry a
    // synthetic entry ("manial" is appended by the dashboard whenever any Manial-family id
    // is selected), so it cannot answer "is this order in one of MY zones". Prefer the
    // dashboard's own selected-name list, then the catalog for his ids, and only then the
    // published list.
    const fromSession = Array.isArray(sess?.zoneNamesSelected)
      ? sess.zoneNamesSelected.map(zoneNameKey).filter(Boolean)
      : [];
    let selectedNames = Array.from(new Set(fromSession));
    let selectedNamesSource = "session";
    if (selectedNames.length === 0) {
      selectedNames = Array.from(
        new Set(
          catalog
            .filter((z) => idSet.has(Number(z?.id)))
            .map((z) => zoneNameKey(z?.name))
            .filter(Boolean)
        )
      );
      selectedNamesSource = selectedNames.length > 0 ? "catalog" : "published";
    }
    if (selectedNames.length === 0) selectedNames = publishedNames;
    return {
      idSet,
      names,
      flags,
      nameCities,
      myNameCities,
      source,
      catalogComplete,
      selectedNames,
      selectedNamesSource
    };
  }

  // One place decides whether a record belongs to a session. The dry-run counters and the
  // live filter both call this, so the numbers can never describe a rule we do not ship.
  function classifyRecordZone(rec, ctx) {
    const ids = recordZoneIds(rec);
    const names = recordZoneNames(rec);
    if (ids.some((id) => ctx.idSet.has(id))) return { keep: true, reason: "id" };
    let ambiguous = false;
    for (const nk of names) {
      if (ctx.flags.manial && nk.includes("manial")) return { keep: true, reason: "name" };
      if (ctx.flags.tahrir && nk.startsWith("tahrir")) return { keep: true, reason: "name" };
      const hit = ctx.names.some((sz) => nk === sz || stripSpSuffix(nk) === stripSpSuffix(sz));
      if (!hit) continue;
      // A name that exists in more than one city is only his if the record sits in the
      // city of HIS zone with that name. No city on the record, or no city known for his
      // zone, means we cannot place it: fail closed and count it.
      const cities = ctx.nameCities.get(nk);
      if (cities && cities.size > 1) {
        const recCity = recordCityKey(rec);
        const myCities = ctx.myNameCities.get(nk);
        const hisCity = Boolean(recCity && myCities && myCities.size > 0 && myCities.has(recCity));
        if (!hisCity) {
          ambiguous = true;
          continue;
        }
      }
      return { keep: true, reason: "name" };
    }
    // v10.56: a name that exists in two cities is counted, not dropped. The dashboard
    // ignores the city and shows these records, so dropping them here would hide an order
    // his own board displays. Only a record that positively names a zone that is not his
    // is ever dropped.
    if (ambiguous) return { keep: true, reason: "ambiguous" };
    if (ids.length > 0) return { keep: false, reason: "foreignId" };
    if (names.length > 0) return { keep: false, reason: "nameNoMatch" };
    // v10.56: a record with no zone data at all cannot be placed on anyone, and the
    // dashboard keeps it (matchesZoneFilter returns true when the item has no zone), so
    // keeping it here is what makes the board and the feeder agree.
    return { keep: true, reason: "noZone" };
  }

  // v10.56: a split order can put one leg in a zone of his and another leg in someone
  // else's, and the three status lists are fetched and written independently — each PATCHes
  // its own slice the moment it resolves, so waiting for all three would bring back the
  // stale-heartbeat problem that made a second feeder declare an emergency takeover. Keep
  // the verdicts across cycles instead: once any leg of an order resolves to his zone, the
  // other legs of that order stay on the board too.
  const ORDER_VERDICT_TTL_MS = 15 * 60 * 1000;
  const ORDER_VERDICT_CAP = 20000;
  const orderVerdicts = new Map();
  function noteOrderVerdict(sessionId, orderKey, at) {
    if (!orderKey) return;
    if (orderVerdicts.size >= ORDER_VERDICT_CAP) orderVerdicts.clear();
    orderVerdicts.set(`${sessionId}|${orderKey}`, at);
  }
  function hasOrderVerdict(sessionId, orderKey, at) {
    if (!orderKey) return false;
    const t = orderVerdicts.get(`${sessionId}|${orderKey}`);
    return typeof t === "number" && at - t <= ORDER_VERDICT_TTL_MS;
  }
  function pruneOrderVerdicts(at) {
    for (const [k, t] of orderVerdicts) {
      if (at - t > ORDER_VERDICT_TTL_MS) orderVerdicts.delete(k);
    }
  }

  // v10.58: a record is "family only" when it sits on the board solely because of the
  // contains/startsWith rule above and exact matching would have dropped it. This is
  // counted, never used to filter, so this build behaves exactly like 10.57.
  function familyOnlyZoneName(rec, ctx) {
    if (!ctx || !ctx.names || ctx.names.length === 0) return "";
    if (!ctx.flags.manial && !ctx.flags.tahrir) return "";
    const names = recordZoneNames(rec);
    if (names.length === 0) return "";
    let family = "";
    for (const nk of names) {
      const exact = ctx.names.some((sz) => nk === sz || stripSpSuffix(nk) === stripSpSuffix(sz));
      if (exact) return "";
      if (!family) {
        if (ctx.flags.manial && nk.includes("manial")) family = nk;
        else if (ctx.flags.tahrir && nk.startsWith("tahrir")) family = nk;
      }
    }
    return family;
  }

  // v10.53 behaviour, kept verbatim for mode "off": ids only, keep when the zone is unknown.
  function filterRecordByZones(rec, targetZoneIds) {
    if (!Array.isArray(targetZoneIds) || targetZoneIds.length === 0) return true;
    const idSet = new Set(targetZoneIds.map(Number));
    const sps = recordStartingPoints(rec);
    if (sps.length === 0) return true;
    return sps.some((sp) => {
      if (sp && typeof sp === "object" && sp.id) {
        return idSet.has(Number(sp.id));
      }
      return true;
    });
  }

  // v10.54: the counters now describe the rule we intend to ship (name resolution), not the
  // id-only rule that can never match Hurrier's name-only payload. They run on every cycle
  // regardless of mode, so the numbers describe a filter that is switched off.
  function zoneAuditForRecords(records, classes, info) {
    const a = {
      arrived: 0,
      hasZoneId: 0,
      noZone: 0,
      nameOnlySp: 0,
      idMatchOnly: 0,
      nameMatchOnly: 0,
      resolvesToMyZone: 0,
      nameNoMatch: 0,
      nameNoMatchMyCourier: 0,
      nameAmbiguousCity: 0,
      foreignById: 0,
      splitLegsPulledIn: 0,
      familyOnlyKept: 0,
      familyOnlyNames: {},
      keptNameCounts: {},
      keptInsideSelection: 0,
      keptOutsideSelection: 0,
      projectedKept: 0,
      projectedDropped: 0,
      droppedLooksReal: 0,
      droppedSplit: 0,
      // kept for the older columns and for the rollup totals
      mine: 0,
      withZoneId: 0,
      idlessOnly: 0,
      foreignOnly: 0,
      strictWouldDrop: 0
    };
    const lists = { dropped: [], real: [], noZone: [], idless: [], foreign: [] };
    const rid = (rec) => String(rec?.id || rec?.order?.id || "").trim();
    for (let i = 0; i < records.length; i++) {
      const rec = records[i];
      const cls = classes[i] || { keep: false, reason: "noZone" };
      const ids = recordZoneIds(rec);
      const names = recordZoneNames(rec);
      a.arrived += 1;
      if (ids.length > 0) {
        a.hasZoneId += 1;
        a.withZoneId += 1;
      }
      if (names.length > 0 && ids.length === 0) a.idlessOnly += 1;
      if (recordStartingPoints(rec).length === 0) {
        a.noZone += 1;
        if (rid(rec)) lists.noZone.push(rid(rec));
      }
      if (recordStartingPoints(rec).some((sp) => !(sp && typeof sp === "object" && sp.id))) {
        a.nameOnlySp += 1;
      }
      if (cls.reason === "id") {
        a.idMatchOnly += 1;
        a.mine += 1;
      } else if (cls.reason === "name") {
        a.nameMatchOnly += 1;
      } else if (cls.reason === "nameNoMatch") {
        a.nameNoMatch += 1;
        const nmCid = String(rec?.courier_id || "").trim();
        if (nmCid && info.hisCourierIds && info.hisCourierIds.has(nmCid)) a.nameNoMatchMyCourier += 1;
      } else if (cls.reason === "ambiguous") {
        a.nameAmbiguousCity += 1;
      } else if (cls.reason === "foreignId") {
        a.foreignById += 1;
        a.foreignOnly += 1;
        if (rid(rec)) lists.foreign.push(rid(rec));
      }
      if (cls.reason === "nameNoMatch" || cls.reason === "ambiguous") {
        if (rid(rec)) lists.idless.push(rid(rec));
      }
      // v10.58 counter: kept, but only because of the family rule. Broken out per zone
      // name so the panel shows which siblings are really on the board.
      if (cls.keep) {
        const uniqNames = Array.from(new Set(recordZoneNames(rec)));
        for (const nm of uniqNames) a.keptNameCounts[nm] = (a.keptNameCounts[nm] || 0) + 1;
        const sel = info.ctx.selectedNames || [];
        const inside = uniqNames.some((nk) =>
          sel.some((sz) => nk === sz || stripSpSuffix(nk) === stripSpSuffix(sz))
        );
        if (inside) a.keptInsideSelection += 1;
        else a.keptOutsideSelection += 1;
        const famOnly = familyOnlyZoneName(rec, info.ctx);
        if (famOnly) {
          a.familyOnlyKept += 1;
          a.familyOnlyNames[famOnly] = (a.familyOnlyNames[famOnly] || 0) + 1;
        }
      }
      if (info.orderKeep[i]) {
        a.projectedKept += 1;
        if (!info.strictKeep[i]) a.splitLegsPulledIn += 1;
      } else {
        a.projectedDropped += 1;
        if (rid(rec)) lists.dropped.push(rid(rec));
        const courier = String(rec?.courier_name || rec?.courier_id || "").trim();
        const hasCourier =
          Boolean(courier) &&
          courier !== "-" &&
          courier !== "Assigning..." &&
          courier !== "Pending Acceptance";
        const mins = minutesUntilDeadline(rec);
        const alreadyLate = Number.isFinite(mins) && mins < 0;
        if (hasCourier && alreadyLate) {
          a.droppedLooksReal += 1;
          if (rid(rec)) lists.real.push(rid(rec));
        }
        const isSplit =
          rec?.is_primary === false ||
          (Array.isArray(rec?.order?.tags) && rec.order.tags.includes("split_order"));
        if (isSplit) a.droppedSplit += 1;
      }
    }
    a.resolvesToMyZone = a.idMatchOnly + a.nameMatchOnly;
    a.strictWouldDrop = a.arrived - a.resolvesToMyZone;
    a.zoneNamesPublished = info.ctx.source === "session";
    a.zoneNameCount = info.ctx.names.length;
    a.zoneNameSource = info.ctx.source;
    a.zoneFilterMode = info.mode;
    a.couriersKnown = info.hisCourierIds ? info.hisCourierIds.size : 0;
    a.selectedNames = info.ctx.selectedNames || [];
    a.selectedNamesSource = info.ctx.selectedNamesSource || "";
    // What the strict rule would have dropped for being ambiguous between two cities.
    a.strictWouldDropAmbiguous = a.nameAmbiguousCity;
    return { counts: a, lists };
  }

  // v10.53: distinct-order totals for the current day, so a day of cycles cannot inflate the
  // number by counting the same order every 2 seconds. Reset when the local date changes.
  const ZONE_AUDIT_DAY_CAP = 20000;
  let zoneAuditDay = { dayKey: "", byKey: new Map() };
  function zoneAuditDayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
  }
  function mergeZoneAuditDay(sessionId, statusKey, lists) {
    const key = zoneAuditDayKey();
    if (zoneAuditDay.dayKey !== key) zoneAuditDay = { dayKey: key, byKey: new Map() };
    const mapKey = `${sessionId}|${statusKey}`;
    let entry = zoneAuditDay.byKey.get(mapKey);
    if (!entry) {
      entry = { dropped: new Set(), real: new Set(), noZone: new Set(), idless: new Set(), foreign: new Set(), capped: false };
      zoneAuditDay.byKey.set(mapKey, entry);
    }
    for (const field of ["dropped", "real", "noZone", "idless", "foreign"]) {
      const set = entry[field];
      for (const id of lists[field] || []) {
        if (set.size >= ZONE_AUDIT_DAY_CAP) {
          entry.capped = true;
          break;
        }
        set.add(id);
      }
    }
    return {
      dayKey: zoneAuditDay.dayKey,
      droppedToday: entry.dropped.size,
      looksRealToday: entry.real.size,
      noZoneToday: entry.noZone.size,
      idlessToday: entry.idless.size,
      foreignToday: entry.foreign.size,
      dayCapped: entry.capped
    };
  }

  // Latest audit per session+status, used to publish one rollup the dashboard can read.
  const zoneAuditLatest = new Map();

  let isMainLoopRunning = false;
  let mainLoopStartedAt = 0;
  // v10.50: cycles completed, used only to decide which cycles publish the slow statuses.
  let completedCycleCount = 0;
  // v10.50: the exact array JSON Firebase last accepted, per session+status. When the array
  // for a status is byte-identical to this, the whole board is not resent — only the small
  // liveness/count fields are. Keyed by sessionId|statusKey; cleared on a failed write so a
  // rejected payload is never treated as published.
  const lastAcceptedArrayJson = new Map();
  // v10.51: what this feeder last wrote for a session+status, in whichever shape that
  // session asked for, so the next cycle can send only the difference.
  //   { mode: "array", arrayJson }
  //   { mode: "keyed", orderJson, records: Map(id -> { json, key }) }
  const sessionShapeState = new Map();

  async function mainSyncLoop() {
    if (isMainLoopRunning) {
      if (ownsLocalTabLock) {
        acquireLocalTabLock(true);
      }
      if (mainLoopStartedAt && Date.now() - mainLoopStartedAt > 45000) {
        isMainLoopRunning = false;
      } else {
        return;
      }
    }
    if (!acquireLocalTabLock(false)) {
      setBadge("#64748b", `v${SCRIPT_VERSION} [2nd Tab Standby]`);
      return;
    }

    const bridge = readStoredAuthBridge();
    if (!bridge || !bridge.idToken) {
      setBadge("#d97706", `v${SCRIPT_VERSION} • Open Dashboard Tab Once`);
      return;
    }

    isMainLoopRunning = true;
    mainLoopStartedAt = Date.now();
    try {
      const myEmail = String(getBridgedLeaderEmail() || "").trim().toLowerCase();
      const now = Date.now();

      await firebaseReq("PUT", `/config/feeders/${encodeURIComponent(FEEDER_ID)}`, {
        feederId: FEEDER_ID,
        email: myEmail,
        isVisible: !document.hidden,
        startedAt: FEEDER_STARTED_AT,
        lastDataSuccessAt,
        updatedAt: now
      }).catch(() => {});

      let sessionsReadFailed = false;
      let sessionsReadErr = "";
      // One timestamp for the whole cycle. It used to be Date.now() in each of the four
      // PATCHes below, so the bundle's updatedAt changed four times per cycle and every
      // listening dashboard was told about each one. One stamp per cycle carries the same
      // meaning — the feeder is alive and this is the cycle it just finished — for a quarter
      // of the writes.
      const cycleStamp = Date.now();

      const [sessionsRaw, feedersRaw, partsConfigRaw] = await Promise.all([
        firebaseReq("GET", "/active_sessions").catch((e) => {
          sessionsReadFailed = true;
          sessionsReadErr = e?.message || "ERR";
          return {};
        }),
        firebaseReq("GET", "/config/feeders").catch(() => ({})),
        // v11.0-test: the switch that keeps the old bundle being written while a
        // parts dashboard is tested beside it, plus any dashboard asking for a
        // full resync. One small read per cycle for every session at once.
        firebaseReq("GET", "/config/parts_test").catch(() => ({}))
      ]);
      const partsConfig = partsConfigRaw && typeof partsConfigRaw === "object" ? partsConfigRaw : {};
      partsDualWrite = Boolean(partsConfig.dualWrite);
      partsDiagFields = partsConfig.diagFields === false ? false : true;
      latestResyncReqs =
        partsConfig.resyncReqs && typeof partsConfig.resyncReqs === "object"
          ? partsConfig.resyncReqs
          : {};

      const sessionsObj = sessionsRaw || {};
      const activeSessions = Object.values(sessionsObj).filter(
        (s) => s && s.sessionId && now - Number(s.lastSeen || 0) < 35000
      );

      if (sessionsReadFailed) {
        setBadge(
          "#b91c1c",
          `v${SCRIPT_VERSION} • Firebase Read Error (${sessionsReadErr}) — Refresh Dashboard`
        );
        return;
      }

      const isFeederDataHealthy = (fVal, refNow) => {
        const lastOk = Number(fVal?.lastDataSuccessAt || 0);
        if (lastOk > 0) {
          return refNow - lastOk <= STALE_DATA_FAILOVER_MS;
        }
        const started = Number(fVal?.startedAt || fVal?.updatedAt || 0);
        return refNow - started <= STALE_DATA_FAILOVER_MS;
      };

      const feedersObj = feedersRaw && typeof feedersRaw === "object" ? feedersRaw : {};
      const activeFeeders = [];
      for (const [fKey, fVal] of Object.entries(feedersObj)) {
        if (!fVal || !fVal.feederId) continue;
        const age = now - Number(fVal.updatedAt || 0);
        if (age < 9500) {
          activeFeeders.push({
            ...fVal,
            isHealthy: isFeederDataHealthy(fVal, now)
          });
        } else if (age > 18000) {
          firebaseReq("DELETE", `/config/feeders/${encodeURIComponent(fKey)}`).catch(() => {});
        }
      }
      if (!activeFeeders.some((f) => f.feederId === FEEDER_ID)) {
        const selfObj = {
          feederId: FEEDER_ID,
          email: myEmail,
          isVisible: !document.hidden,
          startedAt: FEEDER_STARTED_AT,
          lastDataSuccessAt,
          updatedAt: now
        };
        activeFeeders.push({
          ...selfObj,
          isHealthy: isFeederDataHealthy(selfObj, now)
        });
      }

      activeFeeders.sort((a, b) => {
        const healthDiff = (b.isHealthy ? 1 : 0) - (a.isHealthy ? 1 : 0);
        if (healthDiff !== 0) return healthDiff;
        const visDiff = (b.isVisible ? 1 : 0) - (a.isVisible ? 1 : 0);
        if (visDiff !== 0) return visDiff;
        return String(a.feederId).localeCompare(String(b.feederId));
      });

      const primaryRelayFeeder = activeFeeders[0];
      isRelayLeader = !primaryRelayFeeder || primaryRelayFeeder.feederId === FEEDER_ID;
      isCurrentLeader = true;

      const healthyFeederEmails = new Set(
        activeFeeders
          .filter((f) => f.isHealthy)
          .map((f) => String(f.email || "").trim().toLowerCase())
          .filter(Boolean)
      );
      const sameEmailFeeders = activeFeeders.filter(
        (f) => String(f.email || "").trim().toLowerCase() === myEmail
      );
      const isPrimaryForMyEmail =
        !myEmail || sameEmailFeeders.length === 0 || sameEmailFeeders[0].feederId === FEEDER_ID;

      let targetSessions = activeSessions.filter((s) => {
        const sEmail = String(s.email || "").trim().toLowerCase();
        if (myEmail && sEmail === myEmail) {
          return isPrimaryForMyEmail;
        }
        if (isRelayLeader && (!sEmail || !healthyFeederEmails.has(sEmail))) {
          return true;
        }
        return false;
      });

      const buildUnionZones = (sessList) => {
        const set = new Set();
        for (const s of sessList) {
          if (Array.isArray(s.zoneIds)) {
            s.zoneIds.forEach((zid) => {
              const n = Number(zid);
              if (n > 0) set.add(n);
            });
          }
        }
        return Array.from(set);
      };
      let unionZoneIds = buildUnionZones(targetSessions);
      latestUnionZoneIds = unionZoneIds;
      latestActiveSessionsSnapshot = activeSessions;

      let emergencyTakeover = false;
      if (activeSessions.length > 0 && unionZoneIds.length === 0) {
        try {
          const hb = await firebaseReq("GET", "/config/bundle_feed_heartbeat");
          const hbUpdatedAt = Number(hb?.updatedAt || 0);
          if (!hbUpdatedAt || now - hbUpdatedAt > 40000) emergencyTakeover = true;
        } catch {
          emergencyTakeover = true;
        }
      }

      if (activeSessions.length === 0) {
        setBadge(
          isRelayLeader ? "#15803d" : "#0d9488",
          `v${SCRIPT_VERSION} [${isRelayLeader ? "Primary Relay" : "Admin Feeder"}] Waiting for Dashboard...`
        );
        return;
      }

      if (emergencyTakeover) {
        targetSessions = activeSessions.slice();
        unionZoneIds = buildUnionZones(targetSessions);
        latestUnionZoneIds = unionZoneIds;
        setBadge(
          "#b45309",
          `v${SCRIPT_VERSION} [Emergency Takeover] Publishing for ${targetSessions.length} Session${targetSessions.length > 1 ? "s" : ""}`
        );
      }

      if (unionZoneIds.length === 0) {
        setBadge(
          isRelayLeader ? "#15803d" : "#0d9488",
          `v${SCRIPT_VERSION} [${isRelayLeader ? "Primary Relay" : "Admin Feeder"}] Sessions Have No Zones`
        );
        return;
      }

      const activeViewersSummary = activeSessions.map((s) => ({
        sessionId: s.sessionId,
        email: s.email || "",
        employeeName: s.employeeName || s.email || "User",
        zoneCount: Array.isArray(s.zoneIds) ? s.zoneIds.length : 0,
        activeTab: s.activeTab || "Active"
      }));

      // The Completed Orders bundle fields were removed in v10.35 and the dashboard no longer
      // reads them, so there is nothing to null out here any more.

      // --- Concurrent fetch, progressive write ----------------------------------------
      // Active/Dispatched/Queued are fetched in parallel (see Promise.all below) so the
      // cycle takes as long as the SLOWEST of the three, not their sum. Each one still
      // PATCHes only its own slice of every session's bundle the moment it personally
      // resolves — Firebase's multi-path update leaves the other slices untouched — so
      // whichever status finishes first (usually Active) reaches the dashboard without
      // waiting on the other two.
      let lastWriteError = "";
      let writeOkCount = 0;

      // The cross-tab "is anyone actually serving the dashboard" signal (used by OTHER
      // feeders — e.g. a second admin's tab, or this same tab on a later cycle — to decide
      // whether to declare an Emergency Takeover) used to only update once, at the very
      // end of the whole cycle, after Couriers. Under heavy order volume a single cycle can
      // legitimately take 40s+, which made that heartbeat look stale well before the primary
      // feeder actually died — triggering a second feeder to duplicate the exact same heavy
      // fetch work on top of the first, doubling the load on Hurrier's API and making the
      // real problem worse instead of recovering from it. Touching the heartbeat after EVERY
      // round (not just the last one) means "still working" shows up as soon as it's true.
      const touchHeartbeat = (okCount) => {
        if (okCount <= 0) return;
        lastDataSuccessAt = Date.now();
        firebaseReq("PATCH", `/config/feeders/${encodeURIComponent(FEEDER_ID)}`, {
          lastDataSuccessAt,
          updatedAt: lastDataSuccessAt
        }).catch(() => {});
        firebaseReq("PUT", "/config/bundle_feed_heartbeat", {
          feederId: FEEDER_ID,
          sessions: okCount,
          updatedAt: lastDataSuccessAt
        }).catch(() => {});
      };

      const writeStatusSlice = async (statusKey, res) => {
        const compact = res.records.map(compactDeliveryRecord);
        const results = await Promise.all(
          targetSessions.map(async (sess) => {
            const zIds = Array.isArray(sess.zoneIds) ? sess.zoneIds.map(Number) : [];
            // v10.54: one classification per record, used by both the filter and the
            // counters, so the dry run can never describe a rule the filter does not use.
            const zoneCtx = buildZoneContext(sess);
            const classes = compact.map((r) => classifyRecordZone(r, zoneCtx));
            const strictKeep = classes.map((c) => c.keep);
            const orderKeep = strictKeep.slice();
            // v10.56: same-status siblings plus any leg of the same order that resolved on
            // another status list, this cycle or a recent one.
            const verdictAt = Date.now();
            pruneOrderVerdicts(verdictAt);
            compact.forEach((r, i) => {
              if (strictKeep[i]) noteOrderVerdict(sess.sessionId, recordOrderKey(r), verdictAt);
            });
            for (let i = 0; i < compact.length; i++) {
              if (strictKeep[i]) continue;
              if (hasOrderVerdict(sess.sessionId, recordOrderKey(compact[i]), verdictAt)) {
                orderKeep[i] = true;
              }
            }
            // v10.56: which couriers are his, so a name that failed to match can be traced
            // to one of his own riders rather than to another captain's order.
            const hisCourierIds = new Set(
              (Array.isArray(cachedCouriersResult?.couriers) ? cachedCouriersResult.couriers : [])
                .filter((c) => zoneCtx.idSet.has(Number(c?.starting_point_id)))
                .map((c) => String(c?.id || c?.courier_id || "").trim())
                .filter(Boolean)
            );
            // Never filter on a name list we do not have: with no names from the session
            // and none in the catalog, the resolver is unusable and the filter falls back
            // to v10.53 behaviour, so a cold start can never empty a board.
            const resolverUsable = zoneCtx.names.length > 0;
            const sessRecords =
              zoneFilterMode === "off" || !resolverUsable
                ? compact.filter((r) => filterRecordByZones(r, zIds))
                : compact.filter((_, i) => (zoneFilterMode === "order" ? orderKeep[i] : strictKeep[i]));
            const auditRun = zoneAuditForRecords(compact, classes, {
              strictKeep,
              orderKeep,
              ctx: zoneCtx,
              mode: zoneFilterMode,
              hisCourierIds
            });
            // v10.59: remember who is holding the orders we just kept, so the courier round
            // can publish their phone even when their own zone is not one of his.
            const assignedNow = Date.now();
            let assignedMap = assignedCouriersBySession.get(sess.sessionId);
            if (!assignedMap) {
              assignedMap = new Map();
              assignedCouriersBySession.set(sess.sessionId, assignedMap);
            }
            for (const r of sessRecords) {
              const cid = String(r?.courier_id || "").trim();
              if (cid) assignedMap.set(cid, assignedNow);
            }
            const audit = auditRun.counts;
            audit.kept = sessRecords.length;
            audit.resolverUsable = resolverUsable;
            if (!resolverUsable) {
              // Nothing would change under the new rule, because there is nothing to match
              // against. Say so, rather than reporting a projected wipe-out.
              audit.projectedKept = sessRecords.length;
              audit.projectedDropped = 0;
              audit.droppedLooksReal = 0;
              audit.droppedSplit = 0;
              auditRun.lists.dropped = [];
              auditRun.lists.real = [];
            }
            audit.at = cycleStamp;
            audit.declaredTotal = Number(res.declaredTotal || 0);
            audit.pagesFetched = Number(res.pagesFetched || 0);
            audit.hitPageCap = Boolean(res.hitPageCap);
            audit.dataIntegrity = res.dataIntegrity || "complete";
            Object.assign(audit, mergeZoneAuditDay(sess.sessionId, statusKey, auditRun.lists));
            zoneAuditLatest.set(`${sess.sessionId}|${statusKey}`, {
              sessionId: sess.sessionId,
              email: sess.email || "",
              employeeName: sess.employeeName || "",
              zoneCount: zIds.length,
              status: statusKey,
              ...audit
            });
            // When we trust our own walk (dataIntegrity "complete"), this session's own
            // fetched count IS its true total — no need to touch the union-wide number at
            // all. When we don't (capped/fetch_error), the union total is all we have, so
            // scale it down by this session's share of what was actually fetched, rather
            // than reporting every session the full combined total of every open session's
            // zones (the reported bug: a 2-zone session seeing an 841-order grand total).
            const sessTotal =
              res.dataIntegrity === "complete"
                ? sessRecords.length
                : Math.round(
                    res.serverTotal * (sessRecords.length / Math.max(1, res.records.length))
                  );
            const shapeKey = `${sess.sessionId}|${statusKey}`;
            const previousState = sessionShapeState.get(shapeKey);
            const patchBody = {
              scriptVersion: SCRIPT_VERSION,
              updatedAt: cycleStamp,
              cycleDurationMs: lastCompletedCycleDurationMs,
              [`counts/${statusKey}`]: sessRecords.length,
              [`serverTotals/${statusKey}`]: sessTotal,
              [`fetchedTotals/${statusKey}`]: sessRecords.length,
              [`dataIntegrity/${statusKey}`]: res.dataIntegrity || "complete",
              [`zoneAudit/${statusKey}`]: audit,
              activeViewers: activeViewersSummary
            };
            const commit = (state) =>
              firebaseReq("PATCH", `/session_bundles/${encodeURIComponent(sess.sessionId)}`, patchBody)
                .then(() => {
                  sessionShapeState.set(shapeKey, state);
                  lastAcceptedArrayJson.delete(shapeKey);
                  return true;
                })
                .catch((err) => {
                  lastWriteError = err?.message || "ERR";
                  // Forget what we thought Firebase held, so the next cycle resends
                  // everything rather than assuming a write that may not have landed.
                  sessionShapeState.delete(shapeKey);
                  lastAcceptedArrayJson.delete(shapeKey);
                  return false;
                });

            // v11.0-test: the parts write. It runs beside the legacy write while
            // dual-write is on, and replaces it once the dashboard has switched.
            let partsPromise = Promise.resolve(true);
            if (supportsPartsShape(sess)) {
              const partsState = getPartsState(sess.sessionId);
              partsPromise = writePartsForSession(
                sess,
                statusKey,
                sessRecords,
                audit,
                sessTotal,
                res,
                cycleStamp,
                activeViewersSummary
              ).then((okParts) => {
                if (okParts) cleanupLegacyAfterParts(sess, partsState);
                return okParts;
              });
              // The old bundle keeps being written until the parts tree is
              // COMPLETE (every status landed at least once), and again for any
              // cycle after a parts write failed. One successful status round is
              // not a whole board, so it is not enough to stop the old write.
              if (!partsDualWrite && partsState.complete && !partsState.fallbackLegacy) {
                return partsPromise;
              }
            }
            const joinParts = (legacyPromise) =>
              partsPromise.then((okParts) => legacyPromise.then((okLegacy) => okLegacy && okParts));

            if (!supportsKeyedShape(sess)) {
              // ---- legacy array shape, exactly as v10.50 ----
              const arrayJson = JSON.stringify(sessRecords);
              const forceFullArray =
                completedCycleCount > 0 &&
                completedCycleCount % FULL_ARRAY_RESYNC_EVERY_N_CYCLES === 0;
              const arrayUnchanged =
                !forceFullArray &&
                previousState &&
                previousState.mode === "array" &&
                previousState.arrayJson === arrayJson;
              if (!arrayUnchanged) {
                // Writing the array at the node path replaces the whole node, so this also
                // clears any per-record keys left by an earlier keyed write.
                patchBody[`tabRecords/${statusKey}`] = sessRecords;
              }
              if (previousState && previousState.mode === "keyed") {
                patchBody[`tabOrder/${statusKey}`] = null;
              }
              return joinParts(commit({ mode: "array", arrayJson }));
            }

            // ---- keyed shape, for dashboards that report 10.51 or newer ----
            const desired = new Map();
            const orderArr = [];
            for (const r of sessRecords) {
              const id = String(r && r.id != null ? r.id : "").trim();
              if (!id || desired.has(id)) continue;
              orderArr.push(id);
              desired.set(id, { json: JSON.stringify(r), key: safeFbKey(id), rec: r });
            }
            const orderJson = JSON.stringify(orderArr);

            // What do we believe is in the node right now? Our own last write when we have
            // one; otherwise one read, so leftovers from an earlier run (or from the array
            // shape) are deleted rather than left behind for ever.
            let previous = null; // Map(id -> { json, key })
            let staleKeys = [];
            if (previousState && previousState.mode === "keyed") {
              previous = previousState.records;
            } else if (previousState && previousState.mode === "array") {
              let arr = [];
              try {
                arr = JSON.parse(previousState.arrayJson || "[]");
              } catch {}
              previous = new Map();
              (Array.isArray(arr) ? arr : []).forEach((r) => {
                const id = String(r && r.id != null ? r.id : "").trim();
                if (id) previous.set(id, { json: JSON.stringify(r), key: safeFbKey(id) });
              });
              staleKeys = Array.from({ length: Array.isArray(arr) ? arr.length : 0 }, (_, i) =>
                String(i)
              );
            } else {
              const existing = await firebaseReq(
                "GET",
                `/session_bundles/${encodeURIComponent(sess.sessionId)}/tabRecords/${statusKey}`
              ).catch(() => null);
              previous = new Map();
              if (existing && typeof existing === "object") {
                for (const [k, v] of Object.entries(existing)) {
                  if (!v || typeof v !== "object") continue;
                  const id = String(v.id != null && v.id !== "" ? v.id : k).trim();
                  if (!id) continue;
                  previous.set(id, { json: JSON.stringify(v), key: k });
                  if (/^\d+$/.test(k)) staleKeys.push(k);
                }
              }
            }

            const forceFullKeyed =
              completedCycleCount > 0 &&
              completedCycleCount % KEYED_RESYNC_EVERY_N_CYCLES === 0;
            // Coming from the array shape (or from nothing), the same records live under
            // numeric keys. They have to be written under their own keys even when their
            // content has not changed, or the numeric keys get deleted and the node ends up
            // empty. This was caught by the switch test, not by reading the code.
            const shapeChangedToKeyed = !previousState || previousState.mode !== "keyed";
            let changedRecords = 0;
            for (const [id, entry] of desired) {
              const before = previous.get(id);
              if (forceFullKeyed || shapeChangedToKeyed || !before || before.json !== entry.json) {
                patchBody[`tabRecords/${statusKey}/${entry.key}`] = entry.rec;
                changedRecords += 1;
              }
            }
            // An order that left this status has to be deleted by key. This is the write
            // that keeps a board honest: without it the row would sit there for ever.
            for (const [id, before] of previous) {
              if (desired.has(id)) continue;
              patchBody[`tabRecords/${statusKey}/${before.key}`] = null;
            }
            for (const k of staleKeys) {
              if (desired.has(k)) continue;
              patchBody[`tabRecords/${statusKey}/${k}`] = null;
            }
            const orderUnchanged =
              previousState &&
              previousState.mode === "keyed" &&
              previousState.orderJson === orderJson &&
              !forceFullKeyed;
            if (!orderUnchanged) patchBody[`tabOrder/${statusKey}`] = orderArr;

            const nextRecords = new Map();
            for (const [id, entry] of desired) nextRecords.set(id, { json: entry.json, key: entry.key });
            return joinParts(commit({ mode: "keyed", orderJson, records: nextRecords }));
          })
        );
        const okCount = results.filter(Boolean).length;
        writeOkCount = Math.max(writeOkCount, okCount);
        touchHeartbeat(okCount);
      };

      // Active / Dispatched / Queued are fetched CONCURRENTLY (not one after another —
      // sequencing them made the cycle take their SUM instead of their MAX, which is what
      // caused the multi-minute STALE gaps). Each one is still written the instant it
      // resolves rather than waiting for the other two, so Active still tends to reach the
      // dashboard first on a typical cycle without penalizing total cycle time to get there.
      // v10.50: Dispatched and Queued are fetched AND published every Nth cycle only.
      // Fetching them every cycle and then choosing not to publish would burn the larger
      // half of the cost for nothing, and the dashboard's freshness is the same either way:
      // what it receives is a cycle-N snapshot on cycle N, whether or not the feeder also
      // looked on cycles N-1 and N-2. Active is still every cycle, so the live board and the
      // badge count are untouched.
      // v10.54 kill switch. Read once per cycle so it can be flipped without a reinstall.
      // Absent, unreadable or anything unrecognised means "off": the filter stays exactly
      // as v10.53 shipped it, and only the counters run.
      try {
        const rawMode = await firebaseReq("GET", "/config/zoneFilterMode");
        const wanted = String(
          rawMode && typeof rawMode === "object" ? rawMode.mode || rawMode.value || "" : rawMode || ""
        )
          .trim()
          .toLowerCase();
        zoneFilterMode = ZONE_FILTER_MODES.includes(wanted) ? wanted : "order";
      } catch {
        zoneFilterMode = "order";
      }

      const publishSlowStatuses = completedCycleCount % SLOW_STATUS_WRITE_EVERY_N_CYCLES === 0;
      const [activeRes, dispatchedRes, queuedRes] = await Promise.all([
        fetchAllPagesForDeliveryStatus("active", unionZoneIds).then((res) =>
          writeStatusSlice("Active", res).then(() => res)
        ),
        publishSlowStatuses
          ? fetchAllPagesForDeliveryStatus("dispatched", unionZoneIds).then((res) =>
              writeStatusSlice("Dispatched", res).then(() => res)
            )
          : Promise.resolve(null),
        publishSlowStatuses
          ? fetchAllPagesForDeliveryStatus("queued", unionZoneIds).then((res) =>
              writeStatusSlice("Queued", res).then(() => res)
            )
          : Promise.resolve(null)
      ]);

      // 4) Couriers / zoneStats — lowest priority, and cached across cycles (see above)
      const unionZonesKey = unionZoneIds.slice().sort((a, b) => a - b).join(",");
      const shouldRefreshCouriers =
        unionZonesKey !== cachedCouriersZonesKey ||
        Date.now() - cachedCouriersAt > COURIERS_REFRESH_INTERVAL_MS;
      const couriersData = shouldRefreshCouriers
        ? await fetchCouriersAndStatsForZones(unionZoneIds).then((res) => {
            cachedCouriersResult = res;
            cachedCouriersZonesKey = unionZonesKey;
            cachedCouriersAt = Date.now();
            return res;
          })
        : cachedCouriersResult;

      if (isRelayLeader && couriersData.dynamicZones.length > 0) {
        firebaseReq("PUT", "/config/dynamic_zones_catalog", couriersData.dynamicZones).catch(
          () => {}
        );
      }

      // This is the true end of the cycle (couriers is the last round) — lock in the real
      // total now, so it reports correctly here and then stays steady through the writes
      // of the entire next cycle, instead of flickering back toward 0 at the next Active
      // round and climbing again.
      lastCompletedCycleDurationMs = Date.now() - mainLoopStartedAt;

      const courierWriteResults = await Promise.all(
        targetSessions.map(async (sess) => {
          const zIds = Array.isArray(sess.zoneIds) ? sess.zoneIds.map(Number) : [];
          const zSet = new Set(zIds);
          const sessCouriers = couriersData.couriers.filter((c) =>
            zSet.has(Number(c.starting_point_id))
          );
          // zoneStats used to go out whole: every starting point in every city, so each
          // session carried the delay of zones it never displays. The dashboard filters this
          // list to its own zones — by id, or by the name of one of its zones — so applying
          // the same filter here sends exactly what it reads and nothing else.
          const sessZoneNames = new Set(
            couriersData.zoneStats
              .filter((zs) => zSet.has(Number(zs.id)))
              .map((zs) => String(zs.name || "").trim().toLowerCase())
              .filter(Boolean)
          );
          const sessZoneStats = couriersData.zoneStats.filter(
            (zs) =>
              zSet.has(Number(zs.id)) ||
              sessZoneNames.has(String(zs.name || "").trim().toLowerCase())
          );
          // v10.59: phones for the riders on this board who are not in the zone slice.
          // Only the phone is published — no profile, no status, no home zone — and only
          // for couriers that are actually holding one of this session's orders.
          const phoneNow = Date.now();
          const assignedMap = assignedCouriersBySession.get(sess.sessionId) || new Map();
          for (const [cid, ts] of Array.from(assignedMap.entries())) {
            if (phoneNow - Number(ts || 0) > ASSIGNED_COURIER_TTL_MS) assignedMap.delete(cid);
          }
          const inSlice = new Set(sessCouriers.map((c) => String(c.id || c.courier_id || "")));
          const courierPhones = {};
          const needFetch = [];
          for (const cid of assignedMap.keys()) {
            if (!cid || inSlice.has(cid)) continue;
            const cached = latestCachedCouriersById.get(cid);
            if (cached && cached.phone_number) {
              courierPhones[cid] = cached.phone_number;
              continue;
            }
            const cool = courierPhoneCooldown.get(cid);
            if (cool && phoneNow - cool < COURIER_PHONE_COOLDOWN_MS) continue;
            needFetch.push(cid);
          }
          let phonesAdded = 0;
          if (needFetch.length > 0) {
            await Promise.all(
              needFetch.slice(0, COURIER_PHONE_FETCH_PER_CYCLE).map(async (cid) => {
                try {
                  const res = await hurrierGet(
                    `/dispatcher-dashboard/couriers/${encodeURIComponent(cid)}`
                  );
                  const okRes =
                    res && (res.id || res.courier?.id || res.user_id || res.courier?.user_id);
                  const norm = okRes
                    ? normalizeCourierObject({ courier: res.courier || res }, 0)
                    : null;
                  if (norm) latestCachedCouriersById.set(norm.id, norm);
                  if (norm && norm.phone_number) {
                    courierPhones[cid] = norm.phone_number;
                    courierPhoneCooldown.delete(cid);
                    phonesAdded += 1;
                  } else {
                    courierPhoneCooldown.set(cid, Date.now());
                  }
                } catch {
                  courierPhoneCooldown.set(cid, Date.now());
                }
              })
            );
          }
          const phoneStats = {
            published: Object.keys(courierPhones).length,
            added: phonesAdded,
            assigned: assignedMap.size,
            inSlice: inSlice.size,
            pending: Math.max(0, needFetch.length - Math.min(needFetch.length, COURIER_PHONE_FETCH_PER_CYCLE)),
            cooling: Array.from(assignedMap.keys()).filter((cid) => {
              const cool = courierPhoneCooldown.get(cid);
              return cool && phoneNow - cool < COURIER_PHONE_COOLDOWN_MS;
            }).length,
            at: phoneNow
          };
          const phonesJson = JSON.stringify(courierPhones);
          const statsJson = JSON.stringify(phoneStats);
          const patch = {
            scriptVersion: SCRIPT_VERSION,
            updatedAt: cycleStamp,
            cycleDurationMs: lastCompletedCycleDurationMs,
            couriers: sessCouriers,
            zoneStats: sessZoneStats,
            activeViewers: activeViewersSummary
          };
          if (lastCourierPhonesJson.get(sess.sessionId) !== phonesJson) {
            patch.courierPhones = courierPhones;
            lastCourierPhonesJson.set(sess.sessionId, phonesJson);
          }
          if (lastCourierPhoneStats.get(sess.sessionId) !== statsJson) {
            patch.courierPhoneStats = phoneStats;
            lastCourierPhoneStats.set(sess.sessionId, statsJson);
          }
          if (supportsPartsShape(sess)) {
            return writePartsCouriers(sess, sessCouriers, sessZoneStats, courierPhones, phoneStats, activeViewersSummary, cycleStamp);
          }
          return firebaseReq("PATCH", `/session_bundles/${encodeURIComponent(sess.sessionId)}`, patch)
            .then(() => true)
            .catch((err) => {
              lastWriteError = err?.message || "ERR";
              return false;
            });
        })
      );
      // v10.53 diagnostic rollup: one shared node the dashboard can read on demand, so the
      // relay leader can see every session it serves, not just its own. Written by the relay
      // leader only, once per cycle, and pruned of sessions that stopped writing.
      if (isRelayLeader) {
        const nowMs = Date.now();
        for (const [k, v] of Array.from(zoneAuditLatest.entries())) {
          if (!v || nowMs - Number(v.at || 0) > 15 * 60 * 1000) zoneAuditLatest.delete(k);
        }
        const rows = Array.from(zoneAuditLatest.values());
        if (rows.length > 0) {
          const sessionsOut = {};
          const totals = {
            arrived: 0,
            mine: 0,
            kept: 0,
            noZone: 0,
            nameOnlySp: 0,
            idlessOnly: 0,
            foreignOnly: 0,
            strictWouldDrop: 0,
            droppedLooksReal: 0,
            droppedSplit: 0,
            droppedToday: 0,
            looksRealToday: 0,
            noZoneToday: 0,
            idlessToday: 0,
            foreignToday: 0
          };
          for (const r of rows) {
            if (!sessionsOut[r.sessionId]) {
              sessionsOut[r.sessionId] = {
                email: r.email,
                employeeName: r.employeeName,
                zoneCount: r.zoneCount,
                statuses: {}
              };
            }
            const bucket = sessionsOut[r.sessionId].statuses[r.status] || {
              arrived: 0,
              mine: 0,
              kept: 0,
              noZone: 0,
              nameOnlySp: 0,
              idlessOnly: 0,
              foreignOnly: 0,
              strictWouldDrop: 0,
              droppedLooksReal: 0,
              droppedSplit: 0,
              droppedToday: 0,
              looksRealToday: 0,
              noZoneToday: 0,
              idlessToday: 0,
              foreignToday: 0
            };
            for (const k of Object.keys(bucket)) {
              bucket[k] += Number(r[k] || 0);
              totals[k] += Number(r[k] || 0);
            }
            sessionsOut[r.sessionId].statuses[r.status] = bucket;
          }
          firebaseReq("PUT", "/config/zone_audit_rollup", {
            at: cycleStamp,
            scriptVersion: SCRIPT_VERSION,
            cycle: completedCycleCount,
            dayKey: zoneAuditDayKey(),
            feederId: FEEDER_ID,
            sessions: sessionsOut,
            total: totals
          }).catch(() => {});
        }
      }

      const courierOkCount = courierWriteResults.filter(Boolean).length;
      writeOkCount = Math.max(writeOkCount, courierOkCount);
      touchHeartbeat(courierOkCount);

      if (writeOkCount === 0 && targetSessions.length > 0) {
        setBadge(
          "#b91c1c",
          `v${SCRIPT_VERSION} • Bundle Publish Failed (${lastWriteError || partsWriteError || "Write Error"})`
        );
        return;
      }

      const cycleSecLabel = `${(Math.max(0, Date.now() - mainLoopStartedAt) / 1000).toFixed(1)}s`;
      if (isRelayLeader) {
        setBadge(
          "#15803d",
          `v${SCRIPT_VERSION} [Primary Relay] Live (cycle ${cycleSecLabel}) • ${activeFeeders.length} Admin${
            activeFeeders.length > 1 ? "s" : ""
          } • ${activeSessions.length} Viewers • ${activeRes.records.length} Act`
        );
      } else {
        setBadge(
          "#0d9488",
          `v${SCRIPT_VERSION} [Active Admin Feeder] Live (cycle ${cycleSecLabel}) • ${targetSessions.length} Tab${
            targetSessions.length > 1 ? "s" : ""
          } • ${activeRes.records.length} Act`
        );
      }
    } catch (err) {
      const stalledSec =
        lastDataSuccessAt > 0 ? Math.round((Date.now() - lastDataSuccessAt) / 1000) : 0;
      if (stalledSec > 20) {
        setBadge(
          "#b91c1c",
          `v${SCRIPT_VERSION} [Stalled ${stalledSec}s • Failover Active] Retrying...`
        );
      } else {
        setBadge("#b91c1c", `v${SCRIPT_VERSION} • Retry (${err?.message || "Sync"})`);
      }
    } finally {
      isMainLoopRunning = false;
      completedCycleCount += 1;
    }
  }

  setTimeout(mainSyncLoop, 600);
  setInterval(mainSyncLoop, 2000);

  // Dedicated lock heartbeat: refreshes the owned lock's timestamp on its own fast,
  // steady cadence so a slow mainSyncLoop cycle (e.g. many zones under heavy load) never
  // makes the lock *look* stale to a sibling tab. Only ever refreshes a lock this tab
  // already owns — it never attempts to acquire the lock from here.
  setInterval(() => {
    if (ownsLocalTabLock) acquireLocalTabLock(true);
  }, LOCAL_LOCK_HEARTBEAT_MS);

  // Dedicated on-demand lane for Order Details, Notes, Courier Profiles & Searches.
  // v10.50: 1000ms rather than 120ms. Each tick is a full Firebase REST round trip
  // carrying the ID token in the URL, so 120ms meant ~30,000 of them an hour whether or
  // not anything was queued. A tap now waits at most ~1s for the feeder to pick it up,
  // against a detail fetch that already takes longer than that.
  let isFastOnDemandRunning = false;
  setInterval(async () => {
    if (isFastOnDemandRunning || !ownsLocalTabLock || !readStoredAuthBridge()?.idToken) return;
    isFastOnDemandRunning = true;
    try {
      await processOnDemandRequests();
    } catch {} finally {
      isFastOnDemandRunning = false;
    }
  }, FAST_ON_DEMAND_POLL_MS);
})();
