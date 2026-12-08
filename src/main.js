import {
  ATTRIBUTE_LABELS,
  CLUBS,
  FORMATIONS,
  MARKET_PROSPECTS,
  ROLE_LABELS,
  createProfile,
  getBaseRoster,
  getClub,
  getOverall,
  getRoleGroup,
  getSquad,
  getStartingRoster,
} from "./data.js";
import { FootballGame } from "./game.js";

const STORAGE_KEY = "naipe-futebol-save-v1";
const app = document.querySelector("#app");
const toastRegion = document.querySelector("#toast-region");

let profile = loadProfile();
let view = "splash";
let activeTab = "home";
let selectedClubId = CLUBS[0].id;
let draftCoach = "";
let awayClub = null;
let gameEngine = null;
let matchSettled = false;
let matchReward = 0;
let matchOutcome = "";
let toastTimer = null;
let messageTimer = null;

function loadProfile() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const saved = JSON.parse(raw);
    if (!saved || !saved.clubId || !CLUBS.some((club) => club.id === saved.clubId)) return null;
    return {
      ...createProfile(saved.coach || "Técnico", saved.clubId),
      ...saved,
      signed: Array.isArray(saved.signed) ? saved.signed : [],
      lineup: Array.isArray(saved.lineup) ? saved.lineup : getBaseRoster(saved.clubId).map((athlete) => athlete.id),
      boosts: saved.boosts && typeof saved.boosts === "object" ? saved.boosts : {},
      history: Array.isArray(saved.history) ? saved.history : [],
    };
  } catch {
    return null;
  }
}

function saveProfile() {
  if (!profile) return;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
  } catch {
    showToast("Não foi possível salvar neste navegador.");
  }
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character]);
}

function brandLockup(compact = false) {
  return `
    <span class="brand-lockup${compact ? " compact" : ""}" aria-label="NAIPE Futebol">
      <svg class="brand-mark" viewBox="0 0 44 44" role="img" aria-hidden="true">
        <path d="M22 2.5 39.5 9v13.7c0 9.7-7 15.9-17.5 19.2C11.5 38.6 4.5 32.4 4.5 22.7V9L22 2.5Z" fill="#d8ff78"/>
        <path d="M12.5 27.4c5.3-1.7 9.4-6 11-12.6 2.5 5.8 5.2 8.1 8.7 9.2-2.4 5.3-6.1 8.2-10.9 10.1-3.6-1.2-6.4-3.3-8.8-6.7Z" fill="#14251b"/>
        <circle cx="30.8" cy="13" r="3.2" fill="#14251b"/>
      </svg>
      <span class="brand-word">NAIPE<small>FUTEBOL DE CAMPO</small></span>
    </span>`;
}

function clubCrest(club, size = "") {
  return `<span class="club-crest ${size}" style="--club-color:${club.primary}" aria-label="Escudo fictício de ${escapeHtml(club.name)}">${escapeHtml(club.short)}</span>`;
}

function getRoster() {
  return getSquad(profile);
}

function getStarting() {
  return getStartingRoster(profile);
}

function teamRating(roster = getStarting()) {
  return Math.round(roster.reduce((sum, athlete) => sum + getOverall(athlete), 0) / Math.max(1, roster.length));
}

function getOpponentClub() {
  const currentIndex = Math.max(0, CLUBS.findIndex((club) => club.id === profile.clubId));
  const offset = 1 + ((profile.played || 0) % (CLUBS.length - 1));
  return CLUBS[(currentIndex + offset) % CLUBS.length];
}

function showToast(message, duration = 2500) {
  if (!toastRegion) return;
  toastRegion.innerHTML = `<div class="toast">${escapeHtml(message)}</div>`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toastRegion.innerHTML = "";
  }, duration);
}

function setView(nextView) {
  view = nextView;
  render();
}

function render() {
  if (view !== "match" && gameEngine) {
    gameEngine.destroy();
    gameEngine = null;
  }
  if (view === "splash") app.innerHTML = renderSplash();
  else if (view === "entry") app.innerHTML = renderEntry();
  else if (view === "hub") app.innerHTML = renderHub();
  else if (view === "pregame") app.innerHTML = renderPregame();
  else if (view === "match") {
    app.innerHTML = renderMatch();
    initializeMatch();
  }
}

function renderSplash() {
  return `
    <section class="screen screen-splash" aria-label="Abertura">
      <div class="splash-shell">
        <header class="splash-top">
          ${brandLockup()}
          <div class="build-tag"><i class="status-dot"></i> ${profile ? "CARREIRA SALVA" : "UMA NOVA LIGA COMEÇA"}</div>
        </header>
        <div class="splash-main">
          <div class="splash-copy">
            <span class="eyebrow">O campo é seu</span>
            <h1 class="display-title">Jogo<br><span>limpo.</span></h1>
            <p>Monte seu clube, descubra jogadores com estilos próprios e decida cada lance dentro de campo. Uma liga original, criada para você jogar.</p>
            <div class="splash-cta-row">
              <button class="btn" data-action="enter">${profile ? "CONTINUAR CARREIRA" : "ENTRAR EM CAMPO"}<span class="arrow">↗</span></button>
              <span class="subcopy">Futebol autoral.<br>Sem clubes ou atletas licenciados.</span>
            </div>
          </div>
          <div class="splash-visual" role="img" aria-label="Arte original do jogo NAIPE">
            <img class="splash-cover-art" src="./assets/naipe-cover.png" alt="" />
            <div class="splash-cover-title"><strong>NAIPE</strong><span>FUTEBOL DE CAMPO</span></div>
            <div class="stadium-art" aria-hidden="true">
              <div class="stadium-glow"></div>
              <div class="stadium-rings"></div>
              <div class="stadium-lights"><span></span><span></span></div>
              <div class="tactical-pitch"></div>
              <i class="art-player p1"></i><i class="art-player p2"></i><i class="art-player p3"></i>
              <i class="art-player p4"></i><i class="art-player p5"></i><i class="art-player p6"></i>
              <i class="art-ball"></i>
              <span class="pitch-caption">Visão · ritmo · decisão</span>
            </div>
          </div>
        </div>
        <footer class="splash-bottom">
          <span>NAIPE · TEMPORADA 01</span>
          <span class="splash-index"><span>01 — Abertura</span><span>02 — Seu clube</span><span>03 — Partida</span></span>
        </footer>
      </div>
    </section>`;
}

