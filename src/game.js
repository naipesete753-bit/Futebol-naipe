import { ROLE_LABELS, getOverall } from "./data.js";

const WIDTH = 1000;
const HEIGHT = 562;
const FIELD = { left: 34, right: 966, top: 32, bottom: 530 };
const CENTER_X = (FIELD.left + FIELD.right) / 2;
const CENTER_Y = (FIELD.top + FIELD.bottom) / 2;
const GOAL_HALF = 53;
const GOAL_HEIGHT = 46;
const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
const length = (x, y) => Math.hypot(x, y);
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const randomBetween = (min, max) => min + Math.random() * (max - min);

function formatClock(seconds) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = String(Math.floor(safe / 60)).padStart(2, "0");
  const remainder = String(safe % 60).padStart(2, "0");
  return `${minutes}:${remainder}`;
}

function createTeam(info, side, roster, formation) {
  const dir = side === "home" ? 1 : -1;
  const players = roster.slice(0, 7).map((athlete, index) => ({
    ...athlete,
    attributes: { ...athlete.attributes },
    side,
    team: info,
    index,
    radius: athlete.role === "GOL" ? 14 : 12,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    staminaNow: 100,
    faceX: dir,
    faceY: 0,
    decisionTimer: randomBetween(0.2, 1.2),
    tackleCooldown: 0,
    runOffset: randomBetween(-24, 24),
  }));
  return { info, side, dir, formation, players };
}

function formationFractions(formation) {
  if (formation === "3-2-1") {
    return [
      [0.075, 0.5],
      [0.245, 0.25], [0.245, 0.5], [0.245, 0.75],
      [0.44, 0.36], [0.44, 0.64],
      [0.675, 0.5],
    ];
  }
  if (formation === "2-2-2") {
    return [
      [0.075, 0.5],
      [0.25, 0.34], [0.25, 0.66],
      [0.44, 0.31], [0.44, 0.69],
      [0.68, 0.36], [0.68, 0.64],
    ];
  }
  return [
    [0.075, 0.5],
    [0.25, 0.34], [0.25, 0.66],
    [0.44, 0.24], [0.45, 0.5], [0.44, 0.76],
    [0.68, 0.5],
  ];
}

