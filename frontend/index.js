console.log("🚀 index.js loaded");
import {
  connectWallet,
  isWalletConnected,
  onWalletChange,
  reconnectWallet,
} from "./wallet.js";
import {
  clearCompleted as clearCompletedOnChain,
  createTodo as createTodoOnChain,
  deleteTodo as deleteTodoOnChain,
  queryTodos,
  reorderTodos as reorderTodosOnChain,
  toggleTodo as toggleTodoOnChain,
  updateTodo as updateTodoOnChain,
} from "./blockchain.js";
console.log("Imports loaded");
// DOM Elements
const taskInput = document.getElementById("task-input");
const addTaskBtn = document.getElementById("add-task");
const todosList = document.getElementById("todos-list");
const itemsLeft = document.getElementById("items-left");
const clearCompletedBtn = document.getElementById("clear-completed");
const emptyState = document.querySelector(".empty-state");
const dateElement = document.getElementById("date");
const filters = document.querySelectorAll(".filter");
const themeToggle = document.getElementById("theme-toggle");
const paletteToggle = document.getElementById("palette-toggle"); // New Palette button

let todos = [];
let currentFilter = "all";
let isMutating = false;
window.addEventListener("DOMContentLoaded", async () => {
  console.log("1. DOM ready");

  try {
    console.log("2. Setting date");
    setDate();

    console.log("3. Reconnecting wallet");
    await reconnectWallet();
    console.log("4. Wallet reconnect finished");

    console.log("5. Loading todos");
    await loadTodos();
    console.log("6. Todos loaded");

  } catch (err) {
    console.error("Startup error:", err);
  }

  console.log("7. Startup finished");
});
// Event Listeners
addTaskBtn.addEventListener("click", () => addTodo(taskInput.value));
taskInput.addEventListener("keydown", (e) => {
  if (e.key === "Enter") addTodo(taskInput.value);
});
clearCompletedBtn.addEventListener("click", clearCompleted);

// Light/Dark Mode Toggle
themeToggle.addEventListener("click", () => {
  document.body.classList.toggle("light-mode");
  const icon = themeToggle.querySelector("i");
  if (document.body.classList.contains("light-mode")) {
    icon.classList.replace("fa-moon", "fa-sun");
  } else {
    icon.classList.replace("fa-sun", "fa-moon");
  }
});

// Synthwave Palette Toggle
paletteToggle.addEventListener("click", () => {
  document.body.classList.toggle("theme-synthwave");
});

async function addTodo(text) {
  const value = text.trim();
  if (!value || isMutating) return;

  const previousTodos = cloneTodos();
  const todo = {
    id: -Date.now(),
    text: value,
    completed: false,
    position: todos.length,
  };
  todos.push(todo);
  refreshTodoView();

  if (await runMutation(previousTodos, () => createTodoOnChain(value))) {
    taskInput.value = "";
  }
}

function refreshTodoView() {
  renderTodos();
  updateItemsCount();
  checkEmptyState();
}

function cloneTodos() {
  return todos.map((todo) => ({ ...todo }));
}

async function ensureWalletConnection() {
  if (!isWalletConnected()) {
    await connectWallet();
  }
}

async function runMutation(previousTodos, transaction) {
  if (isMutating) return false;

  isMutating = true;

  try {
    await ensureWalletConnection();
    await transaction();
    await loadTodos();
    return true;
  } catch (error) {
    todos = previousTodos;
    refreshTodoView();
    console.error(error);
    return false;
  } finally {
    isMutating = false;
  }
}

function updateItemsCount() {
  const uncompletedTodos = todos.filter((todo) => !todo.completed);
  itemsLeft.textContent = `${uncompletedTodos.length} XP LEFT`;
}

function checkEmptyState() {
  const filteredTodos = filterTodos(currentFilter);
  if (filteredTodos.length === 0) emptyState.classList.remove("hidden");
  else emptyState.classList.add("hidden");
}

function filterTodos(filter) {
  switch (filter) {
    case "active":
      return todos.filter((todo) => !todo.completed);
    case "completed":
      return todos.filter((todo) => todo.completed);
    default:
      return todos;
  }
}

function renderTodos() {
  todosList.innerHTML = "";
  const filteredTodos = filterTodos(currentFilter);

  filteredTodos.forEach((todo) => {
    const todoItem = document.createElement("li");
    todoItem.classList.add("todo-item");
    if (todo.completed) todoItem.classList.add("completed");
    
    // Setup for Drag and Drop Tile
    todoItem.draggable = true;
    todoItem.dataset.id = todo.id;

    todoItem.addEventListener("dragstart", handleDragStart);
    todoItem.addEventListener("dragend", handleDragEnd);

    const checkboxContainer = document.createElement("label");
    checkboxContainer.classList.add("checkbox-container");

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.classList.add("todo-checkbox");
    checkbox.checked = todo.completed;
    checkbox.addEventListener("change", () => toggleTodo(todo.id));

    const checkmark = document.createElement("span");
    checkmark.classList.add("checkmark");

    checkboxContainer.appendChild(checkbox);
    checkboxContainer.appendChild(checkmark);

    const todoText = document.createElement("span");
    todoText.classList.add("todo-item-text");
    todoText.textContent = todo.text;

    const deleteBtn = document.createElement("button");
    deleteBtn.classList.add("delete-btn");
    deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
    deleteBtn.addEventListener("click", () => deleteTodo(todo.id));

    todoItem.appendChild(checkboxContainer);
    todoItem.appendChild(todoText);
    todoItem.appendChild(deleteBtn);

    todosList.appendChild(todoItem);
  });
}

