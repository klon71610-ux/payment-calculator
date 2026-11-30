"use strict";

/*
 * Калькулятор виплат.
 * 1 000 ₴ = червоний день.
 * 3 333 ₴ = зелений день.
 * Відміна місії після 3 333 ₴ замінює виплату на 1 000 ₴.
 * Кожен день має одну поточну виплату; дані зберігаються локально.
 */

const STORAGE_KEY = "payment_calculator_v3";
const MONTHS = [
  "Січень", "Лютий", "Березень", "Квітень",
  "Травень", "Червень", "Липень", "Серпень",
  "Вересень", "Жовтень", "Листопад", "Грудень"
];
const WEEKDAYS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Нд"];
const AMOUNT_1000 = 1000;
const AMOUNT_3333 = 3333;
const today = new Date();
const currentYear = today.getFullYear();

let selectedMonth = null;
let selectedDay = today.getDate();
let payments = loadPayments();

function loadPayments() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const data = JSON.parse(raw);
    return data && typeof data === "object" && !Array.isArray(data) ? data : {};
  } catch (error) {
    console.error("Помилка читання збережених даних:", error);
    return {};
  }
}

function savePayments() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
    return true;
  } catch (error) {
    console.error("Помилка збереження:", error);
    alert("Не вдалося зберегти дані. Перевірте доступне місце на пристрої.");
    return false;
  }
}

function money(value) {
  return new Intl.NumberFormat("uk-UA", { maximumFractionDigits: 0 }).format(value) + " ₴";
}

