const STORAGE_KEY = "financas-gestao-v1";
const FIREBASE_CONFIG = {
  apiKey: "AIzaSyCdIlyUu_v_fAQC-AOvMsd9PUa1Xhq6aKQ",
  authDomain: "aposta-42360.firebaseapp.com",
  projectId: "aposta-42360",
  storageBucket: "aposta-42360.firebasestorage.app",
  messagingSenderId: "180037607224",
  appId: "1:180037607224:web:5df07c67f3e3bef1796bcd",
  measurementId: "G-Q2EMC11FCC"
};

const form = document.getElementById("entryForm");
const entryType = document.getElementById("entryType");
const entryAmount = document.getElementById("entryAmount");
const entryDate = document.getElementById("entryDate");
const entryReason = document.getElementById("entryReason");
const monthFilter = document.getElementById("monthFilter");
const entriesList = document.getElementById("entriesList");
const totalExpenses = document.getElementById("totalExpenses");
const totalProfits = document.getElementById("totalProfits");
const revenueValue = document.getElementById("revenueValue");
const revenueCard = document.getElementById("revenueCard");
const monthLabel = document.getElementById("monthLabel");
const syncStatus = document.getElementById("syncStatus");

let entries = [];
let selectedMonth = getCurrentMonth();
let firebaseReady = false;
let firestore = null;

initializeFirebase();
localStorage.removeItem(STORAGE_KEY);
entries = [];
render();
loadEntriesFromFirebase();

function updateSyncStatus(message, isError = false) {
  if (!syncStatus) return;
  syncStatus.textContent = message;
  syncStatus.style.color = isError ? "#ff5c7a" : "#4a90e2";
}

function initializeFirebase() {
  if (!window.firebase) {
    updateSyncStatus("Firebase SDK não carregado. Verifique se o script do Firebase foi incluído.", true);
    return;
  }

  try {
    if (!firebase.apps.length) {
      firebase.initializeApp(FIREBASE_CONFIG);
    }
    firestore = firebase.firestore();
    firebaseReady = true;
    updateSyncStatus("Conectado ao Firestore. Sincronizando dados...");
  } catch (error) {
    console.error("Falha ao inicializar o Firestore.", error);
    updateSyncStatus("Não foi possível conectar ao Firestore.", true);
  }
}

function loadEntriesFromFirebase() {
  if (!firebaseReady || !firestore) {
    entries = [];
    render();
    updateSyncStatus("Firestore não disponível. Nenhum dado será carregado.", true);
    return;
  }

  firestore.collection("entries")
    .orderBy("date", "desc")
    .onSnapshot(
      (snapshot) => {
        entries = snapshot.docs.map((doc) => ({ id: doc.id, ...doc.data() }));
        render();
        updateSyncStatus("Dados sincronizados com o Firestore.");
      },
      (error) => {
        console.error("Falha ao buscar dados do Firestore.", error);
        updateSyncStatus("Não foi possível carregar os dados do Firestore.", true);
      }
    );
}

function saveEntriesToFirebase() {
  if (!firebaseReady || !firestore) {
    updateSyncStatus("Firestore ainda não está pronto para salvar.", true);
    return;
  }

  const item = entries[0];
  if (!item) {
    return;
  }

  firestore.collection("entries").doc(item.id).set(item)
    .then(() => {
      updateSyncStatus("Informações salvas no Firestore.");
      console.log("Dados enviados para o Firestore:", item);
    })
    .catch((error) => {
      console.error("Falha ao salvar no Firestore.", error);
      updateSyncStatus("Não foi possível salvar no Firestore.", true);
    });
}

function saveEntries() {
  saveEntriesToFirebase();
}

function clearAllEntries() {
  entries = [];
  localStorage.removeItem(STORAGE_KEY);
  if (firebaseReady && firestore) {
    firestore.collection("entries").get().then((snapshot) => {
      const batch = firebase.firestore().batch();
      snapshot.docs.forEach((doc) => batch.delete(doc.ref));
      return batch.commit();
    }).then(() => {
      updateSyncStatus("Dados limpos no Firestore.");
    }).catch((error) => {
      console.error("Falha ao limpar o Firestore.", error);
      updateSyncStatus("Não foi possível limpar o Firestore.", true);
    });
  }
  render();
}