// --- Fully Jitter-Free Drag and Drop Math ---

todosList.addEventListener("dragover", (e) => {
  e.preventDefault();
  const draggingItem = document.querySelector(".dragging");
  if (!draggingItem) return;

  // Use robust math to find exactly which element we are hovering over
  const afterElement = getDragAfterElement(todosList, e.clientY);
  
  if (afterElement == null) {
    todosList.appendChild(draggingItem);
  } else {
    todosList.insertBefore(draggingItem, afterElement);
  }
});

// This specific function calculates the exact bounding box centers 
// to prevent elements from rapidly swapping back and forth (the "gitter").
function getDragAfterElement(container, y) {
  const draggableElements = [...container.querySelectorAll('.todo-item:not(.dragging)')];

  return draggableElements.reduce((closest, child) => {
    const box = child.getBoundingClientRect();
    const offset = y - box.top - box.height / 2;
    
    if (offset < 0 && offset > closest.offset) {
      return { offset: offset, element: child };
    } else {
      return closest;
    }
  }, { offset: Number.NEGATIVE_INFINITY }).element;
}

function handleDragStart(e) {
  // Use setTimeout to ensure the visual element doesn't disappear before dragging starts
  setTimeout(() => e.target.classList.add("dragging"), 0);
  e.dataTransfer.effectAllowed = "move";
}

async function handleDragEnd(e) {
  e.target.classList.remove("dragging");
  if (isMutating) {
    renderTodos();
    return;
  }
  
  // Re-sync the `todos` array based on the new visual DOM order
  const newOrderIds = [...todosList.querySelectorAll(".todo-item")].map(item => Number(item.dataset.id));
  
  const reorderedTodos = [];
  newOrderIds.forEach(id => {
    const foundTodo = todos.find(t => t.id === id);
    if(foundTodo) reorderedTodos.push(foundTodo);
  });
  
  // Only override if we are in 'all' view
  if (currentFilter === "all" && reorderedTodos.length === todos.length) {
    const previousTodos = cloneTodos();
    todos = reorderedTodos;
    refreshTodoView();
    await runMutation(previousTodos, () => reorderTodosOnChain(newOrderIds));
  }
}

// ----------------------------------

async function clearCompleted() {
  if (isMutating) return;

  const previousTodos = cloneTodos();
  todos = todos.filter((todo) => !todo.completed);
  refreshTodoView();
  await runMutation(previousTodos, clearCompletedOnChain);
}

async function toggleTodo(id) {
  if (isMutating) return;

  const previousTodos = cloneTodos();
  todos = todos.map((todo) => {
    if (todo.id === id) {
      return { ...todo, completed: !todo.completed };
    }
    return todo;
  });
  refreshTodoView();
  await runMutation(previousTodos, () => toggleTodoOnChain(id));
}

async function deleteTodo(id) {
  if (isMutating) return;

  const previousTodos = cloneTodos();
  todos = todos.filter((todo) => todo.id !== id);
  refreshTodoView();
  await runMutation(previousTodos, () => deleteTodoOnChain(id));
}

async function updateTodo(id, text) {
  if (isMutating) return false;

  const value = text.trim();
  if (!value) return false;

  const previousTodos = cloneTodos();
  todos = todos.map((todo) => (todo.id === id ? { ...todo, text: value } : todo));
  refreshTodoView();

  return runMutation(previousTodos, () => updateTodoOnChain(id, value));
}

async function loadTodos() {
  if (!isWalletConnected()) {
    todos = [];
    refreshTodoView();
    return;
  }

  try {
    const fetchedTodos = [];
    let startAfterPosition = null;

    do {
      const page = await queryTodos(undefined, startAfterPosition);
      fetchedTodos.push(...page.todos);
      startAfterPosition = page.nextStartAfterPosition;
    } while (startAfterPosition !== null && startAfterPosition !== undefined);

    todos = fetchedTodos;
    refreshTodoView();
  } catch (error) {
    console.error(error);
  }
}

filters.forEach((filter) => {
  filter.addEventListener("click", () => {
    setActiveFilter(filter.getAttribute("data-filter"));
  });
});

function setActiveFilter(filter) {
  currentFilter = filter;
  filters.forEach((item) => {
    if (item.getAttribute("data-filter") === filter) {
      item.classList.add("active");
    } else {
      item.classList.remove("active");
    }
  });
  renderTodos();
}

function setDate() {
  const options = { weekday: "long", month: "short", day: "numeric" };
  const today = new Date();
  dateElement.textContent = today.toLocaleDateString("en-US", options).toUpperCase();
}

window.addEventListener("DOMContentLoaded", async () => {
  setDate();
  await reconnectWallet();
  await loadTodos();
});

onWalletChange(async ({ wallet }) => {
  if (wallet.connected) {
    await loadTodos();
  } else {
    todos = [];
    refreshTodoView();
  }
});