function renderEntry() {
  return `
    <section class="screen screen-entry" aria-label="Criação de carreira">
      <div class="entry-shell">
        <header class="entry-top">
          ${brandLockup()}
          <div class="step-indicator"><b>01</b><span>crie sua carreira</span><span>—</span><span>02 / 03</span></div>
        </header>
        <div class="entry-intro">
          <span class="eyebrow">Seu primeiro apito</span>
          <h1 class="display-title">Quem vai<br>comandar?</h1>
          <p>Escolha como quer ser chamado e assuma um clube original. Seu progresso fica salvo apenas neste dispositivo.</p>
        </div>
        <div class="entry-layout">
          <section class="entry-card">
            <h2>Perfil de técnico</h2>
            <p class="helper">Dê um nome à sua carreira. Você pode mudar de ideia depois.</p>
            <label class="field-label" for="coach-name">Nome na lateral do campo</label>
            <input id="coach-name" class="text-input" type="text" maxlength="18" placeholder="Ex.: Técnico Alex" value="${escapeHtml(draftCoach)}" autocomplete="nickname" />
            <p class="local-note"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true"><path d="M12 3 19 6v5.8c0 4.7-2.9 7.6-7 9.2-4.1-1.6-7-4.5-7-9.2V6l7-3Z" stroke="currentColor" stroke-width="1.7"/><path d="m9 12 2 2 4-4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>Sem conta, sem envio de dados. A carreira é guardada localmente no navegador.</p>
          </section>
          <section class="entry-card">
            <div class="club-picker-header"><h2>Escolha seu clube</h2><span>6 clubes originais</span></div>
            <div class="club-grid">
              ${CLUBS.map((club) => `
                <button class="club-choice${selectedClubId === club.id ? " selected" : ""}" style="--club-color:${club.primary}" data-action="select-club" data-club="${club.id}" aria-pressed="${selectedClubId === club.id}">
                  ${clubCrest(club)}
                  <span><span class="club-choice-name">${escapeHtml(club.name)}</span><span class="club-choice-place">${escapeHtml(club.home)}</span></span>
                  <strong class="club-choice-rating">${club.rating}</strong>
                  <i class="club-choice-check">✓</i>
                </button>`).join("")}
            </div>
          </section>
        </div>
        <div class="entry-footer">
          <button class="btn" data-action="create-profile">CRIAR MINHA CARREIRA <span class="arrow">↗</span></button>
        </div>
      </div>
    </section>`;
}

function navItem(id, label, icon, mobile = false) {
  return `<button class="nav-item${activeTab === id ? " active" : ""}" data-tab="${id}" aria-current="${activeTab === id ? "page" : "false"}"><span class="nav-icon" aria-hidden="true">${icon}</span><span>${label}</span></button>`;
}

function renderHub() {
  const club = getClub(profile.clubId);
  return `
    <section class="screen screen-hub" style="--club-color:${club.primary}" aria-label="Centro do clube">
      <header class="hub-topbar">
        <div class="hub-brand-area">
          ${brandLockup()}
          <span class="season-stamp"><span>Jornada original</span><strong>Temporada · 01</strong></span>
        </div>
        <div class="hub-profile-area">
          <div class="credit-pill" aria-label="${profile.credits} créditos"><span>◉</span> ${Number(profile.credits || 0).toLocaleString("pt-BR")} <small>CRÉDITOS</small></div>
          <div class="manager-chip"><div class="manager-avatar">${escapeHtml((profile.coach || "T").slice(0, 1).toUpperCase())}</div><div><strong>${escapeHtml(profile.coach)}</strong><small>Técnico principal</small></div></div>
        </div>
      </header>
      <div class="hub-layout">
        <aside class="hub-sidebar">
          <div class="sidebar-club">${clubCrest(club, "tiny")}<span class="sidebar-club-meta"><strong>${escapeHtml(club.name)}</strong><small>${escapeHtml(club.home)}</small></span></div>
          <nav class="nav-list" aria-label="Menu do clube">
            ${navItem("home", "Início", "⌂")}
            ${navItem("squad", "Elenco", "♙")}
            ${navItem("tactics", "Tática", "⌘")}
            ${navItem("market", "Mercado", "◇")}
          </nav>
          <div class="sidebar-bottom"><span class="micro-label">CAMPO PRÓPRIO</span><p class="muted">Uma liga inventada. Cada partida, uma história nova.</p></div>
        </aside>
        <main class="hub-content">${renderHubContent(club)}</main>
      </div>
      <nav class="mobile-nav" aria-label="Navegação principal">
        ${navItem("home", "Início", "⌂", true)}
        ${navItem("squad", "Elenco", "♙", true)}
        ${navItem("tactics", "Tática", "⌘", true)}
        ${navItem("market", "Mercado", "◇", true)}
      </nav>
      <footer class="legal-note">NAIPE é um protótipo de futebol com clubes, atletas, escudos e competição fictícios. Não é afiliado a equipes, ligas, marcas ou jogos existentes.</footer>
      <div id="detail-overlay" class="detail-backdrop" hidden></div>
    </section>`;
}

