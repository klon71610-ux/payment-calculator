
const STORAGE_KEY = "payment_calculator_v5";
const OLD_KEY = "payment_calculator_v3";
const MANUAL_KEY = "payment_calculator_manual_totals_v1";
const YEAR_KEY = "payment_calculator_selected_year";

const months = [
  "СІЧЕНЬ", "ЛЮТИЙ", "БЕРЕЗЕНЬ", "КВІТЕНЬ",
  "ТРАВЕНЬ", "ЧЕРВЕНЬ", "ЛИПЕНЬ", "СЕРПЕНЬ",
  "ВЕРЕСЕНЬ", "ЖОВТЕНЬ", "ЛИСТОПАД", "ГРУДЕНЬ"
];

let selectedYear = Math.max(
  2026,
  Number(localStorage.getItem(YEAR_KEY)) || 2026
);

let selectedMonth = null;
let selectedDay = null;

let data = JSON.parse(
  localStorage.getItem(STORAGE_KEY) ||
  localStorage.getItem(OLD_KEY) ||
  "{}"
);

let manualTotals = JSON.parse(
  localStorage.getItem(MANUAL_KEY) || "{}"
);

function saveData() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  localStorage.setItem(MANUAL_KEY, JSON.stringify(manualTotals));
  localStorage.setItem(YEAR_KEY, selectedYear);
}

function monthKey(year, month) {
  return `${year}-${month}`;
}

function dayKey(year, month, day) {
  return `${year}-${month}-${day}`;
}

function getDay(year, month, day) {
  return data[dayKey(year, month, day)] || {
    amount: 0,
    status: "",
    previousAmount: 0
  };
}

function getMonthDays(year, month) {
  return new Date(year, month + 1, 0).getDate();
}

function getMonthTotal(year, month) {
  const key = monthKey(year, month);

  if (manualTotals[key] !== undefined) {
    return Number(manualTotals[key]) || 0;
  }

  let total = 0;
  const days = getMonthDays(year, month);

  for (let day = 1; day <= days; day++) {
    total += Number(getDay(year, month, day).amount) || 0;
  }

  return total;
}

function getYearTotal(year) {
  let total = 0;

  for (let month = 0; month < 12; month++) {
    total += getMonthTotal(year, month);
  }

  return total;
}

function formatMoney(value) {
  return (Number(value) || 0).toLocaleString("uk-UA") + " ₴";
}

function renderMonths() {
  document.getElementById("yearLabel").textContent = selectedYear;
  document.getElementById("annualTotal").textContent =
    formatMoney(getYearTotal(selectedYear));

  const grid = document.getElementById("monthsGrid");
  grid.innerHTML = "";

  months.forEach((name, month) => {
    const card = document.createElement("button");
    card.type = "button";
    card.className = "month-card";

    card.innerHTML = `
      <span>${name}</span>
      <strong>${formatMoney(getMonthTotal(selectedYear, month))}</strong>
    `;

    card.addEventListener("click", () => {
      openMonth(month);
    });

    grid.appendChild(card);
  });
}

function openMonth(month) {
  selectedMonth = month;
  selectedDay = null;

  document.getElementById("monthsView").classList.add("hidden");
  document.getElementById("calendarView").classList.remove("hidden");

  document.getElementById("monthTitle").textContent =
    `${months[month]} ${selectedYear}`;

  renderCalendar();
  renderHistory();
}

function backToMonths() {
  document.getElementById("calendarView").classList.add("hidden");
  document.getElementById("monthsView").classList.remove("hidden");

  selectedMonth = null;
  selectedDay = null;

  renderMonths();
}

function renderCalendar() {
  if (selectedMonth === null) return;

  const calendar = document.getElementById("calendarDays");
  calendar.innerHTML = "";

  const firstDay = new Date(selectedYear, selectedMonth, 1).getDay();
  const offset = firstDay === 0 ? 6 : firstDay - 1;
  const days = getMonthDays(selectedYear, selectedMonth);

  for (let i = 0; i < offset; i++) {
    const empty = document.createElement("div");
    empty.className = "empty-day";
    calendar.appendChild(empty);
  }

  for (let day = 1; day <= days; day++) {
    const item = getDay(selectedYear, selectedMonth, day);

    const button = document.createElement("button");
    button.type = "button";
    button.className = "day";

    if (item.status === "1000") button.classList.add("red");
    if (item.status === "3333") button.classList.add("green");
    if (item.status === "mission-cancelled") button.classList.add("orange");
    if (item.status === "cancelled") button.classList.add("gray");

    if (selectedDay === day) {
      button.classList.add("selected");
    }

    button.innerHTML = `
      <span>${day}</span>
      <small>${item.amount ? item.amount : ""}</small>
    `;

    button.addEventListener("click", () => {
      selectedDay = day;
      renderCalendar();
    });

    calendar.appendChild(button);
  }

  document.getElementById("monthTotal").textContent =
    formatMoney(getMonthTotal(selectedYear, selectedMonth));
}

function setPayment(amount, status) {
  if (selectedMonth === null || selectedDay === null) {
    alert("Спочатку виберіть день у календарі.");
    return;
  }

  const key = dayKey(selectedYear, selectedMonth, selectedDay);

  data[key] = {
    amount,
    status,
    previousAmount: amount
  };

  delete manualTotals[monthKey(selectedYear, selectedMonth)];

  saveData();
  renderCalendar();
  renderHistory();
  renderMonths();
}

