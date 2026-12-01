
const STORAGE_KEY = "payment_calculator_v5";
const OLD_KEY = "payment_calculator_v3";
const MANUAL_KEY = "payment_calculator_manual_totals_v1";
const YEAR_KEY = "payment_calculator_selected_year";

const MIN_YEAR = 2026;

const months = [
  "Січень", "Лютий", "Березень", "Квітень",
  "Травень", "Червень", "Липень", "Серпень",
  "Вересень", "Жовтень", "Листопад", "Грудень"
];

function readStorage(key) {
  try {
    const value = JSON.parse(localStorage.getItem(key) || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? value : {};
  } catch {
    return {};
  }
}

let payments = readStorage(STORAGE_KEY);
let oldPayments = readStorage(OLD_KEY);
let manualTotals = readStorage(MANUAL_KEY);

const savedYear = Number(localStorage.getItem(YEAR_KEY));

let year = Number.isFinite(savedYear) && savedYear >= MIN_YEAR
  ? savedYear
  : MIN_YEAR;

let selectedMonth = new Date().getMonth();
let selectedDay = null;

// Перенесення старих записів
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

// Відображення року
function renderYear() {
  document.getElementById("yearLabel").textContent = year;

  localStorage.setItem(YEAR_KEY, String(year));

  document.getElementById("prevYear").disabled =
    year <= MIN_YEAR;

  document.getElementById("annualTotal").textContent =
    formatMoney(getYearTotal(year));

  renderMonths();

  if (!document.getElementById("calendarView").classList.contains("hidden")) {
    renderCalendar();
  }
}

// Місяці
function renderMonths() {
  const grid = document.getElementById("monthsGrid");
  grid.innerHTML = "";

  months.forEach((month, index) => {
    const card = document.createElement("button");
    card.type = "button";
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

// Відкриття місяця
function openMonth(index) {
  selectedMonth = index;
  selectedDay = null;

  document.getElementById("monthsView").classList.add("hidden");
  document.getElementById("calendarView").classList.remove("hidden");

  renderCalendar();
}

// Календар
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
    blank.type = "button";
    blank.className = "calendar-day";
    blank.disabled = true;
    calendar.appendChild(blank);
  }

  for (let day = 1; day <= days; day++) {
    const record = getPayment(year, selectedMonth, day);
    const button = document.createElement("button");

    button.type = "button";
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

// Запис виплати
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

// Скасування дня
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

// Відміна місії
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

// Редагування місячної суми
function editMonthTotal() {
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

  manualTotals[`${year}-${selectedMonth}`] = Number(value);

  saveManualTotals();
  renderYear();
}

// Історія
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

    item.textContent =
      `${day} ${months[selectedMonth]} — ${description}`;

    history.appendChild(item);
  }

  if (!found) {
    history.textContent = "Записів поки немає.";
  }
}

// Перемикання років
document.getElementById("prevYear").addEventListener("click", () => {
  if (year > MIN_YEAR) {
    year--;
    renderYear();
  }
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

// Кнопки
document.getElementById("monthTotal")
  .addEventListener("click", editMonthTotal);

document.getElementById("btn1000")
  .addEventListener("click", () => setPayment(1000));

document.getElementById("btn3333")
  .addEventListener("click", () => setPayment(3333));

document.getElementById("btnCancel")
  .addEventListener("click", cancelMission);

document.getElementById("btnZero")
  .addEventListener("click", cancelPayment);


// ==================================================
// PDF ЗВІТ
// ==================================================

function exportAnnualPDF() {
  const reportYear = year;
  const monthlyRows = [];
  const dailyRows = [];

  const annualTotal = getYearTotal(reportYear);

  for (let month = 0; month < 12; month++) {
    const total = getMonthTotal(reportYear, month);

    monthlyRows.push(`
      <tr>
        <td>${months[month]}</td>
        <td>${formatMoney(total)}</td>
      </tr>
    `);

    const days = new Date(reportYear, month + 1, 0).getDate();

    for (let day = 1; day <= days; day++) {
      const record = getPayment(reportYear, month, day);
      if (!record) continue;

      let status = "Виплата";

      if (record.status === "cancelled") {
        status = `Скасовано (попередньо ${formatMoney(record.previousAmount || 0)})`;
      } else if (record.status === "mission-cancelled") {
        status = "Відміна місії";
      } else if (Number(record.amount) === 1000) {
        status = "Виплата 1000 ₴";
      } else if (Number(record.amount) === 3333) {
        status = "Виплата 3333 ₴";
      }

      dailyRows.push(`
        <tr>
          <td>${String(day).padStart(2, "0")}.${String(month + 1).padStart(2, "0")}.${reportYear}</td>
          <td>${status}</td>
          <td>${formatMoney(record.amount)}</td>
        </tr>
      `);
    }
  }

  const report = `
<!DOCTYPE html>
<html lang="uk">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PAYMENT_REPORT_${reportYear}</title>

<style>
body {
  font-family: Arial, sans-serif;
  color: #222;
  padding: 20px;
  font-size: 12px;
}

h1 {
  text-align: center;
  color: #66764b;
}

h2 {
  margin-top: 30px;
  border-bottom: 2px solid #66764b;
  padding-bottom: 8px;
}

.toolbar {
  display: flex;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 25px;
}

.toolbar button {
  padding: 12px;
  border: 1px solid #66764b;
  border-radius: 7px;
  background: #303a2d;
  color: white;
  font-weight: bold;
}

.total {
  text-align: center;
  font-size: 24px;
  font-weight: bold;
  margin: 25px 0;
  padding: 20px;
  background: #e5e9df;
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
  body {
    padding: 0;
  }

  .toolbar {
    display: none !important;
  }

  tr {
    break-inside: avoid;
  }
}
</style>
</head>

<body>

<div class="toolbar">
  <button type="button" id="backToCalculator">
    ← НАЗАД ДО КАЛЬКУЛЯТОРА
  </button>

  <button type="button" id="savePdfButton">
    ↓ ЗБЕРЕГТИ PDF
  </button>
</div>

<h1>PAYMENT CALCULATOR</h1>

<h2>РІЧНИЙ ЗВІТ ЗА ${reportYear} РІК</h2>

<div class="total">
  ЗАГАЛЬНА СУМА: ${formatMoney(annualTotal)}
</div>

<h2>ПІДСУМКИ ЗА МІСЯЦЯМИ</h2>

<table>
<tr><th>Місяць</th><th>Сума</th></tr>
${monthlyRows.join("")}
</table>

<h2>ДЕТАЛІЗАЦІЯ ЗА ДНЯМИ</h2>

<table>
<tr><th>Дата</th><th>Статус</th><th>Сума</th></tr>
${dailyRows.join("")}
</table>

</body>
</html>
`;

  // Відкриваємо звіт у новій вкладці
  const printWindow = window.open("", "_blank");

  if (!printWindow) {
    alert("Браузер заблокував нове вікно. Дозволь спливаючі вікна або відкрий сайт у Safari.");
    return;
  }

  printWindow.document.open();
  printWindow.document.write(report);
  printWindow.document.close();

  // Кнопка повернення
  printWindow.document.getElementById("backToCalculator")
    .addEventListener("click", () => {
      printWindow.location.href = "./";
    });

  // Друк запускається безпосередньо після натискання кнопки
  printWindow.document.getElementById("savePdfButton")
    .addEventListener("click", () => {
      printWindow.focus();
      printWindow.print();
    });
}

// Кнопка PDF
document.getElementById("exportPDF")
  .addEventListener("click", exportAnnualPDF);

// Запуск калькулятора
renderYear();

