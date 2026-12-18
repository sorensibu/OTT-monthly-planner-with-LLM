importScripts("i18n.js");

const DURATION = { monthly: 1, quarterly: 3, "half-yearly": 6, annual: 12 };

function dateOnly(value) {
  if (!value) return null;
  const date = new Date(`${value}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

function localDate(date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
}

function dateAtOffset(base, months) {
  const date = new Date(base);
  const day = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + months);
  date.setDate(Math.min(day, new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate()));
  return date;
}

function nextCycleAfter(base, current, period) {
  const anchor = dateOnly(base);
  const currentDate = dateOnly(current);
  if (!anchor || !currentDate) return null;
  let offset = 0;
  let candidate = dateAtOffset(anchor, offset);
  while (candidate <= currentDate) {
    offset += period;
    candidate = dateAtOffset(anchor, offset);
  }
  return candidate;
}

function scheduleOne(subscription, renewal) {
  const reminder = new Date(renewal);
  reminder.setDate(reminder.getDate() - Math.max(0, Number(subscription.reminderDays) || 0));
  const when = reminder.getTime() > Date.now() ? reminder.getTime() : Date.now() + 5000;
  chrome.alarms.create(`renewal:${encodeURIComponent(subscription.id)}:${localDate(renewal)}`, { when });
}

async function scheduleReminders() {
  const { subscriptions = [] } = await chrome.storage.local.get("subscriptions");
  await new Promise((resolve) => chrome.alarms.clearAll(resolve));
  const now = new Date();
  for (const sub of subscriptions) {
    if (!sub.active || !sub.renewalDate) continue;
    if (sub.expirationDate && sub.expirationDate < localDate(now)) continue;
    const renewal = dateOnly(sub.renewalDate);
    const period = DURATION[sub.plan];
    if (!renewal || !period) continue;
    const nextRenewal = nextCycleAfter(sub.renewalDate, localDate(new Date(now.getTime() - 86400000)), period) || renewal;
    if (sub.expirationDate && localDate(nextRenewal) > sub.expirationDate) continue;
    scheduleOne(sub, nextRenewal);
  }
}

chrome.runtime.onInstalled.addListener(() => {
  scheduleReminders().catch((error) => console.error("Could not schedule renewal reminders", error));
});
chrome.runtime.onStartup.addListener(() => {
  scheduleReminders().catch((error) => console.error("Could not schedule renewal reminders", error));
});
chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.subscriptions) {
    scheduleReminders().catch((error) => console.error("Could not update renewal reminders", error));
  }
});
chrome.alarms.onAlarm.addListener(async (alarm) => {
  if (!alarm.name.startsWith("renewal:")) return;
  const [encodedId, dueDate] = alarm.name.slice("renewal:".length).split(":");
  const id = encodedId ? decodeURIComponent(encodedId) : "";
  if (!id || !dueDate) return;
  const { subscriptions = [] } = await chrome.storage.local.get("subscriptions");
  const subscription = subscriptions.find((item) =>
    item.id === id && item.active && (!item.expirationDate || item.expirationDate >= localDate(new Date())));
  if (!subscription) return;
  try {
    const { settings } = await chrome.storage.local.get("settings");
    await OTT.i18n.init(settings?.language);
    const due = dateOnly(dueDate);
    const planLabel = OTT.t(`plan.${subscription.plan}`);
    await chrome.notifications.create(`renewal-notice:${id}`, {
      type: "basic",
      iconUrl: "icons/icon128.png",
      title: OTT.t("notify.title", { name: subscription.name }),
      message: due
        ? OTT.t("notify.body", { plan: planLabel, date: new Intl.DateTimeFormat(OTT.locale, { dateStyle: "medium" }).format(due) })
        : OTT.t("notify.bodyNoDate"),
      priority: 1
    });
  } catch (error) {
    console.error("Could not show renewal notification", error);
  }
  const period = DURATION[subscription.plan];
  if (period) {
    const nextRenewal = nextCycleAfter(subscription.renewalDate, dueDate, period);
    if (nextRenewal && (!subscription.expirationDate || localDate(nextRenewal) <= subscription.expirationDate)) {
      scheduleOne(subscription, nextRenewal);
    }
  }
});
