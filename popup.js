(() => {
  const $ = (selector) => document.querySelector(selector);

  function badge(name) {
    const item = OTT.platform(name);
    return `<span class="platform-logo" style="background:${item?.color || "#6a5af9"}">${OTT.escapeHtml(item?.mark || name.slice(0, 2).toUpperCase())}</span>`;
  }

  function render(state) {
    OTT.i18n.apply();
    document.body.classList.toggle("dark", state.settings.theme === "dark");
    const code = state.settings.currency;
    const metrics = OTT.metrics(state.subscriptions);
    $("#popupMonthly").textContent = OTT.amount(metrics.monthly, code);
    $("#popupAnnual").textContent = OTT.t("popup.perYear", { amount: OTT.amount(metrics.annual, code) });
    $("#popupCount").textContent = OTT.t("popup.activeCount", { count: metrics.activeCount });
    $("#popupCurrency").textContent = code;
    const budget = state.settings.budget;
    const warning = $("#popupBudget");
    warning.hidden = !(budget && metrics.monthly > budget);
    if (!warning.hidden) warning.textContent = OTT.t("popup.over", { amount: OTT.amount(metrics.monthly - budget, code) });
    const upcoming = metrics.upcoming.filter((item) => OTT.daysUntil(item.renewalDate) <= 30).slice(0, 4);
    $("#popupNextLabel").textContent = upcoming.length ? OTT.t("popup.inThirty", { count: upcoming.length }) : OTT.t("popup.thirtyView");
    $("#popupRenewalList").innerHTML = upcoming.length ? upcoming.map((item) => {
      const days = OTT.daysUntil(item.renewalDate);
      const when = days === 0 ? OTT.t("renew.today") : days === 1 ? OTT.t("renew.tomorrow") : OTT.t("renew.inDays", { days });
      const date = new Intl.DateTimeFormat(OTT.locale, { month: "short", day: "numeric", year: "numeric" }).format(OTT.dateOnly(item.renewalDate));
      return `<div class="popup-renewal">${badge(item.name)}<div class="popup-renewal-info"><strong>${OTT.escapeHtml(item.name)}</strong><small>${OTT.escapeHtml(`${when} · ${date}`)}</small></div><span class="popup-renewal-cost">${OTT.amount(item.price, code)}</span></div>`;
    }).join("") : `<div class="popup-empty">${OTT.escapeHtml(OTT.t("renew.none"))}</div>`;
    $("#popupThemeToggle").textContent = state.settings.theme === "dark" ? "☼" : "◐";
    $("#popupThemeToggle").title = OTT.t(state.settings.theme === "dark" ? "theme.toLight" : "theme.toDark");
    $("#popupThemeToggle").setAttribute("aria-label", $("#popupThemeToggle").title);
  }

  async function load() {
    const state = await OTT.load();
    state.settings.language = await OTT.i18n.init(state.settings.language);
    return state;
  }

  async function init() {
    try {
      let state = await load();
      render(state);
      $("#popupThemeToggle").addEventListener("click", async () => {
        state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
        state = await OTT.save(state);
        render(state);
      });
      const openDashboard = (add) => {
        const url = chrome.runtime.getURL(`dashboard.html${add ? "#add" : ""}`);
        chrome.tabs.create({ url }).catch((error) => console.error("Could not open dashboard", error));
      };
      $("#openDashboardButton").addEventListener("click", () => openDashboard(false));
      $("#popupAddButton").addEventListener("click", () => openDashboard(true));
      chrome.storage.onChanged.addListener((changes, area) => {
        if (area !== "local" || (!changes.subscriptions && !changes.settings && !changes.translations)) return;
        load().then((next) => { state = next; render(state); })
          .catch((error) => console.error("Could not refresh popup data", error));
      });
    } catch (error) {
      console.error("Could not load popup data", error);
      $("#popupRenewalList").innerHTML = `<div class="popup-empty">${OTT.escapeHtml(OTT.t("popup.loadFailed"))}</div>`;
    }
  }

  init();
})();