function dateKey(month, day) {
  return `${currentYear}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function monthPrefix(month) {
  return `${currentYear}-${String(month + 1).padStart(2, "0")}-`;
}

function monthEntries(month) {
  const prefix = monthPrefix(month);
  return Object.entries(payments)
    .filter(([key, item]) => key.startsWith(prefix) && item && Number.isFinite(Number(item.amount)));
}

function monthTotal(month) {
  return monthEntries(month).reduce((sum, [, item]) => sum + Number(item.amount), 0);
}

function formatCount(count) {
  if (count === 1) return "1 відмітка";
  if (count >= 2 && count <= 4) return `${count} відмітки`;
  return `${count} відміток`;
}

function renderMonths() {
  const grid = document.getElementById("monthsGrid");
  grid.replaceChildren();

  MONTHS.forEach((name, index) => {
    const entries = monthEntries(index);
    const button = document.createElement("button");
    button.type = "button";
    button.className = "month-btn" + (entries.length ? " has-entries" : "");

    const title = document.createElement("span");
    title.textContent = name;

    const amount = document.createElement("span");
    amount.className = "month-amount";
    amount.textContent = money(monthTotal(index));

    button.append(title, amount);
    button.addEventListener("click", () => openMonth(index));
    grid.appendChild(button);
  });
}

function openMonth(month) {
  selectedMonth = month;
  const daysInMonth = new Date(currentYear, month + 1, 0).getDate();

  if (selectedMonth === today.getMonth()) {
    selectedDay = Math.min(today.getDate(), daysInMonth);
  } else {
    selectedDay = Math.min(selectedDay, daysInMonth);
  }

  document.getElementById("monthsView").classList.add("hidden");
  document.getElementById("monthDetailView").classList.remove("hidden");
  renderMonth();
}

function backToMonths() {
  selectedMonth = null;
  document.getElementById("monthDetailView").classList.add("hidden");
  document.getElementById("monthsView").classList.remove("hidden");
  renderMonths();
  renderTopCard();
}

function renderCalendar() {
  const grid = document.getElementById("calendarGrid");
  grid.replaceChildren();

  WEEKDAYS.forEach(label => {
    const weekday = document.createElement("div");
    weekday.className = "weekday";
    weekday.textContent = label;
    grid.appendChild(weekday);
  });

  const firstDay = new Date(currentYear, selectedMonth, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const daysInMonth = new Date(currentYear, selectedMonth + 1, 0).getDate();

  for (let i = 0; i < offset; i++) {
    const empty = document.createElement("div");
    empty.className = "day-btn empty";
    grid.appendChild(empty);
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const key = dateKey(selectedMonth, day);
    const payment = payments[key];
    const button = document.createElement("button");
    button.type = "button";
    button.className = "day-btn";

    if (day === selectedDay) button.classList.add("selected");
    if (day === today.getDate() && selectedMonth === today.getMonth()) {
      button.classList.add("today");
    }

    if (payment && Number(payment.amount) === AMOUNT_1000) {
      button.classList.add("status-1000");
    } else if (payment && Number(payment.amount) === AMOUNT_3333) {
      button.classList.add("status-3333");
    }

    const number = document.createElement("span");
    number.textContent = String(day);
    button.appendChild(number);

    if (payment) {
      const check = document.createElement("span");
      check.className = "day-check";
      check.textContent = "✓";
      check.setAttribute("aria-label", "Завдання відмічено");
      button.appendChild(check);

      const amount = document.createElement("span");
      amount.className = "day-amount";
      amount.textContent = new Intl.NumberFormat("uk-UA").format(payment.amount);
      button.appendChild(amount);
    }

    button.setAttribute("aria-label",
      payment ? `${day}: ${money(payment.amount)}, виконано` : `${day}: без відмітки`);

    button.addEventListener("click", () => {
      selectedDay = day;
      renderMonth();
    });
    grid.appendChild(button);
  }
}

function renderTopCard() {
  const totalElement = document.getElementById("monthTotal");
  const nameElement = document.getElementById("selectedMonthName");
  const countElement = document.getElementById("monthOperationCount");

  if (selectedMonth === null) {
    totalElement.textContent = "—";
    nameElement.textContent = "Оберіть місяць";
    countElement.textContent = "12 місяців";
    return;
  }

  const entries = monthEntries(selectedMonth);
  totalElement.textContent = money(monthTotal(selectedMonth));
  nameElement.textContent = MONTHS[selectedMonth];
  countElement.textContent = formatCount(entries.length);
}

function renderHistory() {
  const list = document.getElementById("historyList");
  const entries = monthEntries(selectedMonth).sort(([a], [b]) => b.localeCompare(a));

  list.replaceChildren();
  document.getElementById("historyCount").textContent = String(entries.length);

  if (!entries.length) {
    const empty = document.createElement("div");
    empty.className = "empty-history";
    empty.textContent = "За цей місяць відміток поки немає";
    list.appendChild(empty);
    return;
  }

  entries.forEach(([key, item]) => {
    const row = document.createElement("div");
    row.className = "history-item";

    const info = document.createElement("div");
    info.className = "history-info";

    const title = document.createElement("span");
    title.className = "history-title";
    title.textContent = item.type || "Виплата";

    const date = document.createElement("span");
    date.className = "history-date";
    const [, month, day] = key.split("-");
    date.textContent = `${Number(day)} ${MONTHS[Number(month) - 1]}`;

    const value = document.createElement("span");
    value.className = "history-value " +
      (Number(item.amount) === AMOUNT_1000 ? "status-1000" : "status-3333");
    value.textContent = money(Number(item.amount));

    info.append(title, date);
    row.append(info, value);
    list.appendChild(row);
  });
}

function renderSelectedDay() {
  const key = dateKey(selectedMonth, selectedDay);
  const item = payments[key];
  document.getElementById("selectedDate").textContent =
    `${selectedDay} ${MONTHS[selectedMonth]}`;
  document.getElementById("selectedDayAmount").textContent =
    item ? money(Number(item.amount)) : "Без відмітки";
}

function renderMonth() {
  if (selectedMonth === null) return;

  const days = new Date(currentYear, selectedMonth + 1, 0).getDate();
  document.getElementById("calendarMonth").textContent = MONTHS[selectedMonth];
  document.getElementById("monthDaysLabel").textContent = `${days} днів`;

  renderCalendar();
  renderSelectedDay();
  renderHistory();
  renderTopCard();
}

/* Встановлює поточний статус дня. Новий статус замінює попередній. */
function setSelectedDayPayment(amount, type) {
  if (selectedMonth === null) {
    alert("Спочатку оберіть місяць.");
    return;
  }

  const key = dateKey(selectedMonth, selectedDay);
  const previous = payments[key];

  payments[key] = {
    amount,
    type,
    updatedAt: new Date().toISOString()
  };

  if (!savePayments()) {
    if (previous) payments[key] = previous;
    else delete payments[key];
    return;
  }

  renderMonth();
}

function add1000() {
  setSelectedDayPayment(AMOUNT_1000, "Виплата 1 000 ₴");
}

function add3333() {
  setSelectedDayPayment(AMOUNT_3333, "Виплата 3 333 ₴");
}

/*
 * Відміна місії завжди встановлює 1 000 ₴.
 * Якщо раніше на день було встановлено 3 333 ₴,
 * сума автоматично змінюється на 1 000 ₴, а колір дня стає червоним.
 */
function cancelMission() {
  setSelectedDayPayment(AMOUNT_1000, "Відміна місії — 1 000 ₴");
}

function initialize() {
  document.getElementById("add1000").addEventListener("click", add1000);
  document.getElementById("add3333").addEventListener("click", add3333);
  document.getElementById("cancelMission").addEventListener("click", cancelMission);
  document.getElementById("backToMonths").addEventListener("click", backToMonths);

  renderMonths();
  renderTopCard();
}

initialize();
