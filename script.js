
const STORAGE_KEY = "payment_calculator_v5";
const OLD_KEY = "payment_calculator_v3";
const MANUAL_KEY = "payment_calculator_manual_totals_v1";
const YEAR_KEY = "payment_calculator_selected_year";

const months = [
  "Січень", "Лютий", "Березень", "Квітень",
  "Травень", "Червень", "Липень", "Серпень",
  "Вересень", "Жовтень", "Листопад", "Грудень"
];

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value
      : {};
  } catch {
    return {};
  }
}

let payments = readStorage(STORAGE_KEY);
let oldPayments = readStorage(OLD_KEY);
let manualTotals = readStorage(MANUAL_KEY);

let year = Number(localStorage.getItem(YEAR_KEY)) ||
  new Date().getFullYear();

let selectedMonth = new Date().getMonth();
let selectedDay = null;

// Перенесення старих записів, не видаляючи попереднє сховище
Object.keys(oldPayments).forEach(key => {
  if (!(key in payments)) {
    payments[key] = oldPayments[key];
  }
});

function savePayments() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payments));
}

function saveManualTotals() {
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

function formatMoney(value) {
  return (Number(value) || 0).toLocaleString("uk-UA") + " ₴";
}

function getMonthTotal(y, m) {
  const key = `${y}-${m}`;

  // Якщо місячну суму відредагували вручну — використовуємо її
  if (Object.prototype.hasOwnProperty.call(manualTotals, key)) {
    return Number(manualTotals[key]) || 0;
  }

  const days = new Date(y, m + 1, 0).getDate();
  let total = 0;

  for (let d = 1; d <= days; d++) {
    const record = getPayment(y, m, d);
    if (record) total += Number(record.amount) || 0;
  }

  return total;
}

function getYearTotal(y) {
  let total = 0;

  for (let m = 0; m < 12; m++) {
    total += getMonthTotal(y, m);
  }

  return total;
}

function renderYear() {
  document.getElementById("yearLabel").textContent = year;
  localStorage.setItem(YEAR_KEY, String(year));

  document.getElementById("annualTotal").textContent =
    formatMoney(getYearTotal(year));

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

    const name = document.createElement("span");
    name.textContent = month;

    const amount = document.createElement("strong");
    amount.textContent = formatMoney(getMonthTotal(year, index));

    card.append(name, amount);

    card.addEventListener("click", () => openMonth(index));
    grid.appendChild(card);
  });

  document.getElementById("annualTotal").textContent =
    formatMoney(getYearTotal(year));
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

function clearMonthlyOverride() {
  delete manualTotals[`${year}-${selectedMonth}`];
  saveManualTotals();
}

function setPayment(amount, status = "paid") {
  if (!requireSelectedDay()) return;

  payments[dateKey(year, selectedMonth, selectedDay)] = {
    amount,
    status,
    updatedAt: new Date().toISOString()
  };

  savePayments();
  clearMonthlyOverride();
  renderYear();
}

