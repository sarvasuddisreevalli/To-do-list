(() => {
  "use strict";

  const STORAGE_KEY = "daylight-todo-tasks-v1";

  const $ = (selector) => document.querySelector(selector);

  const taskList = $("#taskList");
  const modal = $("#modalBackdrop");
  const form = $("#taskForm");
  const titleInput = $("#taskTitle");

  let tasks = loadTasks();
  let currentView = "all";
  let editingId = null;
  let toastTimer;

  // Load tasks from LocalStorage
  function loadTasks() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  }

  // Save tasks to LocalStorage
  function saveTasks() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  // Generate unique ID
  function makeId() {
    return window.crypto && crypto.randomUUID
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  }

  // Compare dates without time
  function dateOnly(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  // Check whether a task is overdue
  function isOverdue(task) {
    return Boolean(
      task.dueDate &&
      !task.completed &&
      dateOnly(task.dueDate) < dateOnly(new Date())
    );
  }

  // Format due date
  function formatDate(value) {
    if (!value) return "";

    return new Date(`${value}T00:00:00`).toLocaleDateString(
      undefined,
      {
        day: "numeric",
        month: "short",
        year: "numeric"
      }
    );
  }

  // Display notification
  function showToast(message) {
    const toast = $("#toast");

    toast.textContent = message;
    toast.classList.add("show");

    clearTimeout(toastTimer);

    toastTimer = setTimeout(() => {
      toast.classList.remove("show");
    }, 2500);
  }

  // Open add/edit modal
  function openModal(task = null) {
    editingId = task ? task.id : null;

    $("#modalTitle").textContent = task
      ? "Edit task"
      : "Create a task";

    $("#saveTaskBtn").innerHTML = task
      ? 'Save changes <span>→</span>'
      : 'Create task <span>→</span>';

    titleInput.value = task?.title || "";

    $("#taskDescription").value =
      task?.description || "";

    $("#taskPriority").value =
      task?.priority || "Medium";

    $("#taskDueDate").value =
      task?.dueDate || "";

    modal.classList.add("open");
    modal.setAttribute("aria-hidden", "false");

    document.body.style.overflow = "hidden";

    setTimeout(() => titleInput.focus(), 100);
  }

  // Close modal
  function closeModal() {
    modal.classList.remove("open");
    modal.setAttribute("aria-hidden", "true");

    document.body.style.overflow = "";

    form.reset();
    editingId = null;
  }

  // Update dashboard statistics
  function updateStats() {
    const total = tasks.length;

    const completed = tasks.filter(
      task => task.completed
    ).length;

    const pending = total - completed;

    const overdue = tasks.filter(
      task => isOverdue(task)
    ).length;

    const percent = total
      ? Math.round((completed / total) * 100)
      : 0;

    $("#totalCount").textContent = total;
    $("#completedCount").textContent = completed;
    $("#pendingCount").textContent = pending;
    $("#overdueCount").textContent = overdue;

    $("#allNavCount").textContent = total;

    $("#progressPercent").textContent =
      `${percent}%`;

    $("#progressFill").style.width =
      `${percent}%`;

    $("#progressText").textContent = total
      ? `${completed} of ${total} tasks completed. Keep that momentum going!`
      : "You're just getting started. Add your first task!";
  }

  // Get filtered and sorted tasks
  function getVisibleTasks() {
    const query = $("#searchInput")
      .value.trim().toLowerCase();

    const priority = $("#priorityFilter").value;
    const sort = $("#sortSelect").value;

    let result = tasks.filter(task => {
      const matchesView =
        currentView === "all" ||
        (currentView === "pending" && !task.completed) ||
        (currentView === "completed" && task.completed);

      const matchesPriority =
        priority === "all" ||
        task.priority === priority;

      const matchesSearch =
        !query ||
        task.title.toLowerCase().includes(query) ||
        (task.description || "").toLowerCase().includes(query);

      return matchesView &&
        matchesPriority &&
        matchesSearch;
    });

    const priorityRank = {
      High: 3,
      Medium: 2,
      Low: 1
    };

    result.sort((a, b) => {
      if (sort === "due-asc") {
        return (a.dueDate || "9999-12-31")
          .localeCompare(b.dueDate || "9999-12-31");
      }

      if (sort === "due-desc") {
        return (b.dueDate || "")
          .localeCompare(a.dueDate || "");
      }

      if (sort === "priority") {
        return priorityRank[b.priority] -
          priorityRank[a.priority];
      }

      return b.createdAt - a.createdAt;
    });

    return result;
  }

  // Display tasks
  function renderTasks() {
    const visible = getVisibleTasks();

    $("#visibleCount").textContent =
      visible.length;

    taskList.innerHTML = "";

    // Empty state
    if (!visible.length) {
      const hasFilters =
        $("#searchInput").value ||
        $("#priorityFilter").value !== "all";

      const title = hasFilters
        ? "No matching tasks"
        : currentView === "completed"
          ? "Nothing completed just yet"
          : currentView === "pending"
            ? "You're all caught up!"
            : "Your list is looking a little empty";

      const message = hasFilters
        ? "Try changing your search or filters."
        : currentView === "completed"
          ? "Complete a task and it will show up here."
          : currentView === "pending"
            ? "Enjoy the breathing room, or add something new."
            : "Add your first task and make today count.";

      taskList.innerHTML = `
        <div class="empty-state">
          <div class="empty-illustration">✦</div>
          <h3>${title}</h3>
          <p>${message}</p>

          ${
            currentView === "all" && !hasFilters
              ? '<button type="button" id="emptyAddBtn">＋ Create your first task</button>'
              : ""
          }
        </div>
      `;

      $("#emptyAddBtn")?.addEventListener(
        "click",
        () => openModal()
      );

      return;
    }

    // Create individual task cards
    visible.forEach(task => {
      const card = document.createElement("article");

      card.className =
        `task-card${task.completed ? " is-complete" : ""}${isOverdue(task) ? " overdue" : ""}`;

      const priorityClass =
        task.priority.toLowerCase();

      const dueMarkup = task.dueDate
        ? `<span class="due-date${isOverdue(task) ? " late" : ""}">
            ${isOverdue(task) ? "Overdue · " : "Due · "}
            ${formatDate(task.dueDate)}
          </span>`
        : "";

      card.innerHTML = `
        <button
          class="check-button"
          type="button"
          aria-label="${task.completed ? "Mark as pending" : "Mark as completed"}"
          data-action="toggle"
        >
          ${task.completed ? "✓" : ""}
        </button>

        <div class="task-body">

          <p class="task-title"></p>

          ${
            task.description
              ? '<p class="task-description"></p>'
              : ""
          }

          <div class="task-meta">
            <span class="badge ${priorityClass}">
              ${task.priority} priority
            </span>

            ${dueMarkup}
          </div>

        </div>

        <div class="task-actions">

          <button
            class="task-action"
            type="button"
            data-action="edit"
            aria-label="Edit task"
            title="Edit"
          >✎</button>

          <button
            class="task-action delete"
            type="button"
            data-action="delete"
            aria-label="Delete task"
            title="Delete"
          >⌫</button>

        </div>
      `;

      card.querySelector(".task-title").textContent =
        task.title;

      if (task.description) {
        card.querySelector(".task-description").textContent =
          task.description;
      }

      card.querySelectorAll("[data-action]").forEach(button => {
        button.addEventListener("click", () => {
          handleTaskAction(
            task.id,
            button.dataset.action
          );
        });
      });

      taskList.appendChild(card);
    });
  }

  // Render complete application
  function render() {
    updateStats();
    renderTasks();

    document.querySelectorAll("[data-view]")
      .forEach(button => {
        button.classList.toggle(
          "active",
          button.dataset.view === currentView
        );
      });

    const names = {
      all: "All tasks",
      pending: "Upcoming",
      completed: "Completed"
    };

    $("#breadcrumbTitle").textContent =
      names[currentView];

    $("#listHeading").childNodes[0].textContent =
      currentView === "all"
        ? "Your tasks "
        : currentView === "pending"
          ? "Upcoming tasks "
          : "Completed tasks ";
  }

  // Handle complete, edit and delete actions
  function handleTaskAction(id, action) {
    const task = tasks.find(
      item => item.id === id
    );

    if (!task) return;

    // Complete or undo completion
    if (action === "toggle") {
      task.completed = !task.completed;

      task.completedAt = task.completed
        ? Date.now()
        : null;

      saveTasks();
      render();

      showToast(
        task.completed
          ? "Task completed — nice work!"
          : "Task moved back to pending."
      );
    }

    // Edit task
    else if (action === "edit") {
      openModal(task);
    }

    // Delete task
    else if (action === "delete") {
      const confirmed = window.confirm(
        `Delete "${task.title}"? This action cannot be undone.`
      );

      if (!confirmed) return;

      tasks = tasks.filter(
        item => item.id !== id
      );

      saveTasks();
      render();

      showToast("Task deleted.");
    }
  }

  // Switch between task views
  function setView(view) {
    currentView = view;

    document.querySelectorAll(".nav-item, .filter-tab")
      .forEach(button => {
        button.classList.toggle(
          "active",
          button.dataset.view === view
        );
      });

    render();
  }

  // Add task button
  $("#openAddBtn").addEventListener(
    "click",
    () => openModal()
  );

  // Modal close buttons
  $("#closeModalBtn").addEventListener(
    "click",
    closeModal
  );

  $("#cancelModalBtn").addEventListener(
    "click",
    closeModal
  );

  // Close modal when clicking outside
  modal.addEventListener("click", event => {
    if (event.target === modal) {
      closeModal();
    }
  });

  // Close modal using Escape key
  document.addEventListener("keydown", event => {
    if (
      event.key === "Escape" &&
      modal.classList.contains("open")
    ) {
      closeModal();
    }
  });

  // Add or update task
  form.addEventListener("submit", event => {
    event.preventDefault();

    const title = titleInput.value.trim();

    if (!title) {
      titleInput.focus();
      return;
    }

    const existing = editingId
      ? tasks.find(task => task.id === editingId)
      : null;

    const data = {
      id: editingId || makeId(),

      title,

      description:
        $("#taskDescription").value.trim(),

      priority:
        $("#taskPriority").value,

      dueDate:
        $("#taskDueDate").value,

      completed:
        existing ? existing.completed : false,

      completedAt:
        existing ? existing.completedAt : null,

      createdAt:
        existing ? existing.createdAt : Date.now()
    };

    if (existing) {
      tasks = tasks.map(task =>
        task.id === editingId ? data : task
      );
    } else {
      tasks.unshift(data);
    }

    saveTasks();
    closeModal();
    render();

    showToast(
      existing
        ? "Your task has been updated."
        : "New task added!"
    );
  });

  // Navigation buttons
  document.querySelectorAll(".nav-item, .filter-tab")
    .forEach(button => {
      button.addEventListener("click", () => {
        setView(button.dataset.view);
      });
    });

  // Priority shortcuts in sidebar
  document.querySelectorAll(".priority-link")
    .forEach(button => {
      button.addEventListener("click", () => {
        $("#priorityFilter").value =
          button.dataset.priority;

        renderTasks();

        document.querySelectorAll(".priority-link")
          .forEach(item => {
            item.style.color =
              item === button ? "var(--purple)" : "";
          });
      });
    });

  // Search tasks
  $("#searchInput").addEventListener(
    "input",
    renderTasks
  );

  // Filter by priority
  $("#priorityFilter").addEventListener(
    "change",
    renderTasks
  );

  // Sort tasks
  $("#sortSelect").addEventListener(
    "change",
    renderTasks
  );

  // Display current date and greeting
  const now = new Date();

  $("#todayLabel").textContent =
    now.toLocaleDateString(undefined, {
      weekday: "short",
      month: "short",
      day: "numeric"
    });

  const hour = now.getHours();

  $("#greeting").textContent =
    hour < 12
      ? "GOOD MORNING"
      : hour < 17
        ? "GOOD AFTERNOON"
        : "GOOD EVENING";

  // Initial application render
  render();

})();