function getCurrentMonth() {
  return new Date().toISOString().slice(0, 7);
}

function formatCurrency(value) {
  return new Intl.NumberFormat("pt-BR", {
    style: "currency",
    currency: "BRL",
  }).format(value);
}

function formatMonthLabel(monthKey) {
  if (!monthKey || monthKey === "all") {
    return "Todos os meses";
  }

  const [year, month] = monthKey.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat("pt-BR", {
    month: "long",
    year: "numeric",
  }).format(date);
}

function getMonthKey(date) {
  return date.slice(0, 7);
}

function populateMonthOptions() {
  const months = [...new Set(entries.map((item) => getMonthKey(item.date)))].sort().reverse();
  const currentMonth = getCurrentMonth();

  if (!months.includes(currentMonth)) {
    months.unshift(currentMonth);
  }

  monthFilter.innerHTML = "";
  const allOption = document.createElement("option");
  allOption.value = "all";
  allOption.textContent = "Todos os meses";
  monthFilter.appendChild(allOption);

  months.forEach((monthKey) => {
    const option = document.createElement("option");
    option.value = monthKey;
    option.textContent = formatMonthLabel(monthKey);
    monthFilter.appendChild(option);
  });

  if (months.includes(selectedMonth)) {
    monthFilter.value = selectedMonth;
  } else {
    monthFilter.value = "all";
    selectedMonth = "all";
  }
}

function getFilteredEntries() {
  if (selectedMonth === "all") {
    return [...entries].sort((a, b) => new Date(b.date) - new Date(a.date));
  }

  return entries
    .filter((item) => getMonthKey(item.date) === selectedMonth)
    .sort((a, b) => new Date(b.date) - new Date(a.date));
}

function renderSummary(filteredEntries) {
  const totalExpense = filteredEntries
    .filter((item) => item.type === "expense")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const totalProfit = filteredEntries
    .filter((item) => item.type === "profit")
    .reduce((sum, item) => sum + Number(item.amount), 0);

  const revenue = totalProfit - totalExpense;

  totalExpenses.textContent = formatCurrency(totalExpense);
  totalProfits.textContent = formatCurrency(totalProfit);
  revenueValue.textContent = formatCurrency(revenue);
  revenueValue.classList.toggle("positive", revenue >= 0);
  revenueValue.classList.toggle("negative", revenue < 0);
  revenueCard.classList.toggle("positive", revenue >= 0);
  revenueCard.classList.toggle("negative", revenue < 0);
  monthLabel.textContent = formatMonthLabel(selectedMonth);
}

function renderEntries(filteredEntries) {
  if (!filteredEntries.length) {
    entriesList.innerHTML = "<li class='empty-state'>Nenhuma movimentação encontrada para este período.</li>";
    return;
  }

  entriesList.innerHTML = filteredEntries
    .map(
      (item) => `
        <li class="entry-item">
          <div class="entry-meta">
            <span class="entry-type ${item.type === "expense" ? "expense" : "profit"}">
              ${item.type === "expense" ? "Gasto" : "Lucro"}
            </span>
            <span class="entry-reason">${item.reason}</span>
            <span class="entry-date">${new Date(item.date + "T00:00:00").toLocaleDateString("pt-BR")}</span>
          </div>
          <span class="entry-amount ${item.type === "expense" ? "negative" : "positive"}">
            ${item.type === "expense" ? "-" : "+"}${formatCurrency(Number(item.amount))}
          </span>
        </li>
      `
    )
    .join("");
}

function render() {
  populateMonthOptions();
  const filteredEntries = getFilteredEntries();
  renderSummary(filteredEntries);
  renderEntries(filteredEntries);
}

form.addEventListener("submit", (event) => {
  event.preventDefault();

  const item = {
    id: crypto.randomUUID(),
    type: entryType.value,
    amount: Number(entryAmount.value),
    date: entryDate.value,
    reason: entryReason.value.trim(),
  };

  entries.unshift(item);
  saveEntries();
  render();

  form.reset();
  entryDate.value = new Date().toISOString().slice(0, 10);
  entryType.focus();
});

window.clearAllEntries = clearAllEntries;

monthFilter.addEventListener("change", () => {
  selectedMonth = monthFilter.value;
  render();
});

entryDate.value = new Date().toISOString().slice(0, 10);
