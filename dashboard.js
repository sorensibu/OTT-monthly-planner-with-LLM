(() => {
  const $ = (selector) => document.querySelector(selector);
  const els = {
    activeTotal: $("#activeTotal"),
    annualTotal: $("#annualTotal"),
    budgetInput: $("#budgetInput"),
    budgetMessage: $("#budgetMessage"),
    budgetMeterFill: $("#budgetMeterFill"),
    chartCenter: $("#chartCenter"),
    chartLegend: $("#chartLegend"),
    chartTooltip: $("#chartTooltip"),
    currencySelect: $("#currencySelect"),
    dialog: $("#subscriptionDialog"),
    emptyState: $("#emptyState"),
    form: $("#subscriptionForm"),
    formError: $("#formError"),
    importFile: $("#importFile"),
    keyDialog: $("#keyDialog"),
    languageSelect: $("#languageSelect"),
    monthlyTotal: $("#monthlyTotal"),
    platformSelect: $("#platformSelect"),
    renewalDate: $("#renewalDateInput"),
    renewalList: $("#renewalList"),
    renewalTotal: $("#renewalTotal"),
    subscriptionFilter: $("#subscriptionFilter"),
    subscriptionId: $("#subscriptionId"),
    subscriptionList: $("#subscriptionList"),
    themeToggle: $("#themeToggle"),
    toast: $("#toast"),
    todayLabel: $("#todayLabel")
  };
  let state;
  let toastTimer;
  let chartSlices = [];
  let renewalTouched = false;
  let pendingLanguage = null;
  let translating = false;
  const API_KEY_STORAGE = "geminiApiKey";

  function showToast(message, duration = 2800) {
    els.toast.textContent = message;
    els.toast.classList.add("visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("visible"), duration);
  }

  function displayDate(value, options = { month: "short", day: "numeric", year: "numeric" }) {
    const date = OTT.dateOnly ? OTT.dateOnly(value) : value ? new Date(`${value}T00:00:00`) : null;
    return date && !Number.isNaN(date.getTime()) ? new Intl.DateTimeFormat(OTT.locale, options).format(date) : "—";
  }

  function platformBadge(name) {
    const known = OTT.platform(name);
    const mark = known ? known.mark : name.trim().slice(0, 2).toUpperCase();
    const color = known ? known.color : "#6a5af9";
    return `<span class="platform-logo" style="background:${color}" aria-hidden="true">${OTT.escapeHtml(mark)}</span>`;
  }

  function setTheme(theme) {
    document.body.classList.toggle("dark", theme === "dark");
    els.themeToggle.textContent = theme === "dark" ? "☼" : "◐";
    els.themeToggle.title = OTT.t(theme === "dark" ? "theme.toLight" : "theme.toDark");
    els.themeToggle.setAttribute("aria-label", els.themeToggle.title);
  }

  const REMINDER_DAYS = [0, 1, 3, 7, 14, 30];

  // Rebuilds every dropdown from the active language, keeping the current selections.
  function populateOptions() {
    const keep = (select, html) => {
      const previous = select.value;
      select.innerHTML = html;
      if (previous && [...select.options].some((option) => option.value === previous)) select.value = previous;
    };
    keep(els.languageSelect, OTT.i18n.LANGUAGES.map((item) =>
      `<option value="${item.code}">${OTT.escapeHtml(item.label)}</option>`).join(""));
    keep(els.currencySelect, OTT.CURRENCIES.map((item) =>
      `<option value="${item.code}">${OTT.escapeHtml(item.label)}</option>`).join(""));
    keep(els.platformSelect, `<option value="">${OTT.escapeHtml(OTT.t("form.choosePlatform"))}</option>${OTT.PLATFORMS.map((item) =>
      `<option value="${OTT.escapeHtml(item.name)}">${OTT.escapeHtml(item.name)}</option>`).join("")}<option value="__custom">＋ ${OTT.escapeHtml(OTT.t("form.customOption"))}</option>`);
    keep($("#planSelect"), OTT.PLANS.map((item) =>
      `<option value="${item.id}">${OTT.escapeHtml(item.label)}</option>`).join(""));
    keep($("#reminderSelect"), REMINDER_DAYS.map((days) =>
      `<option value="${days}"${days === 3 ? " selected" : ""}>${OTT.escapeHtml(OTT.t(`reminder.${days}`))}</option>`).join(""));
    for (const option of els.subscriptionFilter.options) {
      option.textContent = OTT.t({ all: "subs.filterAll", active: "subs.filterActive", paused: "subs.filterInactive" }[option.value]);
    }
    $("#todayLabel").textContent = new Intl.DateTimeFormat(OTT.locale, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
    $("#versionLabel").textContent = OTT.t("sidebar.version", { version: chrome.runtime.getManifest().version });
  }

  function updateCurrencyLabels() {
    const symbol = OTT.CURRENCIES.find((item) => item.code === state.settings.currency)?.symbol || "₹";
    $("#formCurrency").textContent = symbol;
    $("#budgetCurrency").textContent = symbol;
  }

  function renderSummary(metrics) {
    const code = state.settings.currency;
    els.monthlyTotal.textContent = OTT.amount(metrics.monthly, code);
    els.annualTotal.textContent = OTT.amount(metrics.annual, code);
    els.activeTotal.textContent = metrics.activeCount;
    const inMonth = metrics.upcoming.filter((item) => OTT.daysUntil(item.renewalDate) <= 30);
    els.renewalTotal.textContent = inMonth.length;

    const budget = state.settings.budget;
    const percent = budget ? metrics.monthly / budget * 100 : 0;
    els.budgetMeterFill.style.width = `${Math.min(100, percent)}%`;
    els.budgetMeterFill.classList.toggle("over-budget", budget > 0 && metrics.monthly > budget);
    if (!budget) els.budgetMessage.textContent = OTT.t("budget.empty");
    else if (metrics.monthly > budget) els.budgetMessage.textContent = OTT.t("budget.over", { amount: OTT.amount(metrics.monthly - budget, code) });
    else els.budgetMessage.textContent = OTT.t("budget.left", { amount: OTT.amount(budget - metrics.monthly, code), percent: Math.round(percent) });
  }

  function renderSubscriptions() {
    const filter = els.subscriptionFilter.value;
    const items = state.subscriptions.filter((item) =>
      filter === "all" || (filter === "active" ? OTT.isActive(item) : !OTT.isActive(item)));
    els.emptyState.hidden = state.subscriptions.length > 0;
    els.subscriptionList.innerHTML = "";
    if (!items.length && state.subscriptions.length) {
      els.subscriptionList.innerHTML = `<div class="mini-empty">${OTT.escapeHtml(OTT.t(filter === "active" ? "subs.noActive" : "subs.noInactive"))}</div>`;
      return;
    }
    const code = state.settings.currency;
    els.subscriptionList.innerHTML = items.map((item) => {
      const days = OTT.daysUntil(item.renewalDate);
      const renewalClass = item.active && days >= 0 && days <= 7 ? "soon" : "";
      const planLabel = OTT.PLANS.find((plan) => plan.id === item.plan)?.label || item.plan;
      const share = state.subscriptions.filter(OTT.isActive).reduce((sum, sub) => sum + OTT.monthlyCost(sub), 0);
      const active = OTT.isActive(item);
      const stateLabel = OTT.t(OTT.isExpired(item) ? "subs.expired" : "subs.paused");
      const percent = active && share ? Math.round(OTT.monthlyCost(item) / share * 100) : 0;
      const e = OTT.escapeHtml;
      const toggleKey = active ? "deactivate" : "activate";
      return `<article class="subscription-row">
        <div class="platform-info">${platformBadge(item.name)}<div><strong>${e(item.name)}${active ? "" : `<span class="inactive-pill">${e(stateLabel)}</span>`}</strong><small>${e(OTT.t("subs.planSuffix", { plan: planLabel }))}</small></div></div>
        <div class="expense-cell"><small>${e(OTT.t("subs.monthlyShare", { percent }))}</small><strong>${OTT.amount(OTT.monthlyCost(item), code)}</strong></div>
        <div class="renewal-cell"><small>${e(OTT.t(item.expirationDate ? "subs.expires" : "subs.nextRenewal"))}</small><strong class="${renewalClass}">${e(displayDate(item.expirationDate || item.renewalDate, { month: "short", day: "numeric" }))}</strong></div>
        <div class="row-actions">
          <button class="row-action" type="button" data-action="toggle" data-id="${e(item.id)}" aria-label="${e(OTT.t(`action.${toggleKey}Aria`, { name: item.name }))}" title="${e(OTT.t(`action.${toggleKey}`))}">${active ? "Ⅱ" : "▶"}</button>
          <button class="row-action" type="button" data-action="edit" data-id="${e(item.id)}" aria-label="${e(OTT.t("action.editAria", { name: item.name }))}" title="${e(OTT.t("action.edit"))}">✎</button>
          <button class="row-action danger" type="button" data-action="delete" data-id="${e(item.id)}" aria-label="${e(OTT.t("action.removeAria", { name: item.name }))}" title="${e(OTT.t("action.remove"))}">×</button>
        </div>
      </article>`;
    }).join("");
  }

  function renderRenewals(metrics) {
    const items = metrics.upcoming.filter((item) => OTT.daysUntil(item.renewalDate) <= 30).slice(0, 5);
    if (!items.length) {
      els.renewalList.innerHTML = `<div class="mini-empty">${OTT.escapeHtml(OTT.t("renew.none"))}</div>`;
      return;
    }
    els.renewalList.innerHTML = items.map((item) => {
      const date = OTT.dateOnly(item.renewalDate);
      const days = OTT.daysUntil(item.renewalDate);
      const relative = days === 0 ? OTT.t("renew.today") : days === 1 ? OTT.t("renew.tomorrow") : OTT.t("renew.inDays", { days });
      const detail = OTT.t("renew.item", { relative, plan: OTT.plan(item.plan).label });
      return `<div class="renewal-item">
        <div class="date-tile"><strong>${date.getDate()}</strong><small>${OTT.escapeHtml(new Intl.DateTimeFormat(OTT.locale, { month: "short" }).format(date))}</small></div>
        <div class="renewal-info"><strong>${OTT.escapeHtml(item.name)}</strong><small>${OTT.escapeHtml(detail)}</small></div>
        <span class="renewal-cost">${OTT.amount(item.price, state.settings.currency)}</span>
      </div>`;
    }).join("");
  }

  function renderSavings() {
    const result = OTT.savings(state.subscriptions);
    const plural = result.comparisons === 1 ? "One" : "Many";
    $("#savingsMessage").textContent = !result.comparisons
      ? OTT.t("savings.none")
      : result.potential > 0
        ? OTT.t(`savings.save${plural}`, { amount: OTT.amount(result.potential, state.settings.currency), count: result.comparisons })
        : OTT.t(`savings.noSave${plural}`, { count: result.comparisons });
  }

  function drawChart(metrics) {
    const canvas = $("#spendingChart");
    const rect = canvas.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.max(1, Math.round(rect.width * ratio));
    canvas.height = Math.max(1, Math.round(rect.height * ratio));
    const context = canvas.getContext("2d");
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, rect.width, rect.height);
    const size = Math.min(rect.width - 24, rect.height - 12);
    const radius = Math.max(25, size / 2);
    const centerX = rect.width / 2;
    const centerY = rect.height / 2;
    const lineWidth = Math.max(15, size * .14);
    const shares = metrics.shares;
    chartSlices = [];
    if (!shares.length || metrics.monthly <= 0) {
      context.beginPath();
      context.arc(centerX, centerY, radius - lineWidth / 2, 0, Math.PI * 2);
      context.strokeStyle = document.body.classList.contains("dark") ? "#383945" : "#efeff5";
      context.lineWidth = lineWidth;
      context.stroke();
    } else {
      let start = -Math.PI / 2;
      const gap = shares.length > 1 ? .035 : 0;
      for (const share of shares) {
        const sweep = share.value / metrics.monthly * Math.PI * 2;
        const from = start + gap;
        const to = start + sweep - gap;
        if (to > from) {
          context.beginPath();
          context.arc(centerX, centerY, radius - lineWidth / 2, from, to);
          context.strokeStyle = share.color;
          context.lineWidth = lineWidth;
          context.lineCap = "round";
          context.stroke();
          chartSlices.push({ ...share, from, to, centerX, centerY, radius, lineWidth });
        }
        start += sweep;
      }
    }
    els.chartCenter.innerHTML = `<strong>${OTT.escapeHtml(OTT.amount(metrics.monthly, state.settings.currency, true))}</strong><span>${OTT.escapeHtml(OTT.t("chart.perMonth"))}</span>`;
    els.chartLegend.innerHTML = shares.slice(0, 6).map((item) =>
      `<div class="legend-item"><span class="legend-dot" style="background:${item.color}"></span><span>${OTT.escapeHtml(item.name)} · ${Math.round(item.percent)}%</span></div>`).join("") || `<div class="mini-empty" style="grid-column:1/-1">${OTT.escapeHtml(OTT.t("chart.empty"))}</div>`;
  }

  function render() {
    updateCurrencyLabels();
    setTheme(state.settings.theme);
    const metrics = OTT.metrics(state.subscriptions);
    renderSummary(metrics);
    renderSubscriptions();
    renderRenewals(metrics);
    renderSavings();
    drawChart(metrics);
  }

  function openDialog(subscription) {
    els.form.reset();
    els.formError.textContent = "";
    els.subscriptionId.value = subscription?.id || "";
    $("#dialogTitle").textContent = OTT.t(subscription ? "dialog.editTitle" : "dialog.addTitle");
    $("#activeField").hidden = false;
    $("#customNameField").hidden = true;
    $("#customName").required = false;
    $("#platformSelect").value = subscription?.custom ? "__custom" : subscription?.name || "";
    $("#customNameField").hidden = !(subscription && subscription.custom);
    $("#customName").required = Boolean(subscription?.custom);
    $("#customName").value = subscription?.custom ? subscription.name : "";
    $("#platformSelect").disabled = Boolean(subscription && !subscription.custom);
    if (subscription?.custom) $("#platformSelect").disabled = false;
    $("#planSelect").value = subscription?.plan || "monthly";
    $("#priceInput").value = subscription?.price ?? "";
    $("#startDateInput").value = subscription?.startDate || OTT.localDate(new Date());
    $("#renewalDateInput").value = subscription?.renewalDate || OTT.addMonths($("#startDateInput").value, OTT.plan($("#planSelect").value).months);
    $("#expirationDateInput").value = subscription?.expirationDate || "";
    $("#reminderSelect").value = String(subscription?.reminderDays ?? 3);
    $("#activeInput").checked = subscription?.active !== false;
    renewalTouched = Boolean(subscription?.renewalDate);
    $("#subscriptionDialog").showModal();
  }

  function updateRenewalFromPlan() {
    if (renewalTouched) return;
    const start = $("#startDateInput").value;
    if (start) $("#renewalDateInput").value = OTT.addMonths(start, OTT.plan($("#planSelect").value).months);
  }

  async function persist() {
    state = await OTT.save(state);
    render();
  }

  function toCsv(subscriptions) {
    const columns = ["id", "name", "plan", "price", "active", "startDate", "renewalDate", "expirationDate", "reminderDays", "custom"];
    const quote = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    return [columns.join(","), ...subscriptions.map((item) => columns.map((key) => quote(item[key])).join(","))].join("\r\n");
  }

  function download(name, type, content) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function parseCsv(text) {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;
    for (let index = 0; index < text.length; index += 1) {
      const char = text[index];
      if (quoted && char === '"' && text[index + 1] === '"') { field += '"'; index += 1; }
      else if (char === '"') quoted = !quoted;
      else if (!quoted && char === ",") { row.push(field); field = ""; }
      else if (!quoted && (char === "\n" || char === "\r")) {
        if (char === "\r" && text[index + 1] === "\n") index += 1;
        row.push(field); rows.push(row); row = []; field = "";
      } else field += char;
    }
    if (field || row.length) { row.push(field); rows.push(row); }
    const headers = rows.shift()?.map((value) => value.trim()) || [];
    if (!headers.includes("name") || !headers.includes("plan") || !headers.includes("price")) throw new Error(OTT.t("err.csvColumns"));
    return rows.filter((values) => values.some((value) => value.trim())).map((values) => {
      const record = Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
      for (const key of ["active", "custom"]) {
        if (record[key] !== undefined) record[key] = /^true$/i.test(record[key]);
      }
      return record;
    });
  }

  async function importFile(file) {
    const text = await file.text();
    let imported;
    let importedSettings;
    if (file.name.toLowerCase().endsWith(".csv")) imported = parseCsv(text);
    else {
      const parsed = JSON.parse(text);
      imported = Array.isArray(parsed) ? parsed : parsed.subscriptions;
      if (!Array.isArray(imported)) throw new Error(OTT.t("err.jsonArray"));
      if (!Array.isArray(parsed) && parsed.settings) importedSettings = parsed.settings;
    }
    const validated = imported.map(OTT.validateSubscription);
    if (!validated.length) throw new Error(OTT.t("err.emptyFile"));
    if (importedSettings) state.settings = OTT.normalizeState({ settings: importedSettings }).settings;
    await reconcileLanguage();
    const byId = new Map(state.subscriptions.map((item) => [item.id, item]));
    for (const item of validated) byId.set(item.id, item);
    state.subscriptions = [...byId.values()];
    await persist();
    refreshText();
    showToast(validated.length === 1 ? OTT.t("toast.importedOne") : OTT.t("toast.importedMany", { count: validated.length }));
  }

  function bindEvents() {
    $("#addButton").addEventListener("click", () => openDialog());
    document.querySelectorAll("[data-open-add]").forEach((button) => button.addEventListener("click", () => openDialog()));
    $("#closeDialog").addEventListener("click", () => els.dialog.close());
    $("#cancelDialog").addEventListener("click", () => els.dialog.close());
    $("#platformSelect").addEventListener("change", () => {
      const custom = $("#platformSelect").value === "__custom";
      $("#customNameField").hidden = !custom;
      $("#customName").required = custom;
      if (custom) $("#customName").focus();
    });
    $("#planSelect").addEventListener("change", updateRenewalFromPlan);
    $("#startDateInput").addEventListener("change", updateRenewalFromPlan);
    $("#renewalDateInput").addEventListener("input", () => { renewalTouched = true; });
    $("#subscriptionForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const platformValue = $("#platformSelect").value;
      const custom = platformValue === "__custom";
      const name = custom ? $("#customName").value.trim() : platformValue;
      const existing = state.subscriptions.find((item) => item.id === els.subscriptionId.value);
      try {
        const item = OTT.validateSubscription({
          id: existing?.id || OTT.id(),
          name,
          plan: $("#planSelect").value,
          price: $("#priceInput").value,
          active: $("#activeInput").checked,
          startDate: $("#startDateInput").value,
          renewalDate: $("#renewalDateInput").value,
          expirationDate: $("#expirationDateInput").value,
          reminderDays: $("#reminderSelect").value,
          custom: custom || existing?.custom || false,
          createdAt: existing?.createdAt
        });
        if (!item.renewalDate) throw new Error(OTT.t("err.renewalMissing"));
        if (item.expirationDate && item.renewalDate > item.expirationDate) throw new Error(OTT.t("err.renewalAfterExpiry"));
        if (existing) state.subscriptions = state.subscriptions.map((sub) => sub.id === item.id ? item : sub);
        else state.subscriptions.push(item);
        await persist();
        els.dialog.close();
        showToast(OTT.t(existing ? "toast.updated" : "toast.added"));
      } catch (error) {
        els.formError.textContent = error.message || OTT.t("err.saveFailed");
      }
    });
    els.subscriptionList.addEventListener("click", async (event) => {
      const button = event.target.closest("[data-action]");
      if (!button) return;
      const item = state.subscriptions.find((sub) => sub.id === button.dataset.id);
      if (!item) return;
      if (button.dataset.action === "edit") openDialog(item);
      if (button.dataset.action === "toggle") {
        if (OTT.isExpired(item)) {
          showToast(OTT.t("toast.expiredBlock"));
          return;
        }
        item.active = !item.active;
        await persist();
        showToast(OTT.t(item.active ? "toast.activated" : "toast.deactivated"));
      }
      if (button.dataset.action === "delete" && window.confirm(OTT.t("confirm.remove", { name: item.name }))) {
        state.subscriptions = state.subscriptions.filter((sub) => sub.id !== item.id);
        await persist();
        showToast(OTT.t("toast.removed"));
      }
    });
    els.subscriptionFilter.addEventListener("change", renderSubscriptions);
    els.currencySelect.addEventListener("change", async () => {
      state.settings.currency = els.currencySelect.value;
      await persist();
    });
    els.themeToggle.addEventListener("click", async () => {
      state.settings.theme = state.settings.theme === "dark" ? "light" : "dark";
      await persist();
    });
    els.budgetInput.addEventListener("change", async () => {
      const value = Number(els.budgetInput.value);
      if (!Number.isFinite(value) || value < 0) {
        showToast(OTT.t("budget.invalid"));
        els.budgetInput.value = String(state.settings.budget || "");
        return;
      }
      state.settings.budget = value;
      await persist();
    });
    $("#exportButton").addEventListener("click", () => {
      const choice = window.prompt(OTT.t("export.prompt"), "JSON");
      if (!choice) return;
      if (/^json$/i.test(choice.trim())) download("ott-subscriptions.json", "application/json", JSON.stringify(state, null, 2));
      else if (/^csv$/i.test(choice.trim())) download("ott-subscriptions.csv", "text/csv;charset=utf-8", toCsv(state.subscriptions));
      else showToast(OTT.t("export.invalid"));
    });
    $("#importButton").addEventListener("click", () => els.importFile.click());
    els.importFile.addEventListener("change", async () => {
      const [file] = els.importFile.files || [];
      if (!file) return;
      try { await importFile(file); }
      catch (error) { showToast(OTT.t("toast.importFailed", { reason: error.message || OTT.t("err.invalidFile") })); }
      finally { els.importFile.value = ""; }
    });
    $("#clearDataButton").addEventListener("click", async () => {
      if (!window.confirm(OTT.t("confirm.clear"))) return;
      state = OTT.normalizeState(OTT.DEFAULTS);
      await OTT.i18n.init("en");
      await persist();
      refreshText();
      els.budgetInput.value = "";
      showToast(OTT.t("toast.cleared"));
    });
    $("#spendingChart").addEventListener("pointermove", (event) => {
      const canvas = event.currentTarget;
      const bounds = canvas.getBoundingClientRect();
      const x = event.clientX - bounds.left;
      const y = event.clientY - bounds.top;
      const slice = chartSlices.find((item) => {
        const dx = x - item.centerX;
        const dy = y - item.centerY;
        const distance = Math.sqrt(dx * dx + dy * dy);
        let angle = Math.atan2(dy, dx);
        if (angle < -Math.PI / 2) angle += Math.PI * 2;
        return distance > item.radius - item.lineWidth && distance < item.radius && angle >= item.from && angle <= item.to;
      });
      if (!slice) { els.chartTooltip.style.display = "none"; return; }
      els.chartTooltip.textContent = OTT.t("chart.tooltip", { name: slice.name, amount: OTT.amount(slice.value, state.settings.currency), percent: Math.round(slice.percent) });
      els.chartTooltip.style.display = "block";
      els.chartTooltip.style.left = `${Math.min(bounds.width - 150, Math.max(0, x + 8))}px`;
      els.chartTooltip.style.top = `${Math.max(0, y - 27)}px`;
    });
    $("#spendingChart").addEventListener("pointerleave", () => { els.chartTooltip.style.display = "none"; });
    window.addEventListener("resize", () => drawChart(OTT.metrics(state.subscriptions)));
    els.languageSelect.addEventListener("change", () => changeLanguage(els.languageSelect.value));
    $("#translationSettingsButton").addEventListener("click", () => openKeyDialog(null));
    $("#closeKeyDialog").addEventListener("click", () => els.keyDialog.close());
    $("#cancelKeyDialog").addEventListener("click", () => els.keyDialog.close());
    $("#removeKeyButton").addEventListener("click", async () => {
      await chrome.storage.local.remove(API_KEY_STORAGE);
      els.keyDialog.close();
      showToast(OTT.t("lang.keyRemoved"));
    });
    $("#keyForm").addEventListener("submit", async (event) => {
      event.preventDefault();
      const key = normalizeApiKey($("#apiKeyInput").value);
      if (!key) {
        $("#keyError").textContent = OTT.t("lang.keyInvalid");
        return;
      }
      await chrome.storage.local.set({ [API_KEY_STORAGE]: key });
      els.keyDialog.close();
      if (pendingLanguage) {
        const code = pendingLanguage;
        pendingLanguage = null;
        els.languageSelect.value = code;
        await changeLanguage(code);
      } else showToast(OTT.t("lang.keySaved"));
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || (!changes.subscriptions && !changes.settings)) return;
      OTT.load().then(async (next) => {
        state = next;
        await reconcileLanguage();
        els.currencySelect.value = state.settings.currency;
        els.budgetInput.value = state.settings.budget || "";
        refreshText();
      }).catch((error) => console.error("Could not refresh subscription data", error));
    });
  }

  // Applies the active language to static text, dropdowns and all rendered sections.
  function refreshText() {
    OTT.i18n.apply();
    populateOptions();
    els.languageSelect.value = OTT.i18n.code;
    render();
  }

  // Falls back to English when the saved language has no valid cached translation (e.g. after an import).
  async function reconcileLanguage() {
    state.settings.language = await OTT.i18n.init(state.settings.language);
  }

  // Accepts a raw key or a pasted .env line such as `export GEMINI_API_KEY="..."`; returns "" if unusable.
  function normalizeApiKey(raw) {
    let value = String(raw || "").trim();
    const assignment = value.match(/[A-Za-z_][A-Za-z0-9_]*\s*=\s*("[^"]*"|'[^']*'|`[^`]*`|[^\s;,"'`]+)/);
    if (assignment) value = assignment[1];
    value = value.replace(/^(["'`])(.*)\1$/, "$2").trim();
    return /^[^\s"'<>]{20,256}$/.test(value) ? value : "";
  }

  async function getApiKey() {
    const stored = await chrome.storage.local.get(API_KEY_STORAGE);
    return typeof stored[API_KEY_STORAGE] === "string" ? stored[API_KEY_STORAGE] : "";
  }

  async function openKeyDialog(language) {
    pendingLanguage = language;
    $("#apiKeyInput").value = "";
    $("#keyError").textContent = "";
    $("#saveKeyButton").textContent = OTT.t(language ? "lang.keySave" : "lang.keySaveOnly");
    $("#removeKeyButton").hidden = !(await getApiKey());
    els.keyDialog.showModal();
  }

  // Translate and validate first; the interface only switches language once everything checks out.
  async function changeLanguage(code) {
    const previous = OTT.i18n.code;
    if (translating || code === previous) return;
    translating = true;
    els.languageSelect.disabled = true;
    const language = OTT.i18n.LANGUAGES.find((item) => item.code === code);
    try {
      if (code !== "en" && !(await OTT.i18n.getCached(code))) {
        const key = await getApiKey();
        if (!key) {
          els.languageSelect.value = previous;
          await openKeyDialog(code);
          return;
        }
        showToast(OTT.t("lang.translating", { language: language.label }), 60000);
        const record = await OTT.translator.translate(code, key);
        await OTT.i18n.saveCached(code, record);
      }
      await OTT.i18n.init(code);
      state.settings.language = code;
      await persist();
      refreshText();
      showToast(OTT.t("lang.done", { language: language.label }));
    } catch (error) {
      els.languageSelect.value = previous;
      showToast(OTT.t("lang.failed", { reason: error.message || OTT.t("lang.errNetwork") }), 6000);
      if (error.key === "lang.errKey") await openKeyDialog(code);
    } finally {
      translating = false;
      els.languageSelect.disabled = false;
    }
  }

  async function init() {
    try {
      state = await OTT.load();
      await reconcileLanguage();
      OTT.i18n.apply();
      populateOptions();
      els.languageSelect.value = OTT.i18n.code;
      els.currencySelect.value = state.settings.currency;
      els.budgetInput.value = state.settings.budget || "";
      bindEvents();
      render();
      if (window.location.hash === "#add") openDialog();
    } catch (error) {
      console.error("Could not load subscription data", error);
      showToast(OTT.t("err.loadFailed"));
    }
  }

  init();
})();
