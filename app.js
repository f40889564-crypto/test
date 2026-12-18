const STORAGE_KEY = 'vazifalar.tasks.v1';
let tasks = [];
let storageReady = true;

function showMessage(selector, message) {
    document.querySelectorAll(selector).forEach((element) => {
        element.textContent = message;
    });
}

function loadTasks() {
    try {
        const saved = localStorage.getItem(STORAGE_KEY);
        if (!saved) return [];

        const parsed = JSON.parse(saved);
        if (!Array.isArray(parsed) || parsed.some((task) =>
            !task || typeof task.id !== 'string' || typeof task.title !== 'string' || typeof task.done !== 'boolean'
        )) {
            throw new Error('Saqlangan vazifalar formati noto‘g‘ri.');
        }
        return parsed;
    } catch (error) {
        storageReady = false;
        throw error;
    }
}

function saveTasks(nextTasks) {
    if (!storageReady) {
        throw new Error('Saqlash ishlamayapti. Sahifani yangilab qayta urinib ko‘ring.');
    }
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextTasks));
    } catch (error) {
        storageReady = false;
        throw new Error('Vazifalarni saqlab bo‘lmadi. Brauzer xotirasi sozlamalarini tekshiring.');
    }
}

function getCounts() {
    const done = tasks.filter((task) => task.done).length;
    return { total: tasks.length, done, open: tasks.length - done };
}

function updateSummary() {
    const counts = getCounts();
    const values = {
        'total-count': counts.total,
        'done-count': counts.done,
        'open-count': counts.open,
        'stats-total': counts.total,
        'stats-done': counts.done,
        'stats-open': counts.open
    };

    Object.entries(values).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.textContent = String(value);
    });

    const rate = counts.total === 0 ? 0 : Math.round((counts.done / counts.total) * 100);
    const rateElement = document.getElementById('completion-rate');
    const bar = document.getElementById('progress-bar');
    const track = document.querySelector('.progress-track');
    const caption = document.getElementById('progress-caption');
    if (rateElement) rateElement.textContent = `${rate}%`;
    if (bar) bar.style.width = `${rate}%`;
    if (track) track.setAttribute('aria-valuenow', String(rate));
    if (caption) {
        caption.textContent = counts.total === 0
            ? 'Hozircha vazifalar yo‘q. Bosh sahifadan vazifa qo‘shing.'
            : `${counts.total} ta vazifadan ${counts.done} tasi bajarildi.`;
    }
}

function renderTasks(list, items) {
    list.replaceChildren();
    if (items.length === 0) {
        const empty = document.createElement('li');
        empty.className = 'empty-state';
        empty.textContent = 'Hozircha vazifalar yo‘q. Bosh sahifadan yangi vazifa qo‘shing.';
        list.append(empty);
        return;
    }

    items.forEach((task) => {
        const item = document.createElement('li');
        item.className = `task-item${task.done ? ' is-done' : ''}`;

        const checkbox = document.createElement('input');
        checkbox.className = 'task-checkbox';
        checkbox.type = 'checkbox';
        checkbox.checked = task.done;
        checkbox.setAttribute('aria-label', `${task.title} — bajarildi deb belgilash`);
        checkbox.dataset.action = 'toggle';
        checkbox.dataset.id = task.id;

        const title = document.createElement('span');
        title.className = 'task-title';
        title.textContent = task.title;

        const status = document.createElement('span');
        status.className = 'task-status';
        status.textContent = task.done ? 'Bajarildi' : 'Jarayonda';

        const remove = document.createElement('button');
        remove.className = 'delete-button';
        remove.type = 'button';
        remove.textContent = 'O‘chirish';
        remove.setAttribute('aria-label', `${task.title} vazifasini o‘chirish`);
        remove.dataset.action = 'delete';
        remove.dataset.id = task.id;

        item.append(checkbox, title, status, remove);
        list.append(item);
    });
}

function render() {
    updateSummary();
    const recent = document.getElementById('recent-tasks');
    if (recent) renderTasks(recent, tasks.slice(0, 4));

    const list = document.getElementById('all-tasks');
    if (list) {
        const filter = document.getElementById('task-filter')?.value || 'all';
        const filtered = tasks.filter((task) =>
            filter === 'all' || (filter === 'done' ? task.done : !task.done)
        );
        renderTasks(list, filtered);
    }
}

function reportError(error) {
    const message = error instanceof Error ? error.message : 'Kutilmagan xatolik yuz berdi.';
    showMessage('#form-message, #list-message', message);
}

function updateTask(id, change) {
    const nextTasks = tasks.map((task) => task.id === id ? change(task) : task);
    saveTasks(nextTasks);
    tasks = nextTasks;
    render();
}

document.addEventListener('DOMContentLoaded', () => {
    try {
        tasks = loadTasks();
    } catch (error) {
        reportError(error);
    }

    render();

    const form = document.getElementById('task-form');
    if (form) {
        form.addEventListener('submit', (event) => {
            event.preventDefault();
            const input = document.getElementById('task-title');
            const title = input.value.trim();
            if (!title) {
                input.focus();
                return;
            }

            const task = {
                id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
                title,
                done: false
            };
            try {
                const nextTasks = [task, ...tasks];
                saveTasks(nextTasks);
                tasks = nextTasks;
                form.reset();
                showMessage('#form-message', '');
                render();
                input.focus();
            } catch (error) {
                reportError(error);
            }
        });
    }

    const filter = document.getElementById('task-filter');
    if (filter) filter.addEventListener('change', render);

    document.addEventListener('change', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLInputElement) || target.dataset.action !== 'toggle') return;
        try {
            updateTask(target.dataset.id, (task) => ({ ...task, done: target.checked }));
            showMessage('#list-message', '');
        } catch (error) {
            reportError(error);
            target.checked = !target.checked;
        }
    });

    document.addEventListener('click', (event) => {
        const target = event.target;
        if (!(target instanceof HTMLElement)) return;
        const button = target.closest('button[data-action="delete"]');
        if (!button) return;

        try {
            const nextTasks = tasks.filter((task) => task.id !== button.dataset.id);
            saveTasks(nextTasks);
            tasks = nextTasks;
            showMessage('#list-message', '');
            render();
        } catch (error) {
            reportError(error);
        }
    });
});
