
const STORAGE_KEY = "payment_calculator_v5";
const OLD_KEY = "payment_calculator_v3";
const MANUAL_KEY = "payment_calculator_manual_totals_v1";
const YEAR_KEY = "payment_calculator_selected_year";

const months = [
  "Січень", "Лютий", "Березень", "Квітень",
  "Травень", "Червень", "Липень", "Серпень",
  "Вересень", "Жовтень", "Листопад", "Грудень"
];

let year = Number(localStorage.getItem(YEAR_KEY)) || new Date().getFullYear();
let selectedMonth = new Date().getMonth();
let selectedDay = null;

function readStorage(key, fallback) {
  try {
    const value = JSON.parse(localStorage.getItem(key));
    return value && typeof value === "object" ? value : fallback;
  } catch {
    return fallback;
  }
}

let payments = readStorage(STORAGE_KEY, {});
let oldPayments = readStorage(OLD_KEY, {});
let manualTotals = readStorage(MANUAL_KEY, {});

// Перенесення старих записів без видалення старого сховища
if (Object.keys(oldPayments).length) {
  Object.keys(oldPayments).forEach(key => {
    if (!(key in payments)) {
      payments[key] = oldPayments[key];
    }
  });
  savePayments();
}

function savePayments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
}

function saveManual() {
  localStorage.setItem(MANUAL_KEY, JSON.stringify(manualTotals));
}

function dateKey(y, m, d) {
  return `${y}-${m}-${d}`;
}

function getPayment(y, m, d) {
  const value = payments[dateKey(y, m, d)];

  if (typeof value === "number") {
    return { amount: value, status: "paid" };
  }

  if (value && typeof value === "object") {
    return value;
  }

  return null;
}

function getMonthTotal(y, m) {
  const manualKey = `${y}-${m}`;

  if (Object.prototype.hasOwnProperty.call(manualTotals, manualKey)) {
    return Number(manualTotals[manualKey]) || 0;
  }

  const days = new Date(y, m + 1, 0).getDate();
  let total = 0;

  for (let d = 1; d <= days; d++) {
    const record = getPayment(y, m, d);
    if (record) total += Number(record.amount) || 0;
  }

  return total;
}

function formatMoney(value) {
  return (Number(value) || 0).toLocaleString("uk-UA") + " ₴";
}

function renderYear() {
  document.getElementById("yearLabel").textContent = year;
  localStorage.setItem(YEAR_KEY, year);
  renderMonths();
  if (!document.getElementById("calendarView").classList.contains("hidden")) {
    renderCalendar();
  }
}

function renderMonths() {
  const grid = document.getElementById("monthsGrid");
  grid.innerHTML = "";

  months.forEach((month, index) => {
    const card = document.createElement("button");
    card.className = "month-card";
    card.innerHTML = `
      ${month}
      <strong>${formatMoney(getMonthTotal(year, index))}</strong>
    `;

    card.addEventListener("click", () => openMonth(index));
    grid.appendChild(card);
  });
}

function openMonth(index) {
  selectedMonth = index;
  selectedDay = null;

  document.getElementById("monthsView").classList.add("hidden");
  document.getElementById("calendarView").classList.remove("hidden");

  renderCalendar();
}

function renderCalendar() {
  document.getElementById("monthTitle").textContent =
    `${months[selectedMonth]} ${year}`;

  document.getElementById("monthTotal").textContent =
    formatMoney(getMonthTotal(year, selectedMonth));

  const calendar = document.getElementById("calendarDays");
  calendar.innerHTML = "";

  const firstDay = new Date(year, selectedMonth, 1).getDay();
  const offset = (firstDay + 6) % 7;
  const days = new Date(year, selectedMonth + 1, 0).getDate();

  for (let i = 0; i < offset; i++) {
    const blank = document.createElement("button");
    blank.className = "calendar-day";
    blank.disabled = true;
    calendar.appendChild(blank);
  }

  for (let day = 1; day <= days; day++) {
    const record = getPayment(year, selectedMonth, day);
    const button = document.createElement("button");

    button.className = "calendar-day";
    button.textContent = day;

    if (record) {
      if (record.status === "cancelled" || Number(record.amount) === 0) {
        button.classList.add("cancelled");
      } else if (record.status === "mission-cancelled") {
        button.classList.add("mission-cancelled");
      } else if (Number(record.amount) === 1000) {
        button.classList.add("paid1000");
      } else if (Number(record.amount) === 3333) {
        button.classList.add("paid3333");
      }
    }

    if (selectedDay === day) {
      button.classList.add("selected");
    }

    button.addEventListener("click", () => {
      selectedDay = day;
      renderCalendar();
    });

    calendar.appendChild(button);
  }

  renderHistory();
}