function renderHubContent(club) {
  if (activeTab === "squad") return renderSquad(club);
  if (activeTab === "tactics") return renderTactics(club);
  if (activeTab === "market") return renderMarket(club);
  return renderDashboard(club);
}

function renderDashboard(club) {
  const starting = getStarting();
  const rating = teamRating(starting);
  const recent = (profile.history || []).slice(0, 3);
  const played = profile.played || 0;
  const formRows = starting.slice(0, 4).map((athlete, index) => `
    <div class="form-bar">
      <span class="form-index">0${index + 1}</span>
      <span class="form-player"><span class="player-dot" style="--club-color:${club.primary}">${escapeHtml(athlete.name.slice(0, 1))}</span><span><strong>${escapeHtml(athlete.name)}</strong><small>${ROLE_LABELS[athlete.role] || athlete.role} · ${escapeHtml(athlete.style)}</small></span></span>
      <span class="form-ovr">${getOverall(athlete)}</span>
    </div>`).join("");
  const historyMarkup = recent.length ? recent.map((entry) => {
    const outcomeClass = entry.outcome === "V" ? "" : entry.outcome === "E" ? "draw" : "loss";
    return `<div class="history-row"><span class="history-opponent">${escapeHtml(entry.opponent)}</span><span class="history-result"><span class="result-tag ${outcomeClass}">${escapeHtml(entry.outcome)}</span>${escapeHtml(entry.score)}</span></div>`;
  }).join("") : `<div class="empty-history">Ainda não há resultado para mostrar. A sua primeira partida começa quando você quiser.</div>`;

  return `
    <div class="page-heading"><div><span class="eyebrow">Centro do clube</span><h1>Seu próximo capítulo</h1><p>O projeto ${escapeHtml(club.name)} começa dentro de campo.</p></div><button class="btn btn-quiet" data-tab="squad">VER ELENCO <span class="arrow">↗</span></button></div>
    <section class="hub-hero" style="--club-color:${club.primary}">
      <div class="hero-copy">
        <span class="eyebrow">Temporada 01 · ${escapeHtml(club.home)}</span>
        <h2>O campo<br>está esperando.</h2>
        <p>Controle o ritmo, encontre espaço e faça cada jogador jogar do seu jeito. Sua próxima partida já está pronta.</p>
        <div class="hero-buttons"><button class="btn" data-action="pregame">ENTRAR EM CAMPO <span class="arrow">↗</span></button><button class="btn btn-secondary" data-tab="tactics">AJUSTAR TÁTICA</button></div>
      </div>
      <div class="hero-club-art" aria-hidden="true"><div class="hero-orbit"></div><div class="hero-emblem-wrap">${clubCrest(club, "large")}<span class="hero-emblem-letter">${escapeHtml(club.short)}</span></div><span class="hero-season-tag">${escapeHtml(club.motto)}</span></div>
    </section>
    <div class="dashboard-grid">
      <section class="section-card"><div class="section-card-head"><h3>Time titular</h3><small>FORMAÇÃO ${escapeHtml(profile.formation || "2-3-1")}</small></div>${formRows}<button class="btn btn-quiet btn-wide" data-tab="squad">ABRIR ELENCO <span class="arrow">↗</span></button></section>
      <section class="section-card"><div class="section-card-head"><h3>Últimos jogos</h3><small>TEMPORADA 01</small></div>${historyMarkup}</section>
    </div>
    <div class="stat-strip">
      <div class="stat-tile"><span class="stat-label">Partidas</span><span class="tile-icon">◷</span><strong>${played}</strong><small>na sua carreira</small></div>
      <div class="stat-tile"><span class="stat-label">Vitórias</span><span class="tile-icon">↗</span><strong>${profile.wins || 0}</strong><small>jogos vencidos</small></div>
      <div class="stat-tile"><span class="stat-label">Força do time</span><span class="tile-icon">✦</span><strong>${rating}<small style="display:inline;color:var(--muted);font:700 10px var(--font-body)"> OVR</small></strong><small>${escapeHtml(club.style)}</small></div>
      <div class="stat-tile"><span class="stat-label">Moral</span><span class="tile-icon">⌁</span><strong>${Math.min(99, 72 + (profile.wins || 0) * 3)}<small style="display:inline;color:var(--muted);font:700 10px var(--font-body)">%</small></strong><small>confiança do elenco</small></div>
    </div>`;
}

