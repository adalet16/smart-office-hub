const STORAGE_KEY = "smart_office_ops_hub_v1";

const DEFAULT_DATA = {
  tasks: [
    {
      id: "t-1",
      title: "Q4 Operasyon ve Verimlilik Raporu",
      desc: "Birim bazlı aylık performans metriklerinin tabloya işlenmesi ve özet slayt.",
      status: "progress",
      priority: "high",
      assignee: "Zeynep K.",
      tag: "Raporlama"
    },
    {
      id: "t-2",
      title: "GitHub Pages Ekip Portalı Yayını",
      desc: "Statik web arayüzünün şirket içi dokümantasyon reposuna yüklenmesi.",
      status: "done",
      priority: "high",
      assignee: "Mert A.",
      tag: "Dijital Araçlar"
    },
    {
      id: "t-3",
      title: "Yeni Personel Oryantasyon Rehberi",
      desc: "Ofis içi yazılım erişimleri ve sık sorulan soruların güncellenmesi.",
      status: "review",
      priority: "medium",
      assignee: "Selin D.",
      tag: "İK & Süreç"
    },
    {
      id: "t-4",
      title: "Tedarikçi Teklif Karşılaştırma Tablosu",
      desc: "3 farklı firmadan alınan donanım tekliflerinin maliyet analizi.",
      status: "todo",
      priority: "medium",
      assignee: "Caner T.",
      tag: "Satın Alma"
    },
    {
      id: "t-5",
      title: "Haftalık Ekip Senkronizasyon Gündemi",
      desc: "Pazartesi sabah toplantısı için öncelikli maddelerin toplanması.",
      status: "todo",
      priority: "low",
      assignee: "Ortak Ekip",
      tag: "Toplantı"
    }
  ],
  notices: [
    {
      id: "n-1",
      title: "Haftalık Sprint & Operasyon Değerlendirmesi",
      body: "Perşembe saat 14:30'da ana toplantı odasında tüm birimlerin katılımıyla yapılacaktır.",
      pinned: true,
      date: "Bugün, 09:30"
    },
    {
      id: "n-2",
      title: "Pano Paylaşım İpucu",
      body: "Sağ üstteki 'Dışa Aktar' butonu ile hazırladığınız panoyu JSON dosyası olarak ekiple paylaşabilirsiniz.",
      pinned: false,
      date: "Dün"
    }
  ],
  notes: "• Müşteri sunumu öncesi son kontrol Cuma 11:00\n• Ortak sürücüdeki şablon klasörü güncellendi."
};

let state = loadState();
let activePriority = "all";
let searchQuery = "";
let draggedTaskId = null;

function loadState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return structuredClone(DEFAULT_DATA);
    return JSON.parse(raw);
  } catch {
    return structuredClone(DEFAULT_DATA);
  }
}

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function showToast(msg) {
  const toast = document.getElementById("toast");
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toast._timer);
  toast._timer = setTimeout(() => toast.classList.remove("show"), 2600);
}

/* Theme */
const savedTheme = localStorage.getItem("ops_hub_theme") || "light";
document.documentElement.setAttribute("data-theme", savedTheme);

document.getElementById("themeToggle").addEventListener("click", () => {
  const current = document.documentElement.getAttribute("data-theme");
  const next = current === "light" ? "dark" : "light";
  document.documentElement.setAttribute("data-theme", next);
  localStorage.setItem("ops_hub_theme", next);
});

/* Render Metrics */
function setRing(ringId, textId, pct) {
  const circumference = 138.23;
  const clamped = Math.max(0, Math.min(100, Math.round(pct)));
  const offset = circumference - (clamped / 100) * circumference;
  document.getElementById(ringId).style.strokeDashoffset = offset;
  document.getElementById(textId).textContent = `${clamped}%`;
}

function updateMetrics() {
  const total = state.tasks.length;
  const done = state.tasks.filter(t => t.status === "done").length;
  const review = state.tasks.filter(t => t.status === "review").length;
  const progress = state.tasks.filter(t => t.status === "progress").length;

  document.getElementById("statTotal").textContent = total;
  document.getElementById("statActiveSub").textContent = `${progress} devam eden süreç`;
  document.getElementById("statDone").textContent = done;
  document.getElementById("statReview").textContent = review;

  const donePct = total ? (done / total) * 100 : 0;
  const reviewPct = total ? (review / total) * 100 : 0;

  setRing("ringTotal", "pctTotal", total ? 100 : 0);
  setRing("ringDone", "pctDone", donePct);
  setRing("ringReview", "pctReview", reviewPct);
}