function cancelPayment() {
  if (!requireSelectedDay()) return;

  const key = dateKey(year, selectedMonth, selectedDay);
  const oldRecord = getPayment(year, selectedMonth, selectedDay);
  const oldAmount = oldRecord ? Number(oldRecord.amount) || 0 : 0;

  if (oldRecord?.status === "cancelled") {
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
  clearMonthlyOverride();
  renderYear();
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
  clearMonthlyOverride();
  renderYear();
}

function editMonthTotal() {
  const key = `${year}-${selectedMonth}`;
  const current = getMonthTotal(year, selectedMonth);

  const answer = prompt(
    `Зміна загальної суми за ${months[selectedMonth]} ${year}.\nВведіть нову суму:`,
    String(current)
  );

  if (answer === null) return;

  const value = answer.trim().replace(",", ".");

  if (value === "" || !Number.isFinite(Number(value)) || Number(value) < 0) {
    alert("Введіть коректну суму.");
    return;
  }

  manualTotals[key] = Number(value);
  saveManualTotals();

  renderYear();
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

// Перемикання років
document.getElementById("prevYear").addEventListener("click", () => {
  year--;
  renderYear();
});

document.getElementById("nextYear").addEventListener("click", () => {
  year++;
  renderYear();
});

// Повернення до місяців
document.getElementById("backButton").addEventListener("click", () => {
  document.getElementById("calendarView").classList.add("hidden");
  document.getElementById("monthsView").classList.remove("hidden");
  selectedDay = null;
  renderYear();
});

// Редагування тільки загальної суми місяця
document.getElementById("monthTotal").addEventListener("click", editMonthTotal);

// Денна виплата
document.getElementById("btn1000").addEventListener("click", () => {
  setPayment(1000);
});

document.getElementById("btn3333").addEventListener("click", () => {
  setPayment(3333);
});

document.getElementById("btnCancel").addEventListener("click", cancelMission);
document.getElementById("btnZero").addEventListener("click", cancelPayment);

// Запуск
renderYear();

function exportAnnualPDF() {
  const year = Number(
    localStorage.getItem("payment_calculator_selected_year")
  ) || new Date().getFullYear();

  const payments = JSON.parse(
    localStorage.getItem("payment_calculator_v5") || "{}"
  );

  const manualTotals = JSON.parse(
    localStorage.getItem("payment_calculator_manual_totals_v1") || "{}"
  );

  const months = [
    "Січень", "Лютий", "Березень", "Квітень",
    "Травень", "Червень", "Липень", "Серпень",
    "Вересень", "Жовтень", "Листопад", "Грудень"
  ];

  let annualTotal = 0;
  let monthlyRows = "";
  let dailyRows = "";

  for (let month = 1; month <= 12; month++) {
    let total = 0;

    for (const [key, value] of Object.entries(payments)) {
      const parts = key.split("-").map(Number);

      if (parts[0] !== year || parts[1] !== month) continue;

      const amount = typeof value === "number"
        ? value
        : Number(value.amount || 0);

      total += amount;
    }

    const manualKey = `${year}-${month}`;

    if (Object.prototype.hasOwnProperty.call(manualTotals, manualKey)) {
      total = Number(manualTotals[manualKey]) || 0;
    }

    annualTotal += total;

    monthlyRows += `
      <tr>
        <td>${months[month - 1]}</td>
        <td>${total.toLocaleString("uk-UA")} ₴</td>
      </tr>
    `;

    for (const [key, value] of Object.entries(payments)) {
      const parts = key.split("-").map(Number);

      if (parts[0] !== year || parts[1] !== month) continue;

      const day = parts[2];
      const amount = typeof value === "number"
        ? value
        : Number(value.amount || 0);

      let status = "Виплата";

      if (value && value.status === "cancelled") {
        status = `Скасовано (попередньо: ${value.previousAmount || 0} ₴)`;
      } else if (value && value.status === "cancelled") {
        status = "Скасовано";
      } else if (amount === 1000) {
        status = "1000 ₴";
      } else if (amount === 3333) {
        status = "3333 ₴";
      }

      dailyRows += `
        <tr>
          <td>${String(day).padStart(2, "0")}.${String(month).padStart(2, "0")}.${year}</td>
          <td>${status}</td>
          <td>${amount.toLocaleString("uk-UA")} ₴</td>
        </tr>
      `;
    }
  }

  const report = `
  <!DOCTYPE html>
  <html lang="uk">
  <head>
    <meta charset="UTF-8">
    <title>PAYMENT REPORT ${year}</title>
    <style>
      body {
        font-family: Arial, sans-serif;
        color: #222;
        padding: 25px;
      }
      h1, h2 { text-align: center; }
      h1 { color: #66764b; }
      .total {
        text-align: center;
        font-size: 24px;
        font-weight: bold;
        margin: 25px 0;
      }
      table {
        width: 100%;
        border-collapse: collapse;
        margin-bottom: 25px;
      }
      th, td {
        border: 1px solid #aaa;
        padding: 8px;
        text-align: left;
      }
      th {
        background: #e5e9df;
      }
      @media print {
        body { padding: 0; }
      }
    </style>
  </head>
  <body>
    <h1>PAYMENT CALCULATOR</h1>
    <h2>Річний звіт за ${year} рік</h2>

    <div class="total">
      Загальна сума: ${annualTotal.toLocaleString("uk-UA")} ₴
    </div>

    <h2>Підсумки за місяцями</h2>
    <table>
      <tr><th>Місяць</th><th>Сума</th></tr>
      ${monthlyRows}
    </table>

    <h2>Деталізація за днями</h2>
    <table>
      <tr><th>Дата</th><th>Статус</th><th>Сума</th></tr>
      ${dailyRows}
    </table>
  </body>
  </html>
  `;

  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("Дозволь відкриття нового вікна для створення PDF.");
    return;
  }

  printWindow.document.open();
  printWindow.document.write(report);
  printWindow.document.close();

  printWindow.onload = function () {
    printWindow.focus();
    printWindow.print();
  };
}