function athleteCard(athlete, club, isReserve = false) {
  const attributes = athlete.attributes;
  const bars = [attributes.pace, attributes.shooting, attributes.passing, attributes.dribbling, attributes.defense]
    .map((value) => `<i style="height:${Math.round(5 + value / 99 * 18)}px"></i>`).join("");
  return `
    <article class="player-card${isReserve ? " reserve-card" : ""}" style="--club-color:${club.primary}" data-athlete="${escapeHtml(athlete.id)}" tabindex="0" role="button" aria-label="Ver perfil de ${escapeHtml(athlete.name)}">
      <div class="player-card-top"><strong class="player-number">${String(athlete.number).padStart(2, "0")}</strong><span class="player-role">${escapeHtml(athlete.role)}</span></div>
      <h3>${escapeHtml(athlete.name)}</h3><div class="player-style">${escapeHtml(athlete.style)}</div>
      <div class="player-card-bottom"><span class="ovr-box"><strong>${getOverall(athlete)}</strong><small>GERAL</small></span><span class="mini-bars" aria-hidden="true">${bars}</span></div>
      ${isReserve ? `<button class="btn btn-quiet" data-action="promote" data-id="${escapeHtml(athlete.id)}">COLOCAR NO TIME ↗</button>` : ""}
    </article>`;
}

function renderSquad(club) {
  const starting = getStarting();
  const squad = getRoster();
  const starters = new Set(starting.map((athlete) => athlete.id));
  const reserves = squad.filter((athlete) => !starters.has(athlete.id));
  return `
    <div class="page-heading"><div><span class="eyebrow">Jogadores originais</span><h1>O seu elenco</h1><p>Atletas com atributos, funções e estilos individuais.</p></div><button class="btn btn-quiet" data-tab="market">BUSCAR REFORÇOS <span class="arrow">↗</span></button></div>
    <div class="squad-topline"><div class="lineup-banner"><span style="font-size:19px">⌘</span><span><strong>${escapeHtml(profile.formation || "2-3-1")}</strong><small>FORMAÇÃO ATIVA · ${starting.length} EM CAMPO</small></span></div><span class="small-caps muted">FORÇA MÉDIA <b class="text-lime">${teamRating(starting)} OVR</b></span></div>
    <div class="roster-grid">${starting.map((athlete) => athleteCard(athlete, club)).join("")}</div>
    <div class="roster-subtitle"><h2>Reservas</h2><small>${reserves.length ? `${reserves.length} atleta${reserves.length === 1 ? "" : "s"} disponível` : "Sem reservas por enquanto"}</small></div>
    ${reserves.length ? `<div class="roster-grid">${reserves.map((athlete) => athleteCard(athlete, club, true)).join("")}</div>` : `<section class="section-card"><p class="muted" style="font-size:10px;margin:0">Explore o mercado para descobrir novos talentos e ampliar suas opções.</p><button class="btn btn-quiet" style="margin-top:14px" data-tab="market">IR AO MERCADO ↗</button></section>`}`;
}

function getFormationSlots(formation) {
  if (formation === "3-2-1") return [[9, 50], [28, 25], [28, 50], [28, 75], [49, 37], [49, 63], [73, 50]];
  if (formation === "2-2-2") return [[9, 50], [28, 34], [28, 66], [48, 31], [48, 69], [73, 36], [73, 64]];
  return [[9, 50], [28, 34], [28, 66], [48, 24], [49, 50], [48, 76], [74, 50]];
}

function renderTactics(club) {
  const starting = getStarting();
  const slots = getFormationSlots(profile.formation || "2-3-1");
  const formation = FORMATIONS.find((item) => item.id === profile.formation) || FORMATIONS[0];
  const advice = formation.id === "3-2-1"
    ? "Três jogadores protegem a frente da área. Boa escolha para controlar a pressão e sair em velocidade."
    : formation.id === "2-2-2"
      ? "Dois atacantes dão mais opções na frente. Use passes rápidos e fique atento ao espaço entre as linhas."
      : "Três jogadores no meio ajudam a encurtar o passe e equilibram a transição entre defesa e ataque.";
  return `
    <div class="page-heading"><div><span class="eyebrow">Plano de jogo</span><h1>Escolha seu desenho</h1><p>A formação muda a posição inicial e os movimentos de apoio do seu time.</p></div></div>
    <div class="tactics-layout">
      <div class="tactics-board" aria-label="Visualização da formação">
        <div class="tactics-field"></div>
        ${starting.map((athlete, index) => `<span class="tactic-dot" style="left:${slots[index][0]}%;top:${slots[index][1]}%;--club-color:${club.primary}" title="${escapeHtml(athlete.name)}">${escapeHtml(athlete.role)}<small>${escapeHtml(athlete.name.split(" ")[0])}</small></span>`).join("")}
      </div>
      <div class="tactics-options">
        ${FORMATIONS.map((item) => `<button class="formation-option${item.id === profile.formation ? " active" : ""}" data-action="formation" data-id="${item.id}" aria-pressed="${item.id === profile.formation}"><span class="formation-shape"></span><span><strong>${item.label}</strong><small>${item.note}</small></span></button>`).join("")}
        <div class="tactics-advice"><span class="eyebrow">Leitura tática</span><strong>${formation.label} · ${formation.note}</strong><p>${advice}</p></div>
      </div>
    </div>`;
}

