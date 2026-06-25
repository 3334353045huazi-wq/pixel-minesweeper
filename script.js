const TEXT = {
  beginner: "\u521d\u7ea7",
  intermediate: "\u4e2d\u7ea7",
  expert: "\u9ad8\u7ea7",
  ready: "\u5de6\u952e\u6216\u70b9\u6309\u6253\u5f00\uff0c\u53f3\u952e\u6216\u957f\u6309\u63d2\u65d7",
  longPressFlag: "\u957f\u6309\u63d2\u65d7\uff0c\u70b9\u6309\u6253\u5f00",
  lost: "\u8e29\u5230\u96f7\u4e86\uff0c\u70b9\u7b11\u8138\u91cd\u65b0\u5f00\u59cb",
  won: "\u80dc\u5229\uff01\u6240\u6709\u5b89\u5168\u683c\u90fd\u6253\u5f00\u4e86",
  cellLabel: (row, col) => `\u7b2c ${row + 1} \u884c\uff0c\u7b2c ${col + 1} \u5217`
};

const LEVELS = {
  beginner: { label: TEXT.beginner, rows: 9, cols: 9, mines: 10 },
  intermediate: { label: TEXT.intermediate, rows: 16, cols: 16, mines: 40 },
  expert: { label: TEXT.expert, rows: 16, cols: 30, mines: 99 }
};

const LONG_PRESS_MS = 450;
const MOVE_CANCEL_DISTANCE = 12;

const boardEl = document.querySelector("#board");
const mineCountEl = document.querySelector("#mineCount");
const timerEl = document.querySelector("#timer");
const statusTextEl = document.querySelector("#statusText");
const restartButton = document.querySelector("#restartButton");
const gamePanel = document.querySelector(".game-panel");
const difficultyButtons = document.querySelectorAll(".difficulty-button");

let currentLevel = "beginner";
let cells = [];
let firstClick = true;
let gameOver = false;
let openedCount = 0;
let flagCount = 0;
let elapsedSeconds = 0;
let timerId = null;
let touchState = null;

function startGame(levelName = currentLevel) {
  currentLevel = levelName;
  const level = LEVELS[currentLevel];

  stopTimer();
  cells = createEmptyCells(level);
  firstClick = true;
  gameOver = false;
  openedCount = 0;
  flagCount = 0;
  elapsedSeconds = 0;
  touchState = null;

  gamePanel.classList.remove("is-win", "is-lost");
  restartButton.textContent = ":)";
  statusTextEl.textContent = isTouchDevice() ? TEXT.longPressFlag : TEXT.ready;
  timerEl.textContent = formatNumber(0);
  updateMineCounter();
  updateDifficultyButtons();
  renderBoard(level);
}

function createEmptyCells(level) {
  const result = [];

  for (let row = 0; row < level.rows; row += 1) {
    const rowCells = [];

    for (let col = 0; col < level.cols; col += 1) {
      rowCells.push({
        row,
        col,
        isMine: false,
        isOpen: false,
        isFlagged: false,
        adjacentMines: 0,
        element: null
      });
    }

    result.push(rowCells);
  }

  return result;
}

function renderBoard(level) {
  boardEl.innerHTML = "";
  boardEl.style.gridTemplateColumns = `repeat(${level.cols}, var(--cell-size))`;

  cells.flat().forEach((cell) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "cell";
    button.setAttribute("aria-label", TEXT.cellLabel(cell.row, cell.col));
    button.dataset.row = cell.row;
    button.dataset.col = cell.col;

    button.addEventListener("click", (event) => handleClick(event, cell));
    button.addEventListener("contextmenu", (event) => {
      event.preventDefault();
      toggleFlag(cell);
    });
    button.addEventListener("pointerdown", (event) => handlePointerDown(event, cell));
    button.addEventListener("pointermove", handlePointerMove);
    button.addEventListener("pointerup", handlePointerEnd);
    button.addEventListener("pointercancel", handlePointerEnd);
    button.addEventListener("dragstart", (event) => event.preventDefault());

    cell.element = button;
    boardEl.appendChild(button);
  });
}

function handleClick(event, cell) {
  if (event.detail > 1) {
    event.preventDefault();
  }

  if (touchState?.didLongPress) {
    event.preventDefault();
    touchState = null;
    return;
  }

  openCell(cell);
}

function handlePointerDown(event, cell) {
  if (event.pointerType !== "touch" && event.pointerType !== "pen") {
    return;
  }

  touchState = {
    cell,
    pointerId: event.pointerId,
    startX: event.clientX,
    startY: event.clientY,
    didLongPress: false,
    timerId: window.setTimeout(() => {
      touchState.didLongPress = true;
      toggleFlag(cell);
      if (navigator.vibrate) {
        navigator.vibrate(20);
      }
    }, LONG_PRESS_MS)
  };
}

function handlePointerMove(event) {
  if (!touchState || event.pointerId !== touchState.pointerId) {
    return;
  }

  const moveX = Math.abs(event.clientX - touchState.startX);
  const moveY = Math.abs(event.clientY - touchState.startY);

  if (moveX > MOVE_CANCEL_DISTANCE || moveY > MOVE_CANCEL_DISTANCE) {
    clearTouchTimer();
  }
}

function handlePointerEnd(event) {
  if (!touchState || event.pointerId !== touchState.pointerId) {
    return;
  }

  clearTouchTimer();
}

function clearTouchTimer() {
  if (touchState?.timerId) {
    window.clearTimeout(touchState.timerId);
    touchState.timerId = null;
  }
}