function cancelMission() {
  if (selectedMonth === null || selectedDay === null) {
    alert("Спочатку виберіть день у календарі.");
    return;
  }

  const key = dayKey(selectedYear, selectedMonth, selectedDay);
  const current = getDay(selectedYear, selectedMonth, selectedDay);

  if (current.status !== "3333") {
    alert("Відміна місії доступна лише для виплати 3333 ₴.");
    return;
  }

  data[key] = {
    amount: 1000,
    status: "mission-cancelled",
    previousAmount: 3333
  };

  delete manualTotals[monthKey(selectedYear, selectedMonth)];

  saveData();
  renderCalendar();
  renderHistory();
  renderMonths();
}

function cancelDay() {
  if (selectedMonth === null || selectedDay === null) {
    alert("Спочатку виберіть день у календарі.");
    return;
  }

  const key = dayKey(selectedYear, selectedMonth, selectedDay);
  const current = getDay(selectedYear, selectedMonth, selectedDay);

  data[key] = {
    amount: 0,
    status: "cancelled",
    previousAmount: current.amount || current.previousAmount || 0
  };

  delete manualTotals[monthKey(selectedYear, selectedMonth)];

  saveData();
  renderCalendar();
  renderHistory();
  renderMonths();
}

function editMonthTotal() {
  if (selectedMonth === null) return;

  const current = getMonthTotal(selectedYear, selectedMonth);

  const value = prompt(
    "Введіть нову загальну суму за місяць:",
    current
  );

  if (value === null) return;

  const amount = Number(value);

  if (!Number.isFinite(amount) || amount < 0) {
    alert("Введіть коректну суму.");
    return;
  }

  manualTotals[monthKey(selectedYear, selectedMonth)] = amount;

  saveData();
  renderCalendar();
  renderMonths();
}

function renderHistory() {
  const history = document.getElementById("history");

  if (selectedMonth === null) return;

  let records = [];

  for (let day = 1; day <= getMonthDays(selectedYear, selectedMonth); day++) {
    const item = getDay(selectedYear, selectedMonth, day);

    if (!item.status) continue;

    let description = "";

    if (item.status === "1000") description = "Виплата 1000 ₴";
    if (item.status === "3333") description = "Виплата 3333 ₴";
    if (item.status === "mission-cancelled") description = "Відміна місії — 1000 ₴";
    if (item.status === "cancelled") description = "Скасовано";

    records.push(`
      <div class="history-item">
        <strong>${day} ${months[selectedMonth]}</strong>
        <span>${description}</span>
      </div>
    `);
  }

  history.innerHTML = records.length
    ? records.reverse().join("")
    : "Записів поки немає.";
}

function changeYear(step) {
  selectedYear = Math.max(2026, selectedYear + step);
  saveData();
  renderMonths();
}

function buildAnnualReport() {
  let rows = "";

  for (let month = 0; month < 12; month++) {
    let daysHtml = "";

    for (let day = 1; day <= getMonthDays(selectedYear, month); day++) {
      const item = getDay(selectedYear, month, day);

      if (item.status) {
        let status = item.status;

        if (status === "1000") status = "1000 ₴";
        if (status === "3333") status = "3333 ₴";
        if (status === "mission-cancelled") status = "Відміна місії";
        if (status === "cancelled") status = "Скасовано";

        daysHtml += `
          <tr>
            <td>${day}</td>
            <td>${status}</td>
            <td>${formatMoney(item.amount)}</td>
          </tr>
        `;
      }
    }

    rows += `
      <section class="report-month">
        <h2>${months[month]}</h2>
        <p>Сума за місяць: <strong>${formatMoney(getMonthTotal(selectedYear, month))}</strong></p>
        <table>
          <thead>
            <tr><th>День</th><th>Операція</th><th>Сума</th></tr>
          </thead>
          <tbody>
            ${daysHtml || '<tr><td colspan="3">Операцій немає</td></tr>'}
          </tbody>
        </table>
      </section>
    `;
  }

  return `
    <div id="pdfReportView">
      <div class="report-toolbar">
        <button type="button" id="backToCalculator">← НАЗАД</button>
        <button type="button" id="savePdfButton">ЗБЕРЕГТИ PDF</button>
      </div>

      <div class="report-content">
        <h1>РІЧНИЙ ФІНАНСОВИЙ ЗВІТ</h1>
        <h2>ВИПЛАТИ ЗА ${selectedYear} РІК</h2>
        <div class="report-total">
          ЗАГАЛЬНА СУМА ЗА РІК:
          <strong>${formatMoney(getYearTotal(selectedYear))}</strong>
        </div>
        ${rows}
      </div>
    </div>
  `;
}

function exportAnnualPDF() {
  const app = document.querySelector(".app");

  if (!app) return;

  let report = document.getElementById("pdfReportView");

  if (!report) {
    report = document.createElement("div");
    report.id = "pdfReportView";
    app.appendChild(report);
  }

  report.outerHTML = buildAnnualReport();

  document.querySelector(".app").classList.add("report-mode");

  document.getElementById("backToCalculator").addEventListener("click", () => {
    document.querySelector(".app").classList.remove("report-mode");
    document.getElementById("pdfReportView")?.remove();
  });

  document.getElementById("savePdfButton").addEventListener("click", () => {
    window.print();
  });
}

document.getElementById("prevYear").addEventListener("click", () => {
  changeYear(-1);
});

document.getElementById("nextYear").addEventListener("click", () => {
  changeYear(1);
});

document.getElementById("backButton").addEventListener("click", backToMonths);

document.getElementById("btn1000").addEventListener("click", () => {
  setPayment(1000, "1000");
});

document.getElementById("btn3333").addEventListener("click", () => {
  setPayment(3333, "3333");
});

document.getElementById("btnCancel").addEventListener("click", cancelMission);
document.getElementById("btnZero").addEventListener("click", cancelDay);

document.getElementById("monthTotal").addEventListener("click", editMonthTotal);

document.getElementById("exportPDF").addEventListener("click", exportAnnualPDF);

renderMonths();