function renderMarket(club) {
  const signedIds = new Set((profile.signed || []).map((athlete) => athlete.id));
  const available = MARKET_PROSPECTS.filter((athlete) => !signedIds.has(athlete.id));
  return `
    <div class="page-heading"><div><span class="eyebrow">Olheiros da liga</span><h1>Mercado de talentos</h1><p>Promessas fictícias à procura de uma camisa nova.</p></div></div>
    <div class="market-callout"><span><strong>Invista no próximo craque.</strong><p>Contratações vão para as reservas. Depois, leve o talento ao time titular no elenco.</p></span><span class="credit-pill">◉ ${Number(profile.credits || 0).toLocaleString("pt-BR")} <small>CRÉDITOS</small></span></div>
    ${available.length ? `<div class="market-grid">${available.map((athlete) => `
      <article class="player-card market-card" style="--club-color:${club.primary}" data-athlete="${escapeHtml(athlete.id)}" tabindex="0" role="button" aria-label="Ver perfil de ${escapeHtml(athlete.name)}">
        <div class="player-card-top"><strong class="player-number">${String(athlete.number).padStart(2, "0")}</strong><span class="player-role">${escapeHtml(athlete.role)}</span></div>
        <h3>${escapeHtml(athlete.name)}</h3><div class="player-style">${escapeHtml(athlete.style)} · ${ROLE_LABELS[athlete.role]}</div>
        <div class="player-card-bottom"><span class="ovr-box"><strong>${getOverall(athlete)}</strong><small>GERAL</small></span><span class="small-caps muted">PROMESSA</span></div>
        <button class="btn${profile.credits < athlete.fee ? " btn-quiet" : ""}" data-action="buy" data-id="${athlete.id}" ${profile.credits < athlete.fee ? "disabled" : ""}>CONTRATAR · ${athlete.fee.toLocaleString("pt-BR")} ◉</button>
      </article>`).join("")}</div>` : `<section class="section-card"><span class="eyebrow">Olheiros satisfeitos</span><p class="muted" style="font-size:11px">Você já contratou todos os talentos desta janela. Veja suas reservas no elenco.</p><button class="btn btn-quiet" data-tab="squad">VER RESERVAS ↗</button></section>`}`;
}

function renderPregame() {
  const homeClub = getClub(profile.clubId);
  if (!awayClub) awayClub = getOpponentClub();
  return `
    <section class="screen screen-pregame" aria-label="Pré-jogo">
      <header class="pregame-top">${brandLockup()}<button class="btn btn-quiet" data-action="back-hub">← VOLTAR AO CLUBE</button></header>
      <main class="pregame-layout">
        <div class="pregame-title"><span class="eyebrow">Partida de exibição</span><h1 class="display-title">Apito inicial</h1><p>Uma partida rápida para testar seu time e escrever o primeiro resultado.</p></div>
        <div class="match-card">
          <div class="match-club">${clubCrest(homeClub, "large")}<span><strong>${escapeHtml(homeClub.name)}</strong><small>MANDANTE · ${escapeHtml(homeClub.home)}</small></span></div>
          <div class="versus"><strong>VS</strong><small>JOGO 01</small></div>
          <div class="match-club away">${clubCrest(awayClub, "large")}<span><strong>${escapeHtml(awayClub.name)}</strong><small>VISITANTE · ${escapeHtml(awayClub.home)}</small></span></div>
        </div>
        <div class="pregame-meta"><span>✦ <b>${teamRating(getStarting())}</b> força do seu time</span><span>◷ <b>90 min</b> em partida rápida</span><span>♙ <b>7 × 7</b> jogadores</span></div>
        <div class="pregame-actions"><button class="btn btn-secondary" data-action="back-hub">AJUSTAR MEU CLUBE</button><button class="btn" data-action="start-match">APITO INICIAL <span class="arrow">↗</span></button></div>
        <p class="pregame-footnote">Controles: WASD / setas para mover · espaço para passe · E para chutar · F para desarme · Q para trocar.</p>
      </main>
    </section>`;
}