function requireSelectedDay() {
  if (!selectedDay) {
    alert("Спочатку виберіть число в календарі.");
    return false;
  }
  return true;
}

function setPayment(amount, status = "paid") {
  if (!requireSelectedDay()) return;

  payments[dateKey(year, selectedMonth, selectedDay)] = {
    amount,
    status,
    updatedAt: new Date().toISOString()
  };

  savePayments();
  delete manualTotals[`${year}-${selectedMonth}`];
  saveManual();
  renderCalendar();
  renderMonths();
}

function cancelPayment() {
  if (!requireSelectedDay()) return;

  const key = dateKey(year, selectedMonth, selectedDay);
  const oldRecord = getPayment(year, selectedMonth, selectedDay);
  const oldAmount = oldRecord ? Number(oldRecord.amount) || 0 : 0;

  if (oldAmount === 0 && oldRecord?.status === "cancelled") {
    alert("Цей день уже скасовано.");
    return;
  }

  payments[key] = {
    amount: 0,
    status: "cancelled",
    previousAmount: oldAmount,
    updatedAt: new Date().toISOString()
  };

  savePayments();
  delete manualTotals[`${year}-${selectedMonth}`];
  saveManual();
  renderCalendar();
  renderMonths();
}

function cancelMission() {
  if (!requireSelectedDay()) return;

  const record = getPayment(year, selectedMonth, selectedDay);

  if (!record || Number(record.amount) !== 3333) {
    alert("Відміна місії доступна для дня з виплатою 3333 ₴.");
    return;
  }

  payments[dateKey(year, selectedMonth, selectedDay)] = {
    amount: 1000,
    status: "mission-cancelled",
    previousAmount: 3333,
    updatedAt: new Date().toISOString()
  };

  savePayments();
  delete manualTotals[`${year}-${selectedMonth}`];
  saveManual();
  renderCalendar();
  renderMonths();
}

function renderHistory() {
  const history = document.getElementById("history");
  history.innerHTML = "";

  const days = new Date(year, selectedMonth + 1, 0).getDate();
  let found = false;

  for (let day = 1; day <= days; day++) {
    const record = getPayment(year, selectedMonth, day);
    if (!record) continue;

    found = true;

    const item = document.createElement("div");
    item.className = "history-item";

    let description = formatMoney(record.amount);

    if (record.status === "cancelled") {
      description = `Скасовано: ${formatMoney(record.previousAmount || 0)}`;
    } else if (record.status === "mission-cancelled") {
      description = "Відміна місії: 1000 ₴ замість 3333 ₴";
    }

    item.textContent = `${day} ${months[selectedMonth]} — ${description}`;
    history.appendChild(item);
  }

  if (!found) {
    history.textContent = "Записів поки немає.";
  }
}

document.getElementById("prevYear").addEventListener("click", () => {
  year--;
  renderYear();
});

document.getElementById("nextYear").addEventListener("click", () => {
  year++;
  renderYear();
});

document.getElementById("backButton").addEventListener("click", () => {
  document.getElementById("calendarView").classList.add("hidden");
  document.getElementById("monthsView").classList.remove("hidden");
  selectedDay = null;
  renderMonths();
});

document.getElementById("btn1000").addEventListener("click", () => {
  setPayment(1000);
});

document.getElementById("btn3333").addEventListener("click", () => {
  setPayment(3333);
});

document.getElementById("btnCancel").addEventListener("click", cancelMission);
document.getElementById("btnZero").addEventListener("click", cancelPayment);

document.getElementById("saveManual").addEventListener("click", () => {
  const input = document.getElementById("manualAmount");
  const value = input.value.trim();

  if (value === "" || !Number.isFinite(Number(value)) || Number(value) < 0) {
    alert("Введіть коректну суму.");
    return;
  }

  manualTotals[`${year}-${selectedMonth}`] = Number(value);
  saveManual();
  renderCalendar();
  renderMonths();
  input.value = "";
});

document.getElementById("autoTotal").addEventListener("click", () => {
  delete manualTotals[`${year}-${selectedMonth}`];
  saveManual();
  renderCalendar();
  renderMonths();
});

renderYear();
