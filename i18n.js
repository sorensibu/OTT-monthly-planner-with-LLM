(() => {
  // English is the source catalog. Other languages are produced by translator.js and cached locally.
  const EN = {
    "brand.tagline": "OTT expense tracker",
    "nav.main": "Main navigation",
    "nav.overview": "Overview",
    "nav.subscriptions": "Subscriptions",
    "nav.insights": "Insights",
    "privacy.title": "Your data stays yours",
    "privacy.body": "Everything is saved only in this browser.",
    "sidebar.product": "OTT Subscription Calculator",
    "sidebar.version": "Version {version}",
    "top.crumbRoot": "Your finances",
    "top.crumbPage": "Overview",
    "top.currency": "Currency",
    "top.currencyAria": "Display currency",
    "top.language": "Language",
    "top.export": "Export",
    "top.add": "Add subscription",
    "theme.toLight": "Switch to light theme",
    "theme.toDark": "Switch to dark theme",
    "hero.eyebrow": "YOUR STREAMING, AT A GLANCE",
    "hero.title": "Subscription overview",
    "hero.subtitle": "Know what you spend. Stay ahead of every renewal.",
    "summary.aria": "Expense summary",
    "summary.monthly": "Monthly spend",
    "summary.monthlyCaption": "Equivalent cost across active plans",
    "summary.annual": "Annual projection",
    "summary.annualCaption": "Based on your current subscriptions",
    "summary.active": "Active subscriptions",
    "summary.activeCaption": "Across all your streaming services",
    "summary.renewals": "Upcoming renewals",
    "summary.renewalsCaption": "Within the next 30 days",
    "budget.title": "Monthly budget",
    "budget.placeholder": "Set limit",
    "budget.empty": "Set a budget to keep your streaming spend on track.",
    "budget.over": "Over budget by {amount}. Review your active plans.",
    "budget.left": "{amount} left · {percent}% of your monthly limit used.",
    "budget.invalid": "Enter a valid budget amount.",
    "subs.title": "Your subscriptions",
    "subs.subtitle": "Manage plans, prices and renewals",
    "subs.filterAria": "Filter subscriptions",
    "subs.filterAll": "All subscriptions",
    "subs.filterActive": "Active",
    "subs.filterInactive": "Inactive",
    "subs.import": "Import",
    "subs.noActive": "No active subscriptions yet.",
    "subs.noInactive": "No inactive subscriptions yet.",
    "subs.paused": "Paused",
    "subs.expired": "Expired",
    "subs.planSuffix": "{plan} plan",
    "subs.monthlyShare": "Monthly · {percent}%",
    "subs.expires": "Expires",
    "subs.nextRenewal": "Next renewal",
    "action.activate": "Activate",
    "action.deactivate": "Deactivate",
    "action.edit": "Edit",
    "action.remove": "Remove",
    "action.activateAria": "Activate {name}",
    "action.deactivateAria": "Deactivate {name}",
    "action.editAria": "Edit {name}",
    "action.removeAria": "Remove {name}",
    "empty.title": "Your subscriptions, all in one place",
    "empty.body": "Add your first streaming service to see your monthly spend and upcoming renewals.",
    "empty.cta": "Add your first subscription",
    "chart.title": "Spending breakdown",
    "chart.subtitle": "Monthly equivalent by platform",
    "chart.aria": "Interactive chart of monthly spending by platform",
    "chart.perMonth": "monthly",
    "chart.empty": "Add a subscription to see your breakdown.",
    "chart.tooltip": "{name}: {amount} · {percent}%",
    "renew.title": "Coming up",
    "renew.subtitle": "Your next renewals",
    "renew.none": "No renewals due in the next 30 days.",
    "renew.today": "Due today",
    "renew.tomorrow": "Tomorrow",
    "renew.inDays": "In {days} days",
    "renew.item": "{relative} · {plan}",
    "savings.title": "Plan check",
    "savings.subtitle": "Monthly vs annual",
    "savings.default": "Add subscriptions to compare your plans.",
    "savings.none": "Add monthly and annual plan prices for the same platform to compare.",
    "savings.saveOne": "Choose annual billing to save {amount} per year on {count} comparable service.",
    "savings.saveMany": "Choose annual billing to save {amount} per year across {count} comparable services.",
    "savings.noSaveOne": "Annual billing does not cost less for the {count} comparable service you entered.",
    "savings.noSaveMany": "Annual billing does not cost less for the {count} comparable services you entered.",
    "savings.note": "Add an inactive monthly or annual plan for a platform to compare actual prices. Only active plans count toward your totals.",
    "footer.privacy": "Private by design · Subscription data is stored locally on this device",
    "footer.clear": "Clear all data",
    "footer.translation": "Translation settings",
    "dialog.eyebrow": "SUBSCRIPTION DETAILS",
    "dialog.addTitle": "Add subscription",
    "dialog.editTitle": "Edit subscription",
    "dialog.close": "Close dialog",
    "form.platform": "Platform",
    "form.choosePlatform": "Choose a platform",
    "form.customOption": "Add a custom platform",
    "form.customName": "Custom platform name",
    "form.customPlaceholder": "e.g. Crunchyroll",
    "form.plan": "Plan",
    "form.price": "Price",
    "form.start": "Start date",
    "form.expiration": "Expiration date",
    "form.optional": "(optional)",
    "form.reminder": "Reminder",
    "form.active": "Subscription is active",
    "form.hint": "Prices use the selected display currency. No exchange-rate conversion is applied.",
    "form.cancel": "Cancel",
    "form.save": "Save subscription",
    "reminder.0": "On renewal date",
    "reminder.1": "1 day before",
    "reminder.3": "3 days before",
    "reminder.7": "7 days before",
    "reminder.14": "14 days before",
    "reminder.30": "30 days before",
    "plan.monthly": "Monthly",
    "plan.quarterly": "Quarterly",
    "plan.half-yearly": "Half-yearly",
    "plan.annual": "Annual",
    "err.object": "Subscription data must be an object.",
    "err.name": "Every subscription needs a platform name.",
    "err.plan": "Unknown plan for {name}.",
    "err.price": "Invalid price for {name}.",
    "err.date": "Invalid {field} for {name}.",
    "err.renewalMissing": "Choose a renewal date.",
    "err.renewalAfterExpiry": "Renewal date cannot be after the expiration date.",
    "err.saveFailed": "Could not save subscription.",
    "err.loadFailed": "Could not load saved data. Check extension storage and reload.",
    "err.csvColumns": "CSV must include name, plan and price columns.",
    "err.jsonArray": "JSON must contain a subscriptions array.",
    "err.emptyFile": "The selected file contains no subscriptions.",
    "err.invalidFile": "Invalid file.",
    "toast.added": "Subscription added.",
    "toast.updated": "Subscription updated.",
    "toast.removed": "Subscription removed.",
    "toast.activated": "Subscription activated.",
    "toast.deactivated": "Subscription deactivated.",
    "toast.expiredBlock": "This plan has expired. Update its expiration date before activating it.",
    "toast.importedOne": "Imported 1 subscription.",
    "toast.importedMany": "Imported {count} subscriptions.",
    "toast.importFailed": "Import failed: {reason}",
    "toast.cleared": "All local subscription data cleared.",
    "confirm.remove": "Remove {name} from your subscriptions?",
    "confirm.clear": "Delete all subscriptions and settings stored by this extension? This cannot be undone.",
    "export.prompt": "Export subscription data as JSON or CSV?",
    "export.invalid": "Choose JSON or CSV to export.",
    "lang.keyTitle": "Gemini API key",
    "lang.keyBody": "Changing the language uses Google's Gemini 3.5 Flash-Lite to translate the interface text. Only the app's fixed interface text is sent, never your subscriptions, prices or dates. Your key stays in this browser.",
    "lang.keyLabel": "API key",
    "lang.keyPlaceholder": "Paste your Gemini API key",
    "lang.keySave": "Save and translate",
    "lang.keySaveOnly": "Save key",
    "lang.keyRemove": "Remove saved key",
    "lang.keyRemoved": "Saved API key removed.",
    "lang.keyMissing": "Enter a Gemini API key to translate the interface.",
    "lang.keyInvalid": "That does not look like a valid API key. Paste only the key value (no spaces).",
    "lang.keySaved": "API key saved.",
    "lang.translating": "Translating to {language}…",
    "lang.done": "Language changed to {language}.",
    "lang.failed": "Could not change language: {reason}",
    "lang.errKey": "The Gemini API key was rejected or is not allowed to use this model.",
    "lang.errRate": "The Gemini request limit was reached. Try again shortly.",
    "lang.errHttp": "Gemini returned an error (HTTP {status}).",
    "lang.errNetwork": "The Gemini request failed or timed out.",
    "lang.errInvalid": "Gemini's response did not match the expected format ({detail}).",
    "popup.monthlyLabel": "MONTHLY SPEND",
    "popup.perYear": "{amount} / year",
    "popup.activeCount": "{count} active",
    "popup.nextRenewals": "Next renewals",
    "popup.thirtyView": "30-day view",
    "popup.inThirty": "{count} in 30 days",
    "popup.over": "Over budget by {amount} this month.",
    "popup.add": "Add plan",
    "popup.open": "Open dashboard",
    "popup.privacy": "Private by design · Saved only on this device",
    "popup.loadFailed": "Could not load your saved data. Try reopening the extension.",
    "notify.title": "{name} renewal coming up",
    "notify.body": "Your {plan} plan is due on {date}.",
    "notify.bodyNoDate": "Review your upcoming subscription renewal."
  };
  const LANGUAGES = [
    { code: "en", label: "English", name: "English" },
    { code: "de", label: "Deutsch", name: "German" },
    { code: "hi", label: "हिन्दी", name: "Hindi" }
  ];
  const hash = (text) => {
    let value = 5381;
    for (let index = 0; index < text.length; index += 1) value = ((value << 5) + value + text.charCodeAt(index)) >>> 0;
    return value.toString(36);
  };
  const VERSION = hash(JSON.stringify(EN));
  const current = { code: "en", strings: EN };

  const format = (text, params = {}) => String(text).replace(/\{(\w+)\}/g, (match, key) =>
    Object.prototype.hasOwnProperty.call(params, key) ? String(params[key]) : match);
  const t = (key, params) => format(current.strings[key] ?? EN[key] ?? key, params);
  const placeholders = (text) => [...String(text).matchAll(/\{(\w+)\}/g)].map((match) => match[1]).sort();
  const isUsable = (record) => Boolean(record && record.version === VERSION && record.strings &&
    Object.keys(EN).every((key) => typeof record.strings[key] === "string" && record.strings[key].trim()));

  async function getCached(code) {
    const { translations } = await chrome.storage.local.get("translations");
    const record = translations?.[code];
    return isUsable(record) ? record : null;
  }
  async function saveCached(code, record) {
    const { translations = {} } = await chrome.storage.local.get("translations");
    await chrome.storage.local.set({ translations: { ...translations, [code]: record } });
  }
  function setLanguage(code, strings) {
    current.code = code;
    current.strings = code === "en" ? EN : strings;
    globalThis.OTT.locale = code;
    if (typeof document !== "undefined") document.documentElement.lang = code;
  }
  // Returns the language actually applied: falls back to English when no valid cached translation exists.
  async function init(code) {
    if (code && code !== "en" && LANGUAGES.some((item) => item.code === code)) {
      const record = await getCached(code).catch(() => null);
      if (record) {
        setLanguage(code, record.strings);
        return code;
      }
    }
    setLanguage("en");
    return "en";
  }
  function apply(root = document) {
    root.querySelectorAll("[data-i18n]").forEach((node) => { node.textContent = t(node.dataset.i18n); });
    for (const [attribute, dataKey] of [["placeholder", "i18nPlaceholder"], ["aria-label", "i18nAriaLabel"], ["title", "i18nTitle"]]) {
      root.querySelectorAll(`[data-i18n-${attribute}]`).forEach((node) => node.setAttribute(attribute, t(node.dataset[dataKey])));
    }
  }

  globalThis.OTT = Object.assign(globalThis.OTT || {}, {
    t,
    locale: "en",
    i18n: { EN, LANGUAGES, VERSION, format, placeholders, getCached, saveCached, setLanguage, init, apply, isUsable,
      get code() { return current.code; } }
  });
})();