function renderMatch() {
  const homeClub = getClub(profile.clubId);
  if (!awayClub) awayClub = getOpponentClub();
  return `
    <section class="screen screen-match" aria-label="Partida de futebol">
      <header class="match-topbar">
        <div class="match-top-left"><span class="match-brand-mini"><img src="./assets/crest.svg" alt="" />NAIPE</span><span class="match-competition">JOGO DE EXIBIÇÃO · TEMPORADA 01</span></div>
        <div class="scoreboard" aria-live="polite">
          <span class="score-team" id="score-home-name">${escapeHtml(homeClub.short)}</span>
          <span class="score-center"><span class="score-numbers"><b id="score-home">0</b><i>:</i><b id="score-away">0</b></span><small class="match-clock" id="score-clock">00:00</small></span>
          <span class="score-team" id="score-away-name">${escapeHtml(awayClub.short)}</span>
        </div>
        <div class="match-top-right"><button class="icon-button" data-action="fullscreen" aria-label="Alternar tela cheia" title="Tela cheia">⛶</button><button class="icon-button" data-action="pause" aria-label="Pausar partida" title="Pausar">Ⅱ</button></div>
      </header>
      <main class="match-content">
        <div class="pitch-shell">
          <canvas id="game-canvas" width="1000" height="562" tabindex="0" aria-label="Campo de futebol. Use WASD ou as setas para mover, espaço para passar, E para chutar, F para desarmar e Q para trocar de jogador."></canvas>
          <div class="match-overlay-label"><i></i><span id="half-label">1º TEMPO · AO VIVO</span></div>
          <div class="match-event-message" id="live-commentary" aria-live="polite"></div>
          <div class="player-context" id="player-context"><span class="context-rating" id="player-rating">--</span><span class="context-copy"><strong id="player-name">Preparando o campo…</strong><small id="player-role">JOGADOR CONTROLADO</small></span></div>
        </div>
        <div class="match-controls">
          <div class="keyboard-help"><strong>WASD / ↑↓←→</strong> mover · <kbd>SHIFT</kbd> correr · <kbd>SPACE</kbd> passe · <kbd>E</kbd> chute<br><kbd>F</kbd> desarme · <kbd>Q</kbd> trocar jogador · mire com o movimento</div>
          <div class="game-touch-controls" aria-label="Controles de toque">
            <div class="joystick-zone" id="joystick-zone" aria-label="Direcional virtual">
              <div class="joystick-base"><div class="joystick-knob" id="joystick-knob">✦</div></div>
            </div>
            <div class="action-pad">
              <button class="game-action secondary" data-game-action="pass" aria-label="Passe">PASSE</button>
              <button class="game-action primary" data-game-action="shoot" aria-label="Chute">CHUTE</button>
              <button class="game-action" data-game-action="tackle" aria-label="Desarme">DESARME</button>
              <button class="game-action" data-game-action="sprint" id="sprint-button" aria-label="Corrida">CORRER</button>
              <button class="game-action" data-game-action="switch" aria-label="Trocar jogador">TROCAR</button>
            </div>
          </div>
        </div>
      </main>
      <div class="match-modal-backdrop" id="pause-overlay" hidden>
        <section class="match-modal" role="dialog" aria-modal="true" aria-labelledby="pause-title">
          <span class="eyebrow">Partida pausada</span><h2 id="pause-title">Respire. Leia o jogo.</h2><p>O relógio parou. Ajuste sua próxima jogada quando estiver pronto.</p>
          <div class="modal-actions" style="margin-top:20px"><button class="btn" data-action="resume">VOLTAR AO JOGO</button><button class="btn btn-danger" data-action="quit-match">SAIR DA PARTIDA</button></div>
        </section>
      </div>
      <div class="match-modal-backdrop" id="result-overlay" hidden></div>
    </section>`;
}

function initializeMatch() {
  const canvas = document.querySelector("#game-canvas");
  const homeClub = getClub(profile.clubId);
  if (!awayClub) awayClub = getOpponentClub();
  gameEngine = new FootballGame(canvas, {
    home: homeClub,
    away: awayClub,
    homeRoster: getStarting(),
    awayRoster: getBaseRoster(awayClub.id),
    formation: profile.formation || "2-3-1",
    onHud: updateMatchHud,
    onGoal: showGoalEvent,
    onEvent: showMatchCommentary,
    onPhase: updateHalfLabel,
    onEnd: finishMatch,
  });
  bindMatchControls();
}

function updateMatchHud(data) {
  const setText = (selector, value) => {
    const element = document.querySelector(selector);
    if (element) element.textContent = String(value);
  };
  setText("#score-home", data.homeScore);
  setText("#score-away", data.awayScore);
  setText("#score-clock", data.clock);
  setText("#score-home-name", data.home.short);
  setText("#score-away-name", data.away.short);
  setText("#player-name", data.player.name);
  setText("#player-role", `${ROLE_LABELS[data.player.role] || data.player.role} · ${data.player.style}`);
  setText("#player-rating", getOverall(data.player));
  setText("#half-label", `${data.half === 1 ? "1º" : "2º"} TEMPO · AO VIVO`);
}

function updateHalfLabel(half) {
  const element = document.querySelector("#half-label");
  if (element) element.textContent = `${half === 1 ? "1º" : "2º"} TEMPO · AO VIVO`;
}

function showGoalEvent(event) {
  const score = document.querySelector("#score-home");
  const awayScore = document.querySelector("#score-away");
  if (score) score.textContent = String(event.score[0]);
  if (awayScore) awayScore.textContent = String(event.score[1]);
  showMatchCommentary(event.side === "home" ? `GOOOL! ${event.scorer}` : `Gol de ${event.scorer}`);
}

function showMatchCommentary(message) {
  const element = document.querySelector("#live-commentary");
  if (!element) return;
  element.textContent = message;
  element.classList.add("visible");
  clearTimeout(messageTimer);
  messageTimer = setTimeout(() => element.classList.remove("visible"), 1900);
}

function bindMatchControls() {
  const zone = document.querySelector("#joystick-zone");
  const knob = document.querySelector("#joystick-knob");
  if (zone && knob) {
    let pointerId = null;
    const handleMove = (event) => {
      if (pointerId !== event.pointerId || !gameEngine) return;
      const base = zone.querySelector(".joystick-base");
      const rect = base.getBoundingClientRect();
      const maxDistance = Math.max(20, rect.width * 0.31);
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height / 2);
      const magnitude = Math.hypot(dx, dy);
      const scale = magnitude > maxDistance ? maxDistance / magnitude : 1;
      const limitedX = dx * scale;
      const limitedY = dy * scale;
      knob.style.transform = `translate(${limitedX}px, ${limitedY}px)`;
      gameEngine.setMove(limitedX / maxDistance, limitedY / maxDistance);
    };
    const reset = (event) => {
      if (pointerId !== null && event && event.pointerId !== pointerId) return;
      pointerId = null;
      knob.style.transform = "translate(0, 0)";
      gameEngine?.setMove(0, 0);
    };
    zone.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      pointerId = event.pointerId;
      zone.setPointerCapture?.(event.pointerId);
      handleMove(event);
    });
    zone.addEventListener("pointermove", handleMove);
    zone.addEventListener("pointerup", reset);
    zone.addEventListener("pointercancel", reset);
    zone.addEventListener("lostpointercapture", reset);
  }
  const sprint = document.querySelector("#sprint-button");
  if (sprint) {
    sprint.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      sprint.setPointerCapture?.(event.pointerId);
      gameEngine?.setSprint(true);
      sprint.classList.add("pressed");
    });
    const release = () => {
      gameEngine?.setSprint(false);
      sprint.classList.remove("pressed");
    };
    sprint.addEventListener("pointerup", release);
    sprint.addEventListener("pointercancel", release);
    sprint.addEventListener("lostpointercapture", release);
  }
}

