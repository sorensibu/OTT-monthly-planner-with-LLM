(() => {
  const PLATFORMS = [
    { name: "Netflix", mark: "N", color: "#e50914" },
    { name: "Amazon Prime Video", mark: "P", color: "#159bd7" },
    { name: "JioHotstar", mark: "J", color: "#6946c6" },
    { name: "SonyLIV", mark: "S", color: "#6d44cf" },
    { name: "ZEE5", mark: "Z", color: "#7b2c8a" },
    { name: "Apple TV", mark: "tv+", color: "#252525" },
    { name: "YouTube Premium", mark: "▶", color: "#e62117" }
  ];
  const PLANS = [
    { id: "monthly", months: 1 },
    { id: "quarterly", months: 3 },
    { id: "half-yearly", months: 6 },
    { id: "annual", months: 12 }
  ].map((item) => ({ ...item, get label() { return globalThis.OTT.t(`plan.${item.id}`); } }));
  const CURRENCIES = [
    { code: "INR", label: "INR · ₹", symbol: "₹" },
    { code: "USD", label: "USD · $", symbol: "$" },
    { code: "EUR", label: "EUR · €", symbol: "€" },
    { code: "GBP", label: "GBP · £", symbol: "£" },
    { code: "CAD", label: "CAD · C$", symbol: "CA$" },
    { code: "AUD", label: "AUD · A$", symbol: "A$" }
  ];
  const DEFAULTS = {
    subscriptions: [],
    settings: { currency: "INR", theme: "light", budget: 0, language: "en" }
  };
  const COLORS = ["#6a5af9", "#20a67a", "#f0a332", "#e3687c", "#4386dc", "#9d63ca", "#23aab3", "#e4773e"];
  const id = () => globalThis.crypto?.randomUUID?.() || `ott-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
  const plan = (value) => PLANS.find((item) => item.id === value) || PLANS[0];
  const currency = (code) => CURRENCIES.find((item) => item.code === code) || CURRENCIES[0];
  const platform = (name) => PLATFORMS.find((item) => item.name === name);
  const amount = (value, code = "INR", compact = false) => {
    const number = Number(value) || 0;
    try {
      return new Intl.NumberFormat(globalThis.OTT.locale || undefined, {
        style: "currency",
        currency: code,
        maximumFractionDigits: 2,
        notation: compact ? "compact" : "standard"
      }).format(number);
    } catch (error) {
      console.error("Could not format currency", error);
      return `${currency(code).symbol}${number.toFixed(2)}`;
    }
  };
  const monthlyCost = (subscription) => {
    const months = plan(subscription.plan).months;
    return Number(subscription.price) / months;
  };
  const dateOnly = (value) => {
    if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
    const parsed = new Date(`${value}T00:00:00`);
    return Number.isNaN(parsed.getTime()) || localDate(parsed) !== value ? null : parsed;
  };
  const addMonths = (value, months) => {
    const date = value instanceof Date ? new Date(value) : dateOnly(value);
    if (!date) return "";
    const originalDay = date.getDate();
    date.setDate(1);
    date.setMonth(date.getMonth() + months);
    const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
    date.setDate(Math.min(originalDay, lastDay));
    return localDate(date);
  };
  const localDate = (date) => {
    const offset = date.getTimezoneOffset();
    return new Date(date.getTime() - offset * 60000).toISOString().slice(0, 10);
  };
  const daysUntil = (value) => {
    const date = dateOnly(value);
    if (!date) return Infinity;
    const today = dateOnly(localDate(new Date()));
    return Math.round((date - today) / 86400000);
  };
  const isExpired = (subscription) => Boolean(subscription.expirationDate && daysUntil(subscription.expirationDate) < 0);
  const isActive = (subscription) => subscription.active && !isExpired(subscription);
  const validateSubscription = (item) => {
    const t = globalThis.OTT.t;
    if (!item || typeof item !== "object") throw new Error(t("err.object"));
    const name = String(item.name || "").trim();
    if (!name) throw new Error(t("err.name"));
    if (!PLANS.some((entry) => entry.id === item.plan)) throw new Error(t("err.plan", { name }));
    const price = Number(item.price);
    if (!Number.isFinite(price) || price < 0) throw new Error(t("err.price", { name }));
    const fieldLabels = { startDate: "form.start", renewalDate: "subs.nextRenewal", expirationDate: "form.expiration" };
    for (const field of Object.keys(fieldLabels)) {
      if (item[field] && !dateOnly(item[field])) throw new Error(t("err.date", { name, field: t(fieldLabels[field]) }));
    }
    return {
      id: String(item.id || id()),
      name,
      plan: item.plan,
      price,
      active: item.active !== false,
      startDate: item.startDate || "",
      renewalDate: item.renewalDate || "",
      expirationDate: item.expirationDate || "",
      reminderDays: Math.min(30, Math.max(0, Number(item.reminderDays ?? 3) || 0)),
      custom: item.custom === true,
      createdAt: item.createdAt || new Date().toISOString()
    };
  };
  const normalizeState = (raw) => {
    const source = raw && typeof raw === "object" ? raw : {};
    const subscriptions = Array.isArray(source.subscriptions)
      ? source.subscriptions.map(validateSubscription)
      : [];
    const settings = { ...DEFAULTS.settings, ...(source.settings || {}) };
    if (!CURRENCIES.some((entry) => entry.code === settings.currency)) settings.currency = "INR";
    if (!["light", "dark"].includes(settings.theme)) settings.theme = "light";
    if (!globalThis.OTT.i18n.LANGUAGES.some((entry) => entry.code === settings.language)) settings.language = "en";
    const budget = Number(settings.budget);
    settings.budget = Number.isFinite(budget) && budget >= 0 ? budget : 0;
    return { subscriptions, settings };
  };
  const load = async () => {
    const stored = await chrome.storage.local.get(["subscriptions", "settings"]);
    return normalizeState(stored);
  };
  const save = async (state) => {
    const normalized = normalizeState(state);
    await chrome.storage.local.set(normalized);
    return normalized;
  };
  const metrics = (subscriptions) => {
    const active = subscriptions.filter(isActive);
    const monthly = active.reduce((sum, item) => sum + monthlyCost(item), 0);
    const annual = monthly * 12;
    const upcoming = active
      .filter((item) => item.renewalDate && daysUntil(item.renewalDate) >= 0)
      .sort((a, b) => a.renewalDate.localeCompare(b.renewalDate));
    const byPlatform = active.reduce((map, item) => {
      map.set(item.name, (map.get(item.name) || 0) + monthlyCost(item));
      return map;
    }, new Map());
    const shares = [...byPlatform.entries()]
      .map(([name, value], index) => ({
        name, value, percent: monthly ? (value / monthly) * 100 : 0, color: COLORS[index % COLORS.length]
      }))
      .sort((a, b) => b.value - a.value);
    return { activeCount: active.length, monthly, annual, upcoming, shares };
  };
  const savings = (subscriptions) => {
    const groups = new Map();
    for (const item of subscriptions) {
      if (!groups.has(item.name)) groups.set(item.name, {});
      if (item.plan === "monthly") groups.get(item.name).monthly = item;
      if (item.plan === "annual") groups.get(item.name).annual = item;
    }
    let potential = 0;
    let comparisons = 0;
    for (const plans of groups.values()) {
      if (!plans.monthly || !plans.annual) continue;
      comparisons += 1;
      potential += Math.max(0, Number(plans.monthly.price) * 12 - Number(plans.annual.price));
    }
    return { potential, comparisons };
  };
  const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[char]));

  globalThis.OTT = Object.assign(globalThis.OTT || {}, {
    PLATFORMS, PLANS, CURRENCIES, COLORS, DEFAULTS, addMonths, amount, daysUntil,
    dateOnly, escapeHtml, id, isActive, isExpired, localDate, load, metrics, monthlyCost, normalizeState, plan,
    platform, save, savings, validateSubscription
  });
})();