function placeMines(safeCell) {
  const level = LEVELS[currentLevel];
  const blocked = new Set(getNeighbors(safeCell).map(getCellKey));
  blocked.add(getCellKey(safeCell));

  const candidates = cells
    .flat()
    .filter((cell) => !blocked.has(getCellKey(cell)));

  shuffle(candidates);

  candidates.slice(0, level.mines).forEach((cell) => {
    cell.isMine = true;
  });

  cells.flat().forEach((cell) => {
    cell.adjacentMines = getNeighbors(cell).filter((neighbor) => neighbor.isMine).length;
  });
}

function openCell(cell) {
  if (gameOver || cell.isOpen || cell.isFlagged) {
    return;
  }

  if (firstClick) {
    placeMines(cell);
    firstClick = false;
    startTimer();
  }

  if (cell.isMine) {
    loseGame(cell);
    return;
  }

  revealCell(cell);
  checkWin();
}

function revealCell(cell) {
  if (cell.isOpen || cell.isFlagged) {
    return;
  }

  cell.isOpen = true;
  openedCount += 1;
  drawCell(cell);

  if (cell.adjacentMines !== 0) {
    return;
  }

  getNeighbors(cell).forEach((neighbor) => {
    if (!neighbor.isMine && !neighbor.isOpen) {
      revealCell(neighbor);
    }
  });
}

function toggleFlag(cell) {
  if (gameOver || cell.isOpen) {
    return;
  }

  cell.isFlagged = !cell.isFlagged;
  flagCount += cell.isFlagged ? 1 : -1;
  drawCell(cell);
  updateMineCounter();
}

function drawCell(cell) {
  const button = cell.element;
  button.className = "cell";
  button.textContent = "";
  button.disabled = false;
  button.removeAttribute("aria-pressed");

  if (cell.isFlagged) {
    button.classList.add("is-flagged");
    button.textContent = "F";
    button.setAttribute("aria-pressed", "true");
    return;
  }

  if (!cell.isOpen) {
    return;
  }

  button.classList.add("is-open");
  button.disabled = true;

  if (cell.isMine) {
    button.classList.add("is-mine");
    button.textContent = "*";
    return;
  }

  if (cell.adjacentMines > 0) {
    button.classList.add(`n${cell.adjacentMines}`);
    button.textContent = String(cell.adjacentMines);
  }
}

function loseGame(hitCell) {
  gameOver = true;
  stopTimer();
  gamePanel.classList.add("is-lost");
  restartButton.textContent = ":(";
  statusTextEl.textContent = TEXT.lost;

  cells.flat().forEach((cell) => {
    if (cell.isMine) {
      cell.isOpen = true;
      cell.isFlagged = false;
      drawCell(cell);
    }
  });

  hitCell.element.classList.add("is-hit");
}

function checkWin() {
  const level = LEVELS[currentLevel];
  const safeCells = level.rows * level.cols - level.mines;

  if (openedCount !== safeCells) {
    return;
  }

  gameOver = true;
  stopTimer();
  gamePanel.classList.add("is-win");
  restartButton.textContent = "B)";
  statusTextEl.textContent = TEXT.won;

  cells.flat().forEach((cell) => {
    if (cell.isMine && !cell.isFlagged) {
      cell.isFlagged = true;
    }
    drawCell(cell);
  });

  flagCount = level.mines;
  updateMineCounter();
}

function getNeighbors(cell) {
  const level = LEVELS[currentLevel];
  const neighbors = [];

  for (let rowOffset = -1; rowOffset <= 1; rowOffset += 1) {
    for (let colOffset = -1; colOffset <= 1; colOffset += 1) {
      if (rowOffset === 0 && colOffset === 0) {
        continue;
      }

      const row = cell.row + rowOffset;
      const col = cell.col + colOffset;

      if (row >= 0 && row < level.rows && col >= 0 && col < level.cols) {
        neighbors.push(cells[row][col]);
      }
    }
  }

  return neighbors;
}

function getCellKey(cell) {
  return `${cell.row},${cell.col}`;
}

function shuffle(items) {
  for (let index = items.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1));
    [items[index], items[swapIndex]] = [items[swapIndex], items[index]];
  }
}

function updateMineCounter() {
  const remaining = LEVELS[currentLevel].mines - flagCount;
  mineCountEl.textContent = formatNumber(remaining);
}

function updateDifficultyButtons() {
  difficultyButtons.forEach((button) => {
    button.classList.toggle("is-active", button.dataset.level === currentLevel);
  });
}

function startTimer() {
  stopTimer();
  timerId = window.setInterval(() => {
    elapsedSeconds += 1;
    timerEl.textContent = formatNumber(elapsedSeconds);
  }, 1000);
}

function stopTimer() {
  if (timerId !== null) {
    window.clearInterval(timerId);
    timerId = null;
  }
}

function formatNumber(value) {
  const sign = value < 0 ? "-" : "";
  const absoluteValue = Math.abs(value);
  return `${sign}${String(absoluteValue).padStart(3, "0")}`;
}

function isTouchDevice() {
  return window.matchMedia("(pointer: coarse)").matches || navigator.maxTouchPoints > 0;
}

function registerServiceWorker() {
  const isLocalFile = window.location.protocol === "file:";

  if (isLocalFile || !("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {
      // The game still works online if offline caching registration fails.
    });
  });
}

restartButton.addEventListener("click", () => startGame());

difficultyButtons.forEach((button) => {
  button.addEventListener("click", () => {
    startGame(button.dataset.level);
  });
});

registerServiceWorker();
startGame();