export class FootballGame {
  constructor(canvas, options) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false });
    this.options = options;
    this.home = createTeam(options.home, "home", options.homeRoster, options.formation || "2-3-1");
    this.away = createTeam(options.away, "away", options.awayRoster, "3-2-1");
    this.teams = [this.home, this.away];
    this.homeScore = 0;
    this.awayScore = 0;
    this.elapsed = 0;
    this.duration = 126;
    this.half = 1;
    this.halfChanged = false;
    this.phaseText = "";
    this.phaseUntil = 0;
    this.paused = false;
    this.ended = false;
    this.frame = 0;
    this.lastFrame = 0;
    this.lastHud = 0;
    this.activeIndex = 6;
    this.touch = { x: 0, y: 0, sprint: false };
    this.keys = new Set();
    this.stats = {
      home: { shots: 0, passes: 0, tackles: 0, saves: 0, possession: 0 },
      away: { shots: 0, passes: 0, tackles: 0, saves: 0, possession: 0 },
    };
    this.ball = {
      x: CENTER_X,
      y: CENTER_Y,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      radius: 6,
      owner: null,
      pickupLock: 0,
      lastTouchSide: "home",
      lastKicker: null,
      speed: 0,
    };
    this.boundKeyDown = (event) => this.onKeyDown(event);
    this.boundKeyUp = (event) => this.onKeyUp(event);
    this.boundBlur = () => {
      this.keys.clear();
      this.touch = { x: 0, y: 0, sprint: false };
    };
    this.boundResize = () => this.resize();
    window.addEventListener("keydown", this.boundKeyDown);
    window.addEventListener("keyup", this.boundKeyUp);
    window.addEventListener("blur", this.boundBlur);
    window.addEventListener("resize", this.boundResize);
    this.resize();
    this.resetPositions("home", true);
    this.lastFrame = performance.now();
    this.frame = requestAnimationFrame((time) => this.loop(time));
  }

  get activePlayer() {
    return this.home.players[this.activeIndex] || this.home.players[6];
  }

  get userOwner() {
    return this.ball.owner?.side === "home" && this.ball.owner === this.activePlayer;
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round(rect.width * dpr);
    const height = Math.round(rect.width * (HEIGHT / WIDTH) * dpr);
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }
    this.ctx.setTransform(width / WIDTH, 0, 0, height / HEIGHT, 0, 0);
  }

  loop(now) {
    if (this.ended) return;
    const dt = Math.min(0.045, Math.max(0, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    if (!this.paused) this.update(dt, now);
    this.draw(now);
    this.updateHud(now);
    this.frame = requestAnimationFrame((time) => this.loop(time));
  }

  update(dt, now) {
    if (this.ended || this.paused) return;
    this.elapsed = Math.min(this.duration, this.elapsed + dt);
    if (!this.halfChanged && this.elapsed >= this.duration / 2) {
      this.halfChanged = true;
      this.half = 2;
      this.home.dir = -1;
      this.away.dir = 1;
      this.phaseText = "Intervalo · 2º tempo";
      this.phaseUntil = now + 2200;
      this.resetPositions("away", false);
      this.options.onEvent?.("Intervalo. Os times trocaram de lado.");
      this.options.onPhase?.(2);
    }

    this.stats.home.possession += (this.ball.owner?.side === "home" ? dt : this.ball.owner ? 0 : dt * 0.5);
    this.stats.away.possession += (this.ball.owner?.side === "away" ? dt : this.ball.owner ? 0 : dt * 0.5);
    this.updateDecisionTimers(dt);
    this.updateAI(dt);
    this.updatePlayers(dt);
    this.updateBall(dt, now);
    this.keepPlayersInField();

    if (this.elapsed >= this.duration) {
      this.ended = true;
      this.paused = true;
      this.options.onEnd?.({
        homeScore: this.homeScore,
        awayScore: this.awayScore,
        stats: this.getStats(),
      });
    }
  }

  updateDecisionTimers(dt) {
    for (const team of this.teams) {
      for (const player of team.players) {
        player.decisionTimer -= dt;
        player.tackleCooldown = Math.max(0, player.tackleCooldown - dt);
      }
    }
  }

  updateAI(dt) {
    const owner = this.ball.owner;
    if (owner && !(owner.side === "home" && owner === this.activePlayer)) {
      this.aiCarrierDecision(owner);
    }
  }

  aiCarrierDecision(player) {
    if (player.decisionTimer > 0) return;
    const team = player.side === "home" ? this.home : this.away;
    const dir = team.dir;
    const goalDistance = (dir > 0 ? FIELD.right - player.x : player.x - FIELD.left);
    const nearestMarker = this.closestPlayer(player.side === "home" ? this.away : this.home, player, false);
    const pressure = nearestMarker ? distance(player, nearestMarker) : 300;
    const chance = Math.random();
    if (goalDistance < 245 && chance < 0.16 + player.attributes.shooting / 420) {
      this.kick(player, "shoot");
      player.decisionTimer = randomBetween(0.6, 1.1);
      return;
    }
    if (pressure < 52 && chance < 0.83) {
      const receiver = this.choosePassTarget(player, false);
      if (receiver) {
        this.kick(player, "pass", receiver);
        player.decisionTimer = randomBetween(0.6, 1.2);
        return;
      }
    }
    if (pressure < 34 && chance < 0.24) {
      this.tryAIDefensiveAction(player);
      player.decisionTimer = randomBetween(0.8, 1.4);
      return;
    }
    player.decisionTimer = randomBetween(0.35, 0.8);
  }

  tryAIDefensiveAction(carrier) {
    const defenders = carrier.side === "home" ? this.away : this.home;
    const tackler = this.closestPlayer(defenders, carrier, false);
    if (!tackler || tackler.tackleCooldown > 0 || distance(tackler, carrier) > 35) return;
    tackler.tackleCooldown = 1.25;
    const success = Math.random() < 0.25 + tackler.attributes.defense / 180;
    if (success) {
      this.takePossession(tackler);
      if (tackler.side === "home") this.stats.home.tackles += 1;
      else this.stats.away.tackles += 1;
      this.options.onEvent?.(`${tackler.name} recuperou a bola.`);
    }
  }

  updatePlayers(dt) {
    const owner = this.ball.owner;
    for (const team of this.teams) {
      const defending = owner && owner.side !== team.side;
      const attacking = owner && owner.side === team.side;
      const chaser = this.closestPlayer(team, owner || this.ball, false);
      for (const player of team.players) {
        if (team.side === "home" && player === this.activePlayer) {
          this.moveHuman(player, dt);
          continue;
        }
        if (owner === player) {
          this.moveCarrier(player, dt);
          continue;
        }
        const target = this.getAITarget(player, team, { owner, attacking, defending, chaser });
        this.moveToward(player, target.x, target.y, dt, false, false);
      }
    }
    this.resolveCrowding();
  }

  getAITarget(player, team, state) {
    const { owner, attacking, defending, chaser } = state;
    const dir = team.dir;
    const fractions = formationFractions(team.formation);
    const slot = fractions[player.index] || fractions[fractions.length - 1];
    let x = dir > 0
      ? FIELD.left + slot[0] * (FIELD.right - FIELD.left)
      : FIELD.right - slot[0] * (FIELD.right - FIELD.left);
    let y = FIELD.top + slot[1] * (FIELD.bottom - FIELD.top);
    const ballShift = clamp((this.ball.x - CENTER_X) * dir * 0.12, -42, 46);
    const laneShift = clamp((this.ball.y - CENTER_Y) * 0.16, -48, 48);

    if (player.role === "GOL") {
      const goalX = dir > 0 ? FIELD.left + 19 : FIELD.right - 19;
      const yTrack = clamp(this.ball.y, CENTER_Y - 67, CENTER_Y + 67);
      return { x: goalX + dir * clamp((this.ball.x - goalX) * 0.045, -8, 18), y: yTrack };
    }

    if (attacking) {
      x += dir * (23 + ballShift * 0.38);
      y += laneShift * 0.7;
      if (player.index === 6 && player.role !== "GOL") x += dir * 24;
      if (player.role === "PON") y += player.index % 2 ? -18 : 18;
      if (player.role === "ZAG") x -= dir * 22;
      return { x: clamp(x, FIELD.left + 55, FIELD.right - 55), y: clamp(y, FIELD.top + 34, FIELD.bottom - 34) };
    }

    if (defending) {
      x -= dir * (15 + Math.max(0, ballShift) * 0.24);
      y += laneShift * 0.55;
      if (chaser === player) {
        const chaseTarget = owner || this.ball;
        const behind = dir * 15;
        return {
          x: clamp(chaseTarget.x - behind, FIELD.left + 34, FIELD.right - 34),
          y: clamp(chaseTarget.y + player.runOffset * 0.18, FIELD.top + 25, FIELD.bottom - 25),
        };
      }
      return { x: clamp(x, FIELD.left + 38, FIELD.right - 38), y: clamp(y, FIELD.top + 30, FIELD.bottom - 30) };
    }

    if (!owner && chaser === player) return { x: this.ball.x, y: this.ball.y };
    x += dir * ballShift * 0.25;
    y += laneShift * 0.5;
    return { x: clamp(x, FIELD.left + 38, FIELD.right - 38), y: clamp(y, FIELD.top + 30, FIELD.bottom - 30) };
  }

  moveHuman(player, dt) {
    const keyboardX = (this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0)
      - (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? 1 : 0);
    const keyboardY = (this.keys.has("ArrowDown") || this.keys.has("KeyS") ? 1 : 0)
      - (this.keys.has("ArrowUp") || this.keys.has("KeyW") ? 1 : 0);
    let ix = this.touch.x;
    let iy = this.touch.y;
    if (keyboardX || keyboardY) {
      ix = keyboardX;
      iy = keyboardY;
    }
    const magnitude = length(ix, iy);
    if (magnitude > 1) {
      ix /= magnitude;
      iy /= magnitude;
    }
    const sprint = this.touch.sprint || this.keys.has("ShiftLeft") || this.keys.has("ShiftRight");
    const playerSpeed = 105 + player.attributes.pace * 1.08;
    const sprintScale = sprint && player.staminaNow > 7 ? 1.31 : 1;
    player._sprinting = sprint && magnitude > 0.16 && player.staminaNow > 7;
    if (player._sprinting) player.staminaNow = Math.max(0, player.staminaNow - dt * (9.2 - player.attributes.stamina * 0.045));
    else player.staminaNow = Math.min(100, player.staminaNow + dt * (2.7 + player.attributes.stamina * 0.015));
    const fatigueScale = player.staminaNow < 18 ? 0.82 : 1;
    const speed = playerSpeed * sprintScale * fatigueScale;
    const targetVx = ix * speed;
    const targetVy = iy * speed;
    const smooth = Math.min(1, dt * 10.5);
    player.vx += (targetVx - player.vx) * smooth;
    player.vy += (targetVy - player.vy) * smooth;
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    if (magnitude > 0.15) {
      player.faceX = ix;
      player.faceY = iy;
    } else if (this.ball.owner === player) {
      player.faceX = player.side === "home" ? this.home.dir : this.away.dir;
      player.faceY = 0;
    }
  }

  moveCarrier(player, dt) {
    const team = player.side === "home" ? this.home : this.away;
    if (player.side === "home" && player === this.activePlayer) return;
    const goalX = team.dir > 0 ? FIELD.right : FIELD.left;
    const toGoalX = goalX - player.x;
    let aimX = Math.sign(toGoalX) || team.dir;
    let aimY = clamp((CENTER_Y - player.y) / 110, -0.28, 0.28);
    const nearest = this.closestPlayer(player.side === "home" ? this.away : this.home, player, false);
    if (nearest && distance(player, nearest) < 65) aimY += player.y < nearest.y ? -0.12 : 0.12;
    const mag = length(aimX, aimY) || 1;
    aimX /= mag;
    aimY /= mag;
    player.vx += (aimX * 124 - player.vx) * Math.min(1, dt * 3.8);
    player.vy += (aimY * 110 - player.vy) * Math.min(1, dt * 3.8);
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.faceX = aimX;
    player.faceY = aimY;
    player.staminaNow = Math.min(100, player.staminaNow + dt * 1.2);
  }

  moveToward(player, x, y, dt, sprint = false, controlled = false) {
    const dx = x - player.x;
    const dy = y - player.y;
    const dist = Math.hypot(dx, dy);
    const speed = 105 + player.attributes.pace * 1.08;
    if (dist < 3) {
      player.vx *= Math.max(0, 1 - dt * 7);
      player.vy *= Math.max(0, 1 - dt * 7);
    } else {
      const aimX = dx / dist;
      const aimY = dy / dist;
      const wanted = Math.min(speed, dist * 2.5);
      const smoothing = Math.min(1, dt * (controlled ? 9 : 4.8));
      player.vx += (aimX * wanted - player.vx) * smoothing;
      player.vy += (aimY * wanted - player.vy) * smoothing;
      player.x += player.vx * dt;
      player.y += player.vy * dt;
      player.faceX = aimX;
      player.faceY = aimY;
    }
    player.staminaNow = Math.min(100, player.staminaNow + dt * 2.1);
  }

  resolveCrowding() {
    const players = [...this.home.players, ...this.away.players];
    for (let i = 0; i < players.length; i += 1) {
      const a = players[i];
      for (let j = i + 1; j < players.length; j += 1) {
        const b = players[j];
        const minGap = a.radius + b.radius - 2;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.hypot(dx, dy);
        if (dist > 0 && dist < minGap && this.ball.owner !== a && this.ball.owner !== b) {
          const push = (minGap - dist) * 0.19;
          a.x -= (dx / dist) * push;
          a.y -= (dy / dist) * push;
          b.x += (dx / dist) * push;
          b.y += (dy / dist) * push;
        }
      }
    }
  }

  keepPlayersInField() {
    for (const team of this.teams) {
      for (const player of team.players) {
        player.x = clamp(player.x, FIELD.left + 9, FIELD.right - 9);
        player.y = clamp(player.y, FIELD.top + 9, FIELD.bottom - 9);
      }
    }
  }

  updateBall(dt, now) {
    const ball = this.ball;
    if (ball.owner) {
      const owner = ball.owner;
      const dir = owner.side === "home" ? this.home.dir : this.away.dir;
      let fx = owner.faceX;
      let fy = owner.faceY;
      if (length(fx, fy) < 0.1) {
        fx = dir;
        fy = 0;
      }
      const mag = length(fx, fy) || 1;
      fx /= mag;
      fy /= mag;
      const carryDistance = owner.side === "home" && owner === this.activePlayer ? 18 : 17;
      ball.x = owner.x + fx * carryDistance;
      ball.y = owner.y + fy * carryDistance;
      ball.z = 0;
      ball.vx = owner.vx;
      ball.vy = owner.vy;
      ball.speed = Math.hypot(ball.vx, ball.vy);
      return;
    }

    ball.pickupLock = Math.max(0, ball.pickupLock - dt);
    const previousX = ball.x;
    const previousY = ball.y;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    ball.z += ball.vz * dt;
    ball.vz -= 360 * dt;
    if (ball.z < 0) {
      ball.z = 0;
      if (ball.vz < -28) ball.vz *= -0.25;
      else ball.vz = 0;
    }
    const drag = Math.exp(-1.18 * dt);
    ball.vx *= drag;
    ball.vy *= drag;
    ball.speed = Math.hypot(ball.vx, ball.vy);

    const crossedRight = previousX <= FIELD.right && ball.x > FIELD.right;
    const crossedLeft = previousX >= FIELD.left && ball.x < FIELD.left;
    const inGoalMouth = Math.abs(ball.y - CENTER_Y) <= GOAL_HALF && ball.z <= GOAL_HEIGHT;
    if ((crossedRight || crossedLeft) && inGoalMouth) {
      const scoringSide = crossedRight ? (this.home.dir > 0 ? "home" : "away") : (this.home.dir < 0 ? "home" : "away");
      this.scoreGoal(scoringSide, now);
      return;
    }

    if (ball.x < FIELD.left + 2 || ball.x > FIELD.right - 2) {
      const nearPost = Math.abs(ball.y - CENTER_Y) < GOAL_HALF + 7;
      if (!nearPost || ball.z > GOAL_HEIGHT) {
        ball.x = clamp(ball.x, FIELD.left + 2, FIELD.right - 2);
        ball.vx *= -0.43;
        if (Math.abs(ball.vx) < 28) ball.vx = 0;
      } else {
        ball.x = clamp(ball.x, FIELD.left - 19, FIELD.right + 19);
      }
    }
    if (ball.y < FIELD.top + 2 || ball.y > FIELD.bottom - 2) {
      ball.y = clamp(ball.y, FIELD.top + 2, FIELD.bottom - 2);
      ball.vy *= -0.48;
    }

    if (ball.pickupLock <= 0 && ball.z < 20) this.tryCollectBall();
  }

  tryCollectBall() {
    for (const team of this.teams) {
      const keeper = team.players.find((player) => player.role === "GOL");
      if (!keeper || distance(keeper, this.ball) > 34 || this.ball.speed < 145) continue;
      const saveChance = clamp(0.27 + keeper.attributes.reflexes * 0.006 - this.ball.speed / 2100, 0.2, 0.82);
      const teamStats = team.side === "home" ? this.stats.home : this.stats.away;
      if (Math.random() < saveChance) {
        teamStats.saves += 1;
        if (this.ball.speed < 365 && Math.random() < 0.72) {
          this.takePossession(keeper);
          this.options.onEvent?.(`${keeper.name} encaixou a bola.`);
          return;
        }
        this.ball.owner = null;
        this.ball.x = keeper.x + team.dir * 16;
        this.ball.y = clamp(this.ball.y, CENTER_Y - GOAL_HALF + 8, CENTER_Y + GOAL_HALF - 8);
        this.ball.vx = team.dir * Math.max(88, Math.abs(this.ball.vx) * 0.48);
        this.ball.vy = this.ball.vy * 0.5 + randomBetween(-38, 38);
        this.ball.z = Math.min(this.ball.z, 13);
        this.ball.vz = 24;
        this.ball.pickupLock = 0.14;
        this.ball.lastTouchSide = team.side;
        this.ball.lastKicker = keeper;
        this.options.onEvent?.(`${keeper.name} espalmou!`);
      } else {
        // Uma defesa atrasada pode tocar na bola sem controlá-la.
        this.ball.vx *= 0.86;
      }
      return;
    }

    let closest = null;
    let best = 27;
    for (const team of this.teams) {
      for (const player of team.players) {
        const d = distance(player, this.ball);
        const reach = player.role === "GOL" ? 31 : 24;
        if (d < Math.min(best, reach)) {
          best = d;
          closest = player;
        }
      }
    }
    if (closest) this.takePossession(closest);
  }

  takePossession(player) {
    this.ball.owner = player;
    this.ball.x = player.x;
    this.ball.y = player.y;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    if (player.side === "home" && player.role !== "GOL") this.activeIndex = player.index;
  }

  scoreGoal(side, now) {
    const scorer = this.ball.lastKicker;
    if (side === "home") this.homeScore += 1;
    else this.awayScore += 1;
    this.options.onGoal?.({
      side,
      scorer: scorer?.side === side ? scorer.name : "Gol contra",
      score: [this.homeScore, this.awayScore],
    });
    this.phaseText = "GOOOL!";
    this.phaseUntil = now + 1650;
    this.options.onEvent?.(side === "home" ? "Golaço! A rede balançou." : "Gol do adversário.");
    this.resetPositions(side === "home" ? "away" : "home", false);
  }

  resetPositions(kickoffSide, firstKickoff = false) {
    for (const team of this.teams) {
      const fractions = formationFractions(team.formation);
      for (const player of team.players) {
        const slot = fractions[player.index] || fractions[fractions.length - 1];
        player.x = team.dir > 0
          ? FIELD.left + slot[0] * (FIELD.right - FIELD.left)
          : FIELD.right - slot[0] * (FIELD.right - FIELD.left);
        player.y = FIELD.top + slot[1] * (FIELD.bottom - FIELD.top);
        player.vx = 0;
        player.vy = 0;
        player.staminaNow = firstKickoff ? 100 : player.staminaNow;
      }
    }
    const kickoffTeam = kickoffSide === "home" ? this.home : this.away;
    const kicker = kickoffTeam.players[6] || kickoffTeam.players[4];
    kicker.x = CENTER_X - kickoffTeam.dir * 14;
    kicker.y = CENTER_Y;
    kicker.faceX = kickoffTeam.dir;
    kicker.faceY = 0;
    this.ball.owner = kicker;
    this.ball.x = CENTER_X;
    this.ball.y = CENTER_Y;
    this.ball.z = 0;
    this.ball.vx = 0;
    this.ball.vy = 0;
    this.ball.vz = 0;
    this.ball.pickupLock = 0;
    this.ball.lastTouchSide = kickoffSide;
    this.ball.lastKicker = kicker;
    if (kickoffSide === "home") this.activeIndex = 6;
  }

  closestPlayer(team, point, includeKeeper = true) {
    let closest = null;
    let best = Infinity;
    for (const player of team.players) {
      if (!includeKeeper && player.role === "GOL") continue;
      const d = distance(player, point);
      if (d < best) {
        best = d;
        closest = player;
      }
    }
    return closest;
  }

  choosePassTarget(player, humanAim) {
    const team = player.side === "home" ? this.home : this.away;
    const dir = team.dir;
    const candidates = team.players.filter((candidate) => candidate !== player && candidate.role !== "GOL");
    if (!candidates.length) return null;
    const inputX = this.touch.x || ((this.keys.has("ArrowRight") || this.keys.has("KeyD") ? 1 : 0) - (this.keys.has("ArrowLeft") || this.keys.has("KeyA") ? 1 : 0));
    const inputY = this.touch.y || ((this.keys.has("ArrowDown") || this.keys.has("KeyS") ? 1 : 0) - (this.keys.has("ArrowUp") || this.keys.has("KeyW") ? 1 : 0));
    const hasAim = humanAim && Math.hypot(inputX, inputY) > 0.22;
    let best = null;
    let bestScore = -Infinity;
    for (const candidate of candidates) {
      const dx = candidate.x - player.x;
      const dy = candidate.y - player.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 40 || dist > 410) continue;
      const forward = (dx * dir) / dist;
      const open = this.closestPlayer(player.side === "home" ? this.away : this.home, candidate, false);
      const space = open ? clamp(distance(candidate, open) / 100, 0, 1) : 0.6;
      let aim = forward * 0.9;
      if (hasAim) aim = ((dx / dist) * inputX + (dy / dist) * inputY) * 0.72;
      const distanceQuality = 1 - Math.abs(dist - (hasAim ? 165 : 125)) / 450;
      const score = aim + space * 0.45 + distanceQuality * 0.2 + randomBetween(-0.06, 0.06);
      if (score > bestScore) {
        bestScore = score;
        best = candidate;
      }
    }
    if (!best && !humanAim) {
      best = candidates.sort((a, b) => distance(player, a) - distance(player, b))[0];
    }
    return best;
  }

  action(action) {
    if (this.paused || this.ended) return;
    if (action === "shoot") this.shoot();
    else if (action === "pass") this.pass();
    else if (action === "tackle") this.tackle();
    else if (action === "switch") this.switchPlayer();
  }

  pass() {
    if (this.ball.owner === this.activePlayer) {
      const target = this.choosePassTarget(this.activePlayer, true);
      if (target) this.kick(this.activePlayer, "pass", target);
      return;
    }
    this.tackle();
  }

  shoot() {
    if (this.ball.owner !== this.activePlayer) {
      this.tackle();
      return;
    }
    this.kick(this.activePlayer, "shoot");
  }

  kick(player, kind, receiver = null) {
    if (this.ball.owner !== player) return;
    const isShot = kind === "shoot";
    const team = player.side === "home" ? this.home : this.away;
    const dir = team.dir;
    let targetX;
    let targetY;
    let speed;
    let loft;
    if (isShot) {
      targetX = dir > 0 ? FIELD.right + 28 : FIELD.left - 28;
      const distanceToGoal = Math.abs(targetX - player.x);
      const shotSkill = player.attributes.shooting;
      const inputY = this.touch.y || ((this.keys.has("ArrowDown") || this.keys.has("KeyS") ? 1 : 0) - (this.keys.has("ArrowUp") || this.keys.has("KeyW") ? 1 : 0));
      const chosenCorner = player.y < CENTER_Y ? 1 : -1;
      targetY = CENTER_Y + (inputY * 36) + chosenCorner * clamp((100 - shotSkill) * 0.28, 2, 15);
      targetY += randomBetween(-(100 - shotSkill) * 0.28, (100 - shotSkill) * 0.28);
      speed = 380 + shotSkill * 2.35;
      loft = 38 + clamp(distanceToGoal * 0.08, 0, 32);
      if (distanceToGoal > 430) speed *= 0.91;
      const homeStats = player.side === "home" ? this.stats.home : this.stats.away;
      homeStats.shots += 1;
    } else {
      if (receiver) {
        targetX = receiver.x;
        targetY = receiver.y;
      } else {
        targetX = player.x + dir * 160;
        targetY = player.y;
      }
      const passSkill = player.attributes.passing;
      const err = (100 - passSkill) * 0.23;
      targetY += randomBetween(-err, err);
      targetX += randomBetween(-err * 0.45, err * 0.45);
      speed = kind === "through" ? 335 : 270 + passSkill * 0.8;
      loft = kind === "through" ? 56 : 18;
      const teamStats = player.side === "home" ? this.stats.home : this.stats.away;
      teamStats.passes += 1;
    }
    const dx = targetX - player.x;
    const dy = targetY - player.y;
    const mag = Math.hypot(dx, dy) || 1;
    this.ball.owner = null;
    this.ball.x = clamp(player.x + (dx / mag) * 16, FIELD.left + 1, FIELD.right - 1);
    this.ball.y = clamp(player.y + (dy / mag) * 16, FIELD.top + 1, FIELD.bottom - 1);
    this.ball.z = 4;
    this.ball.vx = (dx / mag) * speed;
    this.ball.vy = (dy / mag) * speed;
    this.ball.vz = loft;
    this.ball.pickupLock = 0.18;
    this.ball.lastTouchSide = player.side;
    this.ball.lastKicker = player;
    player.faceX = dx / mag;
    player.faceY = dy / mag;
    player.vx -= (dx / mag) * 15;
    player.vy -= (dy / mag) * 15;
  }

  tackle() {
    const player = this.activePlayer;
    if (!player || player.tackleCooldown > 0) return;
    const carrier = this.ball.owner;
    player.tackleCooldown = 0.72;
    if (carrier?.side === "away" && distance(player, carrier) < 43) {
      const chance = clamp(0.24 + player.attributes.defense * 0.0055 - carrier.attributes.dribbling * 0.001, 0.2, 0.78);
      if (Math.random() < chance) {
        this.takePossession(player);
        this.stats.home.tackles += 1;
        this.options.onEvent?.(`${player.name} roubou a bola.`);
      } else {
        player.vx += (carrier.x - player.x) * 1.1;
        player.vy += (carrier.y - player.y) * 1.1;
        this.options.onEvent?.("O adversário protegeu a bola.");
      }
      return;
    }
    if (!carrier && distance(player, this.ball) < 38 && this.ball.z < 18) {
      this.takePossession(player);
      this.stats.home.tackles += 1;
      this.options.onEvent?.("Bola recuperada!");
      return;
    }
    if (carrier?.side === "home" && carrier !== player) this.switchPlayer();
  }

  switchPlayer() {
    const outfield = this.home.players.filter((player) => player.role !== "GOL");
    const current = outfield.indexOf(this.activePlayer);
    const targetPoint = this.ball.owner?.side === "away" ? this.ball.owner : this.ball;
    let chosen = null;
    let best = Infinity;
    for (let step = 1; step <= outfield.length; step += 1) {
      const candidate = outfield[(current + step + outfield.length) % outfield.length];
      if (candidate === this.activePlayer) continue;
      const score = distance(candidate, targetPoint) + (candidate === this.ball.owner ? -60 : 0);
      if (score < best) {
        best = score;
        chosen = candidate;
      }
    }
    if (chosen) this.activeIndex = chosen.index;
    this.options.onEvent?.(`Controle: ${chosen?.name || "jogador"}.`);
  }

  setMove(x, y) {
    const magnitude = Math.hypot(x, y);
    if (magnitude > 1) {
      x /= magnitude;
      y /= magnitude;
    }
    this.touch.x = x;
    this.touch.y = y;
  }

  setSprint(active) {
    this.touch.sprint = Boolean(active);
  }

  onKeyDown(event) {
    if (this.paused || this.ended) return;
    const code = event.code;
    const accepted = ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyS", "KeyD", "KeyF", "Space", "KeyE", "KeyQ", "ShiftLeft", "ShiftRight"];
    if (!accepted.includes(code)) return;
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(code)) event.preventDefault();
    if (this.keys.has(code)) return;
    this.keys.add(code);
    if (code === "Space") this.pass();
    if (code === "KeyE") this.shoot();
    if (code === "KeyQ") this.switchPlayer();
    if (code === "KeyF") this.tackle();
  }

  onKeyUp(event) {
    this.keys.delete(event.code);
  }

  pause() {
    this.paused = true;
    this.keys.clear();
    this.touch = { x: 0, y: 0, sprint: false };
  }

  resume() {
    if (!this.ended) {
      this.paused = false;
      this.lastFrame = performance.now();
    }
  }

  getStats() {
    const total = Math.max(1, this.elapsed);
    const homePossession = Math.round((this.stats.home.possession / total) * 100);
    return {
      home: { ...this.stats.home, possession: homePossession },
      away: { ...this.stats.away, possession: 100 - homePossession },
    };
  }

  updateHud(now, force = false) {
    if (!force && now - this.lastHud < 130) return;
    this.lastHud = now;
    const clock = this.elapsed < this.duration / 2
      ? this.elapsed / (this.duration / 2) * 45 * 60
      : 45 * 60 + ((this.elapsed - this.duration / 2) / (this.duration / 2)) * 45 * 60;
    this.options.onHud?.({
      clock: formatClock(clock),
      homeScore: this.homeScore,
      awayScore: this.awayScore,
      half: this.half,
      player: this.activePlayer,
      possession: this.ball.owner?.side || "disputada",
      home: this.home.info,
      away: this.away.info,
    });
  }

  draw(now) {
    const ctx = this.ctx;
    if (!ctx) return;
    ctx.setTransform(this.canvas.width / WIDTH, 0, 0, this.canvas.height / HEIGHT, 0, 0);
    ctx.clearRect(0, 0, WIDTH, HEIGHT);
    this.drawStadium(ctx);
    this.drawPitch(ctx);
    this.drawPlayers(ctx, now);
    this.drawBall(ctx);
    if (this.phaseText && now < this.phaseUntil) this.drawPhase(ctx, now);
  }

  drawStadium(ctx) {
    const bg = ctx.createLinearGradient(0, 0, 0, HEIGHT);
    bg.addColorStop(0, "#08120e");
    bg.addColorStop(0.5, "#102017");
    bg.addColorStop(1, "#07100d");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    const glow = ctx.createRadialGradient(CENTER_X, CENTER_Y, 100, CENTER_X, CENTER_Y, 640);
    glow.addColorStop(0, "rgba(109,190,111,.12)");
    glow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, WIDTH, HEIGHT);
    for (let row = 0; row < 2; row += 1) {
      const y = row === 0 ? 8 : HEIGHT - 8;
      for (let i = 0; i < 112; i += 1) {
        const hue = (i * 37 + row * 67) % 360;
        ctx.fillStyle = `hsla(${hue}, 27%, ${30 + (i % 4) * 4}%, .44)`;
        ctx.fillRect(7 + i * 9, y + Math.sin(i * 0.7) * 2, 3, 2);
      }
    }
    ctx.fillStyle = "rgba(239,255,229,.34)";
    ctx.fillRect(86, 14, 48, 2);
    ctx.fillRect(WIDTH - 134, 14, 48, 2);
    ctx.fillStyle = "rgba(207,255,170,.09)";
    ctx.fillRect(65, 18, 88, 1);
    ctx.fillRect(WIDTH - 153, 18, 88, 1);
  }

  drawPitch(ctx) {
    const { left, right, top, bottom } = FIELD;
    const w = right - left;
    const h = bottom - top;
    const grass = ctx.createLinearGradient(left, top, right, bottom);
    grass.addColorStop(0, "#2a6843");
    grass.addColorStop(0.5, "#25613d");
    grass.addColorStop(1, "#205737");
    ctx.fillStyle = grass;
    ctx.fillRect(left, top, w, h);
    const stripeCount = 12;
    for (let i = 0; i < stripeCount; i += 1) {
      if (i % 2 === 0) {
        ctx.fillStyle = "rgba(179,232,148,.055)";
        ctx.fillRect(left + (w / stripeCount) * i, top, w / stripeCount, h);
      }
    }
    const shade = ctx.createLinearGradient(0, top, 0, bottom);
    shade.addColorStop(0, "rgba(4,24,14,.18)");
    shade.addColorStop(0.5, "rgba(13,40,19,.015)");
    shade.addColorStop(1, "rgba(4,24,14,.2)");
    ctx.fillStyle = shade;
    ctx.fillRect(left, top, w, h);

    ctx.strokeStyle = "rgba(235,255,230,.76)";
    ctx.lineWidth = 1.45;
    ctx.strokeRect(left + .7, top + .7, w - 1.4, h - 1.4);
    ctx.beginPath();
    ctx.moveTo(CENTER_X, top);
    ctx.lineTo(CENTER_X, bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, 70, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "rgba(245,255,242,.87)";
    ctx.beginPath();
    ctx.arc(CENTER_X, CENTER_Y, 2.7, 0, Math.PI * 2);
    ctx.fill();
    const boxTop = CENTER_Y - 97;
    const boxHeight = 194;
    ctx.strokeRect(left, boxTop, 112, boxHeight);
    ctx.strokeRect(left, CENTER_Y - 47, 45, 94);
    ctx.strokeRect(right - 112, boxTop, 112, boxHeight);
    ctx.strokeRect(right - 45, CENTER_Y - 47, 45, 94);
    ctx.beginPath();
    ctx.arc(left + 76, CENTER_Y, 2.4, 0, Math.PI * 2);
    ctx.arc(right - 76, CENTER_Y, 2.4, 0, Math.PI * 2);
    ctx.fill();

    this.drawGoal(ctx, left - 18, CENTER_Y - GOAL_HALF, 18, GOAL_HALF * 2, false);
    this.drawGoal(ctx, right, CENTER_Y - GOAL_HALF, 18, GOAL_HALF * 2, true);
    ctx.fillStyle = "rgba(9,26,15,.16)";
    ctx.fillRect(left + 1, top + 1, w - 2, 8);
    ctx.fillRect(left + 1, bottom - 9, w - 2, 8);
  }

  drawGoal(ctx, x, y, width, height, rightSide) {
    ctx.save();
    ctx.fillStyle = "rgba(232,255,235,.11)";
    ctx.fillRect(x, y, width, height);
    ctx.strokeStyle = "rgba(245,255,244,.85)";
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, width, height);
    ctx.strokeStyle = "rgba(235,255,237,.2)";
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i += 1) {
      const yy = y + (height / 5) * i;
      ctx.beginPath();
      ctx.moveTo(x, yy);
      ctx.lineTo(x + width, yy);
      ctx.stroke();
    }
    for (let i = 1; i < 3; i += 1) {
      const xx = rightSide ? x + (width / 3) * i : x + (width / 3) * i;
      ctx.beginPath();
      ctx.moveTo(xx, y);
      ctx.lineTo(xx, y + height);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayers(ctx, now) {
    const all = [...this.home.players, ...this.away.players].sort((a, b) => a.y - b.y);
    for (const player of all) {
      const selected = player.side === "home" && player === this.activePlayer;
      const color = player.team.primary;
      const shadowY = player.y + player.radius * 0.7;
      ctx.fillStyle = "rgba(0,0,0,.25)";
      ctx.beginPath();
      ctx.ellipse(player.x + 2, shadowY, player.radius * 1.05, player.radius * 0.56, 0, 0, Math.PI * 2);
      ctx.fill();

      if (selected) {
        const pulse = 1 + Math.sin(now / 170) * 0.07;
        ctx.strokeStyle = "rgba(228,255,133,.95)";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(player.x, player.y + 2, 19 * pulse, 10 * pulse, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = "#e3ff82";
        ctx.beginPath();
        ctx.moveTo(player.x, player.y - 24);
        ctx.lineTo(player.x - 5, player.y - 31);
        ctx.lineTo(player.x + 5, player.y - 31);
        ctx.closePath();
        ctx.fill();
      }

      ctx.fillStyle = player.side === "home" ? color : player.team.primary;
      ctx.strokeStyle = player.side === "home" ? "rgba(237,255,232,.94)" : "rgba(255,235,223,.92)";
      ctx.lineWidth = selected ? 1.5 : 1.1;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = player.team.secondary || "#142319";
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 0.61, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = player.side === "home" ? color : player.team.primary;
      ctx.beginPath();
      ctx.arc(player.x, player.y, player.radius * 0.42, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,245,.95)";
      ctx.font = "700 7px Arial, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(player.number), player.x, player.y + 0.4);
      if (selected) {
        ctx.font = "700 8px Arial, sans-serif";
        const label = player.name.split(" ").slice(-1)[0].toUpperCase();
        const width = ctx.measureText(label).width + 10;
        ctx.fillStyle = "rgba(5,14,9,.82)";
        ctx.fillRect(player.x - width / 2, player.y + 18, width, 13);
        ctx.fillStyle = "#f3ffe7";
        ctx.fillText(label, player.x, player.y + 24.5);
      }
      if (this.ball.owner === player) {
        ctx.strokeStyle = "rgba(255,248,218,.6)";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(player.x, player.y, player.radius + 4, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }

  drawBall(ctx) {
    const ball = this.ball;
    const shadowScale = clamp(1 - ball.z / 150, 0.48, 1);
    ctx.fillStyle = `rgba(0,0,0,${0.24 * shadowScale})`;
    ctx.beginPath();
    ctx.ellipse(ball.x + 2, ball.y + 7, ball.radius * 1.3 * shadowScale, ball.radius * 0.65 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    if (ball.speed > 140 && !ball.owner) {
      ctx.strokeStyle = "rgba(242,255,233,.22)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(ball.x - clamp(ball.vx * 0.04, -14, 14), ball.y - ball.vy * 0.04);
      ctx.lineTo(ball.x, ball.y);
      ctx.stroke();
    }
    const y = ball.y - ball.z * 0.45;
    ctx.fillStyle = "#f4f4df";
    ctx.strokeStyle = "rgba(20,35,26,.82)";
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(ball.x, y, ball.radius + ball.z * 0.008, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = "#263229";
    ctx.beginPath();
    ctx.arc(ball.x + 1.5, y - 1, 1.7, 0, Math.PI * 2);
    ctx.fill();
  }

  drawPhase(ctx, now) {
    const opacity = this.phaseUntil - now < 300 ? (this.phaseUntil - now) / 300 : 1;
    ctx.save();
    ctx.globalAlpha = clamp(opacity, 0, 1);
    ctx.fillStyle = "rgba(4,11,7,.35)";
    ctx.fillRect(FIELD.left, FIELD.top, FIELD.right - FIELD.left, FIELD.bottom - FIELD.top);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.shadowColor = "rgba(216,255,120,.55)";
    ctx.shadowBlur = 22;
    ctx.fillStyle = "#f4ffe7";
    ctx.font = "900 42px Arial, sans-serif";
    ctx.fillText(this.phaseText.toUpperCase(), CENTER_X, CENTER_Y - 3);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "rgba(242,255,235,.74)";
    ctx.font = "700 9px Arial, sans-serif";
    ctx.fillText("NAIPE · FUTEBOL DE CAMPO", CENTER_X, CENTER_Y + 33);
    ctx.restore();
  }

  destroy() {
    cancelAnimationFrame(this.frame);
    window.removeEventListener("keydown", this.boundKeyDown);
    window.removeEventListener("keyup", this.boundKeyUp);
    window.removeEventListener("blur", this.boundBlur);
    window.removeEventListener("resize", this.boundResize);
  }
}