/* Render Kanban */
function renderBoard() {
  const cols = ["todo", "progress", "review", "done"];
  const prioLabels = { high: "Yüksek", medium: "Orta", low: "Düşük" };

  cols.forEach(status => {
    const container = document.getElementById(`col-${status}`);
    container.innerHTML = "";

    const filtered = state.tasks.filter(t => {
      if (t.status !== status) return false;
      if (activePriority !== "all" && t.priority !== activePriority) return false;
      if (searchQuery) {
        const hay = `${t.title} ${t.desc} ${t.assignee} ${t.tag}`.toLowerCase();
        if (!hay.includes(searchQuery)) return false;
      }
      return true;
    });

    document.getElementById(`count-${status}`).textContent = filtered.length;

    filtered.forEach(task => {
      const card = document.createElement("article");
      card.className = "task-card";
      card.draggable = true;
      card.dataset.id = task.id;

      card.innerHTML = `
        <div class="task-top">
          <span class="badge prio-${task.priority}">${prioLabels[task.priority]}</span>
          <div class="card-actions">
            <button class="icon-mini edit-task" title="Düzenle">✎</button>
            <button class="icon-mini del-task" title="Sil">✕</button>
          </div>
        </div>
        <h3 class="task-title">${escapeHtml(task.title)}</h3>
        ${task.desc ? `<p class="task-desc">${escapeHtml(task.desc)}</p>` : ""}
        <div class="task-footer">
          <span>👤 ${escapeHtml(task.assignee || "Atanmadı")}</span>
          <span class="tag-chip">${escapeHtml(task.tag || "Genel")}</span>
        </div>
      `;

      card.addEventListener("dragstart", () => {
        draggedTaskId = task.id;
        card.classList.add("dragging");
      });

      card.addEventListener("dragend", () => {
        card.classList.remove("dragging");
        draggedTaskId = null;
      });

      card.querySelector(".edit-task").addEventListener("click", () => openEditTask(task));
      card.querySelector(".del-task").addEventListener("click", () => {
        state.tasks = state.tasks.filter(item => item.id !== task.id);
        saveState();
        renderAll();
        showToast("Görev silindi");
      });

      container.appendChild(card);
    });
  });

  updateMetrics();
}

/* Drag & Drop Columns */
document.querySelectorAll(".kanban-col").forEach(col => {
  col.addEventListener("dragover", e => {
    e.preventDefault();
    col.classList.add("drag-over");
  });

  col.addEventListener("dragleave", () => {
    col.classList.remove("drag-over");
  });

  col.addEventListener("drop", e => {
    e.preventDefault();
    col.classList.remove("drag-over");
    if (!draggedTaskId) return;
    const newStatus = col.dataset.status;
    const task = state.tasks.find(t => t.id === draggedTaskId);
    if (task && task.status !== newStatus) {
      task.status = newStatus;
      saveState();
      renderAll();
      showToast("Görev durumu güncellendi");
    }
  });
});

/* Render Notices */
function renderNotices() {
  const list = document.getElementById("noticeList");
  list.innerHTML = "";
  const sorted = [...state.notices].sort((a, b) => Number(b.pinned) - Number(a.pinned));

  sorted.forEach(notice => {
    const div = document.createElement("div");
    div.className = `notice-item ${notice.pinned ? "pinned" : ""}`;
    div.innerHTML = `
      <div class="notice-head">
        <span class="notice-title">${notice.pinned ? "📌 " : ""}${escapeHtml(notice.title)}</span>
        <button class="icon-mini" title="Duyuruyu Sil">✕</button>
      </div>
      <p class="notice-body">${escapeHtml(notice.body)}</p>
      <div class="notice-meta">
        <span>${escapeHtml(notice.date)}</span>
      </div>
    `;
    div.querySelector("button").addEventListener("click", () => {
      state.notices = state.notices.filter(n => n.id !== notice.id);
      saveState();
      renderNotices();
    });
    list.appendChild(div);
  });
}

/* Quick Notes */
const notesEl = document.getElementById("quickNotes");
notesEl.value = state.notes || "";
notesEl.addEventListener("input", () => {
  state.notes = notesEl.value;
  saveState();
  const badge = document.getElementById("noteSavedStatus");
  badge.textContent = "Kaydediliyor...";
  clearTimeout(notesEl._t);
  notesEl._t = setTimeout(() => {
    badge.textContent = "Otomatik kaydedildi";
  }, 400);
});

/* Filters & Search */
document.getElementById("priorityFilters").addEventListener("click", e => {
  const btn = e.target.closest(".pill");
  if (!btn) return;
  document.querySelectorAll(".pill").forEach(p => p.classList.remove("active"));
  btn.classList.add("active");
  activePriority = btn.dataset.priority;
  renderBoard();
});

document.getElementById("searchInput").addEventListener("input", e => {
  searchQuery = e.target.value.trim().toLowerCase();
  renderBoard();
});

/* Task Modal */
const taskModal = document.getElementById("taskModal");
const taskForm = document.getElementById("taskForm");

document.getElementById("newTaskBtn").addEventListener("click", () => {
  document.getElementById("modalTitle").textContent = "Yeni Görev Oluştur";
  taskForm.reset();
  document.getElementById("taskId").value = "";
  taskModal.hidden = false;
});

