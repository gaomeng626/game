const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const statusText = document.getElementById("status-text");
const heroStats = document.getElementById("hero-stats");
const questLog = document.getElementById("quest-log");
const questTemplate = document.getElementById("quest-item");
const battleLayer = document.getElementById("battle");
const battleLog = document.getElementById("battle-log");
const battleTitle = document.getElementById("battle-title");
const TILE_SIZE = 32;

const mapLayout = [
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2],
  [2, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 4, 4, 2],
  [2, 1, 1, 0, 3, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [2, 1, 1, 0, 0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [2, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2],
  [2, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 4, 2],
  [2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2, 2],
];

const tiles = {
  0: { color: "#0f2a28", walkable: true },
  1: { color: "#1d4d2f", walkable: true },
  2: { color: "#102326", walkable: false },
  3: { color: "#235a8d", walkable: false },
  4: { color: "#43302c", walkable: false },
};

const hero = {
  x: TILE_SIZE * 4,
  y: TILE_SIZE * 6,
  width: 20,
  height: 20,
  speed: 1.2,
  hp: 36,
  maxHp: 36,
  energy: 18,
  level: 2,
  exp: 3,
};

const guardians = [
  { id: "slime", x: 320, y: 160, hp: 18, maxHp: 18, color: "#5fe0c6", defeated: false },
  { id: "wisp", x: 460, y: 210, hp: 24, maxHp: 24, color: "#ffd166", defeated: false },
];

const crystals = [
  { x: TILE_SIZE * 16, y: TILE_SIZE * 2, awakened: false },
  { x: TILE_SIZE * 17, y: TILE_SIZE * 5, awakened: false },
];

const quests = [
  { id: "wake", text: "唤醒两枚☆晶体", done: false, icon: "☆" },
  { id: "defeat", text: "击退森林守护者", done: false, icon: "⚔" },
];

const heroFrames = [
  ["........", "..11....", "..11....", ".1441...", "111111..", "1.11.1..", "1.11.1..", ".1..1..."],
  ["........", "..11....", "..11....", ".1441...", "111111..", "1.11.1..", ".1..1...", "..11...."],
];

const enemyFrames = {
  slime: [
    ["........", "..33....", ".3333...", "333333..", "333333..", ".3333...", "..33....", "........"],
    ["........", "...33...", "..3333..", ".333333.", ".333333.", "..3333..", "...33...", "........"],
  ],
  wisp: [
    ["..55....", ".5555...", "555555..", "555555..", ".5555...", "..55....", "...5....", "........"],
    ["........", "...55...", "..5555..", ".555555.", ".555555.", "..5555..", "...55...", "........"],
  ],
};

const keys = new Set();
let frame = 0;
let questBlink = 0;
let battleState = null;

function drawPixelSprite(sprite, palette, x, y, pixelSize = 4) {
  sprite.forEach((row, rowIndex) => {
    [...row].forEach((cell, colIndex) => {
      if (cell !== ".") {
        ctx.fillStyle = palette[cell] ?? "#fff";
        ctx.fillRect(x + colIndex * pixelSize, y + rowIndex * pixelSize, pixelSize, pixelSize);
      }
    });
  });
}

const palettes = {
  hero: { 1: "#ffe066", 4: "#ff6ba8" },
  slime: { 3: "#5fe0c6" },
  wisp: { 5: "#ffd166" },
};

function updateHUD() {
  heroStats.textContent = `HP ${hero.hp}/${hero.maxHp} · EN ${hero.energy} · Lv.${hero.level} (${hero.exp} EXP)`;
  questLog.innerHTML = "";
  quests.forEach((quest) => {
    const clone = questTemplate.content.cloneNode(true);
    clone.querySelector(".icon").textContent = quest.icon;
    clone.querySelector("p").textContent = quest.text;
    if (quest.done) {
      clone.querySelector(".icon").style.background = "#5fe0c6";
      clone.querySelector(".icon").style.color = "#0a0e16";
    }
    questLog.appendChild(clone);
  });
}

function tileAt(px, py) {
  const tx = Math.floor(px / TILE_SIZE);
  const ty = Math.floor(py / TILE_SIZE);
  return mapLayout[ty]?.[tx];
}

function canMove(nx, ny) {
  const padding = 6;
  const corners = [
    tileAt(nx + padding, ny + padding),
    tileAt(nx + hero.width - padding, ny + padding),
    tileAt(nx + padding, ny + hero.height - padding),
    tileAt(nx + hero.width - padding, ny + hero.height - padding),
  ];
  return corners.every((tile) => tile !== undefined && tiles[tile].walkable);
}

function moveHero(delta) {
  if (battleState) return;
  let dx = 0;
  let dy = 0;
  if (keys.has("arrowleft") || keys.has("a")) dx -= 1;
  if (keys.has("arrowright") || keys.has("d")) dx += 1;
  if (keys.has("arrowup") || keys.has("w")) dy -= 1;
  if (keys.has("arrowdown") || keys.has("s")) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  const speed = hero.speed * delta;
  const nx = hero.x + (dx / len) * speed;
  const ny = hero.y + (dy / len) * speed;
  if (canMove(nx, hero.y)) hero.x = nx;
  if (canMove(hero.x, ny)) hero.y = ny;
}

function checkInteractions() {
  // Crystal interaction
  crystals.forEach((crystal) => {
    const distance = Math.hypot(hero.x - crystal.x, hero.y - crystal.y);
    if (distance < 28 && !crystal.awakened && interactionRequested) {
      crystal.awakened = true;
      statusText.textContent = "晶体共鸣，符印记忆觉醒。";
    }
  });
  if (crystals.every((c) => c.awakened)) {
    quests.find((q) => q.id === "wake").done = true;
  }

  guardians.forEach((guardian) => {
    if (guardian.defeated) return;
    const distance = Math.hypot(hero.x - guardian.x, hero.y - guardian.y);
    if (distance < 32) {
      statusText.textContent = "守护者苏醒，准备战斗！";
      startBattle(guardian);
    }
  });
}

function drawMap() {
  mapLayout.forEach((row, rowIndex) => {
    row.forEach((cell, colIndex) => {
      ctx.fillStyle = tiles[cell].color;
      ctx.fillRect(colIndex * TILE_SIZE, rowIndex * TILE_SIZE, TILE_SIZE, TILE_SIZE);
      if (cell === 1 && Math.random() < 0.02) {
        ctx.fillStyle = "rgba(255,255,255,0.08)";
        ctx.fillRect(colIndex * TILE_SIZE + 10, rowIndex * TILE_SIZE + 5, 4, 4);
      }
    });
  });
}

function drawCrystals() {
  crystals.forEach((crystal, index) => {
    const glow = Math.sin(frame * 0.1 + index) * 0.3 + 0.7;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.2 * glow})`;
    ctx.beginPath();
    ctx.arc(crystal.x + 12, crystal.y + 10, 18 * glow, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = crystal.awakened ? "#ffe066" : "#a5c7ff";
    ctx.font = "20px 'PressStart'";
    ctx.fillText("☆", crystal.x + 4, crystal.y + 20);
  });
}

function drawHero() {
  const sprite = heroFrames[Math.floor(frame / 20) % heroFrames.length];
  drawPixelSprite(sprite, palettes.hero, hero.x, hero.y);
}

function drawGuardians() {
  guardians.forEach((guardian) => {
    if (guardian.defeated) return;
    const spriteSet = enemyFrames[guardian.id];
    const sprite = spriteSet[Math.floor(frame / 18) % spriteSet.length];
    drawPixelSprite(sprite, palettes[guardian.id], guardian.x, guardian.y);
    ctx.fillStyle = "#050608";
    ctx.fillRect(guardian.x, guardian.y - 8, 32, 4);
    ctx.fillStyle = "#5fe0c6";
    const ratio = guardian.hp / guardian.maxHp;
    ctx.fillRect(guardian.x, guardian.y - 8, 32 * ratio, 4);
  });
}

function startBattle(enemy) {
  if (battleState) return;
  battleState = {
    enemy,
    log: `守护者(${enemy.id})现身！`,
  };
  battleLayer.hidden = false;
  battleTitle.textContent = "光之符印·对峙";
  battleLog.textContent = battleState.log;
}

function resolveBattle(action) {
  if (!battleState) return;
  const enemy = battleState.enemy;
  if (action === "attack") {
    const damage = Math.floor(Math.random() * 8) + 6;
    enemy.hp = Math.max(0, enemy.hp - damage);
    battleState.log = `你造成 ${damage} 点伤害。`;
  } else if (action === "heal") {
    if (hero.energy <= 0) {
      battleState.log = "能量不足，治疗失败。";
    } else {
      hero.energy -= 3;
      hero.hp = Math.min(hero.maxHp, hero.hp + 8);
      battleState.log = "符印治愈之光包裹着你。";
    }
  } else if (action === "flee") {
    if (Math.random() < 0.4) {
      battleState.log = "你脱离了战斗。";
      endBattle(false);
      return;
    } else {
      battleState.log = "守护者封锁退路！";
    }
  }

  if (enemy.hp <= 0) {
    battleState.log += " 守护者瓦解。";
    enemy.defeated = true;
    hero.exp += 2;
    endBattle(true);
    return;
  }

  const retaliation = Math.floor(Math.random() * 5) + 4;
  hero.hp = Math.max(0, hero.hp - retaliation);
  battleState.log += ` 守护者回击 ${retaliation} 点伤害。`;
  if (hero.hp <= 0) {
    battleState.log += " 你倒下了……";
  }
  battleLog.textContent = battleState.log;
  battleTitle.textContent = `守护者 HP ${enemy.hp}/${enemy.maxHp}`;
}

function endBattle(victory) {
  battleLog.textContent = battleState.log;
  battleTitle.textContent = victory ? "战斗胜利" : "战斗结束";
  setTimeout(() => {
    battleLayer.hidden = true;
    battleState = null;
    battleLog.textContent = "";
    battleTitle.textContent = "遭遇敌人";
    statusText.textContent = victory ? "守护者静默，密林归于宁静。" : "你暂时脱离了战斗。";
  }, 900);

  if (guardians.every((g) => g.defeated)) {
    quests.find((q) => q.id === "defeat").done = true;
  }
}

const battleButtons = battleLayer.querySelectorAll("button");
battleButtons.forEach((button) => {
  button.addEventListener("click", () => {
    resolveBattle(button.dataset.action);
  });
});

let lastTime = performance.now();
let interactionRequested = false;

function loop(now) {
  const delta = (now - lastTime) * 0.06;
  lastTime = now;
  frame++;
  questBlink += 0.02;

  moveHero(delta);
  if (interactionRequested) {
    checkInteractions();
    interactionRequested = false;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);
  drawMap();
  drawCrystals();
  drawGuardians();
  drawHero();

  updateHUD();
  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);

window.addEventListener("keydown", (event) => {
  const key = event.key.toLowerCase();
  keys.add(key);
  if (key === " ") {
    interactionRequested = true;
  }
});

window.addEventListener("keyup", (event) => {
  keys.delete(event.key.toLowerCase());
});
