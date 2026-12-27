
    const { useState, useEffect, useMemo, useCallback, useRef } = React;

    const APP_VERSION = "10.60";

    const asyncClipboardAvailable = () =>
      typeof navigator !== "undefined" &&
      !!navigator.clipboard &&
      typeof navigator.clipboard.writeText === "function" &&
      !!window.isSecureContext;

    // A courier phone lookup can poll for up to ~6s, and the copy button has to write to the
    // clipboard while the tap still counts as a user gesture: Chrome drops that gesture after
    // ~5s, and document.execCommand("copy") then returns false without copying anything
    // (verified in Chrome: gesture gone at 5.2s -> execCommand false, no copy event,
    // clipboard unchanged). The async clipboard API does not need the gesture, so when it is
    // available the button can wait for the phone numbers; when it is not, it stays well
    // inside 5s and copies what it already has.
    const phoneLookupBudgetMs = () => (asyncClipboardAvailable() ? 6000 : 2000);
    const withinLookupBudget = (promise) =>
      Promise.race([
        Promise.resolve(promise).catch(() => null),
        new Promise((resolve) => setTimeout(() => resolve(null), phoneLookupBudgetMs()))
      ]);
    const FIREBASE_DB_URL = "https://hurrier-live-default-rtdb.europe-west1.firebasedatabase.app";
    const FIREBASE_PROJECT_ID = "hurrier-live";
    const FIREBASE_AUTH_DOMAIN = "hurrier-live.firebaseapp.com";
    const DEFAULT_FIREBASE_WEB_API_KEY = "AIzaSyAUFa71qNOwspBovGSE3pCfTDkoH5MLMps";
    const AUTH_BRIDGE_STORAGE_KEY = "hurrier_fb_bridge_auth";
    const PAGE_SIZE = 50;

    function safeFbKey(val) {
      return String(val || "")
        .trim()
        .replace(/[.#$/[\]]/g, "_");
    }

    function emailToFirebaseKey(email) {
      return String(email || "")
        .trim()
        .toLowerCase()
        .replace(/\./g, ",");
    }

    function getStoredFirebaseApiKey() {
      if (
        DEFAULT_FIREBASE_WEB_API_KEY &&
        DEFAULT_FIREBASE_WEB_API_KEY !== "PASTE_YOUR_FIREBASE_WEB_API_KEY_HERE"
      ) {
        return DEFAULT_FIREBASE_WEB_API_KEY.trim();
      }
      try {
        return String(window.localStorage.getItem("hurrier_firebase_web_api_key") || "").trim();
      } catch {
        return "";
      }
    }

    const ALL_ZONES_CATALOG = [
      { id: 1, name: "Heliopolis", city: "Cairo" },
      { id: 2, name: "Mohandiseen", city: "Cairo" },
      { id: 10004, name: "Manial", city: "Cairo" },
      { id: 10162, name: "Manial nesting", city: "Cairo" },
      { id: 10282, name: "Manial nesting p", city: "Cairo" },
      { id: 10284, name: "Manial p", city: "Cairo" },
      { id: 10214, name: "Hybrid fleet al manial", city: "Cairo" },
      { id: 10267, name: "Hybrid al-manial bc", city: "Cairo" },
      { id: 10231, name: "Hybrid fleet mokattam easy sports", city: "Cairo" },
      { id: 10002, name: "New maadi", city: "Cairo" },
      { id: 10003, name: "Old maadi", city: "Cairo" },
      { id: 10130, name: "Maadi nesting sp", city: "Cairo" },
      { id: 10020, name: "Helwan SP", city: "Cairo" },
      { id: 10135, name: "Helwan sp 2", city: "Cairo" },
      { id: 10009, name: "Zahraa maadi and meraag", city: "Cairo" },
      { id: 10001, name: "Mokattam sp", city: "Cairo" },
      { id: 10143, name: "Shobra 2 sp", city: "Cairo" },
      { id: 10064, name: "Mokkatam asmarat sp", city: "Cairo" },
      { id: 10094, name: "Sheikh zayed 2 sp", city: "Cairo" },
      { id: 10251, name: "Hybrid fleet imbabah", city: "Cairo" },
      { id: 10179, name: "Obour golf pt", city: "Cairo" },
      { id: 10167, name: "Mohandiseen nesting p", city: "Cairo" },
      { id: 10181, name: "Haram nesting pt", city: "Cairo" },
      { id: 10138, name: "October hosary", city: "Cairo" },
      { id: 10012, name: "Tagammoa 1 sp", city: "Cairo" },
      { id: 10089, name: "Rehab 2 sp", city: "Cairo" },
      { id: 10253, name: "Hybrid fleet rehab old", city: "Cairo" },
      { id: 10069, name: "Shorouk city sp 1", city: "Cairo" },
      { id: 10090, name: "Tagamo3 5 south", city: "Cairo" },
      { id: 10100, name: "Madinaty 3 sp south park", city: "Cairo" },
      { id: 10235, name: "Ain shams nesting sp", city: "Cairo" },
      { id: 10286, name: "Hybrid fleet ain shams 2", city: "Cairo" },
      { id: 10180, name: "Obour hay awal pt", city: "Cairo" },
      { id: 10011, name: "Tagamoa 5 north", city: "Cairo" },
      { id: 10074, name: "Hadayek el ahram sp", city: "Cairo" },
      { id: 10091, name: "Mohamed naguib sp", city: "Cairo" },
      { id: 10063, name: "Hadayek el qobba 1 sp", city: "Cairo" },
      { id: 10102, name: "Madinaty 4 sp craft zone", city: "Cairo" },
      { id: 10182, name: "Haram pt", city: "Cairo" },
      { id: 10129, name: "Mohandiseen nesting sp", city: "Cairo" },
      { id: 10183, name: "Haram pt 2", city: "Cairo" },
      { id: 10115, name: "Ain shams (abdelhamed badawi) 2", city: "Cairo" },
      { id: 10024, name: "Hay 10 and nasr city", city: "Cairo" },
      { id: 10127, name: "Heliopolis nesting sp", city: "Cairo" },
      { id: 10163, name: "Tahrir nesting", city: "Cairo" },
      { id: 10160, name: "Rock vera", city: "Cairo" },
      { id: 10166, name: "Mohandiseen p", city: "Cairo" },
      { id: 10128, name: "Naser city nesting sp", city: "Cairo" },
      { id: 10033, name: "Hegaz", city: "Cairo" },
      { id: 10125, name: "Haram nesting sp", city: "Cairo" },
      { id: 10000, name: "Nasr city sp", city: "Cairo" },
      { id: 10165, name: "Madienty central park ebikes", city: "Cairo" },
      { id: 10006, name: "Merryland", city: "Cairo" },
      { id: 10139, name: "Haram sp 2", city: "Cairo" },
      { id: 10022, name: "Tahrir", city: "Cairo" },
      { id: 10005, name: "Sheraton", city: "Cairo" },
      { id: 10045, name: "Shobra sp", city: "Cairo" },
      { id: 10013, name: "Rehab 1 sp", city: "Cairo" },
      { id: 10096, name: "Palm hills sp", city: "Cairo" },
      { id: 10150, name: "Golden square", city: "Cairo" },
      { id: 10047, name: "October hosary 2", city: "Cairo" },
      { id: 10018, name: "Haram sp", city: "Cairo" },
      { id: 10099, name: "Madinaty 2 sp central park", city: "Cairo" },
      { id: 10067, name: "Obour hay awal sp", city: "Cairo" },
      { id: 10092, name: "Hadayek el qobba 2 sp", city: "Cairo" },
      { id: 10164, name: "Shobra nesting", city: "Cairo" },
      { id: 10101, name: "Shorouk city sp 2", city: "Cairo" },
      { id: 10126, name: "October nesting", city: "Cairo" },
      { id: 10010, name: "Auc sp", city: "Cairo" },
      { id: 10070, name: "Madinaty 1 sp air mall & arabesque", city: "Cairo" },
      { id: 10141, name: "Wahat fardous sp", city: "Cairo" },
      { id: 10113, name: "Ains shams (ahmed essmat) 1", city: "Cairo" },
      { id: 10159, name: "Obour golf sp", city: "Cairo" },
      { id: 10131, name: "Sheraton nesting sp", city: "Cairo" },
      { id: 10161, name: "Zahraa maadi nesting", city: "Cairo" },
      { id: 10151, name: "Wahat sp 2", city: "Cairo" },
      { id: 10032, name: "Sheikh zayed 1 sp", city: "Cairo" },
      { id: 10104, name: "Abasseya sp", city: "Cairo" },
      { id: 10217, name: "Hybrid fleet mokattam mafarik", city: "Cairo" },
      { id: 10193, name: "Hybrid fleet el zaitoun", city: "Cairo" },
      { id: 10186, name: "Hybrid fleet ard el golf", city: "Cairo" },
      { id: 10216, name: "Hybrid fleet sheraton", city: "Cairo" },
      { id: 10229, name: "Hybrid fleet heliopolis rabwa", city: "Cairo" },
      { id: 10266, name: "Hybrid ard el golf bc", city: "Cairo" },
      { id: 10268, name: "Hybrid el hadeeqa el dawlia bc", city: "Cairo" },
      { id: 10223, name: "Hybrid fleet shorouk 1st area", city: "Cairo" },
      { id: 10234, name: "Hybrid fleet wahat beta gardens", city: "Cairo" },
      { id: 10209, name: "Hybrid fleet tagmmoa hay 1", city: "Cairo" },
      { id: 10207, name: "Obour industrial area hybrid fleet", city: "Cairo" },
      { id: 10248, name: "Hybrid fleet sheikh zayed hay 4", city: "Cairo" },
      { id: 10249, name: "Hybrid fleet west somed", city: "Cairo" },
      { id: 10219, name: "Hybrid fleet ain shams", city: "Cairo" },
      { id: 10261, name: "Hybrid fleet - mountain view park wahat", city: "Cairo" },
      { id: 10226, name: "Hybrid fleet sheikh zayed hay 9", city: "Cairo" },
      { id: 10189, name: "Hybrid fleet el sayeda", city: "Cairo" },
      { id: 10029, name: "Beverly hills sp", city: "Cairo" },
      { id: 10238, name: "Hybrid fleet el daher", city: "Cairo" },
      { id: 10230, name: "Hybrid fleet nasrcity hay 8", city: "Cairo" },
      { id: 10142, name: "Palm hills 2 sp", city: "Cairo" },
      { id: 10195, name: "Hybrid fleet lebanon square", city: "Cairo" },
      { id: 10222, name: "Hybrid fleet shobra", city: "Cairo" },
      { id: 10185, name: "Hybrid fleet banafseg", city: "Cairo" },
      { id: 10275, name: "Hybrid fleet toya mall", city: "Cairo" },
      { id: 10174, name: "Hybrid fleet maadi", city: "Cairo" },
      { id: 10184, name: "Hybrid fleet zayed", city: "Cairo" },
      { id: 10212, name: "Hybrid fleet palm hills 1", city: "Cairo" },
      { id: 10232, name: "Hybrid fleet maadi old", city: "Cairo" },
      { id: 10136, name: "Motamyez sp", city: "Cairo" },
      { id: 10218, name: "Hybrid fleet el hadeeka el dawlya", city: "Cairo" },
      { id: 10196, name: "Hybrid fleet tayaran", city: "Cairo" },
      { id: 10224, name: "Hybrid fleet tagmmoa auc", city: "Cairo" },
      { id: 10225, name: "Hybrid fleet golden lotus", city: "Cairo" },
      { id: 10188, name: "Hybrid fleet rock vera", city: "Cairo" },
      { id: 10173, name: "Hybrid fleet rehab", city: "Cairo" },
      { id: 10208, name: "Hybrid fleet banks center", city: "Cairo" },
      { id: 10191, name: "Hybrid fleet october 4th", city: "Cairo" },
      { id: 10210, name: "Hybrid fleet hadayek el ahram", city: "Cairo" },
      { id: 10211, name: "Hybrid fleet maryoteya", city: "Cairo" },
      { id: 10264, name: "Hybrid lebanon bc", city: "Cairo" },
      { id: 10252, name: "Hybrid fleet mohafzet el giza", city: "Cairo" },
      { id: 10256, name: "Hybrid fleet mosaddak", city: "Cairo" },
      { id: 10262, name: "Hybrid fleet hadayek el ahram - area d", city: "Cairo" },
      { id: 10227, name: "Hybrid fleet mokattam nafora", city: "Cairo" },
      { id: 10241, name: "Hybrid fleet helwan", city: "Cairo" },
      { id: 10215, name: "Hybrid fleet maadi meraag", city: "Cairo" },
      { id: 10194, name: "Hybrid fleet october 6th", city: "Cairo" },
      { id: 10237, name: "Hybrid fleet agouza", city: "Cairo" },
      { id: 10114, name: "Ain shams (zatoun) 3", city: "Cairo" },
      { id: 10198, name: "Hybrid fleet taqa", city: "Cairo" },
      { id: 10221, name: "Hybrid fleet palm hills 360", city: "Cairo" },
      { id: 10228, name: "Hybrid fleet maadi laselky", city: "Cairo" },
      { id: 10250, name: "Hybrid fleet el nadi el gedid", city: "Cairo" },
      { id: 10233, name: "Hybrid fleet shorouk 8th district", city: "Cairo" },
      { id: 10177, name: "Hybrid fleet obour", city: "Cairo" },
      { id: 10213, name: "Hybrid fleet el montazah", city: "Cairo" },
      { id: 10265, name: "Hybrid taqseem laselky bc", city: "Cairo" },
      { id: 10220, name: "Hybrid fleet october wahet el mohandseen", city: "Cairo" },
      { id: 10260, name: "Obour golf hybrid fleet", city: "Cairo" },
      { id: 10197, name: "Hybrid fleet tersa", city: "Cairo" },
      { id: 10190, name: "Hybrid fleet talbya", city: "Cairo" },
      { id: 10271, name: "Hybrid wahet el mohandsen bc", city: "Cairo" },
      { id: 10269, name: "Hybrid maadi old bc", city: "Cairo" },
      { id: 10192, name: "Shobra nesting 2", city: "Cairo" },
      { id: 10273, name: "Hybrid fleet gardenia", city: "Cairo" },
      { id: 10270, name: "Hybrid shobra bc", city: "Cairo" },
      { id: 10277, name: "Hybrid el sayeda zeinab bc", city: "Cairo" },
      { id: 10068, name: "Smart village dandy mall sp 1", city: "Cairo" },
      { id: 10278, name: "Hybrid talbyia bc", city: "Cairo" },
      { id: 10272, name: "Hybrid mohafzet el giza bc", city: "Cairo" },
      { id: 10276, name: "Hybrid agouza bc", city: "Cairo" },
      { id: 10281, name: "Hybrid fleet shorouk 4", city: "Cairo" },
      { id: 10187, name: "Hybrid fleet shorouk 3rd", city: "Cairo" },
      { id: 10025, name: "Sidi bishr sp", city: "Alexandria" },
      { id: 10027, name: "Gleem sp", city: "Alexandria" },
      { id: 10028, name: "Raml station sp", city: "Alexandria" },
      { id: 10079, name: "Al bitash sp", city: "Alexandria" },
      { id: 10085, name: "Semouha club sp", city: "Alexandria" },
      { id: 10144, name: "Kilo 21 sp", city: "Alexandria" },
      { id: 10199, name: "Gleem part-time sp", city: "Alexandria" },
      { id: 10200, name: "Gleem bicycle part-time sp", city: "Alexandria" },
      { id: 10201, name: "Raml station part-time sp", city: "Alexandria" },
      { id: 10202, name: "Raml station bicycle part-time sp", city: "Alexandria" },
      { id: 10203, name: "Semouha club bicycle part-time sp", city: "Alexandria" },
      { id: 10204, name: "Semouha club part-time sp", city: "Alexandria" },
      { id: 10205, name: "Sidi bishr bicycle part-time sp", city: "Alexandria" },
      { id: 10206, name: "Sidi bishr part-time sp", city: "Alexandria" },
      { id: 10239, name: "Hybrid fleet montaza", city: "Alexandria" },
      { id: 10240, name: "Hybrid fleet semouha plaza", city: "Alexandria" },
      { id: 10242, name: "Hybrid fleet ibrahimia", city: "Alexandria" },
      { id: 10247, name: "Hybrid fleet el seyouf", city: "Alexandria" },
      { id: 10254, name: "Hybrid fleet fleming", city: "Alexandria" },
      { id: 10255, name: "Hybrid fleet miami bc", city: "Alexandria" }
    ];

    const MANIAL_FAMILY_IDS = [10004, 10162, 10282, 10284, 10214, 10267];

    const ZONE_QUICK_PRESETS = [
      {
        label: "الهرم وفيصل والطالبية",
        ids: [10018, 10139, 10125, 10181, 10182, 10183, 10190, 10278, 10197, 10211, 10252, 10272]
      },
      {
        label: "حدائق الأهرام",
        ids: [10074, 10210, 10262]
      },
      {
        label: "المنيل والسيدة زينب والتحرير",
        ids: [10004, 10162, 10282, 10284, 10214, 10267, 10022, 10163, 10189, 10277]
      },
      {
        label: "المهندسين والدقي والعجوزة وإمبابة",
        ids: [2, 10129, 10166, 10167, 10237, 10276, 10256, 10195, 10264, 10251]
      },
      {
        label: "المعادي والمقطم وحلوان",
        ids: [10002, 10003, 10130, 10009, 10161, 10174, 10232, 10269, 10215, 10228, 10265, 10250, 10001, 10064, 10217, 10227, 10231, 10020, 10135, 10241]
      },
      {
        label: "مدينة نصر ومصر الجديدة وشبرا",
        ids: [1, 10000, 10024, 10128, 10230, 10218, 10268, 10196, 10198, 10273, 10127, 10186, 10266, 10229, 10005, 10131, 10216, 10006, 10033, 10104, 10238, 10193, 10045, 10143, 10164, 10192, 10222, 10270]
      },
      {
        label: "أكتوبر والشيخ زايد",
        ids: [10138, 10047, 10126, 10191, 10194, 10220, 10271, 10136, 10141, 10151, 10213, 10234, 10261, 10032, 10094, 10184, 10226, 10248, 10249, 10029, 10068, 10096, 10142, 10212, 10221]
      },
      {
        label: "التجمع والرحاب ومدينتي والشروق",
        ids: [10011, 10012, 10090, 10091, 10208, 10209, 10275, 10010, 10224, 10225, 10185, 10150, 10160, 10188, 10013, 10089, 10173, 10253, 10070, 10099, 10100, 10102, 10165, 10069, 10101, 10187, 10223, 10233, 10281]
      }
    ];

    const SIDEBAR_ITEMS = [
      { id: "Dashboard", label: "Dashboard" },
      { id: "Active", label: "Active" },
      { id: "Dispatched", label: "Dispatched" },
      { id: "Queued", label: "Queued" },
      { id: "Active Couriers", label: "Active Couriers" }
      // "Completed" (Completed Orders) tab removed per Mahmoud's request — the feeder no
      // longer runs the heavy 2h completed-orders sweep, so this tab would never get data.
    ];

    const DELIVERY_STATUS_PILL_STYLES = {
      "Accepted": {
        dot: "bg-sky-500",
        active: "bg-sky-600 text-white border-sky-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-sky-50 hover:border-sky-300"
      },
      "Near Pickup": {
        dot: "bg-amber-500",
        active: "bg-amber-600 text-white border-amber-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-amber-50 hover:border-amber-300"
      },
      "Picked Up": {
        dot: "bg-indigo-500",
        active: "bg-indigo-600 text-white border-indigo-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-indigo-50 hover:border-indigo-300"
      },
      "Left Pickup": {
        dot: "bg-emerald-500",
        active: "bg-emerald-600 text-white border-emerald-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-emerald-50 hover:border-emerald-300"
      },
      "Near Dropoff": {
        dot: "bg-purple-500",
        active: "bg-purple-600 text-white border-purple-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-purple-50 hover:border-purple-300"
      },
      "Courier Notified": {
        dot: "bg-teal-500",
        active: "bg-teal-600 text-white border-teal-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-teal-50 hover:border-teal-300"
      },
      "Dispatched": {
        dot: "bg-blue-500",
        active: "bg-blue-600 text-white border-blue-600",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-blue-50 hover:border-blue-300"
      },
      "Queued": {
        dot: "bg-slate-500",
        active: "bg-slate-700 text-white border-slate-700",
        idle: "bg-white text-gray-700 border-gray-300 hover:bg-slate-100 hover:border-slate-400"
      }
    };

    const STATUS_DISPLAY_PRIORITY = [
      "Accepted",
      "Near Pickup",
      "Picked Up",
      "Left Pickup",
      "Near Dropoff",
      "Courier Notified",
      "Dispatched",
      "Queued"
    ];

    function isRealHurrierZoneId(id) {
      const n = Number(id);
      return Number.isInteger(n) && n >= 1 && n < 90000;
    }

    function normalizeText(v) {
      return String(v || "")
        .replace(/&#39;/g, "'")
        .replace(/&amp;/g, "&")
        .replace(/&quot;/g, '"')
        .replace(/\s+/g, " ")
        .trim();
    }

    // Chat apps pick a paragraph direction from the first strong character on each line.
    // An emoji is neutral, so a line that starts with an emoji and then Arabic is laid out
    // right-to-left and the emoji ends up on the right. U+200E (LEFT-TO-RIGHT MARK) is a
    // strong left-to-right character: put one at the start of a line and that line's
    // direction is pinned to left-to-right, so the emoji stays on the left, while the
    // Arabic run inside still reads right-to-left. Every line of the copied blocks gets
    // one, so this holds whether the chat app treats the paste as one paragraph or as one
    // paragraph per line. The mark is invisible and changes nothing else about the text.
    const LTR_MARK = "\u200E";
    const ltrLines = (lines) => lines.map((line) => `${LTR_MARK}${line}`).join("\n");

    function normalizeHurrierCity(rawCity, zonesList = []) {
      const c = normalizeText(rawCity).toLowerCase();
      if (c.includes("alex") || c.includes("إسكندر") || c.includes("اسكندر")) return "Alexandria";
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
        return "Cairo";
      }
      if (Array.isArray(zonesList) && zonesList.length > 0) {
        const firstZ = normalizeText(zonesList[0]).toLowerCase();
        const found = ALL_ZONES_CATALOG.find((z) => z.name.toLowerCase() === firstZ);
        if (found?.city) return found.city;
      }
      return rawCity ? normalizeText(rawCity) : "Cairo";
    }

    function isTalabatMartVendor(vendorName) {
      const s = normalizeText(vendorName).toLowerCase();
      return s.includes("talabat mart") || s.includes("طلبات مارت") || s.includes("tmart");
    }

    function extractMartBranchLabel(vendorName) {
      const raw = normalizeText(vendorName);
      if (!raw) return "Unknown Mart";
      const cleaned = raw
        .replace(/^vo\s*#?\d+\s*-\s*/i, "")
        .replace(/^talabat\s*mart\s*,?\s*/i, "")
        .replace(/^طلبات\s*مارت\s*,?\s*/i, "")
        .replace(/^tmart\s*,?\s*/i, "")
        .trim();
      return cleaned || raw;
    }

    function isExactOrderIdPattern(q) {
      const clean = String(q || "")
        .trim()
        .replace(/^(HF_[A-Z]{2}|ODR_[A-Z]{2})/i, "")
        .trim();
      return /^\d{7,20}(-\d+)?$/.test(clean);
    }

    function normalizePhoneDigits(rawStr) {
      const digits = String(rawStr || "").replace(/\D/g, "");
      if (!digits) return { rawDigits: "", core10: "" };
      let core = digits;
      if (core.startsWith("0020") && core.length >= 13) {
        core = core.slice(4);
      } else if (core.startsWith("20") && core.length === 12 && core[2] === "1") {
        core = core.slice(2);
      } else if (core.startsWith("0") && core.length === 11 && core[1] === "1") {
        core = core.slice(1);
      }
      const core10 = core.length === 10 && core.startsWith("1") ? core : "";
      return { rawDigits: digits, core10 };
    }

    function isPhoneLikeQuery(q) {
      const trimmed = String(q || "").trim();
      if (!trimmed) return false;
      const { rawDigits, core10 } = normalizePhoneDigits(trimmed);
      if (core10.length === 10) return true;
      return rawDigits.length >= 9 && /^(\+?20|0020|01)/.test(trimmed.replace(/[\s\-()]+/g, ""));
    }

    function isRiderIdLikeQuery(q) {
      const trimmed = String(q || "").trim();
      if (!trimmed || isPhoneLikeQuery(trimmed)) return false;
      if (/^\d{3,9}$/.test(trimmed)) return true;
      if (/^\d{10}$/.test(trimmed) && !trimmed.startsWith("47")) return true;
      return false;
    }

    function formatRelativeDeadline(isoDate, isPreorder = false) {
      if (!isoDate) return "-";
      const target = new Date(isoDate);
      if (Number.isNaN(target.getTime())) return "-";
      if (isPreorder) {
        return target.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
      }
      const diffMins = Math.round((target.getTime() - Date.now()) / 60000);
      const absMins = Math.abs(diffMins);
      const sign = diffMins < 0 ? "-" : "";
      if (absMins >= 60) {
        const h = Math.floor(absMins / 60);
        const m = absMins % 60;
        return `${sign}${h}h ${m}min`;
      }
      return `${sign}${absMins}min`;
    }

    function formatDiffBetweenIsos(scheduledIso, estimatedIso) {
      if (!scheduledIso || !estimatedIso) return "";
      const s = new Date(scheduledIso).getTime();
      const e = new Date(estimatedIso).getTime();
      if (Number.isNaN(s) || Number.isNaN(e)) return "";
      const diffMins = Math.round((s - e) / 60000);
      return `${diffMins}min`;
    }

    function formatReadableTimestamp(isoDate) {
      if (!isoDate) return "-";
      const d = new Date(isoDate);
      if (Number.isNaN(d.getTime())) return "-";
      return d.toLocaleString("en-US", {
        weekday: "short",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    }

    function formatShortTimeOnly(isoDate) {
      if (!isoDate) return "-";
      const d = new Date(isoDate);
      if (Number.isNaN(d.getTime())) return "-";
      return d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    }

    function formatExactTimeSeconds(val) {
      if (!val) return "-";
      const d = typeof val === "number" ? new Date(val > 1e12 ? val : val * 1000) : new Date(val);
      if (Number.isNaN(d.getTime())) return String(val);
      return d.toLocaleTimeString("en-US", {
        hour: "numeric",
        minute: "2-digit",
        second: "2-digit",
        hour12: true
      });
    }

    function formatShortEstTime(val) {
      if (!val) return "-";
      const d = typeof val === "number" ? new Date(val > 1e12 ? val : val * 1000) : new Date(val);
      if (Number.isNaN(d.getTime())) return String(val);
      return d.toLocaleTimeString("en-US", {
        hour: "2-digit",
        minute: "2-digit",
        hour12: true
      });
    }

    function formatSinceTimestamp(isoDate) {
      if (!isoDate) return "";
      const d = new Date(isoDate);
      if (Number.isNaN(d.getTime())) return "";
      const dayPart = d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
      const timePart = d
        .toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true })
        .toLowerCase();
      return `Since ${dayPart} ${timePart}`;
    }

    function formatDurationSecondsToMin(secondsVal) {
      if (secondsVal === null || secondsVal === undefined || secondsVal === "") return "-";
      const s = Number(secondsVal);
      if (Number.isNaN(s)) return String(secondsVal);
      return `${Math.round(s / 60)}m`;
    }

    function formatCompletedTimingSeconds(secondsVal) {
      if (secondsVal === null || secondsVal === undefined || secondsVal === "") return "-";
      const totalSec = Math.round(Number(secondsVal));
      if (Number.isNaN(totalSec)) return String(secondsVal);
      const absSec = Math.abs(totalSec);
      const sign = totalSec < 0 ? "-" : "";
      if (absSec < 60) return `${sign}${absSec}s`;
      const mins = Math.floor(absSec / 60);
      const remSec = absSec % 60;
      if (mins >= 60) {
        const hrs = Math.floor(mins / 60);
        const remMin = mins % 60;
        return `${sign}${hrs}h ${remMin}m`;
      }
      return remSec > 0 ? `${sign}${mins}m ${remSec}s` : `${sign}${mins}m`;
    }

    function humanizeSnakeCase(str) {
      return String(str || "")
        .split("_")
        .map((w) => (w ? w.charAt(0).toUpperCase() + w.slice(1) : ""))
        .join(" ")
        .trim();
    }

    function formatPiastersMoney(val, currency = "EGP") {
      if (val === null || val === undefined || val === "") return "-";
      if (typeof val === "string" && /[A-Z]{3}|\$/.test(val)) return val;
      const num = Number(val);
      if (Number.isNaN(num)) return String(val);
      return `${(num / 100).toFixed(2)} ${currency}`;
    }

    function formatHurrierDollarPrice(val) {
      if (val === null || val === undefined || val === "") return "$0.00";
      if (typeof val === "string" && val.trim().startsWith("$")) return val.trim();
      const num = Number(val);
      if (Number.isNaN(num)) return String(val);
      const sign = num < 0 ? "-" : "";
      return `${sign}$${(Math.abs(num) / 100).toFixed(2)}`;
    }

    function formatMetricNumber(val) {
      const num = Number(val ?? 0);
      if (Number.isNaN(num) || num === 0) return "0";
      return String(Number(num.toFixed(3)));
    }

    function getCairoTodayDateString() {
      return new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit"
      }).format(new Date());
    }

    function getCairoTimeHHMM(offsetMinutes = 0) {
      const d = new Date(Date.now() + offsetMinutes * 60000);
      return new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Cairo",
        hour: "2-digit",
        minute: "2-digit",
        hour12: false
      }).format(d);
    }

    function parseCairoDateTimeToMs(dateStr, timeStr) {
      if (!dateStr || !timeStr) return 0;
      const approxUtc = new Date(`${dateStr}T${timeStr}:00Z`);
      if (Number.isNaN(approxUtc.getTime())) return 0;
      const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: "Africa/Cairo",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false
      }).formatToParts(approxUtc);
      const p = {};
      parts.forEach((pt) => {
        p[pt.type] = pt.value;
      });
      const hr = p.hour === "24" ? "00" : p.hour;
      const asUtcMs = Date.UTC(
        Number(p.year),
        Number(p.month) - 1,
        Number(p.day),
        Number(hr),
        Number(p.minute),
        Number(p.second || 0)
      );
      const offsetMs = asUtcMs - approxUtc.getTime();
      return approxUtc.getTime() - offsetMs;
    }

    function extractCompletedTimestampFromRec(rec) {
      if (rec?.__completed_at_ms && Number(rec.__completed_at_ms) > 0) {
        return Number(rec.__completed_at_ms);
      }
      const order = rec?.order || {};
      const primaryDel = rec?.primary_delivery || {};
      const timings = rec?.primary_delivery_timings || {};

      const candidates = [
        primaryDel.completed_at,
        primaryDel.delivered_at,
        primaryDel.dropped_off_at,
        primaryDel.finished_at,
        timings.completed_at,
        timings.delivered_at,
        timings.dropped_off_at,
        order.current_state_transition,
        order.completed_at,
        order.delivered_at,
        order.dropped_off_at,
        order.finished_at,
        rec?.completed_at,
        rec?.delivered_at,
        rec?.dropped_off_at
      ];

      for (const val of candidates) {
        if (val) {
          const ms = typeof val === "number" ? (val > 1e12 ? val : val * 1000) : new Date(val).getTime();
          if (!Number.isNaN(ms) && ms > 946684800000) return ms;
        }
      }

      const placedMs = order.placed_at ? new Date(order.placed_at).getTime() : 0;
      const rawTotalTimeSec = Number(timings.total_time);
      if (placedMs > 0 && !Number.isNaN(rawTotalTimeSec) && rawTotalTimeSec > 0) {
        return placedMs + rawTotalTimeSec * 1000;
      }

      if (order.updated_at) {
        const updMs = new Date(order.updated_at).getTime();
        if (!Number.isNaN(updMs) && updMs > 946684800000) return updMs;
      }
      return 0;
    }

    function mapHurrierCompletedRecord(rec) {
      const order = rec?.order || {};
      const primaryDel = rec?.primary_delivery || {};
      const timings = rec?.primary_delivery_timings || {};
      const dropoff = order.drop_off_address || order.dropoff_address || {};
      const sps = Array.isArray(dropoff.starting_points)
        ? dropoff.starting_points
        : Array.isArray(rec?.starting_points)
        ? rec.starting_points
        : [];
      const zonesList = sps
        .map((sp) => (typeof sp === "string" ? sp : sp?.name))
        .filter(Boolean);
      const zoneIdsList = sps
        .map((sp) => (sp && typeof sp === "object" && sp.id ? Number(sp.id) : 0))
        .filter((n) => n > 0);

      const codeStr = String(
        order.confirmation_number ||
          order.code ||
          String(order.order_code || "").replace(/^(HF_[A-Z]{2}|ODR_[A-Z]{2})/i, "") ||
          order.id ||
          ""
      ).trim();

      const completedTimestamp = extractCompletedTimestampFromRec(rec);
      const completedAtFormatted = completedTimestamp > 0 ? formatExactTimeSeconds(completedTimestamp) : "-";
      const orderStatusLower = String(order.status || rec?.status || "completed").toLowerCase();
      const placedMs = order.placed_at ? new Date(order.placed_at).getTime() : 0;
      const computedDurationSec =
        completedTimestamp > 0 && placedMs > 0 && completedTimestamp >= placedMs
          ? Math.round((completedTimestamp - placedMs) / 1000)
          : timings.total_time;

      const distMeters = Number(primaryDel.delivery_distance ?? rec?.distance ?? 0);

      return {
        uid: `comp-${order.id || codeStr || Math.random()}`,
        orderId: String(order.id || "").trim(),
        id: codeStr || "-",
        orderCode: order.order_code || (codeStr ? `HF_EG${codeStr}` : ""),
        vo: String(order.vendor_order_number || "-"),
        vendor: normalizeText(order.vendor_name || order.restaurant_name || "-"),
        vendorCode: String(order.vendor_code || "-"),
        city: normalizeHurrierCity(dropoff.city || dropoff.city_name || "", zonesList),
        zone: zonesList.join(", ") || "-",
        zonesList,
        zoneIdsList,
        courier: normalizeText(primaryDel.courier_name || rec?.courier_name || "-"),
        courierId:
          primaryDel.courier_id || rec?.courier_id
            ? String(primaryDel.courier_id || rec?.courier_id)
            : "",
        distance: distMeters > 0 ? `${(distMeters / 1000).toFixed(2)} km` : "-",
        orderValue: formatPiastersMoney(order.total ?? order.order_value),
        acceptTime: formatCompletedTimingSeconds(timings.accepting_time),
        retailerLate: formatCompletedTimingSeconds(timings.vendor_late),
        courierLate: formatCompletedTimingSeconds(timings.courier_late),
        waitTime: formatCompletedTimingSeconds(timings.wait_pickup_time),
        deliveryLate: formatCompletedTimingSeconds(timings.delivery_late),
        timeInBag: formatCompletedTimingSeconds(timings.time_in_bag),
        orderDuration: formatDurationSecondsToMin(computedDurationSec),
        isPreorder: Boolean(order.is_preorder || order.is_pre_order),
        dropoffIssue: normalizeText(order.deliveries_dropoff_issues || "-") || "-",
        completedTimestamp,
        completedAtFormatted,
        orderStatus: orderStatusLower,
        status: "Completed",
        instructions: [],
        raw: rec
      };
    }

    // v10.51: the bundle can carry a status's records in two shapes.
    //   legacy array:  tabRecords/<status> = [rec, rec, ...]   (order is the array order)
    //   keyed object:  tabRecords/<status> = { <deliveryId>: rec, ... }
    //                  tabOrder/<status>    = [ <deliveryId>, ... ] in display order
    // This turns either shape into the same ordered list, so the rest of the app never has
    // to know which one it received. Records that are in the object but missing from the
    // order list are appended at the end rather than dropped: a row can arrive a moment
    // before its id lands in the order list, and hiding it would look like a lost order.
    function orderTabRecords(recs, orderIds) {
      if (Array.isArray(recs)) return recs;
      if (!recs || typeof recs !== "object") return [];
      const byId = {};
      const keyOrder = [];
      Object.keys(recs).forEach((k) => {
        const v = recs[k];
        if (!v || typeof v !== "object") return;
        const id = String(v.id != null && v.id !== "" ? v.id : k);
        if (!Object.prototype.hasOwnProperty.call(byId, id)) keyOrder.push(id);
        byId[id] = v;
      });
      const out = [];
      const used = {};
      if (Array.isArray(orderIds)) {
        orderIds.forEach((rawId) => {
          const id = String(rawId);
          if (used[id]) return;
          const v = byId[id];
          if (v) {
            out.push(v);
            used[id] = true;
          }
        });
      }
      const leftovers = keyOrder.filter((id) => !used[id]);
      leftovers.sort();
      leftovers.forEach((id) => out.push(byId[id]));
      return out;
    }

    function mapHurrierDeliveryRecord(rec, tabName, idx) {
      const order = rec?.order || {};
      const rawSps = Array.isArray(rec?.starting_points)
        ? rec.starting_points
        : Array.isArray(order?.drop_off_address?.starting_points)
        ? order.drop_off_address.starting_points
        : Array.isArray(order?.dropoff_address?.starting_points)
        ? order.dropoff_address.starting_points
        : [];

      const zonesList = rawSps
        .map((sp) => (typeof sp === "string" ? normalizeText(sp) : normalizeText(sp?.name)))
        .filter(Boolean);

      const zoneIdsList = rawSps
        .map((sp) => {
          if (sp && typeof sp === "object" && sp.id) return Number(sp.id);
          const n = normalizeText(typeof sp === "string" ? sp : sp?.name).toLowerCase();
          const noSp = n.replace(/\s+sp$/i, "").trim();
          const found = ALL_ZONES_CATALOG.find(
            (z) =>
              z.name.toLowerCase() === n ||
              z.name.toLowerCase() === `${n} sp` ||
              z.name.toLowerCase().replace(/\s+sp$/i, "").trim() === noSp
          );
          return found ? Number(found.id) : 0;
        })
        .filter((n) => n > 0);

      const code = String(
        order.code ||
          order.confirmation_number ||
          String(order.order_code || "").replace(/^(HF_[A-Z]{2}|ODR_[A-Z]{2})/i, "") ||
          order.id ||
          rec?.id ||
          ""
      ).trim();

      const isPreorder = Boolean(order.is_pre_order || order.is_preorder || tabName === "Pre-order");
      const deadlineIso =
        order.scheduled_dropoff_at || order.scheduled_drop_off_at || order.scheduled_pickup_at || "";
      const parsedDeadlineMs = deadlineIso ? new Date(deadlineIso).getTime() : NaN;
      const deadlineMs = Number.isNaN(parsedDeadlineMs) ? Number.MAX_SAFE_INTEGER : parsedDeadlineMs;
      const deadline = formatRelativeDeadline(deadlineIso, false);

      const rawStatus = String(rec?.status || order.status || tabName || "").toLowerCase();
      const courierName =
        normalizeText(rec?.courier_name || "") ||
        (rawStatus === "queued" || rawStatus === "pending" || rawStatus === "scheduled"
          ? "Assigning..."
          : rawStatus === "courier_notified"
          ? "Pending Acceptance"
          : "-");

      const instructions = [];
      if (order.is_cash_collection) instructions.push("Cash");
      if (order.is_card_on_delivery) instructions.push("Card");

      const vt = String(order.vertical_type || order.vendor_vertical_type || "").toLowerCase();
      if (vt === "darkstores" || isTalabatMartVendor(order.vendor_name)) {
        instructions.push("Darkstores");
      } else if (vt === "hypermarket" || vt === "supermarket" || vt === "grocery") {
        instructions.push("Supermarket");
      } else {
        instructions.push("Restaurants");
      }

      const tags = Array.isArray(order.tags) ? order.tags : [];
      const isSplit = tags.includes("split_order") || rec?.is_primary === false;
      if (tags.includes("large_order")) instructions.push("Large Order");

      const distMeters = Number(rec?.distance || 0);
      const placedIso =
        order.placed_at ||
        order.send_to_restaurant_at ||
        order.restaurant_confirmed_at ||
        deadlineIso ||
        "";
      const placedMs = placedIso ? new Date(placedIso).getTime() : 0;

      const dropAddr = order.dropoff_address || order.drop_off_address || {};

      return {
        uid: `${tabName}-${rec?.id || code}-${rec?.courier_id || idx}`,
        deliveryId: String(rec?.id || "").trim(),
        orderId: String(order.id || "").trim(),
        id: code || "-",
        orderCode: order.order_code || (code ? `HF_EG${code}` : ""),
        vo: String(order.vendor_order_number || "-"),
        vendor: normalizeText(order.vendor_name || order.restaurant_name || "-"),
        city: normalizeHurrierCity(dropAddr.city || dropAddr.city_name || "", zonesList),
        zone: zonesList.join(", ") || "-",
        zonesList,
        zoneIdsList,
        courier: courierName,
        courierId: rec?.courier_id ? String(rec.courier_id) : "",
        status: humanizeSnakeCase(rec?.status || order.status || tabName),
        deadline,
        deadlineMs,
        time_in: order.scheduled_pickup_at ? formatShortTimeOnly(order.scheduled_pickup_at) : "-",
        time_at: deadlineIso ? formatShortTimeOnly(deadlineIso) : "-",
        distance: distMeters > 0 ? `${(distMeters / 1000).toFixed(2)} km` : "-",
        orderValue: formatPiastersMoney(order.order_value ?? order.total),
        instructions,
        isSplit,
        isPreorder,
        placedMs: Number.isNaN(placedMs) ? 0 : placedMs,
        raw: rec
      };
    }

    function buildFullOrderView(orderItem, cachedEntry) {
      const rawOrderFallback = orderItem?.raw?.order || {};
      const detailOrderObj =
        cachedEntry?.detail?.order ||
        (cachedEntry?.detail && !cachedEntry.detail.order ? cachedEntry.detail : {}) ||
        {};
      const dOrder = {
        ...rawOrderFallback,
        ...detailOrderObj,
        customer: {
          ...(rawOrderFallback.customer || {}),
          ...(detailOrderObj.customer || {})
        },
        vendor: {
          ...(rawOrderFallback.vendor || {}),
          ...(detailOrderObj.vendor || {})
        }
      };

      const rawDeliveries = Array.isArray(cachedEntry?.deliveries?.deliveries)
        ? cachedEntry.deliveries.deliveries
        : Array.isArray(cachedEntry?.deliveries)
        ? cachedEntry.deliveries
        : Array.isArray(cachedEntry?.deliveries?.records)
        ? cachedEntry.deliveries.records
        : Array.isArray(dOrder?.deliveries)
        ? dOrder.deliveries
        : Array.isArray(cachedEntry?.detail?.deliveries)
        ? cachedEntry.detail.deliveries
        : [];

      const firstRawDel = rawDeliveries[0] || {};
      const id = String(orderItem?.id || dOrder.code || "-");
      const orderCode = String(
        dOrder.order_code || orderItem?.orderCode || (id !== "-" ? `HF_EG${id}` : "")
      );
      const globalEntityMatch = /^([A-Z]{2,4}_[A-Z]{2})/i.exec(orderCode);
      const globalEntityId = String(
        dOrder.global_entity_id || (globalEntityMatch ? globalEntityMatch[1].toUpperCase() : "HF_EG")
      );

      const tags = Array.isArray(dOrder.tags)
        ? dOrder.tags
        : Array.isArray(orderItem?.raw?.order?.tags)
        ? orderItem.raw.order.tags
        : [];

      const orderBadges = [];
      if (dOrder.is_cash_collection || orderItem?.instructions?.includes("Cash")) {
        orderBadges.push("Cash");
      }
      if (tags.includes("proof_of_pickup") || dOrder.proof_of_pickup_link) {
        orderBadges.push("Proof of pickup");
      }
      if (tags.includes("split_order") || orderItem?.isSplit) {
        orderBadges.push("Split Order");
      }
      if (dOrder.is_pre_order || orderItem?.isPreorder) {
        orderBadges.push("Preorder");
      }

      const status = humanizeSnakeCase(dOrder.status || orderItem?.status || "Active");
      const statusSinceStr = formatSinceTimestamp(
        dOrder.current_state_transition || dOrder.updated_at || orderItem?.raw?.order?.current_state_transition
      );
      const platformRaw = String(dOrder.platform || "talabat").trim();
      const platformName =
        platformRaw === "TB_OT" || platformRaw.toLowerCase() === "talabat" ? "talabat" : platformRaw;
      const vendorObj = dOrder.vendor || {};
      const vendorName = normalizeText(
        vendorObj.vendor_name ||
          vendorObj.name ||
          dOrder.vendor_name ||
          dOrder.restaurant_name ||
          orderItem?.vendor ||
          "-"
      );
      const vendorCode = String(
        vendorObj.vendor_code ||
          vendorObj.code ||
          dOrder.vendor_code ||
          orderItem?.vendorCode ||
          "-"
      );
      const vendorOrderNo = String(
        vendorObj.vendor_order_number ||
          vendorObj.order_number ||
          dOrder.vendor_order_number ||
          orderItem?.vo ||
          "-"
      );
      const orderValue = formatPiastersMoney(
        dOrder.order_value ?? dOrder.total ?? dOrder.subtotal ?? orderItem?.raw?.order?.order_value ?? orderItem?.raw?.order?.total
      ) !== "-"
        ? formatPiastersMoney(dOrder.order_value ?? dOrder.total ?? dOrder.subtotal ?? orderItem?.raw?.order?.order_value ?? orderItem?.raw?.order?.total)
        : orderItem?.orderValue || "-";

      const pickupObj = dOrder.pickup_address || orderItem?.raw?.order?.pickup_address || {};
      const pickupAddress =
        normalizeText(
          [pickupObj.street_address, pickupObj.district, pickupObj.city_name || pickupObj.city]
            .filter(Boolean)
            .join(" • ")
        ) || "-";

      const dropObj =
        dOrder.drop_off_address ||
        dOrder.dropoff_address ||
        firstRawDel.drop_off_address ||
        firstRawDel.dropoff_address ||
        orderItem?.raw?.order?.drop_off_address ||
        orderItem?.raw?.order?.dropoff_address ||
        {};

      const custObj = dOrder.customer || {};
      const delCustObj = firstRawDel.customer || orderItem?.raw?.customer || {};
      const fullFirstLast = normalizeText(
        [custObj.first_name || delCustObj.first_name, custObj.last_name || delCustObj.last_name]
          .filter(Boolean)
          .join(" ")
      );
      const rawCustomerName = normalizeText(
        custObj.customer_name ||
          custObj.name ||
          custObj.full_name ||
          fullFirstLast ||
          dOrder.customer_name ||
          dOrder.client_name ||
          dOrder.recipient_name ||
          dropObj.customer_name ||
          dropObj.recipient_name ||
          dropObj.contact_name ||
          delCustObj.customer_name ||
          delCustObj.name ||
          firstRawDel.customer_name ||
          orderItem?.raw?.customer_name ||
          ""
      );
      const customerName = rawCustomerName || "Customer";
      const customerId = String(
        custObj.customer_id || custObj.id || dOrder.customer_id || ""
      ).trim();

      const customerPhone = normalizeText(
        custObj.customer_phone_number ||
          custObj.phone_number ||
          custObj.phone ||
          custObj.mobile ||
          custObj.mobile_number ||
          custObj.contact_phone ||
          dOrder.customer_phone_number ||
          dOrder.customer_phone ||
          dOrder.phone_number ||
          dOrder.phone ||
          dOrder.mobile ||
          dropObj.phone_number ||
          dropObj.phone ||
          dropObj.mobile ||
          dropObj.contact_phone ||
          delCustObj.phone_number ||
          delCustObj.phone ||
          firstRawDel.customer_phone_number ||
          firstRawDel.customer_phone ||
          orderItem?.raw?.customer_phone_number ||
          ""
      );

      const dropoffParts = [
        dropObj.street_address,
        dropObj.district,
        dropObj.building || dropObj.building_number
          ? `عقار ${dropObj.building || dropObj.building_number}`
          : "",
        dropObj.floor ? `دور ${dropObj.floor}` : "",
        dropObj.apartment_number || dropObj.flat_number
          ? `شقة ${dropObj.apartment_number || dropObj.flat_number}`
          : "",
        dropObj.special_instructions || dropObj.instructions || dropObj.notes
      ].filter(Boolean);
      const dropoffAddress = normalizeText(dropoffParts.join(" — ")) || "-";

      const sortedDeliveries = [...rawDeliveries].sort((a, b) => {
        const aComp = String(a?.status || "").toLowerCase() === "completed" ? 0 : 1;
        const bComp = String(b?.status || "").toLowerCase() === "completed" ? 0 : 1;
        if (aComp !== bComp) return aComp - bComp;
        const aCanc = String(a?.status || "").toLowerCase().includes("cancel") ? 1 : 0;
        const bCanc = String(b?.status || "").toLowerCase().includes("cancel") ? 1 : 0;
        return aCanc - bCanc;
      });

      const structuredDeliveries =
        sortedDeliveries.length > 0
          ? sortedDeliveries.map((del, dIdx) => {
              const delStatusRaw = String(del.status || "").toLowerCase();
              const isCancelledDelivery = delStatusRaw.includes("cancel");
              const delZones = Array.isArray(del.starting_points)
                ? del.starting_points
                    .map((sp) => (typeof sp === "string" ? sp : sp?.name))
                    .filter(Boolean)
                    .join(", ")
                : orderItem?.zone || "-";
              const delCourierName = normalizeText(del.courier_name || orderItem?.courier || "-");
              const delCourierId = String(
                del.courier_id ||
                  (delCourierName !== "-" && delCourierName === normalizeText(orderItem?.courier || "")
                    ? orderItem?.courierId || ""
                    : "")
              );
              const transitions = Array.isArray(del.transitions) ? del.transitions : [];
              const events = transitions.map((tr, tIdx) => {
                const rawCreated = String(tr.created_at || "").trim();
                const timeSec = /^\d{1,2}:\d{2}(:\d{2})?\s*[AP]M$/i.test(rawCreated)
                  ? rawCreated
                  : formatExactTimeSeconds(tr.metadata?.performed_at || rawCreated);
                const toState = String(tr.to_state || "").toLowerCase();
                const isRemoved =
                  Boolean(tr.un_dispatch_type) ||
                  toState.includes("cancel") ||
                  toState.includes("undispatch");
                const subParts = [
                  tr.dispatch_type ? humanizeSnakeCase(tr.dispatch_type) : "",
                  tr.un_dispatch_type ? humanizeSnakeCase(tr.un_dispatch_type) : "",
                  tr.metadata?.split_reason || ""
                ].filter(Boolean);
                const lat = tr.courier_location?.latitude ?? tr.metadata?.courier_lat;
                const lng = tr.courier_location?.longitude ?? tr.metadata?.courier_long;
                const locUrl =
                  lat && lng ? `https://www.google.com/maps?q=${lat},${lng}` : "";

                const rawTrName = normalizeText(tr.courier_name || "");
                const fallbackDelName = tr.courier_id ? normalizeText(del.courier_name || "") : "";
                const evCourierName = rawTrName || fallbackDelName || "-";
                const evCourierId = String(
                  tr.courier_id ||
                    tr.metadata?.courier_id ||
                    (evCourierName !== "-" && evCourierName === normalizeText(del.courier_name || "")
                      ? del.courier_id || ""
                      : "")
                );

                return {
                  key: `${del.id || dIdx}-tr-${tr.id || tIdx}`,
                  timeSec,
                  eventLabel: humanizeSnakeCase(tr.to_state || "Event"),
                  subLabel: subParts.join(" • "),
                  courierName: evCourierName,
                  courierId: evCourierId,
                  isRemoved,
                  locUrl
                };
              });

              return {
                id: String(del.id || `del-${dIdx}`),
                status: humanizeSnakeCase(del.status || "Active"),
                isCancelledDelivery,
                zones: delZones || "-",
                courier: delCourierName,
                courierId: delCourierId,
                utilization:
                  del.utilization !== undefined && del.utilization !== null
                    ? `${del.utilization}%`
                    : "-",
                events
              };
            })
          : [
              {
                id: "fallback-del-1",
                status: status,
                isCancelledDelivery: status.toLowerCase().includes("cancel"),
                zones: orderItem?.zone || "-",
                courier: orderItem?.courier || "-",
                courierId: orderItem?.courierId || "",
                utilization:
                  orderItem?.raw?.capacity !== undefined && orderItem?.raw?.capacity !== null
                    ? `${orderItem.raw.capacity}%`
                    : "-",
                events: []
              }
            ];

      const rawItems = Array.isArray(dOrder?.detail?.order_items)
        ? dOrder.detail.order_items
        : Array.isArray(dOrder?.order_items)
        ? dOrder.order_items
        : Array.isArray(dOrder?.items)
        ? dOrder.items
        : Array.isArray(cachedEntry?.detail?.order_items)
        ? cachedEntry.detail.order_items
        : [];
      const items = rawItems.map((it, idx) => {
        const subList = Array.isArray(it.sub_items)
          ? it.sub_items
              .map((sub) => normalizeText(typeof sub === "string" ? sub : sub?.item || sub?.name || ""))
              .filter(Boolean)
          : [];
        return {
          id: String(it.id || idx),
          name: normalizeText(it.item || it.name || it.title || `Item #${idx + 1}`),
          subItems: subList,
          quantity: Number(it.quantity ?? it.qty ?? 1),
          rawVolume: Number(it.volume ?? 0) || 0,
          rawWeight: Number(it.weight ?? 0) || 0,
          rawPrice: Number(it.price ?? it.unit_price ?? it.total_price ?? 0) || 0,
          volumeFormatted: formatMetricNumber(it.volume),
          weightFormatted: formatMetricNumber(it.weight),
          priceFormatted: formatHurrierDollarPrice(it.price ?? it.unit_price ?? it.total_price ?? 0)
        };
      });

      const sumQty = items.reduce((acc, it) => acc + (Number(it.quantity) || 0), 0);
      const sumVol = items.reduce((acc, it) => acc + it.rawVolume, 0);
      const sumWgt = items.reduce((acc, it) => acc + it.rawWeight, 0);
      const sumPrice = items.reduce((acc, it) => acc + it.rawPrice, 0);

      const rawTotalVal =
        dOrder.order_value ??
        dOrder.total ??
        orderItem?.raw?.order?.order_value ??
        orderItem?.raw?.order?.total ??
        0;

      const itemsSummary = {
        totalQuantity: sumQty,
        totalVolume: formatMetricNumber(dOrder.total_volume ?? sumVol),
        totalWeight: formatMetricNumber(dOrder.total_weight ?? sumWgt),
        subtotalFormatted: formatHurrierDollarPrice(dOrder.subtotal ?? sumPrice),
        deliveryFeeFormatted: formatHurrierDollarPrice(dOrder.delivery_fee ?? 0),
        totalFormatted: formatHurrierDollarPrice(rawTotalVal),
        payAtPickupFormatted: formatHurrierDollarPrice(dOrder?.detail?.cod_pay_at_pickup ?? 0),
        collectAtDropoffFormatted: formatHurrierDollarPrice(
          dOrder?.detail?.cod_collect_at_drop_off ??
            (dOrder.is_cash_collection || orderItem?.raw?.order?.is_cash_collection ? rawTotalVal : 0)
        )
      };

      const timingObj = dOrder.timing || {};
      const primaryTimings = orderItem?.raw?.primary_delivery_timings || dOrder.timings || {};

      const dteObj = dOrder?.estimations?.distance_and_time_estimated_dte || {};
      const rawDistMeters = Number(
        dOrder.manhattan_distance ??
          dOrder?.estimations?.pickup_to_drop_off_distance ??
          dteObj?.bike?.distances ??
          dteObj?.car?.distances ??
          dOrder.distance ??
          orderItem?.raw?.distance ??
          orderItem?.raw?.primary_delivery?.delivery_distance ??
          0
      );
      const manhattanDistance =
        rawDistMeters > 0
          ? `${(rawDistMeters / 1000).toFixed(2)} KM`
          : orderItem?.distance && orderItem.distance !== "-"
          ? String(orderItem.distance).toUpperCase()
          : "-";

      let prepDuration = "-";
      const explicitPrepSec =
        dOrder?.detail?.prep_duration ??
        dOrder.prep_duration ??
        timingObj.prep_duration ??
        dOrder.estimated_prep_time;
      if (explicitPrepSec !== undefined && explicitPrepSec !== null && explicitPrepSec !== "") {
        prepDuration = formatDurationSecondsToMin(explicitPrepSec);
      } else {
        const sentIso = dOrder.send_to_restaurant_at || dOrder.sent_to_vendor_at || dOrder.accepted_by_vendor_at;
        const readyOrSchedIso =
          dOrder.food_is_ready_at || timingObj.original_scheduled_pickup_at || dOrder.scheduled_pickup_at;
        if (sentIso && readyOrSchedIso) {
          const diffSec = Math.round((new Date(readyOrSchedIso).getTime() - new Date(sentIso).getTime()) / 1000);
          if (!Number.isNaN(diffSec) && diffSec >= 0) {
            prepDuration = `${Math.round(diffSec / 60)}m`;
          }
        }
      }

      let courierDelay = "-";
      const explicitCourierDelaySec =
        dOrder.estimated_courier_delay ??
        primaryTimings.courier_late ??
        dOrder.courier_delay ??
        timingObj.courier_delay;
      if (
        explicitCourierDelaySec !== undefined &&
        explicitCourierDelaySec !== null &&
        explicitCourierDelaySec !== ""
      ) {
        courierDelay = formatDurationSecondsToMin(explicitCourierDelaySec);
      } else {
        const schedPickupIso = timingObj.original_scheduled_pickup_at || dOrder.scheduled_pickup_at;
        const primaryDelObj = sortedDeliveries[0] || {};
        const arrivedTrans = (Array.isArray(primaryDelObj.transitions) ? primaryDelObj.transitions : []).find(
          (tr) => String(tr.to_state || "").toLowerCase() === "near_pickup"
        );
        if (schedPickupIso && arrivedTrans?.created_at) {
          const diffSec = Math.round(
            (new Date(arrivedTrans.created_at).getTime() - new Date(schedPickupIso).getTime()) / 1000
          );
          if (!Number.isNaN(diffSec)) {
            courierDelay = `${Math.round(diffSec / 60)}m`;
          }
        }
      }

      const timeChecks = [
        { label: "Placed At", value: formatExactTimeSeconds(dOrder.placed_at) },
        {
          label: "Sent to Vendor",
          value: formatExactTimeSeconds(dOrder.send_to_restaurant_at || dOrder.sent_to_vendor_at)
        },
        {
          label: "Vendor Confirmed",
          value: formatExactTimeSeconds(dOrder.restaurant_confirmed_at || dOrder.accepted_by_vendor_at)
        },
        { label: "Food / Order Ready", value: formatExactTimeSeconds(dOrder.food_is_ready_at) },
        {
          label: "Scheduled Pickup",
          value: formatExactTimeSeconds(
            timingObj.original_scheduled_pickup_at || dOrder.scheduled_pickup_at
          )
        },
        {
          label: "Promised Dropoff",
          value: formatExactTimeSeconds(
            timingObj.scheduled_drop_off_at ||
              dOrder?.estimations?.promised_delivery_time ||
              dOrder.scheduled_dropoff_at
          )
        },
        {
          label: "Latest Transition",
          value: formatExactTimeSeconds(dOrder.current_state_transition)
        }
      ];

      const rawNotesArr = Array.isArray(cachedEntry?.notes?.dispatcher_notes)
        ? cachedEntry.notes.dispatcher_notes
        : Array.isArray(cachedEntry?.notes)
        ? cachedEntry.notes
        : Array.isArray(dOrder?.dispatcher_notes)
        ? dOrder.dispatcher_notes
        : [];
      const dispatcherNotes = rawNotesArr
        .map((n, idx) => ({
          id: String(n?.id || idx),
          note: normalizeText(n?.note || n?.text || n?.comment || n?.message || ""),
          email: normalizeText(n?.email || n?.author || n?.created_by || ""),
          source: normalizeText(n?.source || ""),
          createdAt: n?.created_at ? formatReadableTimestamp(n.created_at) : "",
          createdTimeSec: n?.created_at ? formatExactTimeSeconds(n.created_at) : ""
        }))
        .filter((n) => n.note);

      const hasValidDetailObj = Boolean(
        cachedEntry?.detail &&
          (cachedEntry.detail.order?.id ||
            cachedEntry.detail.order?.code ||
            cachedEntry.detail.id ||
            cachedEntry.detail.code ||
            cachedEntry.detail.status)
      );

      return {
        id,
        orderCode,
        globalEntityId,
        orderBadges,
        isLoadedFromApi: Boolean(
          cachedEntry &&
            (hasValidDetailObj ||
              rawDeliveries.length > 0 ||
              cachedEntry.deliveriesFetched ||
              cachedEntry.notFound)
        ),
        hasTransitionsLoaded: Boolean(
          rawDeliveries.length > 0 || cachedEntry?.deliveriesFetched || cachedEntry?.notFound
        ),
        // The feeder now writes the deliveries/transitions slice before order detail is
        // ready, so isLoadedFromApi (which also flips true from deliveries alone) can no
        // longer stand in for "detail/notes are in" — sections that specifically depend on
        // the detail response (Notes) should check this instead.
        hasDetailLoaded: Boolean(hasValidDetailObj || cachedEntry?.notFound),
        isNotFound: Boolean(cachedEntry?.notFound && !hasValidDetailObj && rawDeliveries.length === 0),
        status,
        statusSinceStr,
        platformName,
        vendorCode,
        vendorOrderNo,
        orderValue,
        distance: orderItem?.distance || "-",
        manhattanDistance,
        prepDuration,
        courierDelay,
        city: orderItem?.city || normalizeHurrierCity(dropObj.city || dropObj.city_name || "", []),
        zones: orderItem?.zone || "-",
        paymentMethod:
          dOrder.is_cash_collection || orderItem?.instructions?.includes("Cash")
            ? "Cash on Delivery"
            : dOrder.is_card_on_delivery || orderItem?.instructions?.includes("Card")
            ? "Card on Delivery"
            : "Online Paid",
        tagsList: tags,
        vendorName,
        pickupAddress,
        customerName,
        customerId,
        customerPhone,
        dropoffAddress,
        structuredDeliveries,
        items,
        itemsSummary,
        timeChecks,
        dispatcherNotes
      };
    }

    function unwrapCourierRecord(entry) {
      let cur = entry;
      let guard = 0;
      while (
        cur &&
        typeof cur === "object" &&
        !Array.isArray(cur) &&
        (cur.courier || cur.data) &&
        typeof (cur.courier || cur.data) === "object" &&
        guard < 4
      ) {
        cur = cur.courier || cur.data;
        guard++;
      }
      return cur && typeof cur === "object" ? cur : {};
    }

    function formatCourierUntilTime(rawVal) {
      if (!rawVal) return "";
      const s = String(rawVal).trim();
      if (!s || s.startsWith("0001-01-01")) return "";
      if (/^\d{1,2}:\d{2}(\s*[AP]M)?$/i.test(s)) return s;
      const d = typeof rawVal === "number" ? new Date(rawVal > 1e12 ? rawVal : rawVal * 1000) : new Date(s);
      if (!Number.isNaN(d.getTime()) && d.getTime() > 946684800000) {
        return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
      }
      return "";
    }

    function extractCourierStatusDetails(fetchedCourierEntry, knownMeta, isRefreshingLive = false) {
      if (!fetchedCourierEntry && !knownMeta?.status) {
        return {
          statusLabel: "⏳ جاري جلب الحالة الحية...",
          statusTone: "loading",
          untilFormatted: "",
          performedBy: "",
          reason: "",
          contract: "",
          balanceFormatted: ""
        };
      }

      const norm = fetchedCourierEntry?.normalized || {};
      const cObj = fetchedCourierEntry ? unwrapCourierRecord(fetchedCourierEntry) : {};
      const metaObj = cObj.status_meta_data || cObj.current_state_metadata || {};

      const rawStatusStr = String(
        norm.rawStatus ||
          (typeof cObj.status === "string" ? cObj.status : "") ||
          norm.status ||
          knownMeta?.rawStatus ||
          knownMeta?.status ||
          ""
      )
        .trim()
        .toLowerCase();

      let statusLabel = "Working";
      if (
        rawStatusStr === "break" ||
        rawStatusStr.includes("temp_not_working") ||
        rawStatusStr.includes("temporary_not_working") ||
        rawStatusStr.includes("temporary not working") ||
        rawStatusStr.includes("temp_break") ||
        rawStatusStr.includes("temp_offline")
      ) {
        statusLabel = "Temporary not working";
      } else if (rawStatusStr === "ending") {
        statusLabel = "Ending";
      } else if (rawStatusStr === "ready" || rawStatusStr === "starting") {
        statusLabel = "Starting";
      } else if (rawStatusStr === "late") {
        statusLabel = "Late";
      } else if (
        rawStatusStr === "not_working" ||
        rawStatusStr === "not working" ||
        rawStatusStr.includes("offline")
      ) {
        statusLabel = "Not working";
      } else if (rawStatusStr === "working") {
        statusLabel = "Working";
      } else if (rawStatusStr) {
        statusLabel = humanizeSnakeCase(rawStatusStr);
      }

      const isBreakOrOfflineState =
        statusLabel === "Temporary not working" || statusLabel === "Not working";

      const rawUntil = isBreakOrOfflineState
        ? norm.statusUntil || cObj.status_until || metaObj.ended_at || knownMeta?.statusUntil || ""
        : "";
      const untilFormatted = rawUntil ? formatCourierUntilTime(rawUntil) : "";

      const rawPerformedBy = isBreakOrOfflineState
        ? normalizeText(norm.performedBy || metaObj.performed_by || knownMeta?.performedBy || "")
        : "";

      const rawReason = isBreakOrOfflineState
        ? normalizeText(norm.statusReason || metaObj.reason || knownMeta?.statusReason || "")
        : "";

      const lowerFinal = statusLabel.toLowerCase();
      const statusTone =
        lowerFinal.includes("temporary")
          ? "warning"
          : lowerFinal.includes("not working") || lowerFinal === "late"
          ? "danger"
          : lowerFinal === "ending" || lowerFinal === "starting"
          ? "neutral"
          : "working";

      const rawContractType = normalizeText(
        norm.contract ||
          cObj.contract_info?.type ||
          cObj.contract_type ||
          knownMeta?.contract ||
          ""
      );
      const contract = rawContractType ? humanizeSnakeCase(rawContractType.toLowerCase()) : "";

      let balanceFormatted = "";
      const rawBal =
        fetchedCourierEntry?.balance ??
        norm.balance ??
        cObj.balance ??
        knownMeta?.balance;
      if (rawBal !== undefined && rawBal !== null && rawBal !== "") {
        const numBal = Number(rawBal);
        balanceFormatted = !Number.isNaN(numBal) ? `$ ${numBal.toFixed(2)}` : `$ ${rawBal}`;
      }

      return {
        statusLabel,
        statusTone,
        isRefreshingLive,
        untilFormatted,
        performedBy: rawPerformedBy,
        reason: rawReason,
        contract,
        balanceFormatted
      };
    }

    function buildFullCourierView(courierReq, fetchedCourierEntry, knownMeta, isRefreshingLive = false) {
      const cid = String(courierReq?.id || "");
      const norm = fetchedCourierEntry?.normalized || {};
      const cObj = fetchedCourierEntry ? unwrapCourierRecord(fetchedCourierEntry) : {};
      const name = normalizeText(
        norm.name || cObj.name || cObj.courier_name || courierReq?.name || knownMeta?.name || `Courier #${cid}`
      );
      const userId = String(
        norm.userId || cObj.user_id || cObj.userId || knownMeta?.userId || ""
      );
      const phone = normalizeText(
        norm.phone || cObj.phone_number || cObj.mobile || cObj.phone || knownMeta?.phone || ""
      );
      const vehicleObj = cObj.vehicle;
      const vehicleFromObj =
        vehicleObj && typeof vehicleObj === "object"
          ? [vehicleObj.vehicle_type_name, vehicleObj.vehicle_bag_type_name].filter(Boolean).join("-")
          : typeof vehicleObj === "string"
          ? vehicleObj
          : "";
      const vehicle = normalizeText(
        norm.vehicle || vehicleFromObj || knownMeta?.vehicle || "Bike-Standard box"
      );
      const statusMeta = extractCourierStatusDetails(fetchedCourierEntry, knownMeta, isRefreshingLive);

      return {
        id: cid,
        name,
        userId,
        phone,
        vehicle,
        ...statusMeta,
        isLoadedFromApi: Boolean(fetchedCourierEntry)
      };
    }

    function App() {
      const [firebaseApiKey, setFirebaseApiKey] = useState(() => getStoredFirebaseApiKey());
      const [apiKeyDraft, setApiKeyDraft] = useState("");
      const [authState, setAuthState] = useState(() => (getStoredFirebaseApiKey() ? "checking" : "needs_api_key"));
      const [currentUser, setCurrentUser] = useState(null);
      const [userRole, setUserRole] = useState("employee");
      const [authErrorMsg, setAuthErrorMsg] = useState("");
      const [isSigningIn, setIsSigningIn] = useState(false);

      const [isAdminModalOpen, setIsAdminModalOpen] = useState(false);
      const [allowedEmailsList, setAllowedEmailsList] = useState([]);
      const [newAllowedEmail, setNewAllowedEmail] = useState("");
      const [newAllowedLabel, setNewAllowedLabel] = useState("");
      const [newAllowedRole, setNewAllowedRole] = useState("employee");
      const [adminSaving, setAdminSaving] = useState(false);

      const [selectedZoneIds, setSelectedZoneIds] = useState(() => {
        try {
          const saved = JSON.parse(window.localStorage.getItem("hurrier_selected_zone_ids") || "[]");
          return Array.isArray(saved) ? saved.map(Number).filter(isRealHurrierZoneId) : [];
        } catch {
          return [];
        }
      });
      const [employeeName, setEmployeeName] = useState(() => {
        try {
          return String(window.localStorage.getItem("hurrier_employee_name") || "");
        } catch {
          return "";
        }
      });
      const [isZoneSetupConfirmed, setIsZoneSetupConfirmed] = useState(() => {
        try {
          const savedIds = JSON.parse(window.localStorage.getItem("hurrier_selected_zone_ids") || "[]");
          const confirmed = window.localStorage.getItem("hurrier_zone_setup_confirmed") === "1";
          return confirmed && Array.isArray(savedIds) && savedIds.length > 0;
        } catch {
          return false;
        }
      });
      const [zoneSearchQuery, setZoneSearchQuery] = useState("");

      const [activeTab, setActiveTab] = useState("Active");
      const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
      const [mobileViewMode, setMobileViewMode] = useState("cards");
      const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
      const [mobileMartsOpen, setMobileMartsOpen] = useState(false);
      const [mobileMoreMenuOpen, setMobileMoreMenuOpen] = useState(false);
      const [selectedCity, setSelectedCity] = useState("All Cities");
      const [searchQuery, setSearchQuery] = useState("");
      const [activeQuickFilter, setActiveQuickFilter] = useState("All");
      const [activeStatusFilter, setActiveStatusFilter] = useState("All");
      const [selectedMartBranch, setSelectedMartBranch] = useState("ALL");
      const [orderSortMode, setOrderSortMode] = useState("hurrier_order");
      const [currentPage, setCurrentPage] = useState(1);
      const [jumpPageInput, setJumpPageInput] = useState("");
      const mainContainerRef = useRef(null);

      const [connectionStatus, setConnectionStatus] = useState("connecting");
      const [lastSyncTime, setLastSyncTime] = useState("-");
      const [lastBundleUpdatedAt, setLastBundleUpdatedAt] = useState(0);
      const [bundleAgeSeconds, setBundleAgeSeconds] = useState(0);
      const [lastCycleDurationMs, setLastCycleDurationMs] = useState(0);
      useEffect(() => {
        const t = setInterval(() => {
          setBundleAgeSeconds(
            lastBundleUpdatedAt > 0 ? Math.floor((Date.now() - lastBundleUpdatedAt) / 1000) : 0
          );
        }, 1000);
        return () => clearInterval(t);
      }, [lastBundleUpdatedAt]);
      const isBundleStale = connectionStatus === "live" && bundleAgeSeconds > 30;
      const staleBadgeLabel =
        bundleAgeSeconds >= 60
          ? `STALE (${Math.floor(bundleAgeSeconds / 60)}m)`
          : `STALE (${Math.max(1, bundleAgeSeconds)}s)`;
      // If the feeder's own last reported cycle took a while (lots of zones / heavy order
      // volume), a stale bundle usually means "still working, just slow" rather than
      // "the Hurrier tab/feeder actually stopped". 4000ms is double the normal 2s target.
      const isFeederLikelyBusy = lastCycleDurationMs > 4000;
      const [feederScriptVersion, setFeederScriptVersion] = useState(APP_VERSION);
      const [deliveries, setDeliveries] = useState([]);
      const [completedOrders, setCompletedOrders] = useState([]);
      const [activeCouriersList, setActiveCouriersList] = useState([]);
      const [collapsedCourierZoneIds, setCollapsedCourierZoneIds] = useState(() => new Set());
      const [courierStatusFilter, setCourierStatusFilter] = useState("All");
      const [courierFleetFilter, setCourierFleetFilter] = useState("All");
      const [selectedCourierIds, setSelectedCourierIds] = useState(() => new Set());
      const [zoneStatsSnapshot, setZoneStatsSnapshot] = useState([]);
      const [tabCounts, setTabCounts] = useState({});
      const [serverTabTotals, setServerTabTotals] = useState({});
      const [fetchedTabTotals, setFetchedTabTotals] = useState({});
      const [dataIntegrityByTab, setDataIntegrityByTab] = useState({});
      const [knownCouriersMeta, setKnownCouriersMeta] = useState({});
      // v10.59: phones the feeder publishes for riders who are holding one of this board's
      // orders but whose own zone is not one of ours. Phone only, nothing else.
      const [courierPhoneStats, setCourierPhoneStats] = useState(null);
      // v10.60: how big the bundle this tab received actually is. The ongoing cost of the
      // board is bundle size times how often the feeder rewrites it, and the size was the
      // one number nobody had. Measured from the object we already hold, no extra requests.
      const [bundleSize, setBundleSize] = useState(null);
      // v10.53 DIAGNOSTIC ONLY: the feeder's zone-audit counters, plus the shared rollup for
      // every session it serves. Nothing on this board is filtered or counted by these.
      const [zoneAudit, setZoneAudit] = useState(null);
      const [zoneAuditRollup, setZoneAuditRollup] = useState(null);
      const [isZoneAuditOpen, setIsZoneAuditOpen] = useState(false);
      const [activeViewersList, setActiveViewersList] = useState([]);
      const [isViewersPopoverOpen, setIsViewersPopoverOpen] = useState(false);
      const [dynamicZonesCatalog, setDynamicZonesCatalog] = useState([]);
      const [completedFilterMode, setCompletedFilterMode] = useState("rolling");
      const [completedHoursWindow, setCompletedHoursWindow] = useState(2);
      const [completedLastSweepAt, setCompletedLastSweepAt] = useState(0);
      const [customCompletedDate, setCustomCompletedDate] = useState(() => getCairoTodayDateString());
      const [customFromTime, setCustomFromTime] = useState(() => getCairoTimeHHMM(-30));
      const [customToTime, setCustomToTime] = useState(() => getCairoTimeHHMM(0));
      const [customRangeOrders, setCustomRangeOrders] = useState([]);
      const [isCustomRangeLoading, setIsCustomRangeLoading] = useState(false);
      const [customRangeMeta, setCustomRangeMeta] = useState(null);
      const [directCompletedLookup, setDirectCompletedLookup] = useState({
        query: "",
        loading: false,
        status: "",
        orderItem: null
      });
      const [completedSortAsc, setCompletedSortAsc] = useState(false);
      const [completedCityFilter, setCompletedCityFilter] = useState("All Cities");
      const [completedZoneFilter, setCompletedZoneFilter] = useState("SELECTED_ZONES");
      const [completedSearchQuery, setCompletedSearchQuery] = useState("");
      const completedSearchAnchorRef = useRef(0);
      const [completedPage, setCompletedPage] = useState(1);
      const [completedJumpPage, setCompletedJumpPage] = useState("");
      const [isCompletedLoading, setIsCompletedLoading] = useState(false);

      const [selectedOrder, setSelectedOrder] = useState(null);
      const [detailModalTab, setDetailModalTab] = useState("Deliveries");
      const [isMoreDetailsOpen, setIsMoreDetailsOpen] = useState(false);
      const [orderDetailsCache, setOrderDetailsCache] = useState({});
      const [selectedCourier, setSelectedCourier] = useState(null);
      const [courierDetailsCache, setCourierDetailsCache] = useState({});
      const [isCourierModalRefreshing, setIsCourierModalRefreshing] = useState(false);

      const [selectedOrderUids, setSelectedOrderUids] = useState(() => new Set());
      const [copyingFollowupState, setCopyingFollowupState] = useState("");
      const [copiedText, setCopiedText] = useState("");
      // Set when a copy is refused by the browser, so the text can still be copied by hand.
      const [copyFailure, setCopyFailure] = useState(null);
      const copyFailureRef = useRef(null);
      // Couriers whose phone number has already been requested, so ticking several orders
      // does not fire the same lookup over and over.
      const phonePrefetchRef = useRef(new Set());

      const [riderSearchReq, setRiderSearchReq] = useState(null);
      const [riderSearchResults, setRiderSearchResults] = useState([]);
      const [isRiderSearching, setIsRiderSearching] = useState(false);

      const sessionIdRef = useRef(() => {
        try {
          let sid = window.sessionStorage.getItem("hurrier_session_id");
          if (!sid) {
            sid = `sess_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
            window.sessionStorage.setItem("hurrier_session_id", sid);
          }
          return sid;
        } catch {
          return `sess_${Date.now()}`;
        }
      });
      const sessionId = typeof sessionIdRef.current === "function" ? sessionIdRef.current() : sessionIdRef.current;

      const getFreshIdToken = useCallback(async () => {
        try {
          if (window.firebase && window.firebase.apps.length > 0 && window.firebase.auth().currentUser) {
            const tok = await window.firebase.auth().currentUser.getIdToken(false);
            if (tok) {
              try {
                const rawBridge = JSON.parse(window.localStorage.getItem(AUTH_BRIDGE_STORAGE_KEY) || "{}");
                window.localStorage.setItem(
                  AUTH_BRIDGE_STORAGE_KEY,
                  JSON.stringify({
                    ...rawBridge,
                    idToken: tok,
                    refreshToken: window.firebase.auth().currentUser.refreshToken || rawBridge.refreshToken || "",
                    email: window.firebase.auth().currentUser.email,
                    apiKey: firebaseApiKey,
                    updatedAt: Date.now()
                  })
                );
              } catch {}
              return tok;
            }
          }
        } catch {}
        return "";
      }, [firebaseApiKey]);

      const dbFetch = useCallback(
        async (path, options = {}) => {
          const tok = await getFreshIdToken();
          const sep = path.includes("?") ? "&" : "?";
          const url = `${FIREBASE_DB_URL}${path}.json${tok ? `${sep}auth=${encodeURIComponent(tok)}` : ""}`;
          return fetch(url, options);
        },
        [getFreshIdToken]
      );

      useEffect(() => {
        if (!firebaseApiKey) {
          setAuthState("needs_api_key");
          return;
        }
        try {
          if (!window.firebase.apps.length) {
            window.firebase.initializeApp({
              apiKey: firebaseApiKey,
              authDomain: FIREBASE_AUTH_DOMAIN,
              projectId: FIREBASE_PROJECT_ID,
              databaseURL: FIREBASE_DB_URL
            });
          }
        } catch (err) {
          console.error("Firebase init error:", err);
        }

        const unsubscribe = window.firebase.auth().onAuthStateChanged(async (user) => {
          if (!user) {
            setCurrentUser(null);
            setAuthState("signed_out");
            try {
              window.localStorage.removeItem(AUTH_BRIDGE_STORAGE_KEY);
            } catch {}
            return;
          }

          setCurrentUser(user);
          setAuthState("checking");
          try {
            const idToken = await user.getIdToken(true);
            try {
              window.localStorage.setItem(
                AUTH_BRIDGE_STORAGE_KEY,
                JSON.stringify({
                  idToken,
                  refreshToken: user.refreshToken || "",
                  email: user.email || "",
                  apiKey: firebaseApiKey,
                  updatedAt: Date.now()
                })
              );
            } catch {}

            const emailKey = emailToFirebaseKey(user.email || "");
            const checkRes = await fetch(
              `${FIREBASE_DB_URL}/allowed_emails/${encodeURIComponent(emailKey)}.json?auth=${encodeURIComponent(idToken)}`
            );
            if (checkRes.ok) {
              const entry = await checkRes.json();
              if (entry && entry.email) {
                setUserRole(entry.role === "admin" ? "admin" : "employee");
                setAuthState("authorized");
                setAuthErrorMsg("");
                return;
              }
              const allRes = await fetch(
                `${FIREBASE_DB_URL}/allowed_emails.json?auth=${encodeURIComponent(idToken)}`
              );
              const allData = allRes.ok ? await allRes.json() : null;
              if (!allData || Object.keys(allData).length === 0) {
                await fetch(
                  `${FIREBASE_DB_URL}/allowed_emails/${encodeURIComponent(emailKey)}.json?auth=${encodeURIComponent(idToken)}`,
                  {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({
                      email: (user.email || "").toLowerCase(),
                      label: user.displayName || "Primary Admin",
                      role: "admin",
                      addedAt: Date.now()
                    })
                  }
                );
                setUserRole("admin");
                setAuthState("authorized");
                setAuthErrorMsg("");
                return;
              }
            }
            setAuthState("unauthorized");
          } catch (err) {
            setAuthErrorMsg(err?.message || "تعذر التحقق من صلاحية الحساب.");
            setAuthState("signed_out");
          }
        });

        return () => unsubscribe();
      }, [firebaseApiKey]);

      const handleGoogleSignIn = async () => {
        setAuthErrorMsg("");
        setIsSigningIn(true);
        try {
          const provider = new window.firebase.auth.GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });
          await window.firebase.auth().signInWithPopup(provider);
        } catch (err) {
          setAuthErrorMsg(err?.message || "تعذر تسجيل الدخول بحساب Google.");
        } finally {
          setIsSigningIn(false);
        }
      };

      const fetchCourierDetailsOnDemand = useCallback(
        async (courierId, courierName, forceRefresh = false) => {
          const cid = String(courierId || "").trim();
          if (!cid) return null;
          const safeCidKey = safeFbKey(cid);
          if (!forceRefresh && courierDetailsCache[cid]) return courierDetailsCache[cid];

          if (forceRefresh) setIsCourierModalRefreshing(true);
          try {
            const reqTimestamp = Date.now();
            await dbFetch(`/config/courier_detail_reqs/${encodeURIComponent(safeCidKey)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                courierId: cid,
                courierName: courierName || "",
                requestedAt: reqTimestamp
              })
            });

            for (let attempt = 0; attempt < 14; attempt++) {
              await new Promise((r) => setTimeout(r, 450));
              const res = await dbFetch(`/courier_details/${encodeURIComponent(safeCidKey)}`);
              if (res.ok) {
                const data = await res.json();
                const isFreshEnough =
                  !forceRefresh ||
                  (data?.requestedAt && data.requestedAt >= reqTimestamp) ||
                  (data?.updatedAt && data.updatedAt >= reqTimestamp - 1500);
                const cObj = unwrapCourierRecord(data);
                const norm = data?.normalized || {};
                if (
                  data &&
                  isFreshEnough &&
                  (cObj.id || cObj.user_id || cObj.phone_number || norm.userId || norm.status)
                ) {
                  setCourierDetailsCache((prev) => ({
                    ...prev,
                    [cid]: data,
                    ...(norm.courierId ? { [norm.courierId]: data } : {})
                  }));
                  const stDetails = extractCourierStatusDetails(data, null, false);
                  const realCid = String(norm.courierId || cObj.id || cid);
                  setKnownCouriersMeta((prev) => ({
                    ...prev,
                    [realCid]: {
                      ...prev[realCid],
                      courierId: realCid,
                      name: normalizeText(
                        norm.name || cObj.name || courierName || prev[realCid]?.name || ""
                      ),
                      userId: String(norm.userId || cObj.user_id || prev[realCid]?.userId || ""),
                      phone: normalizeText(
                        norm.phone ||
                          cObj.phone_number ||
                          cObj.mobile ||
                          cObj.phone ||
                          prev[realCid]?.phone ||
                          ""
                      ),
                      rawStatus: norm.rawStatus || cObj.status || prev[realCid]?.rawStatus || "",
                      status: stDetails.statusLabel,
                      contract: norm.contract || cObj.contract_info?.type || prev[realCid]?.contract || "",
                      vehicle: norm.vehicle || (typeof cObj.vehicle === "string" ? cObj.vehicle : "") || prev[realCid]?.vehicle || "",
                      balance: data.balance ?? norm.balance ?? prev[realCid]?.balance
                    }
                  }));
                  return data;
                }
              }
            }
          } catch {} finally {
            if (forceRefresh) setIsCourierModalRefreshing(false);
          }
          return courierDetailsCache[cid] || null;
        },
        [courierDetailsCache, dbFetch]
      );

      const resolveCourierIdByName = useCallback(
        (nameStr) => {
          const clean = normalizeText(nameStr).toLowerCase();
          if (!clean || clean === "-") return "";
          const fromMeta = Object.values(knownCouriersMeta).find(
            (m) => m?.name && normalizeText(m.name).toLowerCase() === clean && m.courierId
          );
          if (fromMeta) return String(fromMeta.courierId);
          const fromActive = activeCouriersList.find(
            (c) =>
              normalizeText(c.name || c.courier_name || "").toLowerCase() === clean &&
              (c.id || c.courier_id)
          );
          if (fromActive) return String(fromActive.id || fromActive.courier_id);
          return "";
        },
        [knownCouriersMeta, activeCouriersList]
      );

      const handleCourierHover = useCallback(
        (courierId, courierName) => {
          const cid = String(courierId || "").trim() || resolveCourierIdByName(courierName);
          if (cid && !courierDetailsCache[cid]) {
            fetchCourierDetailsOnDemand(cid, courierName, false);
          }
        },
        [courierDetailsCache, fetchCourierDetailsOnDemand, resolveCourierIdByName]
      );

      const openCourierModal = (e, courierId, courierName) => {
        if (e) e.stopPropagation();
        const cid = String(courierId || "").trim() || resolveCourierIdByName(courierName);
        setSelectedCourier({ id: cid, name: courierName });
        if (cid) {
          fetchCourierDetailsOnDemand(cid, courierName, true);
        }
      };

      const handleGoogleSignOut = async () => {
        try {
          await window.firebase.auth().signOut();
          window.localStorage.removeItem(AUTH_BRIDGE_STORAGE_KEY);
        } catch {}
      };

      const loadAllowedEmails = useCallback(async () => {
        if (userRole !== "admin") return;
        try {
          const res = await dbFetch("/allowed_emails");
          if (!res.ok) return;
          const data = (await res.json()) || {};
          const list = Object.entries(data).map(([key, val]) => ({
            key,
            email: val?.email || key.replace(/,/g, "."),
            label: val?.label || "",
            role: val?.role === "admin" ? "admin" : "employee"
          }));
          setAllowedEmailsList(list);
        } catch {}
      }, [userRole, dbFetch]);

      useEffect(() => {
        if (isAdminModalOpen && userRole === "admin") {
          loadAllowedEmails();
        }
      }, [isAdminModalOpen, userRole, loadAllowedEmails]);

      const handleAddOrUpdateAllowedEmail = async (e) => {
        e.preventDefault();
        const cleanEmail = newAllowedEmail.trim().toLowerCase();
        if (!cleanEmail) return;
        setAdminSaving(true);
        try {
          const key = emailToFirebaseKey(cleanEmail);
          await dbFetch(`/allowed_emails/${encodeURIComponent(key)}`, {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              email: cleanEmail,
              label: newAllowedLabel.trim(),
              role: newAllowedRole,
              addedAt: Date.now()
            })
          });
          setNewAllowedEmail("");
          setNewAllowedLabel("");
          await loadAllowedEmails();
        } finally {
          setAdminSaving(false);
        }
      };

      const handleToggleEmailRole = async (item) => {
        const nextRole = item.role === "admin" ? "employee" : "admin";
        await dbFetch(`/allowed_emails/${encodeURIComponent(item.key)}/role`, {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(nextRole)
        });
        await loadAllowedEmails();
      };

      useEffect(() => {
        if (authState !== "authorized") return;
        let cancelled = false;
        (async () => {
          try {
            const res = await dbFetch("/config/dynamic_zones_catalog");
            if (res.ok && !cancelled) {
              const list = await res.json();
              if (Array.isArray(list) && list.length > 0) {
                setDynamicZonesCatalog(list);
              }
            }
          } catch {}
        })();
        return () => {
          cancelled = true;
        };
      }, [authState, dbFetch]);

      const effectiveZonesCatalog = useMemo(() => {
        const byId = new Map();
        ALL_ZONES_CATALOG.forEach((z) => byId.set(Number(z.id), z));
        (Array.isArray(dynamicZonesCatalog) ? dynamicZonesCatalog : []).forEach((z) => {
          if (z && z.id && z.name && !byId.has(Number(z.id))) {
            byId.set(Number(z.id), {
              id: Number(z.id),
              name: String(z.name).trim(),
              city: z.city || "Cairo"
            });
          }
        });
        return Array.from(byId.values());
      }, [dynamicZonesCatalog]);

      const filteredZonesForModal = useMemo(() => {
        const q = zoneSearchQuery.trim().toLowerCase();
        if (!q) return effectiveZonesCatalog;
        return effectiveZonesCatalog.filter(
          (z) =>
            z.name.toLowerCase().includes(q) ||
            String(z.id).includes(q) ||
            z.city.toLowerCase().includes(q)
        );
      }, [zoneSearchQuery, effectiveZonesCatalog]);

      const selectedZoneNames = useMemo(() => {
        const idSet = new Set(selectedZoneIds.map(Number));
        const names = effectiveZonesCatalog
          .filter((z) => idSet.has(Number(z.id)))
          .map((z) => normalizeText(z.name).toLowerCase());
        if (MANIAL_FAMILY_IDS.some((id) => idSet.has(id)) && !names.includes("manial")) {
          names.push("manial");
        }
        return names;
      }, [selectedZoneIds, effectiveZonesCatalog]);

      // v10.58: the names of the zones he actually selected, with nothing added. The list
      // published as zoneNames can carry a synthetic "manial" entry, which is right for
      // matching but cannot answer "is this order in one of MY zones".
      const selectedZoneNamesExact = useMemo(() => {
        const idSet = new Set(selectedZoneIds.map(Number));
        return Array.from(
          new Set(
            effectiveZonesCatalog
              .filter((z) => idSet.has(Number(z.id)))
              .map((z) => normalizeText(z.name).toLowerCase())
              .filter(Boolean)
          )
        );
      }, [selectedZoneIds, effectiveZonesCatalog]);

      const handleDeleteAllowedEmail = async (item) => {
        if (!item?.key || item.email === currentUser?.email) return;
        await dbFetch(`/allowed_emails/${encodeURIComponent(item.key)}`, {
          method: "DELETE"
        });
        await loadAllowedEmails();
      };

      const handleConfirmZoneSelection = useCallback(() => {
        if (selectedZoneIds.length === 0) return;
        try {
          window.localStorage.setItem("hurrier_selected_zone_ids", JSON.stringify(selectedZoneIds));
          window.localStorage.setItem("hurrier_employee_name", employeeName);
          window.localStorage.setItem("hurrier_zone_setup_confirmed", "1");
        } catch {}
        setCompletedZoneFilter("SELECTED_ZONES");
        setCompletedPage(1);
        setCurrentPage(1);
        setActiveStatusFilter("All");
        setSelectedOrderUids(new Set());
        setIsZoneSetupConfirmed(true);
      }, [selectedZoneIds, employeeName]);

      const handleChangeZones = useCallback(() => {
        try {
          window.localStorage.setItem("hurrier_zone_setup_confirmed", "0");
        } catch {}
        setIsZoneSetupConfirmed(false);
      }, []);

      // The Completed Orders archive used to be hydrated here on login. Nothing writes
      // /config/shared_completed_archive any more (the feeder stopped in v10.35 and the
      // Completed tab was removed), so the fetch only cost a round trip on every load.

      // Send Live Session Heartbeat to Firebase (/active_sessions/{sessionId})
      useEffect(() => {
        if (authState !== "authorized" || !isZoneSetupConfirmed || selectedZoneIds.length === 0) return;
        let cancelled = false;

        const sendHeartbeat = async () => {
          if (cancelled) return;
          try {
            await dbFetch(`/active_sessions/${encodeURIComponent(sessionId)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                sessionId,
                email: currentUser?.email || "",
                employeeName: employeeName || currentUser?.email || "",
                zoneIds: selectedZoneIds,
                // v10.54: the exact names this tab matches zones by, and the two
                // equivalences it applies, so the feeder can apply the SAME rule instead of
                // its own. One definition, owned here, and the two sides cannot drift.
                zoneNames: selectedZoneNames,
                zoneNamesSelected: selectedZoneNamesExact,
                zoneNameFlags: {
                  manial: MANIAL_FAMILY_IDS.some((id) =>
                    selectedZoneIds.map(Number).includes(id)
                  ),
                  tahrir:
                    selectedZoneIds.map(Number).includes(10022) ||
                    selectedZoneIds.map(Number).includes(10163)
                },
                activeTab,
                // v10.51: the feeder reads this to decide which bundle shape this tab can
                // parse. It is sent by the same code that reads the bundle, so it is
                // authoritative for what this tab understands.
                dashVersion: APP_VERSION,
                lastSeen: Date.now()
              })
            });
          } catch {}
        };

        sendHeartbeat();
        // 20 s rather than 8 s: the feeder treats a session as alive while its lastSeen is
        // under 35 s old (userscript, activeSessions filter), so this is still three missed
        // beats of headroom, for a third of the writes.
        const timer = setInterval(sendHeartbeat, 20000);
        return () => {
          cancelled = true;
          clearInterval(timer);
        };
      }, [authState, isZoneSetupConfirmed, selectedZoneIds, selectedZoneNames, sessionId, currentUser, employeeName, activeTab, dbFetch]);

      // Fetch Session Bundle from Firebase (/session_bundles/{sessionId})
      const applyBundleToState = useCallback((bundle) => {
          if (!bundle) {
            setConnectionStatus("waiting");
            return;
          }

          setConnectionStatus("live");
          try {
            const bundleJson = JSON.stringify(bundle);
            const bytes = new TextEncoder().encode(bundleJson).length;
            setBundleSize((prev) => ({
              bytes,
              at: Number(bundle.updatedAt) || Date.now(),
              prevBytes:
                prev && typeof prev.bytes === "number" && prev.bytes !== bytes
                  ? prev.bytes
                  : prev
                  ? prev.prevBytes
                  : null
            }));
          } catch {}
          setZoneAudit(
            bundle.zoneAudit && typeof bundle.zoneAudit === "object" ? bundle.zoneAudit : null
          );
          if (bundle.scriptVersion) {
            setFeederScriptVersion(String(bundle.scriptVersion));
          }
          if (bundle.updatedAt) {
            setLastSyncTime(formatExactTimeSeconds(bundle.updatedAt));
            setLastBundleUpdatedAt(Number(bundle.updatedAt) || Date.now());
          }
          if (typeof bundle.cycleDurationMs === "number") {
            setLastCycleDurationMs(bundle.cycleDurationMs);
          }

          const mappedDeliveries = [];
          const tabRecs = bundle.tabRecords || {};
          const tabOrder =
            bundle.tabOrder && typeof bundle.tabOrder === "object" ? bundle.tabOrder : {};
          // Status groups always render in this order, whatever order the keys happen to
          // arrive in. With the keyed shape the feeder writes three separate paths, and
          // nothing should depend on which of them reached Firebase first.
          const TAB_STATUS_ORDER = ["Active", "Dispatched", "Queued"];
          const tabNames = Object.keys(tabRecs);
          const orderedTabNames = TAB_STATUS_ORDER.filter((n) => tabNames.includes(n)).concat(
            tabNames.filter((n) => !TAB_STATUS_ORDER.includes(n)).sort()
          );
          orderedTabNames.forEach((tName) => {
            const recs = tabRecs[tName];
            orderTabRecords(recs, tabOrder[tName]).forEach((r, idx) => {
              mappedDeliveries.push({
                ...mapHurrierDeliveryRecord(r, tName, idx),
                tabName: tName
              });
            });
          });
          setDeliveries(mappedDeliveries);

          const cutoff2h = Date.now() - 2 * 3600 * 1000;
          if (Array.isArray(bundle.completedRecords)) {
            if (bundle.completedRecords.length > 0) {
              const mappedComp = bundle.completedRecords
                .map(mapHurrierCompletedRecord)
                .filter(
                  (item) =>
                    !item.orderStatus.includes("cancel") &&
                    item.completedTimestamp >= cutoff2h
                );
              setCompletedOrders(mappedComp);
            } else if (Number(bundle.completedLastSweepAt || 0) > 0) {
              setCompletedOrders([]);
            }
          } else {
            setCompletedOrders((prev) =>
              prev.filter((item) => item.completedTimestamp >= cutoff2h)
            );
          }
          setIsCompletedLoading(Boolean(bundle.completedSyncing));
          if (bundle.completedLastSweepAt) {
            setCompletedLastSweepAt(Number(bundle.completedLastSweepAt));
          }
          if (bundle.courierPhoneStats && typeof bundle.courierPhoneStats === "object") {
            setCourierPhoneStats(bundle.courierPhoneStats);
          }
          if (bundle.courierPhones && typeof bundle.courierPhones === "object") {
            const phonesIn = bundle.courierPhones;
            setKnownCouriersMeta((prev) => {
              let changed = false;
              const next = { ...prev };
              Object.keys(phonesIn).forEach((cid) => {
                const p = normalizeText(phonesIn[cid] || "");
                if (!cid || !p) return;
                if (next[cid] && next[cid].phone === p) return;
                next[cid] = Object.assign({}, next[cid] || {}, {
                  courierId: cid,
                  phone: p
                });
                changed = true;
              });
              return changed ? next : prev;
            });
          }

          if (Array.isArray(bundle.couriers)) {
            setActiveCouriersList(bundle.couriers);
            setKnownCouriersMeta((prev) => {
              const next = { ...prev };
              bundle.couriers.forEach((c) => {
                const cid = String(c.id || c.courier_id || "");
                if (!cid) return;
                const incomingStatus = String(c.status || "").trim();
                next[cid] = {
                  ...next[cid],
                  courierId: cid,
                  name: normalizeText(c.name || c.courier_name || next[cid]?.name || ""),
                  userId: String(c.user_id || next[cid]?.userId || ""),
                  phone: normalizeText(c.phone_number || next[cid]?.phone || ""),
                  rawStatus: incomingStatus || next[cid]?.rawStatus || "",
                  status: incomingStatus || next[cid]?.status || "",
                  statusUntil: c.status_until || next[cid]?.statusUntil || "",
                  performedBy: c.performed_by || next[cid]?.performedBy || "",
                  statusReason: c.status_reason || next[cid]?.statusReason || "",
                  contract: c.contract_type || next[cid]?.contract || "",
                  vehicle: c.vehicle_full || c.vehicle_type || next[cid]?.vehicle || ""
                };
              });
              return next;
            });
          }

          if (Array.isArray(bundle.zoneStats)) {
            setZoneStatsSnapshot(bundle.zoneStats);
          }
          if (bundle.counts && typeof bundle.counts === "object") {
            setTabCounts(bundle.counts);
          }
          if (bundle.serverTotals && typeof bundle.serverTotals === "object") {
            setServerTabTotals(bundle.serverTotals);
          }
          if (bundle.fetchedTotals && typeof bundle.fetchedTotals === "object") {
            setFetchedTabTotals(bundle.fetchedTotals);
          }
          if (bundle.dataIntegrity && typeof bundle.dataIntegrity === "object") {
            setDataIntegrityByTab(bundle.dataIntegrity);
          }
          if (Array.isArray(bundle.activeViewers)) {
            setActiveViewersList(bundle.activeViewers);
          }
      }, []);

      const handleManualBundleRefresh = useCallback(() => {
        if (authState !== "authorized" || !isZoneSetupConfirmed || selectedZoneIds.length === 0) return;
        window.firebase
          .database()
          .ref(`/session_bundles/${sessionId}`)
          .once("value")
          .then((snapshot) => applyBundleToState(snapshot.val()))
          .catch((err) => {
            console.error("Manual refresh error:", err);
            setConnectionStatus("error");
          });
      }, [authState, isZoneSetupConfirmed, selectedZoneIds, sessionId, applyBundleToState]);

      useEffect(() => {
        if (authState !== "authorized" || !isZoneSetupConfirmed || selectedZoneIds.length === 0) return;
        let bundleRef;
        try {
          bundleRef = window.firebase.database().ref(`/session_bundles/${sessionId}`);
        } catch (err) {
          console.error("Realtime listener init error:", err);
          setConnectionStatus("error");
          return;
        }
        const onBundleValue = (snapshot) => applyBundleToState(snapshot.val());
        const onBundleError = (err) => {
          console.error("Realtime listener error:", err);
          setConnectionStatus("error");
        };
        bundleRef.on("value", onBundleValue, onBundleError);
        return () => bundleRef.off("value", onBundleValue);
      }, [authState, isZoneSetupConfirmed, selectedZoneIds, sessionId, applyBundleToState]);

      // On-demand Order Detail Fetching (Per-Order Queue + Fast 150ms Polling & Auto-Retry)
      const hoverPrefetchTimerRef = useRef(null);

      const requestOrderDetailsFromBridge = useCallback(
        async (orderItem, opts = {}) => {
          if (!orderItem?.id || orderItem.id === "-") return;
          const code = String(orderItem.id).trim();
          const safeCodeKey = safeFbKey(code);
          const internalOrderId = String(
            orderItem?.orderId || orderItem?.raw?.order?.id || ""
          ).trim();
          const deliveryId = String(
            orderItem?.deliveryId || orderItem?.raw?.id || ""
          ).trim();
          const vendorOrderNumber =
            orderItem?.vo && orderItem.vo !== "-" ? String(orderItem.vo).trim() : "";
          const {
            keepPollingWhileOpen = false,
            forceRefresh = false,
            isCancelled = () => false
          } = opts;

          if (!forceRefresh && orderDetailsCache[code]) {
            const memEntry = orderDetailsCache[code];
            const memList = Array.isArray(memEntry?.deliveries?.deliveries)
              ? memEntry.deliveries.deliveries
              : Array.isArray(memEntry?.deliveries)
              ? memEntry.deliveries
              : [];
            const memHasTransitions = memList.some(
              (d) => Array.isArray(d?.transitions) && d.transitions.length > 0
            );
            if (memHasTransitions || memEntry?.notFound) return;
          }

          const sendOrderDetailRequest = async () => {
            await dbFetch(`/config/order_detail_reqs/${encodeURIComponent(safeCodeKey)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                code,
                orderCode: orderItem.orderCode || `HF_EG${code}`,
                internalOrderId,
                deliveryId,
                vendorOrderNumber,
                requestedAt: Date.now()
              })
            });
          };

          try {
            let cachedUpdatedAt = 0;
            let hasCompleteTransitions = false;
            if (!forceRefresh) {
              const quickRes = await dbFetch(`/order_details/${encodeURIComponent(safeCodeKey)}`);
              if (quickRes.ok) {
                const quickData = await quickRes.json();
                if (quickData && typeof quickData === "object") {
                  cachedUpdatedAt = Number(quickData.updatedAt || 0);
                  const dList = Array.isArray(quickData?.deliveries?.deliveries)
                    ? quickData.deliveries.deliveries
                    : Array.isArray(quickData?.deliveries)
                    ? quickData.deliveries
                    : [];
                  hasCompleteTransitions = dList.some(
                    (d) => Array.isArray(d?.transitions) && d.transitions.length > 0
                  );
                  if (quickData.detail || dList.length > 0 || quickData.notFound) {
                    if (!isCancelled()) {
                      setOrderDetailsCache((prev) => ({ ...prev, [code]: quickData }));
                    }
                  }
                  if (
                    hasCompleteTransitions &&
                    (!keepPollingWhileOpen || Date.now() - cachedUpdatedAt < 15000)
                  ) {
                    return;
                  }
                }
              }
            }

            if (isCancelled()) return;
            await sendOrderDetailRequest();

            const maxAttempts = keepPollingWhileOpen ? 120 : 18;
            for (let attempt = 0; attempt < maxAttempts; attempt++) {
              if (isCancelled()) return;
              await new Promise((r) => setTimeout(r, 150));
              if (isCancelled()) return;

              if (keepPollingWhileOpen && attempt > 0 && attempt % 14 === 0) {
                sendOrderDetailRequest().catch(() => {});
              }

              const res = await dbFetch(`/order_details/${encodeURIComponent(safeCodeKey)}`);
              if (res.ok) {
                const data = await res.json();
                if (
                  data &&
                  Number(data.updatedAt || 0) > cachedUpdatedAt &&
                  (data.detail || data.deliveries || data.notFound)
                ) {
                  if (!isCancelled()) {
                    setOrderDetailsCache((prev) => ({ ...prev, [code]: data }));
                  }
                  const newDList = Array.isArray(data?.deliveries?.deliveries)
                    ? data.deliveries.deliveries
                    : Array.isArray(data?.deliveries)
                    ? data.deliveries
                    : [];
                  if (
                    newDList.some((d) => Array.isArray(d?.transitions) && d.transitions.length > 0) ||
                    data.notFound
                  ) {
                    return;
                  }
                }
              }
            }
          } catch {}
        },
        [orderDetailsCache, dbFetch]
      );

      useEffect(() => {
        if (!selectedOrder) return;
        let cancelled = false;
        setDetailModalTab("Deliveries");
        setIsMoreDetailsOpen(false);
        requestOrderDetailsFromBridge(selectedOrder, {
          keepPollingWhileOpen: true,
          isCancelled: () => cancelled
        });
        return () => {
          cancelled = true;
        };
      }, [selectedOrder, requestOrderDetailsFromBridge]);

      const handleOrderRowHover = useCallback(
        (item) => {
          if (hoverPrefetchTimerRef.current) {
            clearTimeout(hoverPrefetchTimerRef.current);
            hoverPrefetchTimerRef.current = null;
          }
          if (!item?.id || item.id === "-" || orderDetailsCache[item.id]) return;
          hoverPrefetchTimerRef.current = setTimeout(() => {
            requestOrderDetailsFromBridge(item, { keepPollingWhileOpen: false });
          }, 100);
        },
        [orderDetailsCache, requestOrderDetailsFromBridge]
      );

      const handleOrderRowLeave = useCallback(() => {
        if (hoverPrefetchTimerRef.current) {
          clearTimeout(hoverPrefetchTimerRef.current);
          hoverPrefetchTimerRef.current = null;
        }
      }, []);

      // Live Rider Search
      const triggerLiveRiderSearch = useCallback(
        async (rawQuery) => {
          const q = String(rawQuery || "").trim();
          if (!q) return;
          setRiderSearchReq({ query: q, requestedAt: Date.now() });
          setIsRiderSearching(true);
          try {
            const reqId = `rs_${Date.now()}`;
            await dbFetch("/config/rider_search_req", {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                reqId,
                query: q,
                requestedAt: Date.now()
              })
            });

            for (let attempt = 0; attempt < 10; attempt++) {
              await new Promise((r) => setTimeout(r, 700));
              const res = await dbFetch("/config/rider_search_res");
              if (res.ok) {
                const data = await res.json();
                if (data && data.reqId === reqId) {
                  setRiderSearchResults(Array.isArray(data.results) ? data.results : []);
                  break;
                }
              }
            }
          } finally {
            setIsRiderSearching(false);
          }
        },
        [dbFetch]
      );

      // Clipboard helper. Two paths, because neither one covers phones and desktops:
      //   1. navigator.clipboard.writeText - needs a secure page and a focused document,
      //      but does NOT need a live user gesture, so it still works after the phone
      //      lookups above.
      //   2. execCommand("copy") on a throwaway textarea - for browsers without the async
      //      API or where it was refused. This one only works while the tap's gesture is
      //      still live, so callers copy as early as they can.
      // A copy that fails both ways is reported to the person instead of being swallowed.
      const legacyCopyText = (str) => {
        let ta = null;
        try {
          ta = document.createElement("textarea");
          ta.value = str;
          ta.setAttribute("readonly", "");
          ta.style.cssText =
            "position:fixed;top:0;left:0;width:1px;height:1px;padding:0;border:0;outline:none;box-shadow:none;background:transparent;opacity:0;";
          document.body.appendChild(ta);
          ta.focus();
          ta.select();
          // iOS ignores select() on some fields; setSelectionRange is what actually works.
          if (typeof ta.setSelectionRange === "function") ta.setSelectionRange(0, str.length);
          return document.execCommand("copy");
        } catch (e) {
          return false;
        } finally {
          if (ta && ta.parentNode) ta.parentNode.removeChild(ta);
        }
      };

      const copyToClipboard = useCallback(async (key, text) => {
        const str = String(text || "");
        if (!str) return false;
        let ok = false;
        if (asyncClipboardAvailable()) {
          try {
            await navigator.clipboard.writeText(str);
            ok = true;
          } catch (e) {
            ok = false;
          }
        }
        if (!ok) ok = legacyCopyText(str);
        if (ok) {
          setCopyFailure(null);
          setCopiedText(key);
          setTimeout(() => setCopiedText((prev) => (prev === key ? "" : prev)), 2000);
        } else {
          // Never fail silently: hand the text over so it can still be copied by hand.
          setCopyFailure({ text: str, at: Date.now() });
        }
        return ok;
      }, []);

      // The phone number for a delivery's rider, taken only from data the dashboard already
      // holds: the same courier list the Active Riders tab renders (the feeder writes
      // phone_number on every courier record, and bundle.couriers feeds both that tab and
      // knownCouriersMeta). No network, so the copy never has to wait for it. Empty string
      // when this row's rider is not in that list.
      // v10.53 diagnostic: the rollup is one small node the relay leader publishes. Read on
      // demand when the panel is opened, never polled, so the board's traffic is unchanged.
      const loadZoneAuditRollup = useCallback(async () => {
        try {
          const res = await dbFetch("/config/zone_audit_rollup");
          if (res.ok) {
            const data = await res.json();
            setZoneAuditRollup(data && typeof data === "object" ? data : null);
          }
        } catch {}
      }, [dbFetch]);
      const phoneFromKnownCouriers = useCallback(
        (item) => {
          if (!item) return "";
          const byId = knownCouriersMeta[item.courierId]?.phone;
          if (byId) return byId;
          const name = normalizeText(item.courier || "").toLowerCase();
          if (!name || name === "-" || name === "assigning..." || name === "pending acceptance") {
            return "";
          }
          const fromMeta = Object.values(knownCouriersMeta).find(
            (m) => m?.phone && normalizeText(m.name || "").toLowerCase() === name
          );
          if (fromMeta) return fromMeta.phone;
          const fromList = activeCouriersList.find(
            (c) => normalizeText(c.name || c.courier_name || "").toLowerCase() === name
          );
          return normalizeText(fromList?.phone_number || "");
        },
        [knownCouriersMeta, activeCouriersList]
      );

      const hasValidAssignedRider = useCallback((item) => {
        if (!item) return false;
        const c = String(item.courier || "").trim();
        return Boolean(c && c !== "-" && c !== "Assigning..." && c !== "Pending Acceptance");
      }, []);

      // Warm the phone cache as soon as an order is ticked, so the copy button can write to
      // the clipboard synchronously inside the tap on browsers that only allow a copy while
      // the gesture is live. Purely an optimisation: a miss just means the button waits
      // (bounded) at click time.
      useEffect(() => {
        if (!selectedOrderUids || selectedOrderUids.size === 0) return;
        const timer = setTimeout(() => {
          deliveries.forEach((d) => {
            if (!selectedOrderUids.has(d.uid)) return;
            const cid = String(d.courierId || "").trim();
            if (!cid || phoneFromKnownCouriers(d)) return;
            if (phonePrefetchRef.current.has(cid)) return;
            phonePrefetchRef.current.add(cid);
            fetchCourierDetailsOnDemand(cid, d.courier, false);
          });
        }, 400);
        return () => clearTimeout(timer);
      }, [selectedOrderUids, deliveries, phoneFromKnownCouriers, fetchCourierDetailsOnDemand]);

      const toggleOrderSelection = useCallback((e, item) => {
        if (e) e.stopPropagation();
        if (!item?.uid) return;
        setSelectedOrderUids((prev) => {
          const next = new Set(prev);
          if (next.has(item.uid)) next.delete(item.uid);
          else next.add(item.uid);
          return next;
        });
      }, []);

      const formatCourierFollowupBlock = useCallback((c) => {
        const cid = String(c.id || c.courier_id || "");
        const cName = normalizeText(c.name || c.courier_name || `Courier #${cid}`);
        const uid = String(c.user_id || "");
        const phone = normalizeText(c.phone_number || "");
        const rawSt = String(c.status || "working").toLowerCase();
        const statusLabel =
          rawSt === "break" || rawSt.includes("temp")
            ? "Temporary not working"
            : rawSt === "ending"
            ? "Ending"
            : rawSt === "ready" || rawSt === "starting"
            ? "Starting"
            : rawSt === "late"
            ? "Late"
            : rawSt === "not_working" || rawSt === "offline"
            ? "Not working"
            : "Working";
        const untilStr =
          statusLabel === "Temporary not working" && c.status_until
            ? formatCourierUntilTime(c.status_until)
            : "";
        const shortStatus = statusLabel === "Temporary not working" ? "Break" : statusLabel;
        const statusIcon = statusLabel === "Working" ? "🟢" : "🔴";
        const statusLine = untilStr ? `${statusIcon} ${shortStatus} Until ${untilStr}` : `${statusIcon} ${shortStatus}`;
        return ltrLines([
          `🏍️ ${cName}`,
          `🆔 ${uid || "-"}`,
          `📱 ${phone || "غير مسجل"}`,
          statusLine,
          `📍 ${c.__zoneName || ""}`
        ]);
      }, []);

      const handleCopySelectedCouriers = useCallback(
        (couriersList) => {
          if (!Array.isArray(couriersList) || couriersList.length === 0) return;
          const blocks = couriersList.map((c) => formatCourierFollowupBlock(c));
          copyToClipboard("couriers:selected", blocks.join("\n------------------------------------\n"));
        },
        [formatCourierFollowupBlock, copyToClipboard]
      );

      const formatFollowupBlock = useCallback((item, phoneStr) => {
        return ltrLines([
          `📦 ${item.id}`,
          `🏪 ${item.vendor} (VO #${item.vo})`,
          `🏍️ ${item.courier}`,
          `📱 ${phoneStr || "غير مسجل"}`,
          `⏰ Delay: ${item.deadline}`,
          `📍 ${item.status}`
        ]);
      }, []);


      const handleCopyBulkFollowup = useCallback(
        async (mode, itemsList) => {
          if (!Array.isArray(itemsList) || itemsList.length === 0) return;
          setCopyingFollowupState(`loading:${mode}`);
          // All the needed phone-number lookups are kicked off together instead of one
          // at a time — previously this awaited each order in sequence, so N selected
          // orders with uncached couriers meant up to N separate ~6s round trips stacked
          // back to back (a few minutes for a handful of orders). The feeder's request
          // queue now gives each courier its own slot, so they resolve together instead.
          // The clipboard write waits only as long as phoneLookupBudgetMs() allows: past
          // that the tap's gesture is gone and the copy silently fails, so a phone that is
          // not back in time just prints as "غير مسجل", as it already does when unknown.
          const phoneByUid = {};
          await withinLookupBudget(
            Promise.all(
              itemsList.map(async (item) => {
                let phone = phoneFromKnownCouriers(item);
                if (!phone && item.courierId) {
                  const fetched = await fetchCourierDetailsOnDemand(item.courierId, item.courier, false);
                  const cObj = unwrapCourierRecord(fetched);
                  phone = normalizeText(
                    fetched?.normalized?.phone || cObj.phone_number || cObj.mobile || cObj.phone || ""
                  );
                }
                if (phone) phoneByUid[item.uid] = phone;
              })
            )
          );
          const blocks = itemsList.map((item) =>
            formatFollowupBlock(item, phoneByUid[item.uid] || phoneFromKnownCouriers(item))
          );
          const copied = await copyToClipboard(`bulk:${mode}`, blocks.join("\n\n--------------------\n\n"));
          setCopyingFollowupState(copied ? `done:${mode}:${itemsList.length}` : "");
          if (copied) setTimeout(() => setCopyingFollowupState(""), 2500);
        },
        [knownCouriersMeta, phoneFromKnownCouriers, fetchCourierDetailsOnDemand, copyToClipboard, formatFollowupBlock]
      );

      // Completed Orders (tab, 2h sweep, and this search shortcut) was removed per Mahmoud's
      // request — the feeder no longer fetches/writes any completed-order data, so jumping
      // to that tab would only show an empty screen stuck "loading" forever. Left as a no-op
      // (rather than deleting every button that calls it) to avoid touching unrelated JSX.
      const handleJumpToCompletedOrderSearch = useCallback(() => {}, []);

      const handleForceRefreshCompletedArchive = useCallback(async () => {
        setIsCompletedLoading(true);
        try {
          await dbFetch("/config/completed_force_sync_req", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ requestedAt: Date.now() })
          });
        } catch {}
      }, [dbFetch]);

      const handleResetCompletedFilter = useCallback(() => {
        setCompletedFilterMode("rolling");
        setCompletedHoursWindow(2);
        setCustomCompletedDate(getCairoTodayDateString());
        setCustomFromTime(getCairoTimeHHMM(-30));
        setCustomToTime(getCairoTimeHHMM(0));
        setCustomRangeOrders([]);
        setCustomRangeMeta(null);
        setCompletedPage(1);
      }, []);

      const handleFetchCustomCompletedRange = useCallback(
        async (e) => {
          if (e) e.preventDefault();
          const fromMs = parseCairoDateTimeToMs(customCompletedDate, customFromTime);
          const toMs = parseCairoDateTimeToMs(customCompletedDate, customToTime) + 59999;

          if (!fromMs || !toMs || toMs < fromMs) {
            setCustomRangeMeta({
              label: "",
              error: "يرجى التأكد أن وقت (إلى) يأتي بعد وقت (من)."
            });
            return;
          }
          if (toMs - fromMs > 2.5 * 3600 * 1000) {
            setCustomRangeMeta({
              label: "",
              error: "أقصى مدة للفترة المخصصة هي ساعتان ونصف لتخفيف الضغط على السيرفر."
            });
            return;
          }

          const reqId = `cr_${Date.now()}`;
          setIsCustomRangeLoading(true);
          setCustomRangeMeta({
            label: `${customCompletedDate} • من ${customFromTime} إلى ${customToTime}`,
            error: ""
          });
          setCompletedPage(1);

          try {
            await dbFetch(`/config/completed_range_reqs/${encodeURIComponent(sessionId)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                reqId,
                sessionId,
                dateStr: customCompletedDate,
                fromMs,
                toMs,
                zoneIds: selectedZoneIds,
                requestedAt: Date.now()
              })
            });

            for (let attempt = 0; attempt < 26; attempt++) {
              await new Promise((r) => setTimeout(r, 550));
              const res = await dbFetch(`/session_bundles/comp_range_${encodeURIComponent(sessionId)}`);
              if (res.ok) {
                const data = await res.json();
                if (data && data.reqId === reqId) {
                  const mapped = (Array.isArray(data.records) ? data.records : [])
                    .map(mapHurrierCompletedRecord)
                    .filter((item) => !item.orderStatus.includes("cancel"));
                  setCustomRangeOrders(mapped);
                  break;
                }
              }
            }
          } catch {} finally {
            setIsCustomRangeLoading(false);
          }
        },
        [customCompletedDate, customFromTime, customToTime, sessionId, selectedZoneIds, dbFetch]
      );

      const matchesZoneFilter = useCallback(
        (item) => {
          if (selectedZoneIds.length === 0) return true;
          const idSet = new Set(selectedZoneIds.map(Number));
          if (Array.isArray(item.zoneIdsList) && item.zoneIdsList.some((zid) => idSet.has(Number(zid)))) {
            return true;
          }

          const hasManialSelected = MANIAL_FAMILY_IDS.some((id) => idSet.has(id));
          const hasTahrirSelected = idSet.has(10022) || idSet.has(10163);
          const stripSp = (s) => s.replace(/\s+sp$/i, "").trim();

          const itemZones = Array.isArray(item.zonesList)
            ? item.zonesList.map((z) => normalizeText(z).toLowerCase()).filter(Boolean)
            : [normalizeText(item.zone).toLowerCase()].filter(Boolean);
          if (itemZones.length === 0 || (itemZones.length === 1 && itemZones[0] === "-")) return true;

          return itemZones.some((iz) => {
            if (hasManialSelected && iz.includes("manial")) return true;
            if (hasTahrirSelected && iz.startsWith("tahrir")) return true;
            return selectedZoneNames.some((sz) => iz === sz || stripSp(iz) === stripSp(sz));
          });
        },
        [selectedZoneIds, selectedZoneNames]
      );

      const zoneMatchedParentOrderKeys = useMemo(() => {
        const keys = new Set();
        deliveries.forEach((d) => {
          if (matchesZoneFilter(d)) {
            if (d.orderId) keys.add(`oid:${d.orderId}`);
            if (d.id && d.id !== "-") keys.add(`code:${d.id}`);
          }
        });
        return keys;
      }, [deliveries, matchesZoneFilter]);

      const matchesZoneFilterWithSiblings = useCallback(
        (item) => {
          if (matchesZoneFilter(item)) return true;
          if (item.orderId && zoneMatchedParentOrderKeys.has(`oid:${item.orderId}`)) return true;
          if (item.id && item.id !== "-" && zoneMatchedParentOrderKeys.has(`code:${item.id}`)) return true;
          return false;
        },
        [matchesZoneFilter, zoneMatchedParentOrderKeys]
      );

      // v10.52: one place for each filter test, so the number printed on a chip and the list
      // you get by clicking that chip cannot drift apart. The predicates are exactly the ones
      // the list already used; they have only been lifted out of it.
      const matchesCategoryFilter = useCallback((d, categoryId) => {
        if (categoryId === "Delayed") return d.deadline.includes("-") || d.deadline === "Late";
        if (categoryId === "Cash") return d.instructions.includes("Cash");
        if (categoryId === "Card") return d.instructions.includes("Card");
        if (categoryId === "Darkstores")
          return isTalabatMartVendor(d.vendor) || d.instructions.includes("Darkstores");
        if (categoryId === "Restaurants") {
          const isDs = isTalabatMartVendor(d.vendor) || d.instructions.includes("Darkstores");
          return !isDs && (d.instructions.includes("Restaurants") || d.instructions.includes("Supermarket"));
        }
        if (categoryId === "Split") return Boolean(d.isSplit);
        return true;
      }, []);
      const matchesStatusFilter = useCallback((d, statusLabel) => {
        if (statusLabel === "All") return true;
        return normalizeText(d.status).toLowerCase() === normalizeText(statusLabel).toLowerCase();
      }, []);
      const matchesMartBranchFilter = useCallback(
        (d) => {
          return (
            !(activeQuickFilter === "Darkstores" && selectedMartBranch !== "ALL") ||
            normalizeText(extractMartBranchLabel(d.vendor)) === normalizeText(selectedMartBranch)
          );
        },
        [activeQuickFilter, selectedMartBranch]
      );

      const baseTabDeliveries = useMemo(() => {
        return deliveries.filter((d) => {
          if (d.tabName !== activeTab) return false;
          if (selectedCity !== "All Cities" && d.city !== selectedCity) return false;
          return matchesZoneFilterWithSiblings(d);
        });
      }, [deliveries, activeTab, selectedCity, matchesZoneFilterWithSiblings]);

      // v10.52: the status chips count what clicking them would list, which is the active
      // category (and mart branch) applied first. With no category selected this is the whole
      // tab, exactly as before.
      const tabStatusSummary = useMemo(() => {
        const counts = {};
        baseTabDeliveries
          .filter((d) => matchesCategoryFilter(d, activeQuickFilter) && matchesMartBranchFilter(d))
          .forEach((d) => {
          const st = normalizeText(d.status || "Active");
          counts[st] = (counts[st] || 0) + 1;
        });
        const extraStatuses = Object.keys(counts).filter(
          (k) => !STATUS_DISPLAY_PRIORITY.includes(k) && counts[k] > 0
        );
        const orderedStatuses = [...STATUS_DISPLAY_PRIORITY, ...extraStatuses].filter(
          (st) => (counts[st] || 0) > 0 || activeStatusFilter === st
        );
        return { counts, orderedStatuses };
      }, [baseTabDeliveries, activeStatusFilter, activeQuickFilter, matchesCategoryFilter, matchesMartBranchFilter]);

      const martBranchesSummary = useMemo(() => {
        const martOrders = baseTabDeliveries.filter(
          (d) => isTalabatMartVendor(d.vendor) || d.instructions.includes("Darkstores")
        );
        const map = new Map();
        martOrders.forEach((d) => {
          const label = extractMartBranchLabel(d.vendor);
          const cur = map.get(label) || { label, count: 0, late: 0 };
          cur.count += 1;
          if (d.deadline.includes("-") || d.deadline === "Late") cur.late += 1;
          map.set(label, cur);
        });
        const branches = Array.from(map.values()).sort((a, b) => b.count - a.count);
        return { branches, totalMartCount: martOrders.length };
      }, [baseTabDeliveries]);

      const filteredDeliveries = useMemo(() => {
        const q = searchQuery.trim().toLowerCase();
        const qPhone = normalizePhoneDigits(searchQuery);

        const list = baseTabDeliveries.filter((d) => {
          if (!matchesCategoryFilter(d, activeQuickFilter)) return false;
          if (!matchesMartBranchFilter(d)) return false;
          if (!matchesStatusFilter(d, activeStatusFilter)) return false;
          if (!q) return true;

          const cMeta = d.courierId ? knownCouriersMeta[d.courierId] : null;
          const cUserId = String(cMeta?.userId || "");
          const cPhone = normalizePhoneDigits(cMeta?.phone || "");
          const cleanDigits = q.replace(/^#/, "");
          const phoneMatched =
            (qPhone.core10 && cPhone.core10 === qPhone.core10) ||
            (qPhone.rawDigits.length >= 7 && cPhone.rawDigits.includes(qPhone.rawDigits));
          const userIdMatched =
            cleanDigits.length >= 3 && cUserId && cUserId.includes(cleanDigits);

          return (
            String(d.id || "").toLowerCase().includes(q) ||
            String(d.orderCode || "").toLowerCase().includes(q) ||
            String(d.vo || "").toLowerCase().includes(q) ||
            String(d.vendor || "").toLowerCase().includes(q) ||
            String(d.courier || "").toLowerCase().includes(q) ||
            String(d.courierId || "").toLowerCase().includes(q) ||
            String(d.zone || "").toLowerCase().includes(q) ||
            phoneMatched ||
            userIdMatched
          );
        });

        if (orderSortMode === "live_first") {
          const recentCutoff = Date.now() - 18 * 3600 * 1000;
          return [...list].sort((a, b) => {
            const aRecent = a.placedMs >= recentCutoff ? 1 : 0;
            const bRecent = b.placedMs >= recentCutoff ? 1 : 0;
            if (aRecent !== bRecent) return bRecent - aRecent;
            return (a.deadlineMs || 0) - (b.deadlineMs || 0);
          });
        }

        return list;
      }, [
        baseTabDeliveries,
        activeQuickFilter,
        activeStatusFilter,
        selectedMartBranch,
        searchQuery,
        knownCouriersMeta,
        matchesCategoryFilter,
        matchesStatusFilter,
        matchesMartBranchFilter,
        orderSortMode
      ]);

      const effectiveTabCounts = useMemo(() => {
        const counts = {
          Queued: 0,
          Dispatched: 0,
          Active: 0
        };
        deliveries.forEach((d) => {
          if (selectedCity !== "All Cities" && d.city !== selectedCity) return;
          if (!matchesZoneFilterWithSiblings(d)) return;
          if (counts[d.tabName] !== undefined) {
            counts[d.tabName] += 1;
          }
        });
        if (selectedCity === "All Cities" && deliveries.length === 0 && tabCounts) {
          if (tabCounts.Queued !== undefined) counts.Queued = tabCounts.Queued;
          if (tabCounts.Dispatched !== undefined) counts.Dispatched = tabCounts.Dispatched;
          if (tabCounts.Active !== undefined) counts.Active = tabCounts.Active;
        }
        return counts;
      }, [deliveries, selectedCity, matchesZoneFilterWithSiblings, tabCounts]);

      useEffect(() => {
        if (completedSearchQuery.trim()) {
          if (!completedSearchAnchorRef.current) {
            completedSearchAnchorRef.current = Date.now();
          }
        } else {
          completedSearchAnchorRef.current = 0;
        }
      }, [completedSearchQuery]);

      const baseVisibleCompletedOrders = useMemo(() => {
        const sourceOrders =
          completedFilterMode === "custom" ? customRangeOrders : completedOrders;
        const windowMs = Number(completedHoursWindow || 2) * 3600 * 1000;
        const q = completedSearchQuery.trim().toLowerCase();
        const isSearching = q.length > 0;
        const anchorNow =
          isSearching && completedSearchAnchorRef.current > 0
            ? completedSearchAnchorRef.current
            : Date.now();
        const graceMs = isSearching ? 15 * 60 * 1000 : 0;
        const cutoffMs = anchorNow - windowMs - graceMs;

        const enriched = sourceOrders.map((item) => {
          if (!item.__searchBlob || item.__blobMeta !== knownCouriersMeta) {
            const cMeta = item.courierId ? knownCouriersMeta[item.courierId] : null;
            const cPhone = String(cMeta?.phone || "");
            let blob = [
              item.id,
              item.orderCode,
              item.vo,
              item.courier,
              item.courierId,
              cMeta?.userId,
              cMeta?.phone,
              item.vendor,
              item.vendorCode,
              item.city,
              item.raw?.order?.id,
              item.raw?.id,
              ...(item.zonesList || [])
            ]
              .filter(Boolean)
              .join(" ")
              .toLowerCase();
            const pDigits = cPhone.replace(/\D/g, "");
            if (pDigits) blob += ` ${pDigits} ${pDigits.replace(/^20/, "")}`;
            item.__searchBlob = blob;
            item.__blobMeta = knownCouriersMeta;
          }
          const cachedDet = orderDetailsCache[item.id]?.detail?.order || orderDetailsCache[item.id]?.detail;
          const exactIso = cachedDet?.current_state_transition;
          if (exactIso) {
            const exactMs = new Date(exactIso).getTime();
            if (!Number.isNaN(exactMs) && exactMs > 946684800000 && exactMs !== item.completedTimestamp) {
              return {
                ...item,
                completedTimestamp: exactMs,
                completedAtFormatted: formatExactTimeSeconds(exactMs)
              };
            }
          }
          return item;
        });

        const filtered = enriched.filter((item) => {
          if (item.orderStatus && item.orderStatus.includes("cancel")) return false;
          if (completedFilterMode === "rolling") {
            if (!item.completedTimestamp || item.completedTimestamp < cutoffMs) return false;
          }

          if (completedCityFilter !== "All Cities" && item.city !== completedCityFilter) {
            return false;
          }

          if (completedZoneFilter === "SELECTED_ZONES") {
            if (!matchesZoneFilter(item)) return false;
          } else if (completedZoneFilter !== "ALL") {
            const targetZ = normalizeText(completedZoneFilter).toLowerCase();
            const itemZs = (item.zonesList || []).map((z) => normalizeText(z).toLowerCase());
            if (!itemZs.some((z) => z === targetZ || z.includes(targetZ))) return false;
          }

          if (!q) return true;
          return String(item.__searchBlob || "").includes(q);
        });

        return filtered.sort((a, b) =>
          completedSortAsc
            ? a.completedTimestamp - b.completedTimestamp
            : b.completedTimestamp - a.completedTimestamp
        );
      }, [
        completedFilterMode,
        customRangeOrders,
        completedOrders,
        orderDetailsCache,
        completedHoursWindow,
        completedCityFilter,
        completedZoneFilter,
        completedSearchQuery,
        completedSortAsc,
        matchesZoneFilter,
        knownCouriersMeta
      ]);

      // Instant Direct Order ID Lookup when searching for an Order ID not in local window
      useEffect(() => {
        if (activeTab !== "Completed") return;
        const rawQ = completedSearchQuery.trim();
        if (!rawQ || !isExactOrderIdPattern(rawQ)) {
          setDirectCompletedLookup({ query: "", loading: false, status: "", orderItem: null });
          return;
        }
        const cleanCode = rawQ.replace(/^(HF_[A-Z]{2}|ODR_[A-Z]{2})/i, "").trim();
        const safeLookupKey = safeFbKey(cleanCode);
        if (baseVisibleCompletedOrders.some((o) => String(o.id) === cleanCode)) {
          setDirectCompletedLookup({ query: cleanCode, loading: false, status: "local", orderItem: null });
          return;
        }

        let cancelled = false;
        const timer = setTimeout(async () => {
          setDirectCompletedLookup({ query: cleanCode, loading: true, status: "", orderItem: null });
          try {
            const reqAt = Date.now();
            await dbFetch(`/config/completed_id_reqs/${encodeURIComponent(safeLookupKey)}`, {
              method: "PUT",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: cleanCode, requestedAt: reqAt })
            });

            for (let attempt = 0; attempt < 15; attempt++) {
              if (cancelled) return;
              await new Promise((r) => setTimeout(r, 500));
              if (cancelled) return;
              const res = await dbFetch(`/session_bundles/comp_id_${encodeURIComponent(safeLookupKey)}`);
              if (res.ok) {
                const data = await res.json();
                if (data && data.code === cleanCode && Number(data.updatedAt || 0) >= reqAt - 3000) {
                  if (!data.found) {
                    setDirectCompletedLookup({
                      query: cleanCode,
                      loading: false,
                      status: String(data.status || "not_found"),
                      orderItem: null
                    });
                  } else {
                    const mappedItem = data.record ? mapHurrierCompletedRecord(data.record) : null;
                    setDirectCompletedLookup({
                      query: cleanCode,
                      loading: false,
                      status: String(data.status || "completed"),
                      orderItem: mappedItem
                    });
                  }
                  return;
                }
              }
            }
            if (!cancelled) {
              setDirectCompletedLookup((prev) => ({ ...prev, loading: false }));
            }
          } catch {
            if (!cancelled) {
              setDirectCompletedLookup((prev) => ({ ...prev, loading: false }));
            }
          }
        }, 350);

        return () => {
          cancelled = true;
          clearTimeout(timer);
        };
      }, [activeTab, completedSearchQuery, baseVisibleCompletedOrders, dbFetch]);

      const visibleCompletedOrders = useMemo(() => {
        if (
          directCompletedLookup.orderItem &&
          directCompletedLookup.status === "completed" &&
          !baseVisibleCompletedOrders.some((o) => String(o.id) === String(directCompletedLookup.orderItem.id))
        ) {
          return [directCompletedLookup.orderItem, ...baseVisibleCompletedOrders];
        }
        return baseVisibleCompletedOrders;
      }, [baseVisibleCompletedOrders, directCompletedLookup]);

      const completedTotalPages = Math.max(1, Math.ceil(visibleCompletedOrders.length / 50));
      const paginatedCompletedOrders = useMemo(() => {
        const safeP = Math.min(completedPage, completedTotalPages);
        const start = (safeP - 1) * 50;
        return visibleCompletedOrders.slice(start, start + 50);
      }, [visibleCompletedOrders, completedPage, completedTotalPages]);

      const completedVisiblePages = useMemo(() => {
        if (completedTotalPages <= 7) return Array.from({ length: completedTotalPages }, (_, i) => i + 1);
        if (completedPage <= 4) return [1, 2, 3, 4, 5, "...", completedTotalPages];
        if (completedPage >= completedTotalPages - 3) {
          return [1, "...", completedTotalPages - 4, completedTotalPages - 3, completedTotalPages - 2, completedTotalPages - 1, completedTotalPages];
        }
        return [1, "...", completedPage - 1, completedPage, completedPage + 1, "...", completedTotalPages];
      }, [completedPage, completedTotalPages]);

      const selectedOrderFullView = useMemo(() => {
        if (!selectedOrder) return null;
        return buildFullOrderView(selectedOrder, orderDetailsCache[selectedOrder.id]);
      }, [selectedOrder, orderDetailsCache]);

      const selectedCourierFullView = useMemo(() => {
        if (!selectedCourier) return null;
        const cid = String(selectedCourier.id || "");
        const cleanSelName = normalizeText(selectedCourier.name || "").toLowerCase();
        const metaById =
          knownCouriersMeta[cid] ||
          Object.values(knownCouriersMeta).find((m) => String(m?.userId || "") === cid) ||
          (cleanSelName
            ? Object.values(knownCouriersMeta).find(
                (m) => m?.name && normalizeText(m.name).toLowerCase() === cleanSelName
              )
            : null);
        const realCid = metaById?.courierId || cid;
        return buildFullCourierView(
          { id: realCid, name: selectedCourier.name },
          courierDetailsCache[cid] || courierDetailsCache[realCid],
          metaById,
          isCourierModalRefreshing
        );
      }, [selectedCourier, courierDetailsCache, knownCouriersMeta, isCourierModalRefreshing]);

      const matchedZoneCouriers = useMemo(() => {
        const rawQ = searchQuery.trim();
        if (rawQ.length < 3) return [];
        const qLower = rawQ.toLowerCase();
        const qPhone = normalizePhoneDigits(rawQ);
        const cleanDigits = rawQ.replace(/^#/, "");

        return activeCouriersList.filter((c) => {
          if (!c.user_id && !c.phone_number && !c.status) return false;
          const uid = String(c.user_id || "");
          const cid = String(c.id || c.courier_id || "");
          const nameLower = normalizeText(c.name || c.courier_name || "").toLowerCase();
          const cPhone = normalizePhoneDigits(c.phone_number || "");

          if (uid && (uid === cleanDigits || (cleanDigits.length >= 4 && uid.includes(cleanDigits)))) {
            return true;
          }
          if (cid && cid === cleanDigits) {
            return true;
          }
          if (
            (qPhone.core10 && cPhone.core10 === qPhone.core10) ||
            (qPhone.rawDigits.length >= 7 && cPhone.rawDigits.includes(qPhone.rawDigits))
          ) {
            return true;
          }
          if (nameLower && !/^\d+$/.test(cleanDigits) && nameLower.includes(qLower)) {
            return true;
          }
          return false;
        });
      }, [searchQuery, activeCouriersList]);

      const getZoneDelayInfo = useCallback((zoneId, zsObj) => {
        const st = zsObj?.stat || {};
        const spStatDelay = Math.round(Number(zsObj?.delay ?? st.delay ?? 0) * 10) / 10;
        const parentZoneDelay = Math.round(Number(zsObj?.zone_delay ?? 0) * 10) / 10;
        const effectiveDelay = spStatDelay > 0 ? spStatDelay : parentZoneDelay;
        return {
          delayMins: effectiveDelay
        };
      }, []);

      // --- RENDERERS FOR SPECIAL TABS ---
      const renderDashboardView = () => {
        const queuedCnt = effectiveTabCounts["Queued"] || 0;
        const dispCnt = effectiveTabCounts["Dispatched"] || 0;
        const activeCnt = effectiveTabCounts["Active"] || 0;
        const delayedCnt = deliveries.filter(
          (d) => matchesZoneFilterWithSiblings(d) && (d.deadline.includes("-") || d.deadline === "Late")
        ).length;

        const matchingZonesStats = zoneStatsSnapshot.filter((zs) => {
          const zName = normalizeText(zs.name).toLowerCase();
          return selectedZoneIds.includes(Number(zs.id)) || selectedZoneNames.includes(zName);
        });

        return (
          <div className="mt-4 space-y-5">
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div
                onClick={() => {
                  setActiveTab("Queued");
                  setActiveStatusFilter("All");
                }}
                className="p-4 rounded-xl bg-amber-50/70 border border-amber-200 cursor-pointer hover:shadow-sm"
              >
                <div className="text-xs font-bold text-amber-800 uppercase">Queued</div>
                <div className="text-2xl font-extrabold text-amber-900 mt-1">{queuedCnt}</div>
              </div>
              <div
                onClick={() => {
                  setActiveTab("Dispatched");
                  setActiveStatusFilter("All");
                }}
                className="p-4 rounded-xl bg-blue-50/70 border border-blue-200 cursor-pointer hover:shadow-sm"
              >
                <div className="text-xs font-bold text-blue-800 uppercase">Dispatched</div>
                <div className="text-2xl font-extrabold text-blue-900 mt-1">{dispCnt}</div>
              </div>
              <div
                onClick={() => {
                  setActiveTab("Active");
                  setActiveStatusFilter("All");
                }}
                className="p-4 rounded-xl bg-emerald-50/70 border border-emerald-200 cursor-pointer hover:shadow-sm"
              >
                <div className="text-xs font-bold text-emerald-800 uppercase">Active</div>
                <div className="text-2xl font-extrabold text-emerald-900 mt-1">{activeCnt}</div>
              </div>
              <div
                onClick={() => {
                  setActiveTab("Active");
                  setActiveQuickFilter("Delayed");
                  setActiveStatusFilter("All");
                }}
                className="p-4 rounded-xl bg-red-50/70 border border-red-200 cursor-pointer hover:shadow-sm"
              >
                <div className="text-xs font-bold text-red-800 uppercase">Delayed Orders</div>
                <div className="text-2xl font-extrabold text-red-900 mt-1">{delayedCnt}</div>
              </div>
            </div>

            <div className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm">
              <div className="px-4 py-3 bg-gray-50 border-b border-gray-200 font-bold text-sm text-gray-900">
                Zone-by-Zone Live Breakdown ({matchingZonesStats.length} Zones)
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs whitespace-nowrap">
                  <thead>
                    <tr className="border-b border-gray-200 text-gray-500 font-bold uppercase bg-gray-50/60">
                      <th className="py-3 px-4">STARTING POINT / ZONE</th>
                      <th className="py-3 px-3">DELAY</th>
                      <th className="py-3 px-3">QUEUED</th>
                      <th className="py-3 px-3">DISP</th>
                      <th className="py-3 px-3">ACTIVE</th>
                      <th className="py-3 px-3">WORKING RIDERS</th>
                      <th className="py-3 px-3">ENDING</th>
                      <th className="py-3 px-3">BREAK</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {matchingZonesStats.length === 0 ? (
                      <tr>
                        <td colSpan={8} className="py-8 text-center text-gray-500">
                          جاري تحميل إحصائيات الزونات المختارة...
                        </td>
                      </tr>
                    ) : (
                      matchingZonesStats.map((zs) => {
                        const st = zs.stat || {};
                        const dInfo = getZoneDelayInfo(zs.id, zs);
                        return (
                          <tr key={zs.id || zs.name} className="hover:bg-blue-50/30">
                            <td className="py-3 px-4 font-bold text-gray-900">{zs.name}</td>
                            <td className="py-3 px-3 font-mono font-bold text-[#a9382b]">
                              {dInfo.delayMins}m
                            </td>
                            <td className="py-3 px-3 font-mono">{st.queued_count ?? 0}</td>
                            <td className="py-3 px-3 font-mono">{st.dispatched_count ?? 0}</td>
                            <td className="py-3 px-3 font-mono font-bold text-blue-700">{st.active_count ?? 0}</td>
                            <td className="py-3 px-3 font-mono font-bold text-emerald-700">{st.couriers_in_working ?? 0}</td>
                            <td className="py-3 px-3 font-mono text-orange-700">{st.couriers_in_ending ?? 0}</td>
                            <td className="py-3 px-3 font-mono text-gray-600">{st.couriers_in_break ?? 0}</td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        );
      };

      const renderActiveCouriersView = () => {
        const rawQ = searchQuery.trim();
        const qLower = rawQ.toLowerCase();
        const qPhone = normalizePhoneDigits(rawQ);
        const cleanDigits = rawQ.replace(/^#/, "");

        const mapCourierDisplayStatus = (rawSt) => {
          const s = String(rawSt || "working").toLowerCase();
          if (s === "break" || s.includes("temp")) return "Temporary not working";
          if (s === "ending") return "Ending";
          if (s === "ready" || s === "starting") return "Starting";
          if (s === "late") return "Late";
          if (s === "not_working" || s === "offline") return "Not working";
          return "Working";
        };

        const matchesFleetCategory = (c, fleetCat) => {
          if (fleetCat === "All") return true;
          const v = String(c.vehicle_full || c.vehicle_type || "").toLowerCase();
          const ordCnt = Number(c.active_orders_count ?? 0);
          if (fleetCat === "WithOrders") return ordCnt > 0;
          if (fleetCat === "Idle") return ordCnt === 0;
          if (fleetCat === "Bicycle") {
            return (
              v.includes("bicycle") ||
              v.includes("walker") ||
              String(c.name || "").toUpperCase().includes("_BC")
            );
          }
          if (fleetCat === "Car") return v.includes("car") && !v.includes("car box");
          if (fleetCat === "Bike") {
            return (
              !v.includes("bicycle") &&
              !v.includes("walker") &&
              !String(c.name || "").toUpperCase().includes("_BC")
            );
          }
          return true;
        };

        const doesCourierMatchQuery = (c) => {
          if (!rawQ) return true;
          const uid = String(c.user_id || "");
          const cid = String(c.id || c.courier_id || "");
          const name = normalizeText(c.name || c.courier_name || "").toLowerCase();
          const cPhone = normalizePhoneDigits(c.phone_number || "");
          if (uid && uid.includes(cleanDigits)) return true;
          if (cid && cid.includes(cleanDigits)) return true;
          if (
            (qPhone.core10 && cPhone.core10 === qPhone.core10) ||
            (qPhone.rawDigits.length >= 6 && cPhone.rawDigits.includes(qPhone.rawDigits))
          ) {
            return true;
          }
          if (name && name.includes(qLower)) return true;
          return false;
        };

        const idSet = new Set(selectedZoneIds.map(Number));
        const byId = new Map();

        zoneStatsSnapshot.forEach((zs) => {
          const zid = Number(zs.id);
          const zName = normalizeText(zs.name).toLowerCase();
          if (
            selectedCity !== "All Cities" &&
            zs.city &&
            normalizeHurrierCity(zs.city, [zs.name]) !== selectedCity
          ) {
            return;
          }
          if (idSet.has(zid) || selectedZoneNames.includes(zName)) {
            byId.set(zid, zs);
          }
        });

        effectiveZonesCatalog.forEach((catZ) => {
          const zid = Number(catZ.id);
          if (!idSet.has(zid) || byId.has(zid)) return;
          if (
            selectedCity !== "All Cities" &&
            catZ.city &&
            normalizeHurrierCity(catZ.city, [catZ.name]) !== selectedCity
          ) {
            return;
          }
          byId.set(zid, {
            id: zid,
            name: catZ.name,
            city: catZ.city || "Cairo",
            delay: 0,
            stat: {}
          });
        });

        const matchingZonesStats = Array.from(byId.values()).sort((a, b) => {
          const delayDiff =
            getZoneDelayInfo(b.id, b).delayMins - getZoneDelayInfo(a.id, a).delayMins;
          if (Math.abs(delayDiff) > 0.001) return delayDiff;
          return normalizeText(a.name).localeCompare(normalizeText(b.name));
        });

        const allowedZoneIdSet = new Set(matchingZonesStats.map((z) => Number(z.id)));
        const scopedCouriers = activeCouriersList.filter(
          (c) => allowedZoneIdSet.has(Number(c.starting_point_id)) && doesCourierMatchQuery(c)
        );

        const statusCounts = {
          All: scopedCouriers.length,
          Working: 0,
          "Temporary not working": 0,
          Starting: 0,
          Ending: 0,
          Late: 0,
          "Not working": 0
        };
        let idleCouriersCount = 0;

        scopedCouriers.forEach((c) => {
          const label = mapCourierDisplayStatus(c.status);
          statusCounts[label] = (statusCounts[label] || 0) + 1;
          if (Number(c.active_orders_count ?? 0) === 0) idleCouriersCount += 1;
        });

        const visibleCouriers = scopedCouriers.filter((c) => {
          const label = mapCourierDisplayStatus(c.status);
          if (courierStatusFilter !== "All" && label !== courierStatusFilter) return false;
          if (!matchesFleetCategory(c, courierFleetFilter)) return false;
          return true;
        });

        const toggleZoneExpand = (zid) => {
          setCollapsedCourierZoneIds((prev) => {
            const next = new Set(prev);
            if (next.has(zid)) next.delete(zid);
            else next.add(zid);
            return next;
          });
        };

        const STATUS_PILLS = [
          { id: "All", label: `All (${statusCounts.All})` },
          { id: "Working", label: `Working (${statusCounts.Working})` },
          { id: "Temporary not working", label: `Temporary not working (${statusCounts["Temporary not working"]})` },
          { id: "Starting", label: `Starting (${statusCounts.Starting})` },
          { id: "Ending", label: `Ending (${statusCounts.Ending})` },
          { id: "Late", label: `Late (${statusCounts.Late})` },
          { id: "Not working", label: `Not working (${statusCounts["Not working"]})` }
        ];

        const FLEET_PILLS = [
          { id: "All", label: "All Fleet" },
          { id: "Bike", label: "🏍️ Bike" },
          { id: "Bicycle", label: "🚲 Bicycle / Walker" },
          { id: "Car", label: "🚗 Car" },
          { id: "WithOrders", label: "📦 With Orders" },
          { id: "Idle", label: `🟢 Idle (${idleCouriersCount} Orders)` }
        ];

        const zoneNameById = new Map(matchingZonesStats.map((z) => [Number(z.id), z.name]));
        const selectedCouriersList = scopedCouriers
          .filter((c) => selectedCourierIds.has(String(c.user_id || c.id || c.courier_id || "")))
          .map((c) => ({ ...c, __zoneName: zoneNameById.get(Number(c.starting_point_id)) || "" }));

        return (
          <div className="space-y-4">
            {/* Sticky Header + Status & Fleet Filter Bars */}
            <div className="sticky -top-3.5 sm:-top-6 md:-top-8 z-20 bg-white/95 backdrop-blur-sm -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 pt-3.5 sm:pt-5 pb-3 border-b border-gray-200 shadow-sm space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                    Active Couriers
                  </h1>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Showing <strong className="text-gray-800">{visibleCouriers.length}</strong> couriers across{" "}
                    <strong className="text-gray-800">{matchingZonesStats.length}</strong> zones
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {selectedCouriersList.length > 0 && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleCopySelectedCouriers(selectedCouriersList)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm transition-colors text-xs"
                        title="نسخ بيانات الكباتن المحددين"
                      >
                        {copiedText === "couriers:selected"
                          ? `✓ تم نسخ (${selectedCouriersList.length}) كابتن`
                          : `📋 نسخ المحدد (${selectedCouriersList.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedCourierIds(new Set())}
                        className="px-2 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-600 font-semibold text-xs"
                        title="إلغاء تحديد الكباتن"
                      >
                        ✕
                      </button>
                    </div>
                  )}
                  <button
                    type="button"
                    onClick={() => setCollapsedCourierZoneIds(new Set())}
                    className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 bg-white"
                  >
                    Expand All
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCollapsedCourierZoneIds(
                        new Set(matchingZonesStats.map((z) => Number(z.id)))
                      )
                    }
                    className="px-2.5 py-1 border border-gray-300 rounded-lg text-xs font-semibold text-gray-700 hover:bg-gray-50 bg-white"
                  >
                    Collapse All
                  </button>
                  <button
                    type="button"
                    onClick={() => handleManualBundleRefresh()}
                    className="flex items-center gap-1.5 px-3 py-1 border border-gray-300 rounded-lg text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors bg-white"
                  >
                    ↻ Refresh
                  </button>
                </div>
              </div>

              {/* Status Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {STATUS_PILLS.map((sp) => {
                  const active = courierStatusFilter === sp.id;
                  return (
                    <button
                      key={sp.id}
                      type="button"
                      onClick={() => {
                        setCourierStatusFilter(sp.id);
                        if (sp.id !== "All") {
                          const matchingIds = scopedCouriers
                            .filter(
                              (c) =>
                                mapCourierDisplayStatus(c.status) === sp.id &&
                                matchesFleetCategory(c, courierFleetFilter)
                            )
                            .map((c) => String(c.user_id || c.id || c.courier_id || ""));
                          setSelectedCourierIds(new Set(matchingIds));
                        }
                      }}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {sp.label}
                    </button>
                  );
                })}
              </div>

              {/* Fleet Filter Pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {FLEET_PILLS.map((fp) => {
                  const active = courierFleetFilter === fp.id;
                  return (
                    <button
                      key={fp.id}
                      type="button"
                      onClick={() => setCourierFleetFilter(fp.id)}
                      className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        active
                          ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      }`}
                    >
                      {fp.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Zone Cards with Clean Courier Table */}
            <div className="space-y-3">
              {matchingZonesStats.length === 0 ? (
                <div className="py-12 text-center bg-white border border-gray-200 rounded-xl text-gray-500 text-sm">
                  جاري تحميل حالة جميع المناديب للزونات المختارة...
                </div>
              ) : (
                matchingZonesStats.map((zs) => {
                  const zoneCouriers = visibleCouriers
                    .filter((c) => Number(c.starting_point_id) === Number(zs.id))
                    .sort((a, b) => normalizeText(a.name).localeCompare(normalizeText(b.name)));

                  if ((rawQ || courierStatusFilter !== "All" || courierFleetFilter !== "All") && zoneCouriers.length === 0) {
                    return null;
                  }

                  const delayInfo = getZoneDelayInfo(zs.id, zs);
                  const delayMins = delayInfo.delayMins;
                  const delayBadgeClass =
                    delayMins >= 10
                      ? "bg-red-50 text-red-700 border-red-200"
                      : delayMins > 0
                      ? "bg-amber-50 text-amber-800 border-amber-200"
                      : "bg-emerald-50 text-emerald-700 border-emerald-200";

                  const isExpanded = Boolean(rawQ) || !collapsedCourierZoneIds.has(zs.id);

                  return (
                    <div
                      key={zs.id || zs.name}
                      className="bg-white border border-gray-200 rounded-xl overflow-hidden shadow-sm"
                    >
                      <button
                        type="button"
                        onClick={() => toggleZoneExpand(zs.id)}
                        className="w-full px-4 py-3 bg-slate-50/70 hover:bg-slate-100/70 border-b border-gray-200 flex items-center justify-between gap-3 transition-colors text-left"
                      >
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-sm sm:text-base font-bold text-gray-900">{zs.name}</span>
                          <span className="px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 text-xs font-bold">
                            {zoneCouriers.length}
                          </span>
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-bold border ${delayBadgeClass}`}
                          >
                            Delay: {delayMins}m
                          </span>
                        </div>

                        <span className="text-xs font-semibold text-gray-500">
                          {isExpanded ? "▲ Hide" : "▼ Show"}
                        </span>
                      </button>

                      {isExpanded && (
                        <div className="overflow-x-auto">
                          {zoneCouriers.length === 0 ? (
                            <div className="py-5 px-4 text-xs text-gray-500">
                              لا يوجد مناديب في هذه الزون حالياً.
                            </div>
                          ) : (
                            <table className="w-full text-left text-xs whitespace-nowrap">
                              <thead>
                                <tr className="border-b border-gray-200 text-gray-500 font-bold text-[11px] uppercase bg-white">
                                  <th className="py-2.5 px-4 w-8">
                                    <input
                                      type="checkbox"
                                      checked={
                                        zoneCouriers.length > 0 &&
                                        zoneCouriers.every((c) =>
                                          selectedCourierIds.has(String(c.user_id || c.id || c.courier_id || ""))
                                        )
                                      }
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setSelectedCourierIds((prev) => {
                                          const next = new Set(prev);
                                          zoneCouriers.forEach((c) => {
                                            const rid = String(c.user_id || c.id || c.courier_id || "");
                                            if (checked) next.add(rid);
                                            else next.delete(rid);
                                          });
                                          return next;
                                        });
                                      }}
                                      className="w-3.5 h-3.5 rounded text-blue-600"
                                      title="تحديد كل الكباتن في الزون ده"
                                    />
                                  </th>
                                  <th className="py-2.5 px-4">COURIER</th>
                                  <th className="py-2.5 px-4">USER ID</th>
                                  <th className="py-2.5 px-4">PHONE</th>
                                  <th className="py-2.5 px-4">STATUS</th>
                                  <th className="py-2.5 px-4">VEHICLE / CONTRACT</th>
                                  <th className="py-2.5 px-4 text-center">ACTIVE ORDERS</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-100 text-[13px]">
                                {zoneCouriers.map((c, idx) => {
                                  const cid = String(c.id || c.courier_id || idx);
                                  const cName = normalizeText(
                                    c.name || c.courier_name || `Courier #${cid}`
                                  );
                                  const uid = String(c.user_id || "");
                                  const selectionId = String(c.user_id || c.id || c.courier_id || idx);
                                  const phone = normalizeText(c.phone_number || "");
                                  const statusLabel = mapCourierDisplayStatus(c.status);
                                  const statusBadge =
                                    statusLabel === "Temporary not working"
                                      ? "bg-amber-50 text-amber-800 border-amber-300"
                                      : statusLabel === "Late" || statusLabel === "Not working"
                                      ? "bg-red-50 text-red-700 border-red-200"
                                      : statusLabel === "Ending" || statusLabel === "Starting"
                                      ? "bg-gray-100 text-gray-700 border-gray-300"
                                      : "bg-emerald-50 text-emerald-700 border-emerald-200";
                                  const untilStr =
                                    statusLabel === "Temporary not working" && c.status_until
                                      ? formatCourierUntilTime(c.status_until)
                                      : "";
                                  const vehLabel = normalizeText(
                                    c.vehicle_full || c.vehicle_type || "Bike-Standard box"
                                  );
                                  const contractLabel = normalizeText(c.contract_name || "");
                                  const ordCnt = Number(c.active_orders_count ?? 0);

                                  return (
                                    <tr
                                      key={`${zs.id}-${cid}`}
                                      onMouseEnter={() => handleCourierHover(cid, cName)}
                                      className="hover:bg-blue-50/30 transition-colors"
                                    >
                                      <td className="py-3 px-4">
                                        <input
                                          type="checkbox"
                                          checked={selectedCourierIds.has(selectionId)}
                                          onChange={(e) => {
                                            const checked = e.target.checked;
                                            setSelectedCourierIds((prev) => {
                                              const next = new Set(prev);
                                              if (checked) next.add(selectionId);
                                              else next.delete(selectionId);
                                              return next;
                                            });
                                          }}
                                          className="w-3.5 h-3.5 rounded text-blue-600"
                                        />
                                      </td>
                                      <td className="py-3 px-4 font-bold">
                                        <button
                                          type="button"
                                          onClick={(e) => openCourierModal(e, cid, cName)}
                                          className="text-blue-600 hover:underline text-left"
                                        >
                                          {cName}
                                        </button>
                                      </td>

                                      <td className="py-3 px-4 font-mono text-gray-700">
                                        {uid ? (
                                          <span className="inline-flex items-center gap-1">
                                            <span>#{uid}</span>
                                            <button
                                              type="button"
                                              onClick={() => copyToClipboard(`ac-uid-${uid}`, uid)}
                                              className="text-gray-400 hover:text-blue-600 text-xs"
                                              title="Copy User ID"
                                            >
                                              {copiedText === `ac-uid-${uid}` ? "✓" : "⧉"}
                                            </button>
                                          </span>
                                        ) : (
                                          "-"
                                        )}
                                      </td>

                                      <td className="py-3 px-4 font-mono text-gray-800">
                                        {phone ? (
                                          <span className="inline-flex items-center gap-1.5">
                                            <span>{phone}</span>
                                            <button
                                              type="button"
                                              onClick={() => copyToClipboard(`ac-ph-${phone}`, phone)}
                                              className="text-gray-400 hover:text-blue-600 text-xs"
                                              title="Copy Phone"
                                            >
                                              {copiedText === `ac-ph-${phone}` ? "✓" : "⧉"}
                                            </button>
                                            <a
                                              href={`tel:${phone}`}
                                              className="text-emerald-600 hover:text-emerald-800 text-xs"
                                              title="Call Courier"
                                            >
                                              📞
                                            </a>
                                          </span>
                                        ) : (
                                          "-"
                                        )}
                                      </td>

                                      <td className="py-3 px-4">
                                        <span
                                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusBadge}`}
                                        >
                                          {statusLabel}
                                        </span>
                                        {untilStr && (
                                          <span className="ml-1.5 text-[11px] text-gray-500 font-mono">
                                            Until {untilStr}
                                          </span>
                                        )}
                                      </td>

                                      <td className="py-3 px-4 text-gray-700">
                                        {vehLabel}
                                        {contractLabel ? ` • ${contractLabel}` : ""}
                                      </td>

                                      <td className="py-3 px-4 text-center font-mono font-bold text-gray-900">
                                        {ordCnt}
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      };

      const renderCompletedOrdersView = () => {
        const anchorNow =
          completedSearchQuery.trim() && completedSearchAnchorRef.current > 0
            ? completedSearchAnchorRef.current
            : Date.now();
        const windowStartLabel = formatShortTimeOnly(anchorNow - Number(completedHoursWindow || 2) * 3600 * 1000);
        const selectModeVal =
          completedFilterMode === "custom" ? "custom" : String(completedHoursWindow);

        return (
          <div className="mt-4 space-y-4">
            {/* Completed Orders Controls Bar */}
            <div className="p-4 rounded-xl bg-gray-50/80 border border-gray-200 space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div className="flex flex-wrap items-end gap-3 flex-1 min-w-[260px]">
                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      Time Window (Completed At)
                    </label>
                    <select
                      value={selectModeVal}
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === "custom") {
                          setCompletedFilterMode("custom");
                        } else {
                          setCompletedFilterMode("rolling");
                          setCompletedHoursWindow(Number(v));
                        }
                        setCompletedPage(1);
                      }}
                      className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-bold text-gray-800 focus:outline-none focus:border-blue-500"
                    >
                      <option value="1">آخر ساعة (1h • موحد ومحدث كل 15د)</option>
                      <option value="2">آخر ساعتين (2h • موحد ومحدث كل 15د)</option>
                      <option value="custom">🕒 تحديد وقت مخصص (من - إلى)</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">City</label>
                    <select
                      value={completedCityFilter}
                      onChange={(e) => {
                        setCompletedCityFilter(e.target.value);
                        setCompletedPage(1);
                      }}
                      className="px-3 py-2 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-semibold text-gray-700 focus:outline-none focus:border-blue-500"
                    >
                      <option value="All Cities">All Cities</option>
                      <option value="Cairo">Cairo</option>
                      <option value="Alexandria">Alexandria</option>
                    </select>
                  </div>

                  <div className="min-w-[200px]">
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">Zone</label>
                    <select
                      value={completedZoneFilter}
                      onChange={(e) => {
                        setCompletedZoneFilter(e.target.value);
                        setCompletedPage(1);
                      }}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-semibold text-gray-700 focus:outline-none focus:border-blue-500"
                    >
                      <option value="SELECTED_ZONES">زونات الداشبورد المختارة ({selectedZoneIds.length})</option>
                      {effectiveZonesCatalog.filter((z) => selectedZoneIds.includes(Number(z.id))).map((z) => (
                        <option key={z.id} value={z.name}>
                          {z.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex-1 min-w-[220px]">
                    <label className="block text-[11px] font-bold text-gray-600 mb-1">
                      Search (بحث لحظي برقم الأوردر من اليوم كله أو VO أو الرايدر)
                    </label>
                    <div className="relative">
                      <input
                        type="text"
                        value={completedSearchQuery}
                        onChange={(e) => {
                          setCompletedSearchQuery(e.target.value);
                          setCompletedPage(1);
                        }}
                        placeholder="اكتب Order ID (من أي وقت باليوم) أو VO أو اسم/رقم الرايدر أو التليفون..."
                        className="w-full pl-3 pr-8 py-2 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                      />
                      {completedSearchQuery && (
                        <button
                          type="button"
                          onClick={() => {
                            setCompletedSearchQuery("");
                            setCompletedPage(1);
                          }}
                          className="absolute right-2.5 top-2 text-gray-400 hover:text-gray-700 text-xs font-bold"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                <div className="flex flex-col items-end gap-1 text-xs">
                  {completedFilterMode === "rolling" ? (
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        موحد للكل • من {windowStartLabel} حتى الآن ({completedHoursWindow}h)
                        {isCompletedLoading && visibleCompletedOrders.length === 0
                          ? " • جاري التحديث..."
                          : ""}
                      </span>
                      <button
                        type="button"
                        onClick={handleForceRefreshCompletedArchive}
                        className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-700 font-bold"
                        title="تحديث أرشيف الساعتين المشترك الآن"
                      >
                        ↻ تحديث الأرشيف
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1.5 flex-wrap justify-end">
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-50 text-blue-700 border border-blue-200 font-bold">
                        🕒 وضع الفترة المخصصة {customRangeMeta?.label ? `(${customRangeMeta.label})` : ""}
                      </span>
                      <button
                        type="button"
                        onClick={handleResetCompletedFilter}
                        className="px-2.5 py-1 rounded-lg border border-red-200 bg-red-50 hover:bg-red-100 text-red-700 font-bold transition-colors"
                        title="إزالة فلتر الوقت المخصص والعودة إلى آخر ساعتين (2h)"
                      >
                        ✕ إزالة الفلتر
                      </button>
                    </div>
                  )}
                  <div className="text-gray-500">
                    {completedFilterMode === "rolling" && completedLastSweepAt > 0 && (
                      <span className="mr-2 text-[11px] text-gray-400">
                        آخر دورة 15د: {formatShortTimeOnly(completedLastSweepAt)} •
                      </span>
                    )}
                    Page <strong className="text-gray-800">{completedPage}</strong> of{" "}
                    <strong className="text-gray-800">{completedTotalPages}</strong> •{" "}
                    <strong className="text-gray-800">{visibleCompletedOrders.length}</strong> orders
                  </div>
                </div>
              </div>

              {completedFilterMode === "custom" && (
                <form
                  onSubmit={handleFetchCustomCompletedRange}
                  dir="rtl"
                  className="pt-3 border-t border-gray-200 flex flex-wrap items-end gap-3"
                >
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">التاريخ</label>
                    <input
                      type="date"
                      value={customCompletedDate}
                      onChange={(e) => setCustomCompletedDate(e.target.value)}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">من الساعة (وقت التقفيل)</label>
                    <input
                      type="time"
                      value={customFromTime}
                      onChange={(e) => setCustomFromTime(e.target.value)}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-gray-700 mb-1">إلى الساعة (وقت التقفيل)</label>
                    <input
                      type="time"
                      value={customToTime}
                      onChange={(e) => setCustomToTime(e.target.value)}
                      className="px-3 py-1.5 border border-gray-300 rounded-lg bg-white text-xs sm:text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={isCustomRangeLoading}
                    className={`px-4 py-2 rounded-lg font-bold text-xs sm:text-sm text-white shadow-sm transition-colors ${
                      isCustomRangeLoading
                        ? "bg-blue-400 cursor-wait"
                        : "bg-blue-600 hover:bg-blue-700"
                    }`}
                  >
                    {isCustomRangeLoading ? "⏳ جاري سحب الفترة..." : "🔍 عرض الفترة المحددة"}
                  </button>
                  <button
                    type="button"
                    onClick={handleResetCompletedFilter}
                    className="px-3.5 py-2 rounded-lg font-bold text-xs sm:text-sm text-red-700 bg-red-50 hover:bg-red-100 border border-red-200 transition-colors"
                  >
                    ✕ إزالة الفلتر
                  </button>
                  {customRangeMeta?.error && (
                    <span className="text-xs font-bold text-red-600">{customRangeMeta.error}</span>
                  )}
                </form>
              )}

              {directCompletedLookup.query && directCompletedLookup.status !== "local" && (
                <div
                  dir="rtl"
                  className="px-3.5 py-2.5 rounded-lg bg-indigo-50/80 border border-indigo-200 flex flex-wrap items-center justify-between gap-2 text-xs"
                >
                  {directCompletedLookup.loading ? (
                    <span className="font-bold text-indigo-700 animate-pulse">
                      ⚡ جاري البحث المباشر عن الأوردر #{directCompletedLookup.query} في أرشيف اليوم بالكامل...
                    </span>
                  ) : directCompletedLookup.status === "completed" && directCompletedLookup.orderItem ? (
                    <span className="font-bold text-emerald-800">
                      ✓ تم العثور على الأوردر المكتمل #{directCompletedLookup.query} من أرشيف اليوم (مقفول الساعة{" "}
                      {directCompletedLookup.orderItem.completedAtFormatted}).
                    </span>
                  ) : directCompletedLookup.status === "not_found" ? (
                    <span className="font-semibold text-gray-700">
                      لم يتم العثور على أوردر برقم #{directCompletedLookup.query} في Hurrier.
                    </span>
                  ) : directCompletedLookup.status === "lookup_error" ? (
                    <span className="font-bold text-amber-800">
                      ⚠️ حصل خطأ مؤقت أثناء البحث عن الأوردر #{directCompletedLookup.query} في هورير — استنى ثواني وجرّب تاني (اتأكد كمان إن تاب السكريبت فاتح وشغّال).
                    </span>
                  ) : directCompletedLookup.status ? (
                    <div className="flex flex-wrap items-center justify-between w-full gap-2">
                      <span className="font-bold text-amber-900">
                        ℹ️ الأوردر #{directCompletedLookup.query} موجود ولكن حالته الحالية في Hurrier هي:{" "}
                        <span className="underline">{humanizeSnakeCase(directCompletedLookup.status)}</span> (وليس Completed).
                      </span>
                      {directCompletedLookup.orderItem && (
                        <button
                          type="button"
                          onClick={() => setSelectedOrder(directCompletedLookup.orderItem)}
                          className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-bold"
                        >
                          فتح تفاصيل الأوردر
                        </button>
                      )}
                    </div>
                  ) : null}
                </div>
              )}
            </div>

            {/* Mobile Completed Cards (< 768px) */}
            <div className={`${mobileViewMode === "cards" ? "block md:hidden" : "hidden"} space-y-2.5`}>
              {paginatedCompletedOrders.length === 0 ? (
                <div className="p-8 text-center bg-white border border-gray-200 rounded-xl text-gray-500 text-xs">
                  لا توجد أوردرات مكتملة (Completed Orders) في آخر {completedHoursWindow} ساعة مطابقة للبحث.
                </div>
              ) : (
                paginatedCompletedOrders.map((item) => (
                  <div
                    key={`m-comp-${item.uid}`}
                    onClick={() => setSelectedOrder(item)}
                    className="p-3.5 rounded-xl bg-white border border-gray-200 shadow-sm space-y-2 text-xs active:bg-gray-50"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-indigo-600 text-sm">{item.id}</span>
                      <span className="font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                        ✓ {item.completedAtFormatted}
                      </span>
                    </div>
                    <div className="text-gray-800 font-semibold">
                      🏪 {item.vendor} <span className="text-gray-400 font-normal">(VO #{item.vo})</span>
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-gray-600">
                      {item.courier && item.courier !== "-" ? (
                        <button
                          type="button"
                          onClick={(e) => openCourierModal(e, item.courierId, item.courier)}
                          className="truncate max-w-[65%] text-left text-blue-600 font-bold underline decoration-blue-300"
                        >
                          🚴‍♂️ {item.courier}
                        </button>
                      ) : (
                        <span className="truncate max-w-[65%]">🚴‍♂️ -</span>
                      )}
                      <span className="font-mono">{item.distance} • {item.orderDuration}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Desktop Completed Orders Table (>= 768px) */}
            <div className={`${mobileViewMode === "cards" ? "hidden md:block" : "block"} w-full overflow-x-auto bg-white border border-gray-200 rounded-lg shadow-sm`}>
              <table className="w-full text-left text-xs whitespace-nowrap">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-600 font-bold text-[11px] uppercase bg-gray-50/70">
                    <th
                      onClick={() => setCompletedSortAsc((prev) => !prev)}
                      className="py-3.5 px-4 cursor-pointer hover:text-blue-600 select-none"
                      title="ترتيب حسب وقت تقفيل الأوردر الفعلي (Completed At)"
                    >
                      COMPLETED AT {completedSortAsc ? "↑" : "↓"}
                    </th>
                    <th className="py-3.5 px-4">CONFIRMATION</th>
                    <th className="py-3.5 px-3">CITY</th>
                    <th className="py-3.5 px-3">ZONES</th>
                    <th className="py-3.5 px-3">COURIER</th>
                    <th className="py-3.5 px-3">BUSINESS</th>
                    <th className="py-3.5 px-3">KM</th>
                    <th className="py-3.5 px-3">ACCEPT TIME</th>
                    <th className="py-3.5 px-3">RETAILER LATE</th>
                    <th className="py-3.5 px-3">COURIER LATE</th>
                    <th className="py-3.5 px-3">WAIT</th>
                    <th className="py-3.5 px-3">DELIVERY LATE</th>
                    <th className="py-3.5 px-3">TIME IN BAG</th>
                    <th className="py-3.5 px-3">ORDER DURATION</th>
                    <th className="py-3.5 px-3">PREORDER</th>
                    <th className="py-3.5 px-4">DROPOFF ISSUE</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 text-[13px]">
                  {isCompletedLoading && paginatedCompletedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={16} className="py-12 text-center text-blue-600 font-semibold text-sm">
                        ⏳ جاري تحميل الأوردرات المكتملة تلقائياً في آخر {completedHoursWindow} ساعة...
                      </td>
                    </tr>
                  ) : paginatedCompletedOrders.length === 0 ? (
                    <tr>
                      <td colSpan={16} className="py-12 text-center text-gray-500 text-sm">
                        لا توجد أوردرات مكتملة (Completed Orders) في آخر {completedHoursWindow} ساعة مطابقة للبحث.
                      </td>
                    </tr>
                  ) : (
                    paginatedCompletedOrders.map((item) => (
                      <tr
                        key={item.uid}
                        onMouseEnter={() => handleOrderRowHover(item)}
                        onMouseLeave={handleOrderRowLeave}
                        onClick={() => setSelectedOrder(item)}
                        className="hover:bg-blue-50/30 transition-colors cursor-pointer"
                      >
                        <td className="py-3.5 px-4 align-top">
                          <div className="font-bold text-emerald-700 font-mono">{item.completedAtFormatted}</div>
                        </td>
                        <td className="py-3.5 px-4 align-top">
                          <div className="flex items-center gap-1.5">
                            <span className="text-indigo-600 hover:underline font-semibold">{item.id}</span>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                copyToClipboard(`comp-${item.id}`, item.id);
                              }}
                              className="text-gray-400 hover:text-gray-700 text-xs px-1"
                              title="Copy Confirmation Number"
                            >
                              {copiedText === `comp-${item.id}` ? "✓" : "⧉"}
                            </button>
                          </div>
                          <div className="text-[11px] text-gray-500 mt-0.5">VO #{item.vo}</div>
                        </td>
                        <td className="py-3.5 px-3 align-top text-gray-800">{item.city}</td>
                        <td className="py-3.5 px-3 align-top max-w-[260px] truncate text-gray-700" title={item.zone}>
                          {item.zone}
                        </td>
                        <td className="py-3.5 px-3 align-top max-w-[210px] truncate">
                          {item.courier && item.courier !== "-" ? (
                            <button
                              type="button"
                              onMouseEnter={() => handleCourierHover(item.courierId, item.courier)}
                              onClick={(e) => openCourierModal(e, item.courierId, item.courier)}
                              className="text-blue-600 hover:underline font-medium truncate max-w-full text-left"
                              title="اضغط لعرض User ID ورقم موبايل الرايدر"
                            >
                              {item.courier}
                            </button>
                          ) : (
                            <span className="text-gray-500">-</span>
                          )}
                        </td>
                        <td className="py-3.5 px-3 align-top max-w-[220px] truncate text-gray-800 font-medium" title={item.vendor}>
                          {item.vendor}
                        </td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.distance}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.acceptTime}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.retailerLate}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.courierLate}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.waitTime}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.deliveryLate}</td>
                        <td className="py-3.5 px-3 align-top font-mono text-gray-700">{item.timeInBag}</td>
                        <td className="py-3.5 px-3 align-top font-mono font-semibold text-gray-800">{item.orderDuration}</td>
                        <td className="py-3.5 px-3 align-top text-gray-700">{item.isPreorder ? "Yes" : "No"}</td>
                        <td className="py-3.5 px-4 align-top text-gray-600">{item.dropoffIssue}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <div className="pt-2 pb-6 flex flex-wrap items-center justify-between gap-3">
              <div className="text-xs text-gray-500">
                Showing <strong>{(completedPage - 1) * 50 + (paginatedCompletedOrders.length > 0 ? 1 : 0)}</strong>–
                <strong>{(completedPage - 1) * 50 + paginatedCompletedOrders.length}</strong> of{" "}
                <strong>{visibleCompletedOrders.length}</strong>
              </div>

              <div className="flex items-center gap-1 select-none">
                <button
                  type="button"
                  disabled={completedPage <= 1}
                  onClick={() => {
                    setCompletedPage((p) => Math.max(1, p - 1));
                    if (mainContainerRef.current) mainContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`w-9 h-9 flex items-center justify-center rounded text-base font-bold transition-colors ${
                    completedPage <= 1 ? "text-gray-300 cursor-not-allowed" : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  ‹
                </button>

                {completedVisiblePages.map((p, idx) =>
                  p === "..." ? (
                    <span key={`comp-dots-${idx}`} className="px-2 text-gray-400 text-sm">
                      ...
                    </span>
                  ) : (
                    <button
                      key={p}
                      type="button"
                      onClick={() => {
                        setCompletedPage(Number(p));
                        if (mainContainerRef.current) mainContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
                      }}
                      className={`min-w-[36px] h-9 px-2.5 flex items-center justify-center text-sm transition-colors ${
                        Number(completedPage) === Number(p)
                          ? "border-b-2 border-blue-600 text-blue-600 font-bold"
                          : "text-gray-700 hover:bg-gray-100 rounded font-medium"
                      }`}
                    >
                      {p}
                    </button>
                  )
                )}

                <button
                  type="button"
                  disabled={completedPage >= completedTotalPages}
                  onClick={() => {
                    setCompletedPage((p) => Math.min(completedTotalPages, p + 1));
                    if (mainContainerRef.current) mainContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                  className={`w-9 h-9 flex items-center justify-center rounded text-base font-bold transition-colors ${
                    completedPage >= completedTotalPages
                      ? "text-gray-300 cursor-not-allowed"
                      : "text-gray-600 hover:bg-gray-100"
                  }`}
                >
                  ›
                </button>
              </div>

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const num = Number(completedJumpPage);
                  if (num >= 1) {
                    setCompletedPage(Math.min(completedTotalPages, num));
                    setCompletedJumpPage("");
                    if (mainContainerRef.current) mainContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
                  }
                }}
                className="flex items-center gap-1.5 text-xs"
              >
                <span className="text-gray-500">Go to:</span>
                <input
                  type="number"
                  min={1}
                  max={completedTotalPages}
                  value={completedJumpPage}
                  onChange={(e) => setCompletedJumpPage(e.target.value)}
                  placeholder="Page"
                  className="w-16 px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:border-blue-500"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 font-semibold text-gray-700"
                >
                  Go
                </button>
              </form>
            </div>
          </div>
        );
      };

      const totalItemsForPagination = filteredDeliveries.length;
      const totalPages = Math.max(1, Math.ceil(totalItemsForPagination / PAGE_SIZE));

      const paginatedDeliveries = useMemo(() => {
        const safePage = Math.min(currentPage, totalPages);
        const startIdx = (safePage - 1) * PAGE_SIZE;
        return filteredDeliveries.slice(startIdx, startIdx + PAGE_SIZE);
      }, [currentPage, totalPages, filteredDeliveries]);

      const handlePageChange = useCallback(
        (nextPage) => {
          const clamped = Math.max(1, Math.min(totalPages, Number(nextPage) || 1));
          setCurrentPage(clamped);
          if (mainContainerRef.current) {
            mainContainerRef.current.scrollTo({ top: 0, behavior: "smooth" });
          }
        },
        [totalPages]
      );

      const visiblePageNumbers = useMemo(() => {
        if (totalPages <= 7) {
          return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        if (currentPage <= 4) {
          return [1, 2, 3, 4, 5, "...", totalPages];
        }
        if (currentPage >= totalPages - 3) {
          return [1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
        }
        return [1, "...", currentPage - 1, currentPage, currentPage + 1, "...", totalPages];
      }, [currentPage, totalPages]);

      const activeHeaderCount = effectiveTabCounts[activeTab];

      const renderDeliveriesTable = () => {
        // v10.52: every chip counts what clicking it would list, given the other filters that
        // are already on. A category chip is scoped by the active status; a status chip is
        // scoped by the active category. With nothing selected both collapse to the whole tab,
        // which is what they showed before.
        const categoryFacetBase = baseTabDeliveries.filter((d) =>
          matchesStatusFilter(d, activeStatusFilter)
        );
        const statusFacetBase = baseTabDeliveries.filter(
          (d) => matchesCategoryFilter(d, activeQuickFilter) && matchesMartBranchFilter(d)
        );
        // The mart branch only narrows the Darkstores chip itself: clicking any other
        // category chip clears the branch, so those counts must not be narrowed by it.
        const categoryCount = (id) =>
          categoryFacetBase.filter(
            (d) => matchesCategoryFilter(d, id) && (id === "Darkstores" ? matchesMartBranchFilter(d) : true)
          ).length;
        const statusAllCount = statusFacetBase.length;

        const delayedWithRiderList = filteredDeliveries.filter(
          (d) => (d.deadline.includes("-") || d.deadline === "Late") && hasValidAssignedRider(d)
        );
        const selectedWithRiderList = filteredDeliveries.filter(
          (d) => selectedOrderUids.has(d.uid) && hasValidAssignedRider(d)
        );
        const pageSelectableItems = paginatedDeliveries.filter(hasValidAssignedRider);
        const allPageSelected =
          pageSelectableItems.length > 0 && pageSelectableItems.every((d) => selectedOrderUids.has(d.uid));

        const quickFilters = [
          { id: "All", label: `All (${categoryFacetBase.length})` },
          { id: "Delayed", label: `Delayed (${categoryCount("Delayed")})` },
          { id: "Cash", label: `Cash (${categoryCount("Cash")})` },
          { id: "Card", label: `Card (${categoryCount("Card")})` },
          { id: "Restaurants", label: `Restaurants (${categoryCount("Restaurants")})` },
          { id: "Darkstores", label: `Darkstores - Talabat Mart (${categoryCount("Darkstores")})` },
          { id: "Split", label: `Split Orders (${categoryCount("Split")})` }
        ];

        // Any quick filter, status filter, mart-branch pick, or search query narrows the
        // list below the full tab — the header should track THAT count instead of the
        // whole tab's server total once the person has actually filtered something, since
        // "Darkstores (317)" next to a header still showing the full tab's 943 was the
        // reported bug: the big number never moved with the filter the pills already showed.
        const isAnyFilterActive =
          activeQuickFilter !== "All" ||
          activeStatusFilter !== "All" ||
          selectedMartBranch !== "ALL" ||
          searchQuery.trim() !== "";
        const displayedHeaderCount = isAnyFilterActive
          ? filteredDeliveries.length
          : Number(serverTabTotals[activeTab] || 0) > 0
          ? serverTabTotals[activeTab]
          : activeHeaderCount !== undefined
          ? activeHeaderCount
          : "";

        return (
          <div className="space-y-3">
            {/* FROZEN / STICKY TOP HEADER + FILTERS + BULK COPY + STATUS BAR */}
            <div className="sticky -top-3.5 sm:-top-6 md:-top-8 z-20 bg-white/95 backdrop-blur-sm -mx-3.5 px-3.5 sm:-mx-6 sm:px-6 md:-mx-8 md:px-8 pt-3.5 sm:pt-5 pb-3 border-b border-gray-200 shadow-sm space-y-2.5">
              {/* Title + Refresh Row */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                    {`${activeTab} Deliveries (${displayedHeaderCount})`}
                  </h1>
                  {!isAnyFilterActive &&
                    Number(serverTabTotals[activeTab] || 0) > 0 &&
                    Number(serverTabTotals[activeTab]) !== Number(activeHeaderCount || 0) && (
                      <span
                        title={
                          dataIntegrityByTab[activeTab] === "fetch_error"
                            ? `فشل تحميل بعض الصفحات من Hurrier (اتحمّل ${fetchedTabTotals[activeTab] ?? "..."} بس) — هيعيد المحاولة في الدورة الجاية تلقائيًا`
                            : dataIntegrityByTab[activeTab] === "capped"
                            ? `وصلنا للحد الأقصى لعدد الصفحات (45) وفيه احتمال أوردرات أكتر لسه متجابتش — العدد ده (${activeHeaderCount ?? 0}) أقل من الحقيقي على الأغلب`
                            : `المجمّع جاب ${fetchedTabTotals[activeTab] ?? "..."} أوردر من سيرفر هورير (الرسمي ${serverTabTotals[activeTab]}) والمعروض حاليًا ${activeHeaderCount ?? 0} — الفرق بيتعوض تلقائيًا أول ما الفيدر يبعت تحديث جديد`
                        }
                        className="px-2 py-1 rounded-md bg-amber-100 border border-amber-300 text-[11px] font-bold text-amber-800"
                      >
                        {dataIntegrityByTab[activeTab] === "fetch_error"
                          ? `⚠️ فشل تحميل: ${activeHeaderCount ?? 0}`
                          : dataIntegrityByTab[activeTab] === "capped"
                          ? `⚠️ غير مكتمل: ${activeHeaderCount ?? 0}`
                          : `Listed: ${activeHeaderCount ?? 0}`}
                      </span>
                    )}
                </div>

                <button
                  type="button"
                  onClick={() => handleManualBundleRefresh()}
                  className="flex items-center gap-1.5 px-3 py-1 border border-gray-300 rounded-lg text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors bg-white"
                >
                  ↻ Refresh
                </button>
              </div>

              {/* Desktop: full filters/status/marts, unchanged. Mobile gets its own collapsed version below. */}
              <div className="hidden md:block space-y-2.5">
              {/* Row 1: Primary Category Filters & Bulk Copy Buttons */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  {quickFilters.map((qf) => {
                    const active = activeQuickFilter === qf.id;
                    return (
                      <button
                        key={qf.id}
                        type="button"
                        onClick={() => {
                          setActiveQuickFilter(qf.id);
                          setCurrentPage(1);
                          if (qf.id !== "Darkstores") setSelectedMartBranch("ALL");
                        }}
                        className={`px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                          active
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                        }`}
                      >
                        {qf.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
                  {selectedWithRiderList.length > 0 && (
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        disabled={copyingFollowupState === "loading:selected"}
                        onClick={() => handleCopyBulkFollowup("selected", selectedWithRiderList)}
                        className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-sm transition-colors flex items-center gap-1.5"
                        title="نسخ كليشة متابعة الرايدر للأوردرات المحددة فقط"
                      >
                        {copyingFollowupState === "loading:selected"
                          ? "⏳ جاري سحب أرقام الموبايل..."
                          : copyingFollowupState?.startsWith("done:selected:")
                          ? `✓ تم نسخ (${selectedWithRiderList.length}) أوردر`
                          : `📋 نسخ المحدد (${selectedWithRiderList.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => setSelectedOrderUids(new Set())}
                        className="px-2 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-gray-600 font-semibold"
                        title="إلغاء تحديد الأوردرات"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {delayedWithRiderList.length > 0 && (
                    <button
                      type="button"
                      disabled={copyingFollowupState === "loading:delayed"}
                      onClick={() => handleCopyBulkFollowup("delayed", delayedWithRiderList)}
                      className="px-3 py-1 rounded-lg bg-red-600 hover:bg-red-700 text-white font-bold shadow-sm transition-colors flex items-center gap-1.5"
                      title="نسخ كليشة متابعة الرايدر لكل الأوردرات المتأخرة المعروضة"
                    >
                      {copyingFollowupState === "loading:delayed"
                        ? "⏳ جاري سحب الأرقام..."
                        : copyingFollowupState?.startsWith("done:delayed:")
                        ? `✓ تم نسخ المتأخرات (${delayedWithRiderList.length})`
                        : `📋 نسخ كل المتأخرات (${delayedWithRiderList.length})`}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() =>
                      setOrderSortMode((prev) => (prev === "hurrier_order" ? "live_first" : "hurrier_order"))
                    }
                    className="px-2.5 py-1 rounded border border-gray-300 bg-white text-gray-700 hover:bg-gray-50 font-semibold"
                  >
                    {orderSortMode === "hurrier_order" ? "Order: Hurrier Default" : "Order: Live Today First"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileViewMode((prev) => (prev === "cards" ? "table" : "cards"))}
                    className="md:hidden px-2.5 py-1 rounded border border-gray-300 bg-white text-gray-700 font-bold"
                  >
                    {mobileViewMode === "cards" ? "📊 جدول" : "📱 بطاقات"}
                  </button>
                  <div>
                    Page <strong className="text-gray-800">{currentPage}</strong> of{" "}
                    <strong className="text-gray-800">{totalPages}</strong>{" "}
                    <span className="text-gray-400">
                      ({paginatedDeliveries.length} rows • Total {totalItemsForPagination})
                    </span>
                  </div>
                </div>
              </div>

              {/* Row 2: Live Status Filter Pills Bar */}
              {tabStatusSummary.orderedStatuses.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50/90 border border-gray-200">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-[11px] font-extrabold uppercase tracking-wider text-gray-400 mr-1">
                      STATUS:
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setActiveStatusFilter("All");
                        setCurrentPage(1);
                      }}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold border transition-colors ${
                        activeStatusFilter === "All"
                          ? "bg-slate-900 text-white border-slate-900 shadow-sm"
                          : "bg-white text-gray-700 border-gray-300 hover:bg-gray-100"
                      }`}
                    >
                      All Statuses ({statusAllCount})
                    </button>

                    {tabStatusSummary.orderedStatuses.map((stLabel) => {
                      const stStyle = DELIVERY_STATUS_PILL_STYLES[stLabel] || {
                        dot: "bg-slate-400",
                        active: "bg-blue-600 text-white border-blue-600",
                        idle: "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                      };
                      const isStActive = activeStatusFilter === stLabel;
                      const cnt = tabStatusSummary.counts[stLabel] || 0;
                      return (
                        <button
                          key={stLabel}
                          type="button"
                          onClick={() => {
                            setActiveStatusFilter((prev) => (prev === stLabel ? "All" : stLabel));
                            setCurrentPage(1);
                          }}
                          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border transition-colors ${
                            isStActive ? `${stStyle.active} shadow-sm` : stStyle.idle
                          }`}
                        >
                          <span
                            className={`w-2 h-2 rounded-full ${
                              isStActive ? "bg-white" : stStyle.dot
                            }`}
                          />
                          <span>
                            {stLabel} ({cnt})
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {activeStatusFilter !== "All" && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          copyToClipboard(
                            `status-ids-${activeStatusFilter}`,
                            filteredDeliveries.map((d) => d.id).join("\n")
                          )
                        }
                        className="px-2.5 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 text-xs font-bold transition-colors"
                      >
                        {copiedText === `status-ids-${activeStatusFilter}`
                          ? `✓ تم نسخ (${filteredDeliveries.length})`
                          : `📋 نسخ الأوردرات (${filteredDeliveries.length})`}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setActiveStatusFilter("All");
                          setCurrentPage(1);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-white hover:bg-red-50 text-red-600 border border-gray-300 hover:border-red-200 text-xs font-bold transition-colors"
                      >
                        ✕ مسح الحالة
                      </button>
                    </div>
                  )}
                </div>
              )}

              {activeQuickFilter === "Darkstores" && (
                <div className="flex flex-wrap items-center gap-2 p-2.5 rounded-lg bg-amber-50/70 border border-amber-200 text-xs">
                  <span className="font-bold text-amber-900 px-2 py-1 rounded bg-amber-100 border border-amber-300">
                    🏪 فروع مارت في الزون ({martBranchesSummary.branches.length})
                  </span>
                  <button
                    type="button"
                    onClick={() => setSelectedMartBranch("ALL")}
                    className={`px-3 py-1 rounded-full font-semibold border transition-colors ${
                      selectedMartBranch === "ALL"
                        ? "bg-gray-900 text-white border-gray-900"
                        : "bg-white text-gray-700 border-gray-300 hover:bg-gray-50"
                    }`}
                  >
                    All Marts ({martBranchesSummary.totalMartCount})
                  </button>
                  {martBranchesSummary.branches.map((br) => {
                    const isSelected = normalizeText(selectedMartBranch) === normalizeText(br.label);
                    return (
                      <button
                        key={br.label}
                        type="button"
                        onClick={() => setSelectedMartBranch(br.label)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border transition-colors ${
                          isSelected
                            ? "bg-amber-600 text-white border-amber-600"
                            : "bg-white text-gray-800 border-amber-300 hover:bg-amber-100/60"
                        }`}
                      >
                        <span>🏪 {br.label}</span>
                        <span
                          className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                            isSelected ? "bg-white/20 text-white" : "bg-gray-100 text-gray-800"
                          }`}
                        >
                          {br.count}
                        </span>
                        {br.late > 0 && (
                          <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-red-600 text-white">
                            {br.late} late
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              </div>

              {/* Mobile: collapsed filter bar + accordion marts panel (approved mockup) */}
              <div className="md:hidden space-y-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setMobileFiltersOpen((v) => !v)}
                    className="flex-shrink-0 flex items-center gap-1.5 bg-slate-900 text-white text-xs font-bold px-3 py-2 rounded-lg"
                  >
                    ⚙️ فلاتر
                  </button>
                  <div className="flex-1 min-w-0 overflow-hidden whitespace-nowrap text-ellipsis bg-indigo-50 text-indigo-800 text-xs font-semibold px-2.5 py-2 rounded-lg border border-indigo-100">
                    {quickFilters.find((qf) => qf.id === activeQuickFilter)?.label || "All"}
                    {activeStatusFilter !== "All" ? ` · ${activeStatusFilter}` : ""}
                  </div>
                  <button
                    type="button"
                    onClick={() => setMobileMoreMenuOpen((v) => !v)}
                    aria-label="المزيد من الخيارات"
                    className="flex-shrink-0 w-9 h-9 flex items-center justify-center rounded-lg border border-gray-300 bg-white text-gray-700 font-bold"
                  >
                    ⋮
                  </button>
                </div>

                {mobileMoreMenuOpen && (
                  <div className="flex flex-wrap items-center gap-2 p-2 rounded-lg bg-slate-50 border border-gray-200 text-xs">
                    {delayedWithRiderList.length > 0 && (
                      <button
                        type="button"
                        disabled={copyingFollowupState === "loading:delayed"}
                        onClick={() => handleCopyBulkFollowup("delayed", delayedWithRiderList)}
                        className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white font-bold"
                      >
                        {copyingFollowupState === "loading:delayed"
                          ? "⏳ جاري السحب..."
                          : copyingFollowupState?.startsWith("done:delayed:")
                          ? `✓ تم نسخ (${delayedWithRiderList.length})`
                          : `📋 نسخ كل المتأخرات (${delayedWithRiderList.length})`}
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setOrderSortMode((prev) => (prev === "hurrier_order" ? "live_first" : "hurrier_order"))
                      }
                      className="px-2.5 py-1.5 rounded border border-gray-300 bg-white text-gray-700 font-semibold"
                    >
                      {orderSortMode === "hurrier_order" ? "Order: Hurrier Default" : "Order: Live Today First"}
                    </button>
                    <button
                      type="button"
                      onClick={() => setMobileViewMode((prev) => (prev === "cards" ? "table" : "cards"))}
                      className="px-2.5 py-1.5 rounded border border-gray-300 bg-white text-gray-700 font-bold"
                    >
                      {mobileViewMode === "cards" ? "📊 جدول" : "📱 بطاقات"}
                    </button>
                    <span className="text-gray-400">
                      Page {currentPage} of {totalPages} ({paginatedDeliveries.length} rows • Total{" "}
                      {totalItemsForPagination})
                    </span>
                  </div>
                )}

                {mobileFiltersOpen && (
                  <div className="space-y-2">
                    <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                      {quickFilters.map((qf) => {
                        const active = activeQuickFilter === qf.id;
                        return (
                          <button
                            key={qf.id}
                            type="button"
                            onClick={() => {
                              setActiveQuickFilter(qf.id);
                              setCurrentPage(1);
                              if (qf.id !== "Darkstores") setSelectedMartBranch("ALL");
                            }}
                            className={`flex-shrink-0 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
                              active
                                ? "bg-blue-600 text-white border-blue-600"
                                : "bg-white text-gray-700 border-gray-300"
                            }`}
                          >
                            {qf.label}
                          </button>
                        );
                      })}
                    </div>

                    {tabStatusSummary.orderedStatuses.length > 0 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        <button
                          type="button"
                          onClick={() => {
                            setActiveStatusFilter("All");
                            setCurrentPage(1);
                          }}
                          className={`flex-shrink-0 px-2.5 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
                            activeStatusFilter === "All"
                              ? "bg-slate-900 text-white border-slate-900"
                              : "bg-white text-gray-700 border-gray-300"
                          }`}
                        >
                          All Statuses ({statusAllCount})
                        </button>
                        {tabStatusSummary.orderedStatuses.map((stLabel) => {
                          const stStyle = DELIVERY_STATUS_PILL_STYLES[stLabel] || {
                            dot: "bg-slate-400",
                            active: "bg-blue-600 text-white border-blue-600",
                            idle: "bg-white text-gray-700 border-gray-300"
                          };
                          const isStActive = activeStatusFilter === stLabel;
                          const cnt = tabStatusSummary.counts[stLabel] || 0;
                          return (
                            <button
                              key={stLabel}
                              type="button"
                              onClick={() => {
                                setActiveStatusFilter((prev) => (prev === stLabel ? "All" : stLabel));
                                setCurrentPage(1);
                              }}
                              className={`flex-shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border whitespace-nowrap ${
                                isStActive ? `${stStyle.active}` : stStyle.idle
                              }`}
                            >
                              <span className={`w-2 h-2 rounded-full ${isStActive ? "bg-white" : stStyle.dot}`} />
                              {stLabel} ({cnt})
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeQuickFilter === "Darkstores" && (
                  <div className="rounded-lg bg-amber-50/70 border border-amber-200 text-xs overflow-hidden">
                    <button
                      type="button"
                      onClick={() => setMobileMartsOpen((v) => !v)}
                      className="w-full flex items-center gap-2 px-3 py-2 text-right"
                    >
                      🏪
                      <span className="flex-1 font-bold text-amber-900">فروع مارت في الزون</span>
                      <span className="font-bold text-amber-700">
                        {martBranchesSummary.totalMartCount} أوردر · {martBranchesSummary.branches.length} فروع
                      </span>
                      <span className="text-amber-700">{mobileMartsOpen ? "▲" : "▼"}</span>
                    </button>
                    {mobileMartsOpen && (
                      <div className="flex flex-wrap items-center gap-2 px-3 pb-2.5">
                        <button
                          type="button"
                          onClick={() => setSelectedMartBranch("ALL")}
                          className={`px-3 py-1 rounded-full font-semibold border ${
                            selectedMartBranch === "ALL"
                              ? "bg-gray-900 text-white border-gray-900"
                              : "bg-white text-gray-700 border-gray-300"
                          }`}
                        >
                          All Marts ({martBranchesSummary.totalMartCount})
                        </button>
                        {martBranchesSummary.branches.map((br) => {
                          const isSelected = normalizeText(selectedMartBranch) === normalizeText(br.label);
                          return (
                            <button
                              key={br.label}
                              type="button"
                              onClick={() => setSelectedMartBranch(br.label)}
                              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full font-semibold border ${
                                isSelected
                                  ? "bg-amber-600 text-white border-amber-600"
                                  : "bg-white text-gray-800 border-amber-300"
                              }`}
                            >
                              <span>🏪 {br.label}</span>
                              <span
                                className={`px-1.5 py-0.2 rounded text-[11px] font-bold ${
                                  isSelected ? "bg-white/20 text-white" : "bg-gray-100 text-gray-800"
                                }`}
                              >
                                {br.count}
                              </span>
                              {br.late > 0 && (
                                <span className="px-1.5 py-0.2 rounded text-[10px] font-bold bg-red-600 text-white">
                                  {br.late} late
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* Mobile Smart Order Cards (< 768px) */}
            <div className={`${mobileViewMode === "cards" ? "block md:hidden" : "hidden"} space-y-2.5`}>
              {paginatedDeliveries.length === 0 ? (
                <div className="p-8 text-center bg-white border border-gray-200 rounded-xl text-gray-500 text-xs space-y-2.5">
                  {connectionStatus === "connecting" || connectionStatus === "waiting" ? (
                    <span className="text-blue-600 font-semibold">
                      جاري سحب أوردرات الزونات المختارة من Hurrier...
                    </span>
                  ) : (
                    <>
                      <div>
                        لا توجد أوردرات في قسم <span className="font-semibold">{activeTab}</span> للزونات والفلاتر المختارة حالياً.
                      </div>
                      {false && searchQuery.trim() && (
                        <button
                          type="button"
                          onClick={() => handleJumpToCompletedOrderSearch(searchQuery)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 text-white text-xs font-bold shadow-sm"
                        >
                          ⚡ بحث سريع عن "{searchQuery.trim()}" في Completed Orders
                        </button>
                      )}
                    </>
                  )}
                </div>
              ) : (
                paginatedDeliveries.map((item) => {
                  const isNegative = item.deadline.includes("-") || item.deadline === "Late";
                  const posMinsMatch = !isNegative ? /^(\d+)min$/.exec(item.deadline) : null;
                  const posMins = posMinsMatch ? Number(posMinsMatch[1]) : 0;
                  const deadlineColor = isNegative
                    ? "bg-[#e53935] text-white"
                    : posMins > 5 && posMins <= 20
                    ? "bg-[#f59e0b] text-white"
                    : "bg-gray-100 text-gray-800";

                  const prioritizedZones = [...(item.zonesList || [])].sort((a, b) => {
                    const aMatch = selectedZoneNames.some((s) => normalizeText(a).toLowerCase().includes(s));
                    const bMatch = selectedZoneNames.some((s) => normalizeText(b).toLowerCase().includes(s));
                    if (aMatch === bMatch) return 0;
                    return aMatch ? -1 : 1;
                  });
                  const shownZones = prioritizedZones.slice(0, 2);
                  const extraZonesCount = Math.max(0, prioritizedZones.length - shownZones.length);
                  const canCopyFollowup = hasValidAssignedRider(item);
                  const isRowSelected = selectedOrderUids.has(item.uid);

                  return (
                    <div
                      key={`m-card-${item.uid}`}
                      onClick={() => setSelectedOrder(item)}
                      className={`p-3.5 rounded-xl border transition-all shadow-sm space-y-2.5 text-xs ${
                        isRowSelected
                          ? "bg-blue-50/80 border-blue-400"
                          : "bg-white border-gray-200 active:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          {canCopyFollowup && (
                            <input
                              type="checkbox"
                              checked={isRowSelected}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) => toggleOrderSelection(e, item)}
                              className="w-4 h-4 rounded text-blue-600 flex-shrink-0"
                            />
                          )}
                          <span className="text-blue-600 font-bold text-[15px] tracking-tight">
                            {item.id}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              copyToClipboard(item.id, item.id);
                            }}
                            className="px-1.5 py-1 rounded bg-gray-100 text-gray-700 font-semibold"
                          >
                            {copiedText === item.id ? "✓" : "⧉"}
                          </button>
                        </div>

                        <div className="flex flex-col items-end gap-1 flex-shrink-0">
                          <span className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${deadlineColor}`}>
                            {item.deadline}
                          </span>
                          <span className="font-bold text-gray-900 text-[11px]">{item.status}</span>
                        </div>
                      </div>

                      <div className="space-y-1">
                        <div className="text-gray-800 font-semibold leading-snug">
                          🏪 {item.vendor}{" "}
                          <span className="text-gray-400 font-normal">(VO #{item.vo})</span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px]">
                          <span className="text-blue-700 font-semibold truncate">
                            📍 {shownZones.join(", ") || item.zone}
                            {extraZonesCount > 0 ? ` (+${extraZonesCount})` : ""}
                          </span>
                          <span className="text-gray-500 font-mono flex-shrink-0">
                            {item.distance} • {item.orderValue}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {item.courier === "-" ||
                          item.courier === "Assigning..." ||
                          item.courier === "Pending Acceptance" ? (
                            <span className="text-gray-500 font-medium">🚴‍♂️ {item.courier}</span>
                          ) : (
                            <button
                              type="button"
                              onClick={(e) => openCourierModal(e, item.courierId, item.courier)}
                              className="text-left text-blue-600 font-bold underline decoration-blue-300 leading-snug break-words"
                            >
                              🚴‍♂️ {item.courier}
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-1 flex-wrap flex-shrink-0">
                          {item.instructions.map((inst, idx) => (
                            <span
                              key={idx}
                              className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                                inst === "Cash"
                                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                  : inst === "Card"
                                  ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                  : "bg-gray-50 text-gray-700 border-gray-200"
                              }`}
                            >
                              {inst}
                            </span>
                          ))}
                          {item.isPreorder && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-sky-50 text-sky-700 border border-sky-200">
                              🕒 Preorder
                            </span>
                          )}
                          {item.isSplit && (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-purple-50 text-purple-700 border border-purple-200">
                              Split
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {selectedWithRiderList.length > 0 && (
              <div className="fixed bottom-0 inset-x-0 z-40 md:hidden bg-slate-900/95 backdrop-blur border-t border-slate-700 px-4 py-3 flex items-center justify-between gap-2 shadow-2xl">
                <button
                  type="button"
                  disabled={copyingFollowupState === "loading:selected"}
                  onClick={() => handleCopyBulkFollowup("selected", selectedWithRiderList)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-emerald-600 active:bg-emerald-700 text-white font-bold text-xs shadow-sm flex items-center justify-center gap-2"
                >
                  {copyingFollowupState === "loading:selected"
                    ? "⏳ جاري سحب أرقام الموبايل..."
                    : copyingFollowupState?.startsWith("done:selected:")
                    ? `✓ تم نسخ (${selectedWithRiderList.length}) أوردر`
                    : `📋 نسخ المحدد (${selectedWithRiderList.length})`}
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedOrderUids(new Set())}
                  className="py-2.5 px-3.5 rounded-xl bg-slate-800 text-slate-200 font-bold text-xs border border-slate-600"
                >
                  ✕ إلغاء
                </button>
              </div>
            )}

            <div className={`${mobileViewMode === "cards" ? "hidden md:block" : "block"} w-full overflow-x-auto bg-white border border-gray-200 rounded-lg shadow-sm`}>
              <table className="w-full text-left text-sm whitespace-nowrap">
                <thead>
                  <tr className="border-b border-gray-200 text-gray-500 font-semibold tracking-wide text-xs bg-gray-50/70">
                    <th className="py-3 pl-3 pr-1 w-8 text-center">
                      <input
                        type="checkbox"
                        checked={allPageSelected}
                        disabled={pageSelectableItems.length === 0}
                        onChange={() => {
                          setSelectedOrderUids((prev) => {
                            const next = new Set(prev);
                            if (allPageSelected) {
                              pageSelectableItems.forEach((d) => next.delete(d.uid));
                            } else {
                              pageSelectableItems.forEach((d) => next.add(d.uid));
                            }
                            return next;
                          });
                        }}
                        className="w-4 h-4 rounded text-blue-600 cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-4 w-1/4">ORDER</th>
                    <th className="py-3 px-3">DEADLINE</th>
                    <th className="py-3 px-3 w-1/4">COURIER</th>
                    <th className="py-3 px-3">STATUS</th>
                    <th className="py-3 px-3">ZONE / DISTANCE</th>
                    <th className="py-3 px-4">DELIVERY INSTRUCTION</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {paginatedDeliveries.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="py-12 text-center text-gray-500">
                        {connectionStatus === "connecting" || connectionStatus === "waiting" ? (
                          <span className="text-blue-600 font-semibold">
                            جاري سحب أوردرات الزونات المختارة من Hurrier...
                          </span>
                        ) : (
                          <div className="space-y-2.5">
                            <div>
                              لا توجد أوردرات في قسم <span className="font-semibold">{activeTab}</span> للزونات والفلاتر المختارة حالياً.
                            </div>
                            {false && searchQuery.trim() && (
                              <button
                                type="button"
                                onClick={() => handleJumpToCompletedOrderSearch(searchQuery)}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold shadow-sm transition-colors"
                              >
                                ⚡ بحث سريع عن "{searchQuery.trim()}" في Completed Orders
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  ) : (
                    paginatedDeliveries.map((item) => {
                      const isNegative = item.deadline.includes("-") || item.deadline === "Late";
                      const posMinsMatch = !isNegative ? /^(\d+)min$/.exec(item.deadline) : null;
                      const posMins = posMinsMatch ? Number(posMinsMatch[1]) : 0;
                      const deadlineColor = isNegative
                        ? "bg-[#e53935] text-white"
                        : posMins > 5 && posMins <= 20
                        ? "bg-[#f59e0b] text-white"
                        : "bg-gray-100 text-gray-800";

                      const prioritizedZones = [...(item.zonesList || [])].sort((a, b) => {
                        const aMatch = selectedZoneNames.some((s) => normalizeText(a).toLowerCase().includes(s));
                        const bMatch = selectedZoneNames.some((s) => normalizeText(b).toLowerCase().includes(s));
                        if (aMatch === bMatch) return 0;
                        return aMatch ? -1 : 1;
                      });
                      const shownZones = prioritizedZones.slice(0, 2);
                      const extraZonesCount = Math.max(0, prioritizedZones.length - shownZones.length);
                      const canCopyFollowup = hasValidAssignedRider(item);
                      const isRowSelected = selectedOrderUids.has(item.uid);

                      return (
                        <tr
                          key={item.uid}
                          onMouseEnter={() => handleOrderRowHover(item)}
                          onMouseLeave={handleOrderRowLeave}
                          onClick={() => setSelectedOrder(item)}
                          className={`transition-colors cursor-pointer ${
                            isRowSelected ? "bg-blue-50/70" : "hover:bg-blue-50/30"
                          }`}
                        >
                          <td
                            className="py-3.5 pl-3 pr-1 align-top text-center"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="checkbox"
                              checked={isRowSelected}
                              disabled={!canCopyFollowup}
                              onChange={(e) => toggleOrderSelection(e, item)}
                              className={`w-4 h-4 rounded text-blue-600 mt-1 ${
                                canCopyFollowup ? "cursor-pointer" : "opacity-30 cursor-not-allowed"
                              }`}
                            />
                          </td>

                          <td className="py-3.5 px-4 align-top">
                            <div className="flex flex-col gap-0.5">
                              <div className="flex items-center gap-1.5">
                                <span className="text-blue-600 hover:underline font-semibold text-[15px]">
                                  {item.id}
                                </span>
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    copyToClipboard(item.id, item.id);
                                  }}
                                  className="text-gray-400 hover:text-gray-700 px-1 py-0.5 rounded text-xs"
                                >
                                  {copiedText === item.id ? "✓" : "⧉"}
                                </button>
                              </div>
                              <span
                                className="text-xs text-gray-500 truncate max-w-[260px]"
                                title={`VO #${item.vo} - ${item.vendor}`}
                              >
                                VO #{item.vo} - {item.vendor}
                              </span>
                            </div>
                          </td>

                          <td className="py-3.5 px-3 align-top">
                            <span className={`inline-flex px-2.5 py-1 rounded-md text-xs font-bold ${deadlineColor}`}>
                              {item.deadline}
                            </span>
                          </td>

                          <td className="py-3.5 px-3 align-top text-[14px] max-w-[240px] whitespace-normal">
                            {item.courier === "-" ||
                            item.courier === "Assigning..." ||
                            item.courier === "Pending Acceptance" ? (
                              <span className="text-gray-500">{item.courier}</span>
                            ) : (
                              <button
                                type="button"
                                onMouseEnter={() => handleCourierHover(item.courierId, item.courier)}
                                onClick={(e) => openCourierModal(e, item.courierId, item.courier)}
                                className="text-left text-blue-600 hover:text-blue-800 hover:underline font-medium leading-snug block"
                              >
                                {item.courier}
                              </button>
                            )}
                          </td>

                          <td className="py-3.5 px-3 align-top">
                            <div className="font-semibold text-gray-900 text-[14px]">{item.status}</div>
                            {item.time_in !== "-" && (
                              <div className="text-xs text-gray-500 mt-0.5">In: {item.time_in}</div>
                            )}
                            {item.time_at !== "-" && <div className="text-xs text-gray-500">At: {item.time_at}</div>}
                          </td>

                          <td className="py-3.5 px-3 align-top max-w-[230px]" title={item.zone}>
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-xs font-semibold text-blue-700">
                                {shownZones.join(", ") || item.zone}
                              </span>
                              {extraZonesCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded bg-gray-100 border border-gray-200 text-[11px] font-semibold text-gray-600 flex-shrink-0">
                                  +{extraZonesCount}
                                </span>
                              )}
                            </div>
                            <div className="text-xs text-gray-400 mt-0.5">
                              {item.distance} • {item.orderValue}
                            </div>
                          </td>

                          <td className="py-3.5 px-4 align-top">
                            <div className="flex gap-1.5 flex-wrap">
                              {item.instructions.map((inst, idx) => (
                                <span
                                  key={idx}
                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border ${
                                    inst === "Cash"
                                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                      : inst === "Card"
                                      ? "bg-indigo-50 text-indigo-700 border-indigo-200"
                                      : "bg-white text-gray-700 border-gray-300"
                                  }`}
                                >
                                  {inst}
                                </span>
                              ))}
                              {item.isPreorder && (
                                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-sky-50 text-sky-700 border border-sky-200">
                                  🕒 Preorder
                                </span>
                              )}
                              {item.isSplit && (
                                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                                  Split
                                </span>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="pt-3 pb-6 flex flex-wrap items-center justify-between gap-3">
                <div className="text-xs text-gray-500">
                  Showing <strong>{(currentPage - 1) * PAGE_SIZE + (paginatedDeliveries.length > 0 ? 1 : 0)}</strong>–
                  <strong>{(currentPage - 1) * PAGE_SIZE + paginatedDeliveries.length}</strong> of{" "}
                  <strong>{totalItemsForPagination}</strong>
                </div>

                <div className="flex items-center gap-1 select-none">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => handlePageChange(currentPage - 1)}
                    className={`w-9 h-9 flex items-center justify-center rounded text-base font-bold transition-colors ${
                      currentPage <= 1 ? "text-gray-300 cursor-not-allowed" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    ‹
                  </button>

                  {visiblePageNumbers.map((p, idx) =>
                    p === "..." ? (
                      <span key={`dots-${idx}`} className="px-2 text-gray-400 text-sm">
                        ...
                      </span>
                    ) : (
                      <button
                        key={p}
                        type="button"
                        onClick={() => handlePageChange(p)}
                        className={`min-w-[36px] h-9 px-2.5 flex items-center justify-center text-sm transition-colors ${
                          Number(currentPage) === Number(p)
                            ? "border-b-2 border-blue-600 text-blue-600 font-bold"
                            : "text-gray-700 hover:bg-gray-100 rounded font-medium"
                        }`}
                      >
                        {p}
                      </button>
                    )
                  )}

                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => handlePageChange(currentPage + 1)}
                    className={`w-9 h-9 flex items-center justify-center rounded text-base font-bold transition-colors ${
                      currentPage >= totalPages ? "text-gray-300 cursor-not-allowed" : "text-gray-600 hover:bg-gray-100"
                    }`}
                  >
                    ›
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    const num = Number(jumpPageInput);
                    if (num >= 1 && num <= totalPages) {
                      handlePageChange(num);
                      setJumpPageInput("");
                    }
                  }}
                  className="flex items-center gap-1.5 text-xs"
                >
                  <span className="text-gray-500">Go to:</span>
                  <input
                    type="number"
                    min={1}
                    max={totalPages}
                    value={jumpPageInput}
                    onChange={(e) => setJumpPageInput(e.target.value)}
                    placeholder={`1-${totalPages}`}
                    className="w-16 px-2 py-1 border border-gray-300 rounded text-xs focus:outline-none focus:border-blue-500"
                  />
                  <button
                    type="submit"
                    className="px-2.5 py-1 rounded border border-gray-300 bg-white hover:bg-gray-50 font-semibold text-gray-700"
                  >
                    Go
                  </button>
                </form>
              </div>
            )}
          </div>
        );
      };

      const combinedRiderSearchResults = useMemo(() => {
        if (!riderSearchReq || !riderSearchReq.query) return [];
        const rawQ = String(riderSearchReq.query).trim();
        const qLower = rawQ.toLowerCase();
        const qPhone = normalizePhoneDigits(rawQ);
        const cleanDigits = rawQ.replace(/^#/, "");

        const mergedMap = new Map();
        const mapRawStatusLabel = (rawSt) => {
          const s = String(rawSt || "").toLowerCase();
          if (s === "break" || s.includes("temp")) return "Temporary not working";
          if (s === "ending") return "Ending";
          if (s === "ready" || s === "starting") return "Starting";
          if (s === "late") return "Late";
          if (s === "not_working" || s === "offline") return "Not working";
          if (s === "working") return "Working";
          return rawSt || "Working";
        };

        const addRider = (rObj) => {
          if (!rObj) return;
          const key = String(rObj.courierId || rObj.userId || rObj.name || "").toLowerCase();
          if (!key) return;
          if (!mergedMap.has(key)) {
            mergedMap.set(key, rObj);
          }
        };

        (Array.isArray(riderSearchResults) ? riderSearchResults : []).forEach(addRider);

        activeCouriersList.forEach((c) => {
          const cid = String(c.id || c.courier_id || "");
          const uid = String(c.user_id || "");
          const name = normalizeText(c.name || c.courier_name || "");
          const cPhone = normalizePhoneDigits(c.phone_number || "");

          const phoneMatch =
            (qPhone.core10 && cPhone.core10 === qPhone.core10) ||
            (qPhone.rawDigits.length >= 7 && cPhone.rawDigits.includes(qPhone.rawDigits));
          const idMatch =
            (uid && (uid === cleanDigits || (cleanDigits.length >= 5 && uid.includes(cleanDigits)))) ||
            (cid && cid === cleanDigits);
          const nameMatch = name && !/^\d+$/.test(cleanDigits) && name.toLowerCase().includes(qLower);

          if (phoneMatch || idMatch || nameMatch) {
            addRider({
              courierId: cid,
              userId: uid || cid,
              name: name || `Courier #${cid}`,
              phone: c.phone_number || "",
              status: mapRawStatusLabel(c.status),
              statusUntil: c.status_until || "",
              statusReason: c.status_reason || ""
            });
          }
        });

        Object.entries(knownCouriersMeta || {}).forEach(([cid, meta]) => {
          if (!meta) return;
          const mPhone = normalizePhoneDigits(meta.phone || "");
          const phoneMatch =
            (qPhone.core10 && mPhone.core10 === qPhone.core10) ||
            (qPhone.rawDigits.length >= 7 && mPhone.rawDigits.includes(qPhone.rawDigits));
          const idMatch =
            String(cid) === cleanDigits || (meta.userId && String(meta.userId) === cleanDigits);
          const nameMatch = meta.name && !/^\d+$/.test(cleanDigits) && meta.name.toLowerCase().includes(qLower);

          if (phoneMatch || idMatch || nameMatch) {
            addRider({
              courierId: String(cid),
              userId: String(meta.userId || ""),
              name: meta.name || `Courier #${cid}`,
              phone: meta.phone || "",
              status: mapRawStatusLabel(meta.rawStatus || meta.status),
              statusUntil: meta.statusUntil || "",
              statusReason: meta.statusReason || ""
            });
          }
        });

        return Array.from(mergedMap.values());
      }, [riderSearchReq, riderSearchResults, activeCouriersList, knownCouriersMeta]);

      // --- 0) GOOGLE SIGN-IN & GMAIL WHITELIST GATE ---
      if (authState !== "authorized") {
        return (
          <div className="min-h-screen w-full bg-slate-50 flex flex-col items-center justify-center p-4 text-gray-800">
            <div className="w-full max-w-md bg-white rounded-2xl shadow-xl border border-gray-200 overflow-hidden">
              <div className="px-6 py-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <span className="text-2xl">🚴‍♂️</span>
                  <div>
                    <h1 className="text-lg font-bold tracking-tight">Hurrier Live Operations</h1>
                    <p className="text-xs text-slate-300">v{APP_VERSION} • Secured Google Access</p>
                  </div>
                </div>
                <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-200 border border-emerald-400/30">
                  Protected
                </span>
              </div>

              <div className="p-6 space-y-5">
                {authState === "needs_api_key" && (
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      const clean = apiKeyDraft.trim();
                      if (!clean) return;
                      try {
                        window.localStorage.setItem("hurrier_firebase_web_api_key", clean);
                      } catch {}
                      setFirebaseApiKey(clean);
                    }}
                    className="space-y-3"
                  >
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 leading-relaxed">
                      <strong>إعداد لمرة واحدة:</strong> أدخل <strong>Firebase Web API Key</strong> الخاص بمشروع{" "}
                      <code className="bg-white px-1 rounded">hurrier-live</code>.
                    </div>
                    <input
                      type="text"
                      value={apiKeyDraft}
                      onChange={(e) => setApiKeyDraft(e.target.value)}
                      placeholder="AIzaSy..."
                      className="w-full px-3.5 py-2.5 border border-gray-300 rounded-xl text-sm font-mono focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-bold text-sm"
                    >
                      حفظ وتفعيل تسجيل الدخول ←
                    </button>
                  </form>
                )}

                {authState === "checking" && (
                  <div className="py-8 text-center space-y-2">
                    <div className="text-blue-600 font-bold text-sm animate-pulse">
                      ⏳ جاري التحقق من صلاحية الحساب...
                    </div>
                  </div>
                )}

                {authState === "signed_out" && (
                  <div className="space-y-4 text-center">
                    <div className="space-y-1">
                      <h2 className="text-base font-bold text-gray-900">تسجيل الدخول للمتابعة</h2>
                      <p className="text-xs text-gray-500">
                        الدخول مقتصر على حسابات Gmail المصرح لها فقط
                      </p>
                    </div>

                    <button
                      type="button"
                      disabled={isSigningIn}
                      onClick={handleGoogleSignIn}
                      className={`w-full py-3 px-4 rounded-xl border border-gray-300 font-bold text-sm shadow-sm flex items-center justify-center gap-3 transition-all ${
                        isSigningIn
                          ? "bg-gray-100 text-gray-500 cursor-wait"
                          : "bg-white hover:bg-gray-50 text-gray-800"
                      }`}
                    >
                      <svg className="w-5 h-5" viewBox="0 0 24 24">
                        <path
                          fill="#EA4335"
                          d="M12 5c1.6 0 3 .6 4.1 1.6l3.1-3.1C17.3 1.7 14.8 1 12 1 7.4 1 3.5 3.6 1.6 7.4l3.7 2.8C6.2 7.2 8.9 5 12 5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M23.5 12.3c0-.8-.1-1.7-.2-2.5H12v4.8h6.5c-.3 1.5-1.1 2.8-2.4 3.6l3.7 2.9c2.2-2 3.7-5 3.7-8.8z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.3 14.8c-.2-.7-.4-1.5-.4-2.3s.2-1.6.4-2.3L1.6 7.4C.6 9.4 0 11.6 0 14s.6 4.6 1.6 6.6l3.7-2.8z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 24c3.2 0 6-1.1 8-3l-3.7-2.9c-1.1.7-2.5 1.2-4.3 1.2-3.1 0-5.8-2.1-6.7-5l-3.7 2.8C3.5 21.4 7.4 24 12 24z"
                        />
                      </svg>
                      <span>{isSigningIn ? "⏳ جاري فتح نافذة Google..." : "Sign in with Google"}</span>
                    </button>

                    {authErrorMsg && (
                      <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                        {authErrorMsg}
                      </div>
                    )}
                  </div>
                )}

                {authState === "unauthorized" && (
                  <div className="space-y-4 text-center">
                    <div className="p-4 rounded-xl bg-red-50 border border-red-200 space-y-1.5">
                      <div className="text-red-700 font-bold text-sm">⛔ هذا الإيميل غير مصرح له بالدخول</div>
                      <div className="text-xs font-mono text-gray-700">{currentUser?.email}</div>
                      <p className="text-xs text-gray-600 pt-1">
                        تواصل مع الأدمن لإضافة إيميلك في قائمة المسموح لهم ثم أعد المحاولة.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="w-full py-2.5 rounded-xl bg-gray-900 hover:bg-gray-800 text-white font-bold text-xs"
                    >
                      تبديل حساب Google (Switch Account)
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        );
      }

      // --- 1) MANDATORY ZONE SELECTION GATE SCREEN ---
      if (!isZoneSetupConfirmed) {
        return (
          <div className="min-h-screen w-full bg-slate-50 flex flex-col items-center justify-start md:justify-center p-2.5 sm:p-6 text-gray-800">
            <div className="w-full max-w-4xl bg-white rounded-2xl shadow-xl border border-gray-200 flex flex-col md:overflow-hidden md:max-h-[92vh]">
              <div
                dir="rtl"
                className="px-4 py-3.5 sm:px-6 sm:py-5 bg-gradient-to-r from-slate-900 to-slate-800 text-white flex flex-wrap items-center justify-between gap-2.5 rounded-t-2xl"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span className="text-xl sm:text-2xl flex-shrink-0">🚴‍♂️</span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <h1 className="text-sm sm:text-xl font-bold tracking-tight leading-snug">
                        تحديد الزونات قبل بدء المتابعة
                      </h1>
                      <span className="text-[10px] sm:text-[11px] font-bold px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-200 border border-emerald-300/40">
                        ★ v{feederScriptVersion || APP_VERSION} • {userRole === "admin" ? "Admin" : "Employee"}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs text-slate-300 mt-0.5 truncate">
                      مسجل الدخول بـ: <strong className="text-white">{currentUser?.email}</strong>
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  {userRole === "admin" && (
                    <button
                      type="button"
                      onClick={() => setIsAdminModalOpen(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold text-xs transition-colors"
                    >
                      🛡️ إدارة الإيميلات
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleGoogleSignOut}
                    className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-semibold text-xs transition-colors"
                  >
                    خروج
                  </button>
                </div>
              </div>

              <div
                dir="rtl"
                className="px-4 py-2.5 sm:px-6 sm:py-3.5 bg-blue-50/50 border-b border-blue-100 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex items-center gap-1.5 text-xs font-bold text-blue-900">
                  <span>👤 اسم الموظف / الكابتن (اختياري):</span>
                </div>
                <input
                  type="text"
                  dir="auto"
                  value={employeeName}
                  onChange={(e) => setEmployeeName(e.target.value)}
                  placeholder="مثال: Ahmed - Desk 3"
                  className="w-full sm:flex-1 sm:max-w-sm px-3 py-1.5 border border-blue-200 bg-white rounded-lg text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                />
              </div>

              <div
                dir="rtl"
                className="px-4 py-2.5 sm:px-6 sm:py-3.5 bg-gray-50 border-b border-gray-200 space-y-1.5"
              >
                <div className="text-[11px] sm:text-xs font-bold text-gray-600">
                  اختيار سريع لمناطق القاهرة:
                </div>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:flex-wrap md:overflow-visible md:pb-0">
                  {ZONE_QUICK_PRESETS.map((preset) => {
                    const allIn = preset.ids.every((id) => selectedZoneIds.includes(id));
                    return (
                      <button
                        key={preset.label}
                        type="button"
                        onClick={() => {
                          setSelectedZoneIds((prev) => {
                            if (allIn) {
                              return prev.filter((id) => !preset.ids.includes(id));
                            }
                            return Array.from(new Set([...prev, ...preset.ids]));
                          });
                        }}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors whitespace-nowrap flex-shrink-0 ${
                          allIn
                            ? "bg-blue-600 text-white border-blue-600"
                            : "bg-white text-gray-700 border-gray-300 hover:bg-blue-50 hover:border-blue-300"
                        }`}
                      >
                        {allIn ? "✓ " : "+ "}
                        {preset.label} ({preset.ids.length})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div
                dir="rtl"
                className="px-4 py-2.5 sm:px-6 sm:py-3 border-b border-gray-200 flex flex-wrap items-center justify-between gap-2 bg-white"
              >
                <div className="relative w-full sm:flex-1 sm:min-w-[240px]">
                  <input
                    type="text"
                    dir="auto"
                    value={zoneSearchQuery}
                    onChange={(e) => setZoneSearchQuery(e.target.value)}
                    placeholder="ابحث باسم الزون أو ID (مثال: Haram, Manial, 10018)..."
                    className="w-full pr-3.5 pl-8 py-2 border border-gray-300 rounded-lg text-xs sm:text-sm focus:outline-none focus:border-blue-500"
                  />
                  {zoneSearchQuery && (
                    <button
                      type="button"
                      onClick={() => setZoneSearchQuery("")}
                      className="absolute left-2.5 top-2 text-xs text-gray-400 hover:text-gray-700"
                    >
                      ✕
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs w-full sm:w-auto justify-between sm:justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      const visibleIds = filteredZonesForModal.map((z) => Number(z.id));
                      setSelectedZoneIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
                    }}
                    className="px-3 py-1.5 rounded-lg border border-blue-200 bg-blue-50 text-blue-700 font-semibold hover:bg-blue-100"
                  >
                    تحديد الكل ({filteredZonesForModal.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedZoneIds([])}
                    className="px-3 py-1.5 rounded-lg border border-gray-300 bg-white text-gray-700 font-semibold hover:bg-gray-100"
                  >
                    مسح الكل
                  </button>
                </div>
              </div>

              <div className="min-h-[260px] max-h-[45vh] md:max-h-none md:flex-1 overflow-y-auto p-3.5 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-2.5 bg-slate-50/50">
                {filteredZonesForModal.map((z) => {
                  const checked = selectedZoneIds.includes(Number(z.id));
                  return (
                    <label
                      key={z.id}
                      className={`flex items-center justify-between px-3.5 py-2.5 rounded-xl border cursor-pointer transition-all ${
                        checked
                          ? "bg-blue-50 border-blue-500 text-blue-800 font-semibold shadow-sm"
                          : "bg-white border-gray-200 text-gray-800 hover:border-blue-300 hover:bg-gray-50"
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => {
                            setSelectedZoneIds((prev) =>
                              prev.includes(Number(z.id))
                                ? prev.filter((id) => id !== Number(z.id))
                                : [...prev, Number(z.id)]
                            );
                          }}
                          className="w-4 h-4 rounded text-blue-600 flex-shrink-0"
                        />
                        <span className="text-xs sm:text-sm truncate" title={z.name}>
                          {z.name}
                        </span>
                      </div>
                      <span className="text-[11px] font-mono text-gray-400 ml-2 flex-shrink-0">{z.id}</span>
                    </label>
                  );
                })}
              </div>

              <div
                dir="rtl"
                className="sticky bottom-0 z-20 px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-gray-200 flex flex-wrap items-center justify-between gap-2.5 rounded-b-2xl shadow-[0_-4px_12px_rgba(0,0,0,0.06)]"
              >
                <div className="text-xs text-gray-600">
                  الزونات المختارة:{" "}
                  <strong className="text-blue-700 text-sm">{selectedZoneIds.length}</strong> زون
                </div>
                <button
                  type="button"
                  disabled={selectedZoneIds.length === 0}
                  onClick={handleConfirmZoneSelection}
                  className={`flex-1 sm:flex-initial px-5 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all shadow-sm ${
                    selectedZoneIds.length === 0
                      ? "bg-gray-200 text-gray-400 cursor-not-allowed"
                      : "bg-blue-600 hover:bg-blue-700 text-white"
                  }`}
                >
                  بدء المتابعة لهذه الزونات ←
                </button>
              </div>
            </div>

            {isAdminModalOpen && userRole === "admin" && (
              <div
                className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4"
                onClick={() => setIsAdminModalOpen(false)}
              >
                <div
                  className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-gray-200 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                    <div>
                      <h3 className="text-base font-bold">🛡️ إدارة إيميلات الدخول والصلاحيات</h3>
                      <p className="text-xs text-slate-300">أضف إيميلات Gmail وحدد إذا كان الحساب Admin أو موظف</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setIsAdminModalOpen(false)}
                      className="text-slate-300 hover:text-white text-lg font-bold"
                    >
                      ✕
                    </button>
                  </div>
                  <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                    <form onSubmit={handleAddOrUpdateAllowedEmail} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                      <input
                        type="email"
                        required
                        value={newAllowedEmail}
                        onChange={(e) => setNewAllowedEmail(e.target.value)}
                        placeholder="example@gmail.com"
                        className="sm:col-span-5 px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                      />
                      <input
                        type="text"
                        value={newAllowedLabel}
                        onChange={(e) => setNewAllowedLabel(e.target.value)}
                        placeholder="الاسم (اختياري)"
                        className="sm:col-span-3 px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                      />
                      <select
                        value={newAllowedRole}
                        onChange={(e) => setNewAllowedRole(e.target.value)}
                        className="sm:col-span-2 px-2 py-2 border border-gray-300 rounded-lg text-xs font-semibold bg-white"
                      >
                        <option value="employee">موظف</option>
                        <option value="admin">Admin</option>
                      </select>
                      <button
                        type="submit"
                        disabled={adminSaving}
                        className="sm:col-span-2 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                      >
                        {adminSaving ? "..." : "+ إضافة"}
                      </button>
                    </form>

                    <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                      {allowedEmailsList.map((item) => (
                        <div key={item.key} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs bg-white">
                          <div className="min-w-0">
                            <div className="font-mono font-bold text-gray-900 truncate">{item.email}</div>
                            {item.label && <div className="text-gray-500">{item.label}</div>}
                          </div>
                          <div className="flex items-center gap-2 flex-shrink-0">
                            <button
                              type="button"
                              disabled={item.email === currentUser?.email}
                              onClick={() => handleToggleEmailRole(item)}
                              className={`px-2.5 py-1 rounded-full font-bold border ${
                                item.role === "admin"
                                  ? "bg-amber-50 text-amber-800 border-amber-300"
                                  : "bg-gray-100 text-gray-700 border-gray-300"
                              }`}
                            >
                              {item.role === "admin" ? "🛡️ Admin" : "👤 موظف"}
                            </button>
                            {item.email !== currentUser?.email && (
                              <button
                                type="button"
                                onClick={() => handleDeleteAllowedEmail(item)}
                                className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-bold"
                              >
                                حذف
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }

      // --- 2) MAIN EMPLOYEE LIVE DASHBOARD ---
      return (
        <div className="flex h-screen w-full bg-white overflow-hidden text-gray-800">
          {isMobileMenuOpen && (
            <div
              className="fixed inset-0 bg-black/50 z-50 md:hidden flex"
              onClick={() => setIsMobileMenuOpen(false)}
            >
              <div
                className="w-[275px] max-w-[82vw] bg-white h-full shadow-2xl flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200 bg-slate-900 text-white">
                  <div className="flex items-center gap-2 font-bold text-base">
                    <span className="text-xl">🚴‍♂️</span>
                    <span>Hurrier Mobile</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(false)}
                    className="p-1.5 rounded-lg text-slate-300 hover:text-white text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="px-4 py-3 bg-slate-50 border-b border-gray-200 text-xs space-y-1.5">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-emerald-700">★ v{feederScriptVersion || APP_VERSION} ({userRole === "admin" ? "Admin" : "Secured"})</span>
                    <button
                      type="button"
                      onClick={handleGoogleSignOut}
                      className="px-2 py-0.5 rounded bg-red-50 text-red-600 font-bold border border-red-200"
                    >
                      خروج
                    </button>
                  </div>
                  <div className="text-gray-700 font-semibold truncate">
                    👤 {employeeName || currentUser?.email}
                  </div>
                </div>

                <nav className="flex-1 overflow-y-auto py-2 flex flex-col">
                  {SIDEBAR_ITEMS.map((item) => {
                    const isActive = activeTab === item.id;
                    const countVal = effectiveTabCounts[item.id];
                    return (
                      <button
                        key={`mob-nav-${item.id}`}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setActiveStatusFilter("All");
                          setCurrentPage(1);
                          setIsMobileMenuOpen(false);
                        }}
                        className={`flex items-center justify-between px-5 py-3 text-sm font-medium w-full text-left transition-colors ${
                          isActive
                            ? "border-l-4 border-blue-600 text-blue-600 bg-blue-50/70 font-bold"
                            : "border-l-4 border-transparent text-gray-700 active:bg-gray-100"
                        } ${item.className || ""}`}
                      >
                        <span>
                          {item.label} {countVal !== undefined && `(${countVal})`}
                        </span>
                      </button>
                    );
                  })}
                </nav>
              </div>
            </div>
          )}

          {/* Desktop Fixed Left Sidebar */}
          <aside className="hidden md:flex w-[240px] flex-shrink-0 border-r border-gray-200 flex-col h-full bg-white z-10">
            <div className="h-14 flex items-center justify-between px-4 border-b border-gray-200">
              <div className="flex items-center gap-2 font-bold text-lg tracking-tight text-gray-900">
                <span className="text-xl">🚴‍♂️</span>
                <span>Hurrier</span>
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                View Only
              </span>
            </div>

            <div className="px-4 py-2.5 bg-slate-50 border-b border-gray-200 text-[11px] space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-700">★ v{feederScriptVersion || APP_VERSION} ({userRole === "admin" ? "Admin" : "Secured"})</span>
                <button
                  type="button"
                  onClick={handleGoogleSignOut}
                  className="text-[10px] text-red-600 hover:underline font-semibold"
                >
                  خروج
                </button>
              </div>
              <div className="text-gray-700 font-semibold truncate" title={currentUser?.email}>
                👤 {employeeName || currentUser?.email}
              </div>
              <button
                type="button"
                onClick={() => {
                  setIsZoneAuditOpen(true);
                  loadZoneAuditRollup();
                }}
                className="text-[10px] text-slate-500 hover:text-slate-800 underline font-semibold"
              >
                تدقيق الزونات (تشخيص)
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto py-3 flex flex-col">
              {SIDEBAR_ITEMS.map((item) => {
                const isActive = activeTab === item.id;
                const countVal = effectiveTabCounts[item.id];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setActiveStatusFilter("All");
                      setCurrentPage(1);
                    }}
                    className={`flex items-center justify-between px-5 py-2.5 text-sm font-medium w-full text-left transition-colors ${
                      isActive
                        ? "border-l-4 border-blue-600 text-blue-600 bg-blue-50/50 font-semibold"
                        : "border-l-4 border-transparent text-gray-700 hover:bg-gray-50"
                    } ${item.className || ""}`}
                  >
                    <span>
                      {item.label} {countVal !== undefined && `(${countVal})`}
                    </span>
                  </button>
                );
              })}
            </nav>
          </aside>

          <div className="flex-1 flex flex-col min-w-0 bg-white">
            {/* Mobile Header */}
            <header className="flex flex-col md:hidden px-3.5 py-2.5 border-b border-gray-200 bg-white gap-2 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsMobileMenuOpen(true)}
                    className="p-2 rounded-lg border border-gray-300 bg-gray-50 text-gray-800 font-bold text-base leading-none"
                  >
                    ☰
                  </button>

                  <span
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-[11px] font-bold border ${
                      connectionStatus === "live" && !isBundleStale
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : connectionStatus === "live" && isBundleStale
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : connectionStatus === "error"
                        ? "bg-red-50 text-red-700 border-red-200"
                        : "bg-amber-50 text-amber-700 border-amber-200"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        connectionStatus === "live" && !isBundleStale
                          ? "bg-emerald-500 animate-pulse"
                          : connectionStatus === "live" && isBundleStale
                          ? "bg-amber-500"
                          : connectionStatus === "error"
                          ? "bg-red-500"
                          : "bg-amber-500"
                      }`}
                    />
                    {connectionStatus === "live"
                      ? isBundleStale
                        ? staleBadgeLabel
                        : "LIVE"
                      : "..."}
                  </span>

                  <button
                    type="button"
                    onClick={handleChangeZones}
                    className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-bold"
                  >
                    🔄 الزونات ({selectedZoneIds.length})
                  </button>
                </div>

                <div className="flex items-center gap-1.5">
                  {userRole === "admin" && (
                    <button
                      type="button"
                      onClick={() => setIsAdminModalOpen(true)}
                      className="p-1.5 rounded-lg bg-amber-50 text-amber-800 border border-amber-300 text-xs font-bold"
                    >
                      🛡️
                    </button>
                  )}
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="bg-gray-50 border border-gray-200 rounded-lg px-2 py-1 text-xs font-semibold text-gray-700 focus:outline-none"
                  >
                    <option value="All Cities">All</option>
                    <option value="Cairo">Cairo</option>
                    <option value="Alexandria">Alex</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1.5">
                <div className="relative flex-1">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchQuery.trim()) {
                        triggerLiveRiderSearch(searchQuery.trim());
                        if (filteredDeliveries.length === 0 && isExactOrderIdPattern(searchQuery.trim())) {
                          handleJumpToCompletedOrderSearch(searchQuery);
                        }
                      }
                    }}
                    placeholder="بحث: Order ID, Rider ID, رقم الهاتف..."
                    className="w-full pl-3 pr-8 py-2 border border-gray-300 rounded-xl text-xs bg-gray-50/60 focus:bg-white focus:outline-none focus:border-blue-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setRiderSearchReq(null);
                        setRiderSearchResults([]);
                        setIsRiderSearching(false);
                      }}
                      className="absolute right-2.5 top-2 text-gray-500 text-xs font-bold"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => triggerLiveRiderSearch(searchQuery.trim())}
                    className="px-2.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold flex-shrink-0"
                  >
                    🔍 رايدر
                  </button>
                )}
              </div>
            </header>

            {/* Desktop Header */}
            <header className="hidden md:flex min-h-[56px] py-2 flex-wrap items-center justify-between px-6 border-b border-gray-200 bg-white gap-3">
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold border ${
                    connectionStatus === "live" && !isBundleStale
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : connectionStatus === "live" && isBundleStale
                      ? "bg-amber-50 text-amber-700 border-amber-200"
                      : connectionStatus === "error"
                      ? "bg-red-50 text-red-700 border-red-200"
                      : "bg-amber-50 text-amber-700 border-amber-200"
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      connectionStatus === "live" && !isBundleStale
                        ? "bg-emerald-500 animate-pulse"
                        : connectionStatus === "live" && isBundleStale
                        ? "bg-amber-500"
                        : connectionStatus === "error"
                        ? "bg-red-500"
                        : "bg-amber-500"
                    }`}
                  />
                  {connectionStatus === "live"
                    ? isBundleStale
                      ? staleBadgeLabel
                      : "LIVE"
                    : connectionStatus === "error"
                    ? "Retry..."
                    : "Syncing..."}
                </span>

                {isBundleStale && (
                  <span
                    className={`inline-flex items-center px-2.5 py-1 rounded-full font-bold border ${
                      isFeederLikelyBusy
                        ? "bg-amber-50 text-amber-700 border-amber-200"
                        : "bg-red-50 text-red-700 border-red-200"
                    }`}
                  >
                    {isFeederLikelyBusy
                      ? `Feeder شغال بس بطيء (آخر دورة ${(lastCycleDurationMs / 1000).toFixed(1)} ثانية) — زحمة أوردرات/عدد زونات كبير`
                      : "Feeder Stopped — افتح تاب Hurrier وشيك على البادج"}
                  </span>
                )}

                <span className="text-gray-500">Last Sync: {lastSyncTime}</span>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setIsViewersPopoverOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 font-bold transition-colors"
                    title="عرض المستخدمين المتصلين بالداشبورد حالياً"
                  >
                    <span>👥 Online ({Math.max(1, activeViewersList.length)})</span>
                  </button>
                  {isViewersPopoverOpen && (
                    <div className="absolute left-0 mt-2 w-72 bg-white border border-gray-200 rounded-xl shadow-xl p-3 z-50 space-y-2 text-xs">
                      <div className="flex items-center justify-between pb-1.5 border-b border-gray-100">
                        <span className="font-bold text-gray-900">المتواجدون حالياً ({Math.max(1, activeViewersList.length)})</span>
                        <button
                          type="button"
                          onClick={() => setIsViewersPopoverOpen(false)}
                          className="text-gray-400 hover:text-gray-700 font-bold"
                        >
                          ✕
                        </button>
                      </div>
                      {(activeViewersList.length > 0
                        ? activeViewersList
                        : [{ sessionId, email: currentUser?.email || "", employeeName: employeeName || currentUser?.email || "You", zoneCount: selectedZoneIds.length, activeTab }]
                      ).map((v, i) => (
                        <div key={v.sessionId || i} className="p-2 rounded-lg bg-slate-50 border border-slate-200 space-y-0.5">
                          <div className="font-bold text-gray-900 truncate">👤 {v.employeeName}</div>
                          <div className="text-[11px] text-gray-500 truncate">{v.email}</div>
                          <div className="text-[11px] text-blue-700 font-semibold">
                            {v.zoneCount} زون • {v.activeTab}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={handleChangeZones}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold transition-colors"
                >
                  🔄 تغيير الزونات ({selectedZoneIds.length})
                </button>

                {userRole === "admin" && (
                  <button
                    type="button"
                    onClick={() => setIsAdminModalOpen(true)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-300 font-bold transition-colors"
                  >
                    🛡️ إدارة الإيميلات
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setCurrentPage(1);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && searchQuery.trim()) {
                        triggerLiveRiderSearch(searchQuery.trim());
                        if (filteredDeliveries.length === 0 && isExactOrderIdPattern(searchQuery.trim())) {
                          handleJumpToCompletedOrderSearch(searchQuery);
                        }
                      }
                    }}
                    placeholder="Order ID, Rider ID, Phone, VO, Courier..."
                    className="pl-3.5 pr-7 py-1.5 border border-gray-300 rounded-lg text-xs sm:text-sm w-60 sm:w-72 focus:outline-none focus:border-blue-500"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery("");
                        setRiderSearchReq(null);
                        setRiderSearchResults([]);
                        setIsRiderSearching(false);
                      }}
                      className="absolute right-2 text-gray-400 hover:text-gray-700 text-xs"
                    >
                      ✕
                    </button>
                  )}
                </div>

                {searchQuery.trim() && (
                  <button
                    type="button"
                    onClick={() => triggerLiveRiderSearch(searchQuery.trim())}
                    className="px-2.5 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition-colors"
                  >
                    🔍 بحث رايدر
                  </button>
                )}

                {false && searchQuery.trim() && activeTab !== "Completed" && (
                  <button
                    type="button"
                    onClick={() => handleJumpToCompletedOrderSearch(searchQuery)}
                    className="px-2.5 py-1.5 rounded-lg bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 text-xs font-bold transition-colors"
                  >
                    ⚡ بحث في Completed
                  </button>
                )}

                <div className="border-l border-gray-200 pl-3">
                  <select
                    value={selectedCity}
                    onChange={(e) => setSelectedCity(e.target.value)}
                    className="bg-transparent text-xs sm:text-sm font-semibold text-gray-700 cursor-pointer focus:outline-none pr-1 py-1"
                  >
                    <option value="All Cities">All Cities</option>
                    <option value="Cairo">Cairo</option>
                    <option value="Alexandria">Alexandria</option>
                  </select>
                </div>
              </div>
            </header>

            <main ref={mainContainerRef} className="flex-1 overflow-auto p-3.5 sm:p-6 md:p-8 pb-24 md:pb-8">
              <div className="max-w-[1440px] mx-auto">
                {(activeTab === "Dashboard" ||
                  activeTab === "Completed") && (
                  <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                    <div className="flex flex-wrap items-center gap-3">
                      <h1 className="text-xl sm:text-2xl font-bold text-gray-900 tracking-tight">
                        {activeTab === "Dashboard"
                          ? activeTab
                          : "Completed Orders"}
                      </h1>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleManualBundleRefresh()}
                      className="flex items-center gap-1.5 px-3 py-1 border border-gray-300 rounded-lg text-xs sm:text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                    >
                      ↻ Refresh
                    </button>
                  </div>
                )}

                {!riderSearchReq && activeTab !== "Active Couriers" && matchedZoneCouriers.length > 0 && (
                  <div className="mb-4 p-3.5 rounded-xl bg-emerald-50/60 border border-emerald-200 shadow-sm space-y-2.5">
                    <div className="text-xs font-bold text-emerald-900 flex items-center justify-between">
                      <span>🚴‍♂️ مناديب مطابقون في الزونات المحددة ({matchedZoneCouriers.length})</span>
                      <span className="text-[11px] font-normal text-emerald-700">شامل جميع الحالات (Working / Break / Ending / Starting / Late)</span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                      {matchedZoneCouriers.slice(0, 6).map((c) => {
                        const cid = String(c.id || c.courier_id || "");
                        const cName = normalizeText(c.name || c.courier_name || `Courier #${cid}`);
                        const rawSt = String(c.status || "").toLowerCase();
                        const stText =
                          rawSt === "break" || rawSt.includes("temp")
                            ? "Temporary not working"
                            : rawSt === "ready" || rawSt === "starting"
                            ? "Starting"
                            : humanizeSnakeCase(rawSt || "Working");
                        const stBadge =
                          stText === "Temporary not working"
                            ? "bg-amber-100 text-amber-900 border-amber-300"
                            : stText === "Late"
                            ? "bg-red-100 text-red-800 border-red-300"
                            : stText === "Ending" || stText === "Starting"
                            ? "bg-gray-100 text-gray-800 border-gray-300"
                            : "bg-emerald-100 text-emerald-800 border-emerald-300";

                        return (
                          <div
                            key={`mz-${cid}`}
                            onClick={(e) => openCourierModal(e, cid, cName)}
                            className="p-3 rounded-xl bg-white border border-gray-200 hover:border-blue-300 cursor-pointer flex items-center justify-between gap-2 text-xs shadow-sm"
                          >
                            <div className="min-w-0 space-y-1">
                              <div className="font-bold text-blue-600 hover:underline truncate">{cName}</div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-600 font-mono">
                                {c.user_id && <span>User ID: <strong className="text-gray-900">#{c.user_id}</strong></span>}
                                {c.phone_number && <span>📞 {c.phone_number}</span>}
                              </div>
                            </div>
                            <div className="flex flex-col items-end gap-1 flex-shrink-0">
                              <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${stBadge}`}>
                                {stText}
                              </span>
                              <span className="text-[11px] text-gray-500 font-semibold">
                                Orders: {c.active_orders_count ?? 0}
                              </span>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {riderSearchReq && (
                  <div className="mb-4 p-4 rounded-xl bg-gradient-to-r from-slate-50 to-blue-50/60 border border-blue-200 shadow-sm space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-800">
                        <span className="px-2 py-0.5 rounded bg-blue-600 text-white">🚴‍♂️ Live Rider Search</span>
                        <span>
                          نتائج البحث عن المندوب:{" "}
                          <code className="px-1.5 py-0.5 rounded bg-white border border-gray-200 text-blue-700">
                            {riderSearchReq.query}
                          </code>
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          setRiderSearchReq(null);
                          setRiderSearchResults([]);
                          setIsRiderSearching(false);
                        }}
                        className="text-xs text-gray-500 hover:text-gray-800 font-semibold px-2 py-0.5 rounded hover:bg-white"
                      >
                        ✕ إغلاق بطاقة الرايدر
                      </button>
                    </div>

                    {isRiderSearching && combinedRiderSearchResults.length === 0 ? (
                      <div className="py-3 text-xs font-semibold text-blue-700 animate-pulse">
                        ⏳ جاري البحث في قاعدة مناديب Hurrier (User ID / Courier ID / رقم الهاتف)...
                      </div>
                    ) : combinedRiderSearchResults.length === 0 ? (
                      <div className="py-2 text-xs text-gray-600 flex flex-wrap items-center justify-between gap-2">
                        <span>
                          لم يتم العثور على رايدر مطابق لـ <strong>"{riderSearchReq.query}"</strong> في Hurrier.
                        </span>
                        <button
                          type="button"
                          onClick={() => triggerLiveRiderSearch(riderSearchReq.query)}
                          className="px-2.5 py-1 rounded bg-white border border-gray-300 text-gray-700 font-semibold hover:bg-gray-50"
                        >
                          ↻ إعادة المحاولة
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {combinedRiderSearchResults.map((rider, idx) => {
                          const stLower = String(rider.status || "").toLowerCase();
                          const isTempNotWorking = stLower.includes("temp") || stLower.includes("break");
                          const isNotWorking =
                            !isTempNotWorking &&
                            (stLower.includes("not") || stLower.includes("offline") || stLower.includes("inactive"));
                          const statusBadgeClass =
                            isTempNotWorking
                              ? "bg-amber-50 text-amber-800 border-amber-300"
                              : stLower.includes("work") && !isNotWorking
                              ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                              : isNotWorking
                              ? "bg-red-50 text-red-700 border-red-200"
                              : stLower.includes("end")
                              ? "bg-orange-50 text-orange-700 border-orange-200"
                              : "bg-gray-100 text-gray-700 border-gray-300";

                          const riderActiveOrdersCount = deliveries.filter(
                            (d) =>
                              matchesZoneFilterWithSiblings(d) &&
                              (String(d.courierId || "") === String(rider.courierId) ||
                                normalizeText(d.courier).toLowerCase() === normalizeText(rider.name).toLowerCase())
                          ).length;

                          return (
                            <div
                              key={`${rider.courierId || rider.userId || idx}`}
                              className="p-3.5 rounded-xl bg-white border border-gray-200 shadow-sm flex flex-col justify-between gap-3 text-xs"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <button
                                    type="button"
                                    onClick={(e) => openCourierModal(e, rider.courierId || rider.userId, rider.name)}
                                    className="text-sm font-bold text-blue-600 hover:underline text-left break-words"
                                  >
                                    {rider.name}
                                  </button>
                                  <div className="flex flex-wrap items-center gap-2 mt-1 text-gray-600">
                                    {rider.userId && (
                                      <span className="inline-flex items-center gap-1 bg-slate-100 px-2 py-0.5 rounded font-mono">
                                        User ID: <strong className="text-gray-900">#{rider.userId}</strong>
                                        <button
                                          type="button"
                                          onClick={() => copyToClipboard(`rs-uid-${rider.userId}`, rider.userId)}
                                          className="text-blue-600 hover:text-blue-800 ml-0.5"
                                        >
                                          {copiedText === `rs-uid-${rider.userId}` ? "✓" : "⧉"}
                                        </button>
                                      </span>
                                    )}
                                  </div>
                                  {(rider.statusUntil || rider.statusReason) && (
                                    <div className="mt-1.5 text-[11px] text-amber-800 font-semibold space-y-0.5">
                                      {rider.statusUntil && <div>Until {formatCourierUntilTime(rider.statusUntil) || rider.statusUntil}</div>}
                                      {rider.statusReason && <div>Reason: {rider.statusReason}</div>}
                                    </div>
                                  )}
                                </div>

                                <span className={`px-2.5 py-0.5 rounded-full font-bold border flex-shrink-0 ${statusBadgeClass}`}>
                                  {rider.status || "Working"}
                                </span>
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-gray-100">
                                <div className="flex items-center gap-2">
                                  {rider.phone ? (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => copyToClipboard(`rs-ph-${rider.phone}`, rider.phone)}
                                        className="inline-flex items-center gap-1 font-mono font-bold text-gray-900 bg-gray-50 hover:bg-gray-100 px-2.5 py-1 rounded border border-gray-200"
                                      >
                                        <span>📞 {rider.phone}</span>
                                        <span className="text-blue-600">
                                          {copiedText === `rs-ph-${rider.phone}` ? "✓" : "⧉"}
                                        </span>
                                      </button>
                                      <a
                                        href={`tel:${rider.phone}`}
                                        className="px-2 py-1 rounded bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                                      >
                                        اتصال
                                      </a>
                                    </>
                                  ) : (
                                    <span className="text-gray-400">رقم الهاتف غير مسجل</span>
                                  )}
                                </div>

                                <div className="flex items-center gap-1.5">
                                  {riderActiveOrdersCount > 0 && (
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setSearchQuery(rider.name);
                                        setCurrentPage(1);
                                      }}
                                      className="px-2.5 py-1 rounded bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold"
                                    >
                                      أوردراته ({riderActiveOrdersCount})
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={(e) => openCourierModal(e, rider.courierId || rider.userId, rider.name)}
                                    className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 text-white font-bold"
                                  >
                                    👤 ملف الرايدر
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                {activeTab === "Dashboard"
                  ? renderDashboardView()
                  : activeTab === "Active Couriers"
                  ? renderActiveCouriersView()
                  : activeTab === "Completed"
                  ? renderCompletedOrdersView()
                  : renderDeliveriesTable()}
              </div>
            </main>
          </div>

          {/* Admin Email & Role Management Modal */}
          {isAdminModalOpen && userRole === "admin" && (
            <div
              className="fixed inset-0 bg-black/50 z-[70] flex items-center justify-center p-4"
              onClick={() => setIsAdminModalOpen(false)}
            >
              <div
                className="bg-white rounded-2xl w-full max-w-xl shadow-2xl border border-gray-200 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-4 bg-slate-900 text-white flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold">🛡️ إدارة إيميلات الدخول والصلاحيات</h3>
                    <p className="text-xs text-slate-300">
                      أضف أي حساب Gmail وحدد صلاحيته (موظف للعرض فقط، أو Admin لإدارة الإيميلات وتغذية الداشبورد)
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsAdminModalOpen(false)}
                    className="text-slate-300 hover:text-white text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-6 space-y-4 max-h-[75vh] overflow-y-auto">
                  <form onSubmit={handleAddOrUpdateAllowedEmail} className="grid grid-cols-1 sm:grid-cols-12 gap-2">
                    <input
                      type="email"
                      required
                      value={newAllowedEmail}
                      onChange={(e) => setNewAllowedEmail(e.target.value)}
                      placeholder="example@gmail.com"
                      className="sm:col-span-5 px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                    />
                    <input
                      type="text"
                      value={newAllowedLabel}
                      onChange={(e) => setNewAllowedLabel(e.target.value)}
                      placeholder="الاسم (اختياري)"
                      className="sm:col-span-3 px-3 py-2 border border-gray-300 rounded-lg text-xs focus:outline-none focus:border-blue-500"
                    />
                    <select
                      value={newAllowedRole}
                      onChange={(e) => setNewAllowedRole(e.target.value)}
                      className="sm:col-span-2 px-2 py-2 border border-gray-300 rounded-lg text-xs font-semibold bg-white"
                    >
                      <option value="employee">موظف</option>
                      <option value="admin">Admin</option>
                    </select>
                    <button
                      type="submit"
                      disabled={adminSaving}
                      className="sm:col-span-2 py-2 px-3 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs"
                    >
                      {adminSaving ? "..." : "+ إضافة"}
                    </button>
                  </form>

                  <div className="divide-y divide-gray-100 border border-gray-200 rounded-xl overflow-hidden">
                    {allowedEmailsList.map((item) => (
                      <div key={item.key} className="px-4 py-2.5 flex items-center justify-between gap-2 text-xs bg-white">
                        <div className="min-w-0">
                          <div className="font-mono font-bold text-gray-900 truncate">{item.email}</div>
                          {item.label && <div className="text-gray-500">{item.label}</div>}
                        </div>
                        <div className="flex items-center gap-2 flex-shrink-0">
                          <button
                            type="button"
                            disabled={item.email === currentUser?.email}
                            onClick={() => handleToggleEmailRole(item)}
                            className={`px-2.5 py-1 rounded-full font-bold border ${
                              item.role === "admin"
                                ? "bg-amber-50 text-amber-800 border-amber-300"
                                : "bg-gray-100 text-gray-700 border-gray-300"
                            }`}
                          >
                            {item.role === "admin" ? "🛡️ Admin" : "👤 موظف"}
                          </button>
                          {item.email !== currentUser?.email && (
                            <button
                              type="button"
                              onClick={() => handleDeleteAllowedEmail(item)}
                              className="px-2 py-1 rounded bg-red-50 hover:bg-red-100 text-red-700 font-bold"
                            >
                              حذف
                            </button>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Read-Only Full Order Details Modal */}
          {selectedOrderFullView && (
            <div
              className="fixed inset-0 bg-black/45 z-50 flex items-center justify-center p-2 sm:p-4"
              onClick={() => setSelectedOrder(null)}
            >
              <div
                className="bg-[#f5f6f8] rounded-xl w-full max-w-[1400px] max-h-[94vh] shadow-2xl border border-gray-200 flex flex-col overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-3.5 bg-white border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 shadow-sm">
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="text-2xl font-bold text-gray-900 tracking-tight">
                      {selectedOrderFullView.id}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyToClipboard("orderCode", selectedOrderFullView.id)}
                      className="text-xs px-2 py-1 rounded border border-gray-300 text-gray-600 hover:bg-gray-100 font-medium"
                    >
                      {copiedText === "orderCode" ? "✓ Copied" : "⧉ Copy ID"}
                    </button>
                    <span className="text-xs font-semibold text-blue-600">
                      {selectedOrderFullView.orderCode}
                    </span>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {selectedOrderFullView.orderBadges.map((b, idx) => (
                        <span
                          key={idx}
                          className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            b === "Cash"
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : b === "Proof of pickup"
                              ? "bg-purple-50 text-purple-700 border border-purple-200"
                              : "bg-amber-50 text-amber-800 border border-amber-200"
                          }`}
                        >
                          {b === "Cash" ? "💵 Cash Order" : b === "Proof of pickup" ? "📷 Proof of pickup" : b}
                        </span>
                      ))}
                    </div>

                    {!selectedOrderFullView.isLoadedFromApi && (
                      <span className="text-xs font-semibold text-blue-600 animate-pulse">
                        ⚡ جاري جلب كل الأحداث والتفاصيل من Hurrier...
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        requestOrderDetailsFromBridge(selectedOrder, {
                          keepPollingWhileOpen: true,
                          forceRefresh: true
                        })
                      }
                      className="px-2.5 py-1 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 text-xs font-semibold text-gray-700"
                      title="تحديث تفاصيل الأوردر"
                    >
                      ↻ تحديث
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(null)}
                      className="p-1.5 rounded-lg text-gray-500 hover:text-gray-800 hover:bg-gray-100 text-lg font-bold"
                    >
                      ✕
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Hurrier Dispatcher Notes Box */}
                  <div className="lg:col-span-12 bg-[#fef9e7] rounded-xl border border-[#f3e5ab] p-4 sm:p-5 shadow-sm">
                    <div className="flex items-center justify-between pb-3 border-b border-[#efe0a6]">
                      <div className="flex items-center gap-2">
                        <svg
                          className="w-4 h-4 text-[#d4a017] flex-shrink-0"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        >
                          <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                          <path d="M9 9h.01M15 9h.01" />
                        </svg>
                        <h3 className="text-sm font-bold text-gray-900">
                          Notes{" "}
                          {selectedOrderFullView.dispatcherNotes.length > 0 &&
                            `(${selectedOrderFullView.dispatcherNotes.length})`}
                        </h3>
                      </div>
                      {!selectedOrderFullView.hasDetailLoaded && (
                        <span className="text-xs font-semibold text-amber-800 animate-pulse">
                          ⏳ جاري فحص الملاحظات...
                        </span>
                      )}
                    </div>

                    {selectedOrderFullView.dispatcherNotes.length === 0 ? (
                      <div className="py-5 flex flex-col items-center justify-center">
                        <svg
                          className="w-24 h-16"
                          viewBox="0 0 120 80"
                          fill="none"
                          xmlns="http://www.w3.org/2000/svg"
                        >
                          <path
                            d="M22 30C22 25.5 26 23 30 25C32 21 38 21 40 25C43 24 46 26.5 45 30H22Z"
                            stroke="#60a5fa"
                            strokeWidth="1.5"
                            fill="#eff6ff"
                          />
                          <path
                            d="M82 22C82 18.5 85.5 16.5 88.5 18C90.5 14.5 95.5 14.5 97 18C99.5 17.5 102 19.5 101 22H82Z"
                            stroke="#60a5fa"
                            strokeWidth="1.5"
                            fill="#eff6ff"
                          />
                          <line x1="60" y1="54" x2="60" y2="76" stroke="#60a5fa" strokeWidth="2" />
                          <line x1="66" y1="54" x2="66" y2="76" stroke="#93c5fd" strokeWidth="1.5" />
                          <path
                            d="M46 42C46 34.82 51.82 29 59 29H77C83.63 29 89 34.37 89 41V54H46V42Z"
                            fill="#ffffff"
                            stroke="#3b82f6"
                            strokeWidth="1.8"
                          />
                          <path
                            d="M46 42C46 34.82 51.82 29 59 29C66.18 29 72 34.82 72 42V54H46V42Z"
                            fill="#1e293b"
                          />
                          <path
                            d="M78 38H83V46L80.5 44.5L78 46V38Z"
                            fill="#3b82f6"
                          />
                          <circle cx="56" cy="23" r="4" fill="#ffffff" stroke="#334155" strokeWidth="1.5" />
                          <path d="M52 23L49 24L52 25" stroke="#334155" strokeWidth="1.4" />
                          <circle cx="55" cy="22.5" r="0.8" fill="#1e293b" />
                        </svg>
                      </div>
                    ) : (
                      <div className="pt-3 space-y-2.5">
                        {selectedOrderFullView.dispatcherNotes.map((n) => (
                          <div
                            key={n.id}
                            className="p-3 rounded-lg bg-white/90 border border-[#ebd995] shadow-sm space-y-1.5"
                          >
                            <div
                              dir="auto"
                              className="text-sm font-semibold text-gray-900 whitespace-pre-wrap break-words"
                            >
                              {n.note}
                            </div>
                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-gray-500">
                              <div className="flex flex-wrap items-center gap-2">
                                {n.email && <span className="font-mono font-medium text-gray-700">{n.email}</span>}
                                {n.source && (
                                  <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold uppercase text-[10px]">
                                    {n.source}
                                  </span>
                                )}
                              </div>
                              {(n.createdAt || n.createdTimeSec) && (
                                <span className="font-mono text-gray-600">
                                  {n.createdAt} {n.createdTimeSec ? `• ${n.createdTimeSec}` : ""}
                                </span>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="lg:col-span-8 space-y-5">
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-4">
                      <div className="flex items-center justify-between">
                        <h3 className="text-base font-bold text-gray-900">Pick up and Drop off</h3>
                        <span className="text-xs font-mono text-gray-500">
                          {selectedOrderFullView.distance} • {selectedOrderFullView.orderValue}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/40 space-y-1.5">
                          <div className="text-xs font-bold text-gray-500 uppercase">Vendor Address</div>
                          <div className="text-sm font-bold text-blue-600">
                            {selectedOrderFullView.vendorName}
                          </div>
                          <div className="text-xs text-gray-500">
                            VO #{selectedOrderFullView.vendorOrderNo} • Code #{selectedOrderFullView.vendorCode}
                          </div>
                          <p className="text-xs text-gray-700 leading-relaxed pt-1">
                            {selectedOrderFullView.pickupAddress}
                          </p>
                        </div>

                        <div className="p-4 rounded-xl border border-gray-200 bg-gray-50/40 space-y-1.5">
                          <div className="text-xs font-bold text-gray-500 uppercase">Customer Address</div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                              <span className="text-sm font-bold text-gray-900">
                                {selectedOrderFullView.customerName}
                              </span>
                              {selectedOrderFullView.customerId && (
                                <span className="text-[11px] font-mono text-gray-500 bg-gray-100 px-1.5 py-0.5 rounded">
                                  #{selectedOrderFullView.customerId}
                                </span>
                              )}
                              {selectedOrderFullView.customerName &&
                                selectedOrderFullView.customerName !== "Customer" && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      copyToClipboard("custName", selectedOrderFullView.customerName)
                                    }
                                    className="text-xs px-1.5 py-0.5 rounded border border-gray-200 text-gray-500 hover:text-gray-800 hover:bg-gray-100"
                                    title="نسخ اسم العميل"
                                  >
                                    {copiedText === "custName" ? "✓" : "⧉"}
                                  </button>
                                )}
                            </div>
                            {selectedOrderFullView.customerPhone && (
                              <div className="flex items-center gap-1.5">
                                <a
                                  href={`tel:${selectedOrderFullView.customerPhone}`}
                                  className="text-xs font-mono font-bold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200"
                                >
                                  📞 {selectedOrderFullView.customerPhone}
                                </a>
                                <button
                                  type="button"
                                  onClick={() => copyToClipboard("custPhone", selectedOrderFullView.customerPhone)}
                                  className="text-xs px-1.5 py-0.5 rounded border border-gray-200 text-gray-600 hover:bg-gray-100"
                                  title="نسخ رقم العميل"
                                >
                                  {copiedText === "custPhone" ? "✓" : "⧉"}
                                </button>
                              </div>
                            )}
                          </div>
                          <p className="text-xs text-gray-700 leading-relaxed pt-1">
                            {selectedOrderFullView.dropoffAddress}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
                      <div className="px-5 pt-3 border-b border-gray-200 flex items-center gap-6">
                        <button
                          type="button"
                          onClick={() => setDetailModalTab("Deliveries")}
                          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${
                            detailModalTab === "Deliveries"
                              ? "border-blue-600 text-blue-600"
                              : "border-transparent text-gray-600 hover:text-gray-900"
                          }`}
                        >
                          Deliveries {selectedOrderFullView.structuredDeliveries.length}
                        </button>
                        <button
                          type="button"
                          onClick={() => setDetailModalTab("Order Items")}
                          className={`pb-3 text-sm font-bold border-b-2 transition-colors ${
                            detailModalTab === "Order Items"
                              ? "border-blue-600 text-blue-600"
                              : "border-transparent text-gray-600 hover:text-gray-900"
                          }`}
                        >
                          Order Items {selectedOrderFullView.items.length}
                        </button>
                      </div>

                      {detailModalTab === "Deliveries" ? (
                        <div className="p-4 sm:p-5 space-y-5">
                          {selectedOrderFullView.structuredDeliveries.map((del) => (
                            <div key={del.id} className="border border-gray-200 rounded-xl overflow-hidden">
                              <div className="px-4 py-3 bg-[#f1f5fb] border-b border-gray-200 grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                                <div>
                                  <div className="text-gray-500">Status</div>
                                  <div
                                    className={`font-bold text-sm mt-0.5 ${
                                      del.isCancelledDelivery ? "text-red-700" : "text-gray-900"
                                    }`}
                                  >
                                    {del.status}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-gray-500">Zones</div>
                                  <div className="font-semibold text-gray-800 truncate mt-0.5" title={del.zones}>
                                    {del.zones}
                                  </div>
                                </div>
                                <div>
                                  <div className="text-gray-500">Courier</div>
                                  {del.courier && del.courier !== "-" && del.courier !== "Assigning..." ? (
                                    <button
                                      type="button"
                                      onMouseEnter={() => handleCourierHover(del.courierId, del.courier)}
                                      onClick={(e) => openCourierModal(e, del.courierId, del.courier)}
                                      className="font-bold text-blue-600 hover:underline truncate max-w-full text-left mt-0.5 block"
                                    >
                                      {del.courier}
                                    </button>
                                  ) : (
                                    <div className="font-semibold text-gray-700 mt-0.5">{del.courier}</div>
                                  )}
                                </div>
                                <div>
                                  <div className="text-gray-500">Utilization</div>
                                  <div className="font-bold text-gray-900 mt-0.5">{del.utilization}</div>
                                </div>
                              </div>

                              <div className="overflow-x-auto">
                                <table className="w-full text-left text-xs">
                                  <thead>
                                    <tr className="border-b border-gray-200 text-gray-500 font-bold uppercase bg-gray-50/60">
                                      <th className="py-2.5 px-4">TIME</th>
                                      <th className="py-2.5 px-4">EVENT</th>
                                      <th className="py-2.5 px-4">COURIER</th>
                                      <th className="py-2.5 px-3 text-center">LOC</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-gray-100">
                                    {del.events.length === 0 ? (
                                      <tr>
                                        <td colSpan={4} className="py-6 text-center text-gray-500">
                                          {selectedOrderFullView.hasTransitionsLoaded
                                            ? "لا توجد حركات مسجلة لهذه التوصيلة."
                                            : "⏳ جاري تحميل سجل الحركات الكامل..."}
                                        </td>
                                      </tr>
                                    ) : (
                                      del.events.map((ev) => (
                                        <tr key={ev.key} className="hover:bg-gray-50/70">
                                          <td className="py-2.5 px-4 font-mono text-gray-700 whitespace-nowrap">
                                            {ev.timeSec}
                                          </td>
                                          <td className="py-2.5 px-4">
                                            <div
                                              className={`font-bold ${
                                                ev.isRemoved ? "text-red-600" : "text-blue-600"
                                              }`}
                                            >
                                              {ev.eventLabel}
                                            </div>
                                            {ev.subLabel && (
                                              <div className="text-[11px] text-gray-500 mt-0.5">{ev.subLabel}</div>
                                            )}
                                          </td>
                                          <td className="py-2.5 px-4">
                                            {ev.courierName && ev.courierName !== "-" ? (
                                              <button
                                                type="button"
                                                onMouseEnter={() => handleCourierHover(ev.courierId, ev.courierName)}
                                                onClick={(e) => openCourierModal(e, ev.courierId, ev.courierName)}
                                                className="text-blue-600 hover:underline font-medium text-left"
                                              >
                                                {ev.courierName}
                                              </button>
                                            ) : (
                                              <span className="text-gray-400">-</span>
                                            )}
                                          </td>
                                          <td className="py-2.5 px-3 text-center">
                                            {ev.locUrl ? (
                                              <a
                                                href={ev.locUrl}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="text-red-600 hover:underline font-bold"
                                                title="Open Location on Map"
                                              >
                                                📍
                                              </a>
                                            ) : (
                                              <span className="text-gray-300">-</span>
                                            )}
                                          </td>
                                        </tr>
                                      ))
                                    )}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="p-4 sm:p-5 overflow-x-auto">
                          <table className="w-full text-left text-xs">
                            <thead>
                              <tr className="border-b border-gray-200 text-gray-500 font-bold uppercase">
                                <th className="py-2.5 px-3">ITEM</th>
                                <th className="py-2.5 px-3 text-right">QUANTITY</th>
                                <th className="py-2.5 px-3 text-right">VOLUME (L)</th>
                                <th className="py-2.5 px-3 text-right">WEIGHT (KG)</th>
                                <th className="py-2.5 px-3 text-right">PRICE</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-100 text-[13px]">
                              {selectedOrderFullView.items.map((it) => (
                                <tr key={it.id}>
                                  <td className="py-3 px-3 text-gray-900 font-medium">
                                    <div>{it.name}</div>
                                    {it.subItems.length > 0 && (
                                      <div className="text-xs text-gray-500 mt-0.5">
                                        {it.subItems.join(", ")}
                                      </div>
                                    )}
                                  </td>
                                  <td className="py-3 px-3 text-right font-mono">{it.quantity}</td>
                                  <td className="py-3 px-3 text-right font-mono">{it.volumeFormatted}</td>
                                  <td className="py-3 px-3 text-right font-mono">{it.weightFormatted}</td>
                                  <td className="py-3 px-3 text-right font-mono">{it.priceFormatted}</td>
                                </tr>
                              ))}
                              <tr className="font-semibold text-gray-900">
                                <td className="py-3 px-3">Subtotal</td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.totalQuantity}
                                </td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.totalVolume}
                                </td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.totalWeight}
                                </td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.subtotalFormatted}
                                </td>
                              </tr>
                              <tr>
                                <td colSpan={4} className="py-3 px-3 text-gray-800">Delivery Fee</td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.deliveryFeeFormatted}
                                </td>
                              </tr>
                              <tr className="font-bold text-gray-900">
                                <td colSpan={4} className="py-3 px-3">Total</td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.totalFormatted}
                                </td>
                              </tr>
                              <tr>
                                <td colSpan={4} className="py-3 px-3 text-gray-800">Pay at Pickup</td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.payAtPickupFormatted}
                                </td>
                              </tr>
                              <tr className="font-semibold text-gray-900">
                                <td colSpan={4} className="py-3 px-3">Collect at Drop off</td>
                                <td className="py-3 px-3 text-right font-mono">
                                  {selectedOrderFullView.itemsSummary.collectAtDropoffFormatted}
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="lg:col-span-4 space-y-4">
                    {/* Important Details Card */}
                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm">
                      <h3 className="text-base font-bold text-gray-900 pb-2">Important Details</h3>
                      <div className="divide-y divide-gray-200 text-xs">
                        <div className="py-3 flex items-start justify-between gap-2">
                          <span className="text-gray-800 font-medium">Status</span>
                          <div className="text-right">
                            <div className="font-semibold text-gray-700">{selectedOrderFullView.status}</div>
                            {selectedOrderFullView.statusSinceStr && (
                              <div className="text-[11px] text-gray-500 mt-0.5">
                                ({selectedOrderFullView.statusSinceStr})
                              </div>
                            )}
                          </div>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Platform</span>
                          <span className="font-extrabold text-sm tracking-tight text-[#ff5a00]">
                            {selectedOrderFullView.platformName}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Global Entity ID</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.globalEntityId}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Vendor code</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.vendorCode}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Vendor Order no.</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.vendorOrderNo}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Order Value</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.itemsSummary.totalFormatted !== "$0.00"
                              ? selectedOrderFullView.itemsSummary.totalFormatted
                              : selectedOrderFullView.orderValue}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Manhattan distance</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.manhattanDistance}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Prep duration (TES)</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.prepDuration}
                          </span>
                        </div>

                        <div className="py-3 flex items-center justify-between gap-2">
                          <span className="text-gray-800 font-medium">Courier delay</span>
                          <span className="font-mono font-semibold text-gray-600">
                            {selectedOrderFullView.courierDelay}
                          </span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-gray-200 mt-1">
                        <button
                          type="button"
                          onClick={() => setIsMoreDetailsOpen((prev) => !prev)}
                          className="w-full py-2 flex items-center justify-between text-sm font-bold text-gray-900 hover:text-blue-600 transition-colors"
                        >
                          <span>More Details</span>
                          <span className="text-xs text-gray-500">
                            {isMoreDetailsOpen ? "▲" : "▼"}
                          </span>
                        </button>

                        {isMoreDetailsOpen && (
                          <div className="pt-2 divide-y divide-gray-100 text-xs border-t border-gray-100">
                            <div className="py-2 flex items-center justify-between gap-2">
                              <span className="text-gray-500">Order Code</span>
                              <span className="font-mono font-semibold text-gray-800">
                                {selectedOrderFullView.orderCode}
                              </span>
                            </div>
                            <div className="py-2 flex items-center justify-between gap-2">
                              <span className="text-gray-500">City</span>
                              <span className="font-semibold text-gray-800">
                                {selectedOrderFullView.city}
                              </span>
                            </div>
                            <div className="py-2 flex items-start justify-between gap-2">
                              <span className="text-gray-500">Zones</span>
                              <span className="font-semibold text-gray-800 text-right max-w-[65%]">
                                {selectedOrderFullView.zones}
                              </span>
                            </div>
                            <div className="py-2 flex items-center justify-between gap-2">
                              <span className="text-gray-500">Payment</span>
                              <span className="font-semibold text-gray-800">
                                {selectedOrderFullView.paymentMethod}
                              </span>
                            </div>
                            <div className="py-2 flex items-start justify-between gap-2">
                              <span className="text-gray-500">Tags</span>
                              <span className="font-mono text-[11px] text-gray-700 text-right max-w-[65%] break-words">
                                {selectedOrderFullView.tagsList.length > 0
                                  ? selectedOrderFullView.tagsList.join(", ")
                                  : "-"}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="bg-white rounded-xl border border-gray-200 p-4 sm:p-5 shadow-sm space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="text-sm font-bold text-gray-900">🕒 Time Checks</h3>
                        <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          {selectedOrderFullView.status}
                        </span>
                      </div>
                      <div className="divide-y divide-gray-100 text-xs">
                        {selectedOrderFullView.timeChecks.map((tc) => (
                          <div key={tc.label} className="py-2.5 flex items-center justify-between gap-2">
                            <span className="text-gray-500 font-medium">{tc.label}</span>
                            <span className="font-mono font-bold text-gray-900">{tc.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3 bg-white border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
                  <span>View-Only Mode (No actions permitted)</span>
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(null)}
                    className="px-4 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 font-semibold text-gray-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Rider / Courier Profile Modal */}
          {selectedCourierFullView && (
            <div
              className="fixed inset-0 bg-black/50 z-[60] flex items-center justify-center p-4"
              onClick={() => setSelectedCourier(null)}
            >
              <div
                className="bg-white rounded-xl w-full max-w-lg shadow-2xl border border-gray-200 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-start justify-between gap-3">
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2">
                      <h3 className="text-lg font-bold text-blue-600 leading-snug break-words">
                        {selectedCourierFullView.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => copyToClipboard("riderNameModal", selectedCourierFullView.name)}
                        className="text-gray-400 hover:text-blue-600 text-xs px-1.5 py-0.5 rounded border border-gray-200 flex-shrink-0"
                        title="نسخ اسم الرايدر"
                      >
                        {copiedText === "riderNameModal" ? "✓" : "⧉"}
                      </button>
                    </div>
                    <div className="flex items-center gap-2 text-sm text-gray-600 font-medium">
                      <span>
                        User ID{" "}
                        <strong className="font-mono text-gray-900">
                          {selectedCourierFullView.userId ? `#${selectedCourierFullView.userId}` : "جاري الجلب..."}
                        </strong>
                      </span>
                      {selectedCourierFullView.userId && (
                        <button
                          type="button"
                          onClick={() => copyToClipboard("riderUidModal", selectedCourierFullView.userId)}
                          className="text-gray-400 hover:text-blue-600 text-xs px-1.5 py-0.5 rounded border border-gray-200"
                          title="نسخ User ID"
                        >
                          {copiedText === "riderUidModal" ? "✓" : "⧉"}
                        </button>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setSelectedCourier(null)}
                    className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 text-lg font-bold"
                  >
                    ✕
                  </button>
                </div>

                <div className="p-5 space-y-4 text-sm">
                  {selectedCourierFullView.phone && (
                    <div className="grid grid-cols-2 gap-2.5">
                      <a
                        href={`tel:${selectedCourierFullView.phone}`}
                        className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow-sm"
                      >
                        📞 اتصال مباشر
                      </a>
                      <button
                        type="button"
                        onClick={() => copyToClipboard("riderPhoneTop", selectedCourierFullView.phone)}
                        className="py-2.5 px-3 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200 font-bold text-xs flex items-center justify-center gap-1.5"
                      >
                        {copiedText === "riderPhoneTop" ? "✓ تم النسخ" : `⧉ نسخ ${selectedCourierFullView.phone}`}
                      </button>
                    </div>
                  )}

                  <div
                    className={`p-4 rounded-lg border space-y-1 ${
                      selectedCourierFullView.statusTone === "warning"
                        ? "bg-amber-50/90 border-amber-200"
                        : selectedCourierFullView.statusTone === "danger"
                        ? "bg-red-50/90 border-red-200"
                        : "bg-gray-100/90 border-gray-200"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs text-gray-500 font-medium">Status</span>
                      {selectedCourierFullView.isRefreshingLive && (
                        <span className="text-[11px] text-blue-600 font-semibold animate-pulse">
                          ⟳ تحديث حي...
                        </span>
                      )}
                    </div>
                    <div
                      className={`text-base font-bold ${
                        selectedCourierFullView.statusTone === "warning"
                          ? "text-amber-900"
                          : selectedCourierFullView.statusTone === "danger"
                          ? "text-red-800"
                          : "text-gray-900"
                      }`}
                    >
                      {selectedCourierFullView.statusLabel}
                    </div>
                    {selectedCourierFullView.untilFormatted && (
                      <div className="text-xs text-gray-600 pt-0.5">
                        Until {selectedCourierFullView.untilFormatted}
                      </div>
                    )}
                    {selectedCourierFullView.performedBy && (
                      <div className="text-xs text-gray-600">
                        Performed by {selectedCourierFullView.performedBy}
                      </div>
                    )}
                    {selectedCourierFullView.reason && (
                      <div className="text-xs text-gray-700 font-medium">
                        Reason: {selectedCourierFullView.reason}
                      </div>
                    )}
                  </div>

                  {selectedCourierFullView.balanceFormatted && (
                    <div className="px-4 py-3 rounded-lg bg-[#eef3fc] border border-blue-100 flex items-center justify-between">
                      <span className="font-bold text-gray-900">Balance</span>
                      <span className="font-mono font-bold text-gray-900">
                        {selectedCourierFullView.balanceFormatted}
                      </span>
                    </div>
                  )}

                  <div className="divide-y divide-gray-200 border-t border-b border-gray-200">
                    {selectedCourierFullView.contract && (
                      <div className="py-3 flex items-center justify-between">
                        <span className="font-semibold text-gray-900">Contract</span>
                        <span className="text-gray-600 font-medium">{selectedCourierFullView.contract}</span>
                      </div>
                    )}

                    <div className="py-3 flex items-center justify-between">
                      <span className="font-semibold text-gray-900">Vehicle</span>
                      <span className="text-gray-600 font-medium">{selectedCourierFullView.vehicle}</span>
                    </div>

                    <div className="py-3 flex items-center justify-between gap-2">
                      <span className="font-semibold text-gray-900">Phone</span>
                      {selectedCourierFullView.phone ? (
                        <span className="font-mono font-bold text-gray-900">{selectedCourierFullView.phone}</span>
                      ) : !selectedCourierFullView.isLoadedFromApi ? (
                        <span className="text-xs font-semibold text-emerald-700 animate-pulse">
                          ⏳ جاري جلب بيانات الرايدر من Hurrier...
                        </span>
                      ) : (
                        <span className="text-gray-400 text-xs">غير متاح</span>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3 bg-gray-50 border-t border-gray-200 flex items-center justify-between text-xs text-gray-500">
                  <span>View-Only Rider Card (Live Synced)</span>
                  <button
                    type="button"
                    onClick={() => setSelectedCourier(null)}
                    className="px-4 py-1.5 rounded-lg border border-gray-300 bg-white hover:bg-gray-100 font-semibold text-gray-700"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}

          {copyFailure && (
            <div
              className="fixed inset-0 bg-black/50 z-[90] flex items-end sm:items-center justify-center p-4"
              onClick={() => setCopyFailure(null)}
            >
              <div
                className="bg-white rounded-2xl w-full max-w-lg shadow-2xl border border-gray-200 overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-5 py-3 bg-red-600 text-white flex items-center justify-between">
                  <h3 className="text-sm font-bold">⚠️ لم يتم النسخ تلقائيًا</h3>
                  <button
                    type="button"
                    onClick={() => setCopyFailure(null)}
                    className="text-white/90 hover:text-white text-lg font-bold leading-none"
                    aria-label="إغلاق"
                  >
                    ✕
                  </button>
                </div>
                <div className="p-4 space-y-3" dir="rtl">
                  <p className="text-xs text-gray-700 leading-relaxed">
                    المتصفح رفض النسخ التلقائي. النص جاهز في المربع تحت، اضغط عليه ثم «تحديد الكل»
                    ثم «نسخ» من قائمة التحديد.
                  </p>
                  <textarea
                    readOnly
                    dir="auto"
                    ref={copyFailureRef}
                    value={copyFailure.text}
                    onFocus={(e) => e.target.select()}
                    className="w-full h-48 p-3 text-xs font-mono bg-gray-50 border border-gray-300 rounded-lg resize-none"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const el = copyFailureRef.current;
                        if (!el) return;
                        el.focus();
                        el.select();
                        if (typeof el.setSelectionRange === "function") {
                          el.setSelectionRange(0, el.value.length);
                        }
                      }}
                      className="flex-1 py-2 rounded-lg bg-slate-900 text-white text-xs font-bold"
                    >
                      تحديد الكل
                    </button>
                    <button
                      type="button"
                      onClick={() => setCopyFailure(null)}
                      className="px-4 py-2 rounded-lg border border-gray-300 bg-white text-xs font-bold text-gray-700"
                    >
                      إغلاق
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
          {isZoneAuditOpen && (() => {
            const statusOrder = ["Active", "Dispatched", "Queued"];
            const zeroCounts = () => {
              return {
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
                foreignToday: 0,
                resolvesToMyZone: 0,
                idMatchOnly: 0,
                nameMatchOnly: 0,
                nameNoMatch: 0,
                nameNoMatchMyCourier: 0,
                nameAmbiguousCity: 0,
                projectedKept: 0,
                projectedDropped: 0,
                splitLegsPulledIn: 0
              };
            };
            const totals = zeroCounts();
            const rows = statusOrder.map((st) => {
              const a = zoneAudit && zoneAudit[st] || null;
              if (a) {
                Object.keys(totals).forEach((k) => {
                  totals[k] += Number(a[k] || 0);
                });
              }
              return {
                st: st,
                a: a
              };
            });
            const sampleAudit = statusOrder.map((st) => {
              return zoneAudit ? zoneAudit[st] : null;
            }).find(Boolean) || null;
            const filterModeLabel = sampleAudit && sampleAudit.zoneFilterMode || "off";
            const zoneNamesPublished = Boolean(sampleAudit && sampleAudit.zoneNamesPublished);
            const zoneNameCount = Number(sampleAudit && sampleAudit.zoneNameCount || 0);
            const zoneNameSource = sampleAudit && sampleAudit.zoneNameSource || "none";
            const firstStamp = statusOrder.map((st) => {
              return zoneAudit ? zoneAudit[st] : null;
            }).filter(Boolean).map((a) => {
              return Number(a.at || 0);
            }).filter((n) => {
              return n > 0;
            })[0];
            const asOf = firstStamp ? formatExactTimeSeconds(firstStamp) : "—";
            const rollSessions = zoneAuditRollup && zoneAuditRollup.sessions ? Object.entries(zoneAuditRollup.sessions) : [];
            const rollAt = Number(zoneAuditRollup && zoneAuditRollup.at) || 0;
            const dayKey = zoneAuditRollup && zoneAuditRollup.dayKey || zoneAudit && zoneAudit.Active && zoneAudit.Active.dayKey || "—";
            const cellR = {
              padding: "5px 7px",
              borderBottom: "1px solid #e5e7eb",
              textAlign: "right",
              fontVariantNumeric: "tabular-nums",
              whiteSpace: "nowrap"
            };
            const cellL = Object.assign({}, cellR, {
              textAlign: "left",
              fontWeight: 700
            });
            const headR = {
              padding: "5px 7px",
              borderBottom: "2px solid #94a3b8",
              textAlign: "right",
              fontWeight: 700,
              whiteSpace: "nowrap",
              fontSize: 11,
              color: "#334155"
            };
            const headL = Object.assign({}, headR, {
              textAlign: "left"
            });
            const tableStyle = {
              width: "100%",
              borderCollapse: "collapse",
              marginBottom: 4
            };
            const capStyle = {
              fontSize: 12,
              fontWeight: 800,
              margin: "14px 0 4px"
            };
            const num = (v) => {
              return v === null || v === undefined ? "—" : String(v);
            };
            return <div onClick={() => setIsZoneAuditOpen(false)} style={{
              position: "fixed",
              inset: 0,
              background: "rgba(15,23,42,0.55)",
              zIndex: 60,
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "center",
              padding: 16,
              overflow: "auto"
            }}><div onClick={(e) => e.stopPropagation()} style={{
                background: "#ffffff",
                borderRadius: 12,
                boxShadow: "0 20px 50px rgba(0,0,0,0.35)",
                width: "100%",
                maxWidth: 980,
                padding: 18,
                marginTop: 16,
                color: "#0f172a",
                fontSize: 12,
                direction: "ltr"
              }}><div style={{
                  display: "flex",
                  alignItems: "flex-start",
                  justifyContent: "space-between",
                  gap: 12
                }}><div><div style={{
                      fontSize: 17,
                      fontWeight: 800
                    }}>Zone audit — diagnostic only</div><div style={{
                      fontSize: 11,
                      color: "#475569",
                      marginTop: 2
                    }}>Counts what a strict zone filter would drop. Nothing on the board is filtered by this.</div></div><button type="button" onClick={() => setIsZoneAuditOpen(false)} style={{
                    border: "1px solid #cbd5e1",
                    background: "#f8fafc",
                    borderRadius: 8,
                    padding: "6px 12px",
                    fontWeight: 700,
                    fontSize: 12,
                    cursor: "pointer",
                    color: "#334155"
                  }}>Close</button></div><div style={{
                  fontSize: 11,
                  color: "#334155",
                  margin: "8px 0 4px",
                  direction: "rtl",
                  textAlign: "right"
                }}>الأرقام دي تشخيص بس: بتحسب كام أوردر هيتشال لو فلتر الزون بقى صارم. مفيش حاجة على اللوحة اتغيرت.</div><div style={{
                  fontSize: 12,
                  fontWeight: 700,
                  color: "#0f172a",
                  margin: "6px 0 2px"
                }}>{bundleSize
                      ? `Session bundle: ${(bundleSize.bytes / 1024).toFixed(1)} KB — ${formatExactTimeSeconds(
                          bundleSize.at
                        )}${
                          bundleSize.prevBytes != null
                            ? ` · previous ${(bundleSize.prevBytes / 1024).toFixed(1)} KB (${
                                bundleSize.bytes >= bundleSize.prevBytes ? "+" : ""
                              }${((bundleSize.bytes - bundleSize.prevBytes) / 1024).toFixed(1)} KB)`
                            : ""
                        }`
                      : "Session bundle: waiting for the first bundle…"}</div><div style={{
                  fontSize: 10,
                  color: "#64748b",
                  marginBottom: 4
                }}>The size of the bundle object this tab just received, measured in this browser. The board's ongoing traffic is roughly this size times how often the feeder rewrites it.</div><div style={capStyle}>This tab — latest cycle</div><table style={tableStyle}><thead><tr><th style={headL}>Status</th><th style={headR}>Arrived</th><th style={headR}>Resolves to my zone</th><th style={headR}>Kept today</th><th style={headR}>No zone data</th><th style={headR}>Name only, no id</th><th style={headR}>Other zones only</th><th style={headR}>Strict would drop</th><th style={headR}>of those look real</th><th style={headR}>of those split</th></tr></thead><tbody>{rows.map(({ st, a }) => {
                      return <tr key={st}><td style={cellL}>{st}</td><td style={cellR}>{num(a && a.arrived)}</td><td style={cellR}>{num(a && a.resolvesToMyZone)}</td><td style={cellR}>{num(a && a.kept)}</td><td style={cellR}>{num(a && a.noZone)}</td><td style={cellR}>{num(a && a.nameOnlySp)}</td><td style={cellR}>{num(a && a.foreignOnly)}</td><td style={cellR}>{num(a && a.strictWouldDrop)}</td><td style={cellR}>{num(a && a.droppedLooksReal)}</td><td style={cellR}>{num(a && a.droppedSplit)}</td></tr>;
                    })}<tr><td style={Object.assign({}, cellL, {
                        borderBottom: "none"
                      })}>Total</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.arrived}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.resolvesToMyZone}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.kept}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.noZone}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.nameOnlySp}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.foreignOnly}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.strictWouldDrop}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.droppedLooksReal}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.droppedSplit}</td></tr></tbody></table><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>Arrived = orders the feeder fetched for that status in the last cycle. Kept today = what the current filter actually let through. Resolves to my zone = id match or name match under the new rule. Look real = has a courier and a deadline that already passed.</div><div style={capStyle}>{"Dry run \u2014 name resolution (filter mode: "}{filterModeLabel})</div><table style={tableStyle}><thead><tr><th style={headL}>Status</th><th style={headR}>Resolves</th><th style={headR}>by id</th><th style={headR}>by name</th><th style={headR}>Name no match</th><th style={headR}>No match, my courier</th><th style={headR}>Ambiguous city (kept)</th><th style={headR}>Projected kept</th><th style={headR}>Projected dropped</th><th style={headR}>Split legs pulled in</th></tr></thead><tbody>{rows.map(({ st, a }) => {
                      return <tr key={st}><td style={cellL}>{st}</td><td style={cellR}>{num(a && a.resolvesToMyZone)}</td><td style={cellR}>{num(a && a.idMatchOnly)}</td><td style={cellR}>{num(a && a.nameMatchOnly)}</td><td style={cellR}>{num(a && a.nameNoMatch)}</td><td style={cellR}>{num(a && a.nameNoMatchMyCourier)}</td><td style={cellR}>{num(a && a.nameAmbiguousCity)}</td><td style={cellR}>{num(a && a.projectedKept)}</td><td style={cellR}>{num(a && a.projectedDropped)}</td><td style={cellR}>{num(a && a.splitLegsPulledIn)}</td></tr>;
                    })}<tr><td style={Object.assign({}, cellL, {
                        borderBottom: "none"
                      })}>Total</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.resolvesToMyZone}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.idMatchOnly}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.nameMatchOnly}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.nameNoMatch}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.nameNoMatchMyCourier}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.nameAmbiguousCity}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.projectedKept}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.projectedDropped}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.splitLegsPulledIn}</td></tr></tbody></table><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>{"Zone names published by this tab: "}{zoneNamesPublished ? "yes" : "no"}{" ("}{zoneNameCount}{" names, from"}{" "}{zoneNameSource}). When it says no, the feeder keeps everything and never filters on names. From v10.56 the filter drops only an order that positively names a zone that is not yours: orders with no zone data are kept, and an order whose zone name exists in two cities is kept and counted under "Ambiguous city (kept)". "No match, my courier" counts the name-no-match orders whose rider is one of yours, so a zero there means those drops belong to other captains.</div><div style={capStyle}>Zone names actually on the board</div><table style={tableStyle}><thead><tr><th style={headL}>Name the order carries</th><th style={headR}>Active</th><th style={headR}>Dispatched</th><th style={headR}>Queued</th><th style={headR}>Total</th></tr></thead><tbody>{(() => {
                      const names = new Set();
                      statusOrder.forEach((st) => {
                        const a = zoneAudit && zoneAudit[st] || null;
                        const m = a && a.keptNameCounts || {};
                        Object.keys(m).forEach((k) => {
                          return names.add(k);
                        });
                      });
                      const list = Array.from(names).sort();
                      const get = (st, k) => {
                        const a = zoneAudit && zoneAudit[st] || null;
                        return Number((a && a.keptNameCounts || {})[k] || 0);
                      };
                      if (list.length === 0) {
                        return <tr><td style={Object.assign({}, cellL, {
                            borderBottom: "none"
                          })} colSpan={5}>No zone names on the board yet.</td></tr>;
                      }
                      return list.map((k) => {
                        return <tr key={k}><td style={cellL}>{k}</td><td style={cellR}>{num(get("Active", k))}</td><td style={cellR}>{num(get("Dispatched", k))}</td><td style={cellR}>{num(get("Queued", k))}</td><td style={cellR}>{num(get("Active", k) + get("Dispatched", k) + get("Queued", k))}</td></tr>;
                      });
                    })()}</tbody></table><div style={{
                  fontSize: 11,
                  color: "#334155",
                  fontWeight: 700
                }}>{"Kept outside your selected zones: "}{num(zoneAudit && zoneAudit.Active && zoneAudit.Active.keptOutsideSelection || 0)}{" Active,"}{" "}{num(zoneAudit && zoneAudit.Dispatched && zoneAudit.Dispatched.keptOutsideSelection || 0)}{" Dispatched,"}{" "}{num(zoneAudit && zoneAudit.Queued && zoneAudit.Queued.keptOutsideSelection || 0)}{" Queued"}</div><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>Compared against the zone names you selected:{" "}{(zoneAudit && zoneAudit.Active && zoneAudit.Active.selectedNames || []).join(", ") || "(none known)"}{" \u2014 read from "}{zoneAudit && zoneAudit.Active && zoneAudit.Active.selectedNamesSource || "nothing"}.</div><div style={capStyle}>Rider phones for orders on this board</div><div style={{
                  fontSize: 11,
                  color: "#334155",
                  lineHeight: 1.7
                }}>{"Riders holding one of this board's orders: "}{num(courierPhoneStats && courierPhoneStats.assigned || 0)}<br />{"Already in your zone courier list: "}{num(courierPhoneStats && courierPhoneStats.inSlice || 0)}<br />{"Phones published for the rest: "}{num(courierPhoneStats && courierPhoneStats.published || 0)}{" (added this cycle:"}{" "}{num(courierPhoneStats && courierPhoneStats.added || 0)})<br />{"Still to fetch: "}{num(courierPhoneStats && courierPhoneStats.pending || 0)}{" \xB7 waiting out a retry:"}{" "}{num(courierPhoneStats && courierPhoneStats.cooling || 0)}</div><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>A rider from another zone who is holding your order has no number on the board because the feeder only used to publish riders whose own zone is yours. From v10.59 their phone is published too — the number only, nothing else about them. "Waiting out a retry" are riders whose record came back without a number; they are asked again after ten minutes.</div><div style={capStyle}>Kept only by the family rule</div><table style={tableStyle}><thead><tr><th style={headL}>Zone name on the order</th><th style={headR}>Active</th><th style={headR}>Dispatched</th><th style={headR}>Queued</th><th style={headR}>Total</th></tr></thead><tbody>{(() => {
                      const names = new Set();
                      statusOrder.forEach((st) => {
                        const a = zoneAudit && zoneAudit[st] || null;
                        const m = a && a.familyOnlyNames || {};
                        Object.keys(m).forEach((k) => {
                          return names.add(k);
                        });
                      });
                      const list = Array.from(names).sort();
                      if (list.length === 0) {
                        return <tr><td style={Object.assign({}, cellL, {
                            borderBottom: "none"
                          })} colSpan={5}>Nothing. No order on this board is here only because of the family rule.</td></tr>;
                      }
                      const get = (st, k) => {
                        const a = zoneAudit && zoneAudit[st] || null;
                        return Number((a && a.familyOnlyNames || {})[k] || 0);
                      };
                      return list.map((k) => {
                        return <tr key={k}><td style={cellL}>{k}</td><td style={cellR}>{num(get("Active", k))}</td><td style={cellR}>{num(get("Dispatched", k))}</td><td style={cellR}>{num(get("Queued", k))}</td><td style={cellR}>{num(get("Active", k) + get("Dispatched", k) + get("Queued", k))}</td></tr>;
                      });
                    })()}</tbody></table><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>These orders are on the board only because their zone name contains "manial" or starts with "tahrir". Exact matching would drop every one of them. Nothing here is filtered by this table; it counts what the family rule is adding, by the exact name the order carries.</div><div style={capStyle}>Fetch integrity</div><table style={tableStyle}><thead><tr><th style={headL}>Status</th><th style={headR}>Hurrier declared</th><th style={headR}>Pages fetched</th><th style={headR}>Page cap hit</th><th style={headR}>Integrity</th></tr></thead><tbody>{rows.map(({ st, a }) => {
                      return <tr key={st}><td style={cellL}>{st}</td><td style={cellR}>{num(a && a.declaredTotal)}</td><td style={cellR}>{num(a && a.pagesFetched)}</td><td style={cellR}>{a && a.hitPageCap ? "yes" : a ? "no" : "—"}</td><td style={cellR}>{num(a && a.dataIntegrity)}</td></tr>;
                    })}</tbody></table><div style={capStyle}>This tab — today, distinct orders</div><table style={tableStyle}><thead><tr><th style={headL}>Status</th><th style={headR}>Would drop</th><th style={headR}>of those look real</th><th style={headR}>No zone data</th><th style={headR}>Name only, no id</th><th style={headR}>Other zones only</th></tr></thead><tbody>{rows.map(({ st, a }) => {
                      return <tr key={st}><td style={cellL}>{st}</td><td style={cellR}>{num(a && a.droppedToday)}</td><td style={cellR}>{num(a && a.looksRealToday)}</td><td style={cellR}>{num(a && a.noZoneToday)}</td><td style={cellR}>{num(a && a.idlessToday)}</td><td style={cellR}>{num(a && a.foreignToday)}</td></tr>;
                    })}<tr><td style={Object.assign({}, cellL, {
                        borderBottom: "none"
                      })}>Total</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.droppedToday}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.looksRealToday}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.noZoneToday}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.idlessToday}</td><td style={Object.assign({}, cellR, {
                        fontWeight: 800,
                        borderBottom: "none"
                      })}>{totals.foreignToday}</td></tr></tbody></table><div style={{
                  fontSize: 10,
                  color: "#64748b"
                }}>Distinct orders since local midnight, counted once each, so a 2-second cycle cannot inflate them.</div><div style={capStyle}>{"Every session this feeder serves "}{zoneAuditRollup ? "" : "(rollup not loaded)"}</div>{rollSessions.length === 0 ? <div style={{
                  fontSize: 11,
                  color: "#64748b"
                }}>{zoneAuditRollup ? "The rollup is empty." : "No rollup read yet — close and reopen this panel to try again."}</div> : <table style={tableStyle}><thead><tr><th style={headL}>Session</th><th style={headR}>Zones</th><th style={headR}>Would drop today</th><th style={headR}>Look real today</th><th style={headR}>No zone today</th><th style={headR}>Name only today</th><th style={headR}>Other zones today</th></tr></thead><tbody>{rollSessions.map(([sid, sess]) => {
                      const t = zeroCounts();
                      Object.values(sess && sess.statuses || {}).forEach((st) => {
                        Object.keys(t).forEach((k) => {
                          t[k] += Number(st[k] || 0);
                        });
                      });
                      return <tr key={sid}><td style={cellL}>{sess && (sess.employeeName || sess.email) || sid}<span style={{
                            color: "#94a3b8",
                            fontWeight: 400
                          }}>{" \xB7 "}{sid}</span></td><td style={cellR}>{num(sess && sess.zoneCount)}</td><td style={cellR}>{t.droppedToday}</td><td style={cellR}>{t.looksRealToday}</td><td style={cellR}>{t.noZoneToday}</td><td style={cellR}>{t.idlessToday}</td><td style={cellR}>{t.foreignToday}</td></tr>;
                    })}</tbody></table>}<div style={{
                  fontSize: 10,
                  color: "#64748b",
                  marginTop: 10
                }}>{"Day "}{dayKey}{" \xB7 this tab as of "}{asOf}{" \xB7 rollup as of"}{" "}{rollAt ? formatExactTimeSeconds(rollAt) : "—"}{" \xB7 feeder v"}{feederScriptVersion || APP_VERSION}</div></div></div>;
          })()}
        </div>
      );
    }

    const root = ReactDOM.createRoot(document.getElementById("root"));
    root.render(<App />);
  