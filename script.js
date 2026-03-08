// script.js - professional task manager with local storage, drag & drop, filtering
(function() {
  // ---------- DOM elements ----------
  const sidebar = document.getElementById('sidebar');
  const hamburger = document.getElementById('hamburgerBtn');
  const closeSidebar = document.getElementById('closeSidebar');
  const themeToggle = document.getElementById('themeToggle');
  const openModalBtn = document.getElementById('openModalBtn');
  const closeModalBtn = document.getElementById('closeModalBtn');
  const cancelModalBtn = document.getElementById('cancelModalBtn');
  const saveTaskBtn = document.getElementById('saveTaskBtn');
  const searchInput = document.getElementById('searchInput');
  const clearSearch = document.getElementById('clearSearch');
  const filterPills = document.querySelectorAll('.pill');
  const modal = document.getElementById('Modal');
  const detailsModal = document.getElementById('detailsModal');
  const closeDetailsModal = document.getElementById('closeDetailsModal');
  const closeDetailsBtn = document.getElementById('closeDetailsBtn');
  const detailsContent = document.getElementById('detailsContent');
  const toast = document.getElementById('toast');

  // form elements
  const categorySelect = document.getElementById('category');
  const titleInput = document.getElementById('title');
  const descInput = document.getElementById('desc');
  const assignedSelect = document.getElementById('assigned');
  const todoSelect = document.getElementById('todo');
  const expiryInput = document.getElementById('expiry');

  // ---------- STATE ----------
  let currentFilter = 'all';
  let dragSrcElement = null;

  // ---------- STORAGE KEYS ----------
  const STORAGE_TASKS = 'taskio.tasks.v2';
  const STORAGE_THEME = 'taskio.theme';

  // ---------- HELPER FUNCTIONS ----------
  function showToast(message, type = 'success') {
    const toastMsg = toast.querySelector('.toast-message');
    const toastIcon = toast.querySelector('.toast-icon');
    toastMsg.textContent = message;
    toastIcon.className = `fas fa-${type === 'success' ? 'check-circle' : 'exclamation-circle'} toast-icon`;
    toastIcon.style.color = type === 'success' ? '#10b981' : '#f59e0b';
    toast.classList.add('show');
    setTimeout(() => toast.classList.remove('show'), 3000);
  }

  function formatDate(isoDate) {
    if (!isoDate) return 'No date';
    try {
      const d = new Date(isoDate);
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch {
      return 'Invalid date';
    }
  }

  // update column counters
  function updateCounts() {
    const columns = ['Backlog', 'Todo', 'Progress', 'Review'];
    columns.forEach(col => {
      const count = document.getElementById(col)?.children.length || 0;
      const el = document.getElementById(`count${col}`);
      if (el) el.textContent = count;
    });
  }

  // ---------- TASK CRUD ----------
  function createTaskElement(taskData) {
    const task = document.createElement('div');
    task.className = 'task';
    task.draggable = true;
    task.dataset.id = taskData.id || Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    task.dataset.category = taskData.category || 'Design';
    task.dataset.title = taskData.title || '';
    task.dataset.desc = taskData.desc || '';
    task.dataset.assigned = taskData.assigned || 'Shees';
    task.dataset.expiry = taskData.expiry || '';
    task.dataset.column = taskData.column || 'Backlog';

    const categoryIcon = {
      'Design': '🎨', 'Research': '🔬', 'Planning': '📅', 'Testing': '🧪'
    }[taskData.category] || '📌';

    task.innerHTML = `
      <div class="task-category">${categoryIcon} ${taskData.category || 'Design'}</div>
      <div class="task-title">${escapeHtml(taskData.title || 'Untitled')}</div>
      <div class="task-desc">${escapeHtml(taskData.desc) || '<em>No description</em>'}</div>
      <div class="task-meta">
        <span class="task-assignee"><i class="fas fa-user"></i> ${escapeHtml(taskData.assigned || 'Shees')}</span>
        <span class="task-expiry"><i class="fas fa-calendar-alt"></i> ${formatDate(taskData.expiry)}</span>
      </div>
      <div class="task-actions">
        <button class="task-view" onclick="window.viewTask(this)"><i class="fas fa-eye"></i> View</button>
        <button class="task-delete" onclick="window.deleteTask(this)"><i class="fas fa-trash"></i> Delete</button>
      </div>
    `;

    // drag events
    task.addEventListener('dragstart', handleDragStart);
    task.addEventListener('dragend', handleDragEnd);
    return task;
  }

  function escapeHtml(text) {
    if (!text) return text;
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  function saveTasks() {
    const tasks = [];
    document.querySelectorAll('.task').forEach(task => {
      tasks.push({
        id: task.dataset.id,
        category: task.dataset.category,
        title: task.dataset.title,
        desc: task.dataset.desc,
        assigned: task.dataset.assigned,
        expiry: task.dataset.expiry,
        column: task.closest('.task-list')?.id || 'Backlog'
      });
    });
    localStorage.setItem(STORAGE_TASKS, JSON.stringify(tasks));
    updateCounts();
  }

  function loadTasks() {
    const stored = localStorage.getItem(STORAGE_TASKS);
    if (!stored) return;

    try {
      const tasks = JSON.parse(stored);
      tasks.forEach(task => {
        const taskEl = createTaskElement(task);
        const column = document.getElementById(task.column);
        if (column) column.appendChild(taskEl);
      });
    } catch (e) {
      console.warn('Failed to load tasks', e);
    }
    updateCounts();
    applyFilter(currentFilter);
  }

  // ---------- DRAG & DROP ----------
  function handleDragStart(e) {
    this.classList.add('dragging');
    dragSrcElement = this;
    e.dataTransfer.setData('text/plain', this.dataset.id);
  }
  function handleDragEnd(e) {
    this.classList.remove('dragging');
  }

  // column drop zones
  document.querySelectorAll('.task-list').forEach(list => {
    list.addEventListener('dragover', e => e.preventDefault());
    list.addEventListener('drop', e => {
      e.preventDefault();
      const id = e.dataTransfer.getData('text/plain');
      const task = document.querySelector(`.task[data-id="${id}"]`);
      if (!task) return;

      const newColumn = list.id;
      const oldColumn = task.closest('.task-list')?.id;
      if (oldColumn === newColumn) return;

      list.appendChild(task);
      task.dataset.column = newColumn;
      saveTasks();
      showToast(`Task moved to ${newColumn}`);
    });
  });

  // ---------- FILTER ----------
  function applyFilter(filter) {
    currentFilter = filter;
    document.querySelectorAll('.task').forEach(task => {
      if (filter === 'all') {
        task.style.display = 'block';
      } else {
        const category = task.dataset.category;
        task.style.display = category === filter ? 'block' : 'none';
      }
    });
  }

  filterPills.forEach(pill => {
    pill.addEventListener('click', () => {
      filterPills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      const filter = pill.dataset.filter;
      applyFilter(filter);
    });
  });

  // ---------- SEARCH ----------
  function performSearch() {
    const query = searchInput.value.trim().toLowerCase();
    if (query) {
      clearSearch.classList.add('visible');
    } else {
      clearSearch.classList.remove('visible');
    }

    document.querySelectorAll('.task').forEach(task => {
      const title = task.dataset.title.toLowerCase();
      const matchesSearch = query === '' || title.includes(query);
      const matchesFilter = currentFilter === 'all' || task.dataset.category === currentFilter;
      task.style.display = matchesSearch && matchesFilter ? 'block' : 'none';
    });
  }

  searchInput.addEventListener('input', performSearch);
  clearSearch.addEventListener('click', () => {
    searchInput.value = '';
    performSearch();
  });

  // ---------- MODAL ----------
  function openModal() {
    modal.style.display = 'flex';
    // set default date to tomorrow
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    expiryInput.value = tomorrow.toISOString().slice(0, 10);
  }
  function closeModal() {
    modal.style.display = 'none';
    titleInput.value = '';
    descInput.value = '';
  }

  openModalBtn.addEventListener('click', openModal);
  closeModalBtn.addEventListener('click', closeModal);
  cancelModalBtn.addEventListener('click', closeModal);
  window.addEventListener('click', (e) => {
    if (e.target === modal) closeModal();
    if (e.target === detailsModal) closeDetailsModal.click();
  });

  // ---------- ADD TASK ----------
  function addTask() {
    const title = titleInput.value.trim();
    if (!title) {
      showToast('Title is required', 'error');
      return;
    }

    const taskData = {
      id: Date.now() + '-' + Math.random().toString(36).substr(2, 9),
      category: categorySelect.value,
      title: title,
      desc: descInput.value.trim(),
      assigned: assignedSelect.value,
      expiry: expiryInput.value,
      column: todoSelect.value
    };

    const task = createTaskElement(taskData);
    document.getElementById(todoSelect.value).appendChild(task);
    saveTasks();
    closeModal();
    showToast('Task created successfully');
  }

  saveTaskBtn.addEventListener('click', addTask);

  // ---------- GLOBAL FUNCTIONS (view/delete) ----------
  window.viewTask = function(btn) {
    const task = btn.closest('.task');
    if (!task) return;

    detailsContent.innerHTML = `
      <div class="details-content">
        <div class="detail-row"><span class="detail-label">Category</span><span class="detail-value">${task.dataset.category}</span></div>
        <div class="detail-row"><span class="detail-label">Title</span><span class="detail-value">${escapeHtml(task.dataset.title)}</span></div>
        <div class="detail-row"><span class="detail-label">Description</span><span class="detail-value">${escapeHtml(task.dataset.desc) || '—'}</span></div>
        <div class="detail-row"><span class="detail-label">Assignee</span><span class="detail-value">${task.dataset.assigned}</span></div>
        <div class="detail-row"><span class="detail-label">Due date</span><span class="detail-value">${formatDate(task.dataset.expiry)}</span></div>
        <div class="detail-row"><span class="detail-label">Status</span><span class="detail-value">${task.closest('.task-list')?.id || 'Unknown'}</span></div>
      </div>
    `;
    detailsModal.style.display = 'flex';
  };

  window.deleteTask = function(btn) {
    if (confirm('Delete this task permanently?')) {
      const task = btn.closest('.task');
      task.remove();
      saveTasks();
      showToast('Task deleted');
    }
  };

  // quick add from column footer
  window.quickAdd = function(columnId) {
    todoSelect.value = columnId;
    openModal();
  };

  closeDetailsModal.addEventListener('click', () => detailsModal.style.display = 'none');
  closeDetailsBtn.addEventListener('click', () => detailsModal.style.display = 'none');

  // ---------- THEME ----------
  function applyTheme(theme) {
    if (theme === 'dark') {
      document.body.classList.add('dark');
      themeToggle.innerHTML = '<i class="fas fa-sun"></i>';
    } else {
      document.body.classList.remove('dark');
      themeToggle.innerHTML = '<i class="fas fa-moon"></i>';
    }
  }

  const savedTheme = localStorage.getItem(STORAGE_THEME) || 'light';
  applyTheme(savedTheme);

  themeToggle.addEventListener('click', () => {
    const isDark = document.body.classList.contains('dark');
    const newTheme = isDark ? 'light' : 'dark';
    applyTheme(newTheme);
    localStorage.setItem(STORAGE_THEME, newTheme);
  });

  // ---------- SIDEBAR TOGGLE ----------
  hamburger.addEventListener('click', () => sidebar.classList.add('show'));
  closeSidebar.addEventListener('click', () => sidebar.classList.remove('show'));
  document.addEventListener('click', (e) => {
    if (window.innerWidth <= 1024) {
      if (!sidebar.contains(e.target) && !hamburger.contains(e.target)) {
        sidebar.classList.remove('show');
      }
    }
  });

  // ---------- INIT ----------
  document.addEventListener('DOMContentLoaded', () => {
    loadTasks();
    // set min date for date picker
    expiryInput.min = new Date().toISOString().split('T')[0];
  });
})();