function settleMatch(result) {
  if (matchSettled) return;
  matchSettled = true;
  const homeGoals = result.homeScore;
  const awayGoals = result.awayScore;
  const outcome = homeGoals > awayGoals ? "V" : homeGoals === awayGoals ? "E" : "D";
  const reward = outcome === "V" ? 520 : outcome === "E" ? 330 : 220;
  profile.played = (profile.played || 0) + 1;
  if (outcome === "V") profile.wins = (profile.wins || 0) + 1;
  else if (outcome === "E") profile.draws = (profile.draws || 0) + 1;
  else profile.losses = (profile.losses || 0) + 1;
  profile.credits = (profile.credits || 0) + reward;
  const formattedScore = `${homeGoals}–${awayGoals}`;
  profile.history = [{
    opponent: awayClub.name,
    score: formattedScore,
    outcome,
    date: new Date().toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }),
  }, ...(profile.history || [])].slice(0, 8);
  saveProfile();
  matchReward = reward;
  matchOutcome = outcome === "V" ? "Vitória" : outcome === "E" ? "Empate" : "Derrota";
}

function finishMatch(result) {
  settleMatch(result);
  const overlay = document.querySelector("#result-overlay");
  if (!overlay) return;
  const homeClub = getClub(profile.clubId);
  const headline = matchOutcome === "Vitória" ? "Que partida." : matchOutcome === "Empate" ? "Tudo igual." : "O próximo lance é seu.";
  const stats = result.stats;
  overlay.innerHTML = `
    <section class="match-modal" role="dialog" aria-modal="true" aria-labelledby="result-title">
      <span class="eyebrow">Apito final · ${escapeHtml(matchOutcome)}</span>
      <h2 id="result-title">${escapeHtml(headline)}</h2>
      <p>O resultado entra na sua carreira. Ajuste a equipe ou volte ao campo para uma revanche.</p>
      <div class="modal-scoreline"><span>${escapeHtml(homeClub.name)}</span><strong>${result.homeScore} : ${result.awayScore}</strong><span>${escapeHtml(awayClub.name)}</span></div>
      <div class="modal-reward"><span>Recompensa de participação · posse ${stats.home.possession}%</span><strong>+${matchReward} ◉</strong></div>
      <div class="modal-actions"><button class="btn btn-secondary" data-action="quit-match">VOLTAR AO CLUBE</button><button class="btn" data-action="rematch">REVANCHE <span class="arrow">↗</span></button></div>
    </section>`;
  overlay.hidden = false;
}

function pauseMatch() {
  if (!gameEngine || gameEngine.ended) return;
  gameEngine.pause();
  const overlay = document.querySelector("#pause-overlay");
  if (overlay) overlay.hidden = false;
}

function resumeMatch() {
  const overlay = document.querySelector("#pause-overlay");
  if (overlay) overlay.hidden = true;
  gameEngine?.resume();
}

function startMatch() {
  if (!awayClub) awayClub = getOpponentClub();
  matchSettled = false;
  matchReward = 0;
  matchOutcome = "";
  view = "match";
  render();
}

function showAthleteDetail(id) {
  const athlete = getRoster().find((item) => item.id === id) || MARKET_PROSPECTS.find((item) => item.id === id);
  if (!athlete) return;
  const club = getClub(profile.clubId);
  const isStarter = getStarting().some((item) => item.id === id);
  const overlay = document.querySelector("#detail-overlay");
  if (!overlay) return;
  overlay.innerHTML = `
    <section class="detail-card" role="dialog" aria-modal="true" aria-labelledby="detail-name" style="--club-color:${club.primary}">
      <div class="detail-head"><div class="detail-athlete"><span class="detail-number">${String(athlete.number).padStart(2, "0")}</span><span><h2 id="detail-name">${escapeHtml(athlete.name)}</h2><p>${ROLE_LABELS[athlete.role] || athlete.role} · ${escapeHtml(athlete.role)} · ${isStarter ? "TIME TITULAR" : "ELENCO"}</p></span></div><span class="detail-ovr">${getOverall(athlete)}<small>GERAL</small></span></div>
      <div class="detail-style"><span>ASSINATURA DE JOGO</span><strong>${escapeHtml(athlete.style)}</strong></div>
      <div class="attribute-list">${ATTRIBUTE_LABELS.map(([key, label]) => `<div class="attribute-row"><span>${label}</span><span class="attribute-track"><span class="attribute-fill" style="display:block;width:${athlete.attributes[key]}%"></span></span><b>${athlete.attributes[key]}</b></div>`).join("")}</div>
      ${!isStarter && profile.signed?.some((item) => item.id === id) ? `<button class="btn detail-action" data-action="promote" data-id="${escapeHtml(id)}">COLOCAR NO TIME TITULAR ↗</button>` : ""}
    </section>`;
  overlay.hidden = false;
}