function openEditTask(task) {
  document.getElementById("modalTitle").textContent = "Görevi Düzenle";
  document.getElementById("taskId").value = task.id;
  document.getElementById("taskTitleInput").value = task.title;
  document.getElementById("taskDescInput").value = task.desc || "";
  document.getElementById("taskStatusInput").value = task.status;
  document.getElementById("taskPriorityInput").value = task.priority;
  document.getElementById("taskAssigneeInput").value = task.assignee || "";
  document.getElementById("taskTagInput").value = task.tag || "";
  taskModal.hidden = false;
}

document.getElementById("closeTaskModal").addEventListener("click", () => (taskModal.hidden = true));
document.getElementById("cancelTaskBtn").addEventListener("click", () => (taskModal.hidden = true));

taskForm.addEventListener("submit", e => {
  e.preventDefault();
  const id = document.getElementById("taskId").value;
  const payload = {
    title: document.getElementById("taskTitleInput").value.trim(),
    desc: document.getElementById("taskDescInput").value.trim(),
    status: document.getElementById("taskStatusInput").value,
    priority: document.getElementById("taskPriorityInput").value,
    assignee: document.getElementById("taskAssigneeInput").value.trim() || "Atanmadı",
    tag: document.getElementById("taskTagInput").value.trim() || "Genel"
  };

  if (id) {
    const idx = state.tasks.findIndex(t => t.id === id);
    if (idx !== -1) state.tasks[idx] = { ...state.tasks[idx], ...payload };
    showToast("Görev güncellendi");
  } else {
    state.tasks.unshift({ id: "t-" + Date.now(), ...payload });
    showToast("Yeni görev eklendi");
  }

  saveState();
  renderAll();
  taskModal.hidden = true;
});

/* Notice Modal */
const noticeModal = document.getElementById("noticeModal");
const noticeForm = document.getElementById("noticeForm");

document.getElementById("addNoticeBtn").addEventListener("click", () => {
  noticeForm.reset();
  noticeModal.hidden = false;
});

document.getElementById("closeNoticeModal").addEventListener("click", () => (noticeModal.hidden = true));
document.getElementById("cancelNoticeBtn").addEventListener("click", () => (noticeModal.hidden = true));

noticeForm.addEventListener("submit", e => {
  e.preventDefault();
  const now = new Date();
  const timeStr = now.toLocaleTimeString("tr-TR", { hour: "2-digit", minute: "2-digit" });
  state.notices.unshift({
    id: "n-" + Date.now(),
    title: document.getElementById("noticeTitleInput").value.trim(),
    body: document.getElementById("noticeBodyInput").value.trim(),
    pinned: document.getElementById("noticePinInput").checked,
    date: `Bugün, ${timeStr}`
  });
  saveState();
  renderNotices();
  noticeModal.hidden = true;
  showToast("Duyuru yayınlandı");
});

/* Export / Import / Reset */
document.getElementById("exportBtn").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(state, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `office-ops-hub-${new Date().toISOString().slice(0, 10)}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast("Pano JSON olarak indirildi");
});

document.getElementById("importInput").addEventListener("change", e => {
  const file = e.target.files[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = ev => {
    try {
      const parsed = JSON.parse(ev.target.result);
      if (Array.isArray(parsed.tasks)) {
        state = {
          tasks: parsed.tasks,
          notices: Array.isArray(parsed.notices) ? parsed.notices : [],
          notes: typeof parsed.notes === "string" ? parsed.notes : ""
        };
        notesEl.value = state.notes;
        saveState();
        renderAll();
        showToast("Pano verileri başarıyla yüklendi");
      } else {
        showToast("Geçersiz JSON formatı");
      }
    } catch {
      showToast("Dosya okunamadı");
    }
  };
  reader.readAsText(file);
  e.target.value = "";
});

document.getElementById("resetDemoBtn").addEventListener("click", () => {
  state = structuredClone(DEFAULT_DATA);
  notesEl.value = state.notes;
  saveState();
  renderAll();
  showToast("Örnek veriler geri yüklendi");
});

/* Focus / Meeting Timer */
let timerSeconds = 25 * 60;
let timerInterval = null;
const timerDisplay = document.getElementById("timerDisplay");
const timerStartBtn = document.getElementById("timerStartBtn");

function renderTimer() {
  const m = String(Math.floor(timerSeconds / 60)).padStart(2, "0");
  const s = String(timerSeconds % 60).padStart(2, "0");
  timerDisplay.textContent = `${m}:${s}`;
}

timerStartBtn.addEventListener("click", () => {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    timerStartBtn.textContent = "Başlat";
    return;
  }
  timerStartBtn.textContent = "Duraklat";
  timerInterval = setInterval(() => {
    if (timerSeconds > 0) {
      timerSeconds--;
      renderTimer();
    } else {
      clearInterval(timerInterval);
      timerInterval = null;
      timerStartBtn.textContent = "Başlat";
      showToast("Odak / Toplantı süresi tamamlandı!");
    }
  }, 1000);
});

document.getElementById("timerResetBtn").addEventListener("click", () => {
  clearInterval(timerInterval);
  timerInterval = null;
  timerSeconds = 25 * 60;
  timerStartBtn.textContent = "Başlat";
  renderTimer();
});

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderAll() {
  renderBoard();
  renderNotices();
}

renderAll();