function promoteAthlete(id) {
  const roster = getRoster();
  const athlete = roster.find((item) => item.id === id);
  if (!athlete) return;
  const starting = getStarting();
  if (starting.some((item) => item.id === id)) {
    showToast(`${athlete.name} já está no time titular.`);
    return;
  }
  const group = getRoleGroup(athlete.role);
  const candidates = starting
    .map((starter, index) => ({ starter, index }))
    .filter(({ starter }) => getRoleGroup(starter.role) === group)
    .sort((a, b) => getOverall(a.starter) - getOverall(b.starter));
  if (!candidates.length) {
    showToast("Não há vaga compatível na formação atual.");
    return;
  }
  const currentLineup = [...profile.lineup];
  const selectedIndex = currentLineup.indexOf(candidates[0].starter.id);
  if (selectedIndex < 0) {
    showToast("Não foi possível atualizar a formação.");
    return;
  }
  currentLineup[selectedIndex] = athlete.id;
  profile.lineup = currentLineup;
  saveProfile();
  activeTab = "squad";
  render();
  showToast(`${athlete.name} entrou no time titular.`);
}

function signProspect(id) {
  const prospect = MARKET_PROSPECTS.find((item) => item.id === id);
  if (!prospect) return;
  if ((profile.signed || []).some((item) => item.id === id)) {
    showToast("Esse talento já faz parte do elenco.");
    return;
  }
  if (profile.credits < prospect.fee) {
    showToast("Créditos insuficientes para essa contratação.");
    return;
  }
  const { fee, ...athlete } = prospect;
  profile.credits -= fee;
  profile.signed = [...(profile.signed || []), { ...athlete, attributes: { ...athlete.attributes } }];
  saveProfile();
  render();
  showToast(`${prospect.name} assinou com ${getClub(profile.clubId).name}.`);
}

function handleAppClick(event) {
  const gameButton = event.target.closest("[data-game-action]");
  if (gameButton && view === "match") {
    event.preventDefault();
    if (gameButton.dataset.gameAction !== "sprint") gameEngine?.action(gameButton.dataset.gameAction);
    return;
  }

  const tabButton = event.target.closest("[data-tab]");
  if (tabButton) {
    activeTab = tabButton.dataset.tab;
    if (view !== "hub") view = "hub";
    render();
    return;
  }

  const actionButton = event.target.closest("[data-action]");
  if (actionButton) {
    const { action, club, id } = actionButton.dataset;
    if (action === "enter") {
      if (profile) {
        activeTab = "home";
        view = "hub";
      } else {
        view = "entry";
      }
      render();
    } else if (action === "select-club") {
      const nameInput = document.querySelector("#coach-name");
      if (nameInput) draftCoach = nameInput.value;
      selectedClubId = club;
      render();
    } else if (action === "create-profile") {
      const nameInput = document.querySelector("#coach-name");
      const coach = nameInput?.value?.trim() || draftCoach || "Técnico";
      profile = createProfile(coach, selectedClubId);
      saveProfile();
      activeTab = "home";
      view = "hub";
      render();
      showToast(`Carreira criada. Bem-vindo ao ${getClub(profile.clubId).name}.`, 3200);
    } else if (action === "pregame") {
      awayClub = getOpponentClub();
      view = "pregame";
      render();
    } else if (action === "back-hub") {
      view = "hub";
      activeTab = "home";
      render();
    } else if (action === "start-match") {
      startMatch();
    } else if (action === "pause") {
      pauseMatch();
    } else if (action === "resume") {
      resumeMatch();
    } else if (action === "quit-match") {
      if (gameEngine) {
        gameEngine.destroy();
        gameEngine = null;
      }
      view = "hub";
      activeTab = "home";
      render();
    } else if (action === "rematch") {
      if (gameEngine) {
        gameEngine.destroy();
        gameEngine = null;
      }
      awayClub = getOpponentClub();
      startMatch();
    } else if (action === "fullscreen") {
      const matchScreen = document.querySelector(".screen-match");
      if (!document.fullscreenElement) matchScreen?.requestFullscreen?.().catch(() => showToast("Tela cheia não está disponível neste navegador."));
      else document.exitFullscreen?.();
    } else if (action === "formation") {
      profile.formation = id;
      saveProfile();
      render();
      showToast(`Formação ${id} ativada.`);
    } else if (action === "buy") {
      signProspect(id);
    } else if (action === "promote") {
      event.stopPropagation();
      document.querySelector("#detail-overlay")?.setAttribute("hidden", "");
      promoteAthlete(id);
    }
    return;
  }

  const athleteCardElement = event.target.closest("[data-athlete]");
  if (athleteCardElement && !event.target.closest("button")) {
    showAthleteDetail(athleteCardElement.dataset.athlete);
    return;
  }

  if (event.target.id === "detail-overlay") {
    event.target.hidden = true;
  }
}

app.addEventListener("click", handleAppClick);
app.addEventListener("keydown", (event) => {
  if ((event.key === "Enter" || event.key === " ") && event.target.matches("[data-athlete]")) {
    event.preventDefault();
    showAthleteDetail(event.target.dataset.athlete);
  }
});
app.addEventListener("input", (event) => {
  if (event.target.id === "coach-name") draftCoach = event.target.value;
});

render();

if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
