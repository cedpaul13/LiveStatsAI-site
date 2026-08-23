/* EIGEN LiveStatsAI static demo.
 * The page renders projections exported by the engine. It never calculates a
 * statistic or turns an uncertain observation into a fact.
 */
(() => {
  "use strict";

  const DATA = "assets/generated/";
  const $ = (id) => document.getElementById(id);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const DISPLAY_LABELS = { rseq_university_2026: "RSEQ universitaire · 2026" };
  const fmt = {
    ratio: (made, attempted) => (attempted ? `${made}/${attempted}` : "—"),
    pct: (value) => (value === null || value === undefined ? "—" : `${Math.round(value * 100)}%`),
  };

  function displayLabel(identifier) {
    return identifier ? (DISPLAY_LABELS[identifier] || identifier.replaceAll("_", " ")) : "—";
  }

  function text(id, value) {
    const element = $(id);
    if (element) element.textContent = value;
  }

  function animateMetric(id, value) {
    const element = $(id);
    if (!element) return;
    element.textContent = value;
    if (!reducedMotion) {
      element.classList.remove("metric-pop");
      requestAnimationFrame(() => element.classList.add("metric-pop"));
    }
  }

  function describeEvent(line) {
    return `${line.actor ? `${line.actor} · ` : ""}${line.description}`;
  }

  function tabs() {
    const buttons = Array.from(document.querySelectorAll(".tabs button"));
    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        buttons.forEach((other) => {
          const selected = other === button;
          other.setAttribute("aria-selected", String(selected));
          $(other.dataset.panel).hidden = !selected;
        });
      });
    });
  }

  function revealOnScroll() {
    const items = Array.from(document.querySelectorAll("[data-reveal]"));
    if (reducedMotion || !("IntersectionObserver" in window)) {
      items.forEach((item) => item.classList.add("is-visible"));
      return;
    }
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("is-visible");
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.12 });
    items.forEach((item) => observer.observe(item));
  }

  function headerDepth() {
    const header = document.querySelector(".site-header");
    const update = () => header.classList.toggle("is-scrolled", window.scrollY > 12);
    update();
    window.addEventListener("scroll", update, { passive: true });
  }

  function scoreboard(game) {
    const [home, visitor] = game.teams;
    const homeAbbreviation = home.abbreviation || home.side || "DOM";
    const visitorAbbreviation = visitor.abbreviation || visitor.side || "VIS";
    text("home-abbr", homeAbbreviation);
    text("visitor-abbr", visitorAbbreviation);
    text("home-pts", game.score.home);
    text("visitor-pts", game.score.visitor);
    text("period", `P${game.period}`);
    text("clock", game.clock || "--:--");
    text("hero-period", `P${game.period} · ${game.clock || "--:--"}`);
    text("hero-match", `${home.name || homeAbbreviation} vs ${visitor.name || visitorAbbreviation}`);
    text("hero-home-score", game.score.home);
    text("hero-visitor-score", game.score.visitor);
    $("scoreboard").hidden = false;
  }

  function heroEvent(game) {
    const events = game.play_by_play.filter((line) => line.actor || line.scoring);
    if (!events.length) return;
    let current = events.length - 1;
    const render = () => {
      const line = events[current];
      text("hero-event", describeEvent(line));
      text("hero-event-detail", line.detail || `${line.home_score} — ${line.visitor_score}`);
      text("hero-event-status", line.scoring ? "Evenement etabli" : "Journal synchronise");
    };
    render();
    if (!reducedMotion && events.length > 1) {
      window.setInterval(() => {
        current = current === 0 ? events.length - 1 : current - 1;
        render();
      }, 4400);
    }
  }

  const COLUMNS = [
    ["MIN", (player) => player.minutes],
    ["PTS", (player) => player.points],
    ["FG", (player) => fmt.ratio(player.field_goals_made, player.field_goals_attempted)],
    ["3PT", (player) => fmt.ratio(player.three_points_made, player.three_points_attempted)],
    ["LF", (player) => fmt.ratio(player.free_throws_made, player.free_throws_attempted)],
    ["REB", (player) => player.rebounds],
    ["PD", (player) => player.assists],
    ["INT", (player) => player.steals],
    ["CTR", (player) => player.blocks],
    ["PB", (player) => player.turnovers],
    ["FTE", (player) => player.personal_fouls],
    ["+/-", (player) => (player.plus_minus > 0 ? `+${player.plus_minus}` : player.plus_minus)],
  ];

  function played(player) {
    return player.points || player.field_goals_attempted || player.free_throws_attempted ||
      player.rebounds || player.assists || player.steals || player.blocks ||
      player.turnovers || player.personal_fouls;
  }

  function th(value) {
    const cell = document.createElement("th");
    cell.textContent = value;
    return cell;
  }

  function boxscore(game) {
    const body = document.querySelector("#box-table tbody");
    body.replaceChildren();
    game.teams.forEach((team) => {
      const head = document.createElement("tr");
      head.className = "team-head";
      const headCell = document.createElement("td");
      headCell.colSpan = COLUMNS.length + 1;
      headCell.textContent = `${team.name || team.side} (${team.abbreviation || team.side})`;
      head.append(headCell);
      body.append(head);
      const labels = document.createElement("tr");
      labels.append(th("Joueur"));
      COLUMNS.forEach(([label]) => labels.append(th(label)));
      body.append(labels);
      game.players
        .filter((player) => player.side === team.side && played(player))
        .sort((first, second) => second.points - first.points)
        .forEach((player) => {
          const row = document.createElement("tr");
          const name = document.createElement("td");
          name.textContent = `#${player.jersey} ${player.name}`.trim();
          row.append(name);
          COLUMNS.forEach(([, read]) => {
            const cell = document.createElement("td");
            cell.textContent = read(player);
            row.append(cell);
          });
          body.append(row);
        });
    });
  }

  function playByPlay(game) {
    const list = $("pbp-list");
    list.replaceChildren();
    game.play_by_play.slice().reverse().forEach((line) => {
      const item = document.createElement("li");
      if (line.scoring) item.classList.add("scoring");
      const row = document.createElement("div");
      row.className = "row";
      const left = document.createElement("span");
      if (line.actor) {
        const actor = document.createElement("span");
        actor.className = "who";
        actor.textContent = `${line.actor} `;
        left.append(actor);
      }
      left.append(line.description);
      const when = document.createElement("span");
      when.className = "when";
      when.textContent = `P${line.period} ${line.clock || "--:--"}`;
      row.append(left, when);
      item.append(row);
      if (line.detail) {
        const detail = document.createElement("div");
        detail.className = "detail";
        detail.textContent = line.detail;
        item.append(detail);
      }
      const score = document.createElement("div");
      score.className = "score";
      score.textContent = `${line.home_score} — ${line.visitor_score}`;
      item.append(score);
      list.append(item);
    });
  }

  function analytics(game, integrity) {
    const model = game.analytics;
    const parts = [];
    if (integrity && integrity.total_cells) {
      parts.push(`${integrity.confident_cells} cellules sur ${integrity.total_cells} se distinguent de l'attendu (${fmt.pct(integrity.coverage)}).`);
    }
    parts.push("Le gris signifie « indetermine » : l'intervalle contient encore l'attendu.");
    if (model.model_is_placeholder) parts.push("Priors de calibration : ces chiffres ne sont pas des statistiques de ligue.");
    text("surface-caption", parts.join(" "));
    text("footer-model", `Modele ${displayLabel(model.model_id)} · reference ligue ${model.league_points_per_attempt.toFixed(2)} points par tentative${model.model_is_placeholder ? " · priors non ajustes sur des matchs reels" : ""}`);
    text("footer-model", `Modele ${model.model_label || displayLabel(model.model_id)} · reference ligue ${model.league_points_per_attempt.toFixed(2)} points par tentative${model.model_is_placeholder ? " · priors non ajustes sur des matchs reels" : ""}`);
  }

  function integrityPanel(report) {
    const list = $("integrity");
    list.replaceChildren();
    [
      ["Enregistrements au journal", report.records, null],
      ["Chaine de hachage", report.chain_valid ? "intacte" : "rompue", report.chain_valid],
      ["Rejeu reconcilie", report.reconciled ? "oui" : "non", report.reconciled],
      ["En attente de revision humaine", report.pending_review, null],
    ].forEach(([label, value, ok]) => {
      const term = document.createElement("dt");
      term.textContent = label;
      const detail = document.createElement("dd");
      detail.textContent = value;
      if (ok === true) detail.className = "ok";
      if (ok === false) detail.className = "warn";
      list.append(term, detail);
    });
  }

  function liveStats(game, integrity) {
    animateMetric("stat-shots", game.shots.length);
    animateMetric("stat-events", game.play_by_play.length);
    animateMetric("stat-review", integrity ? integrity.pending_review : "—");
  }

  const BIOMECH_STAGES = {
    observe: ["01 · Observer", "Observer la sequence.", "La video fournit les reperes visibles : athlete, ballon, filet, terrain et horodatage.", [["REPERES", "2D"], ["BALLON", "SUIVI"], ["TERRAIN", "CALIBRE"]]],
    reconstruct: ["02 · Reconstruire", "Reconstruire l'athlete en 3D.", "Les segments, les articulations et le centre de masse forment un modele spatial coherent.", [["EPAULE", "162°"], ["VITESSE CDM", "+3.4 m/s"], ["FLEXION GENOU", "96°"]]],
    measure: ["03 · Mesurer", "Mesurer la chaine cinetique.", "Le temps, les angles et la vitesse decrivent le transfert de l'elan jusqu'au contact.", [["CONTACT", "0.18 s"], ["ELAN", "+3.4 m/s"], ["ANGLE", "46°"]]],
    interpret: ["04 · Interpreter", "Presenter une preuve revisable.", "Le systeme presente les observations, leur confiance et leurs limites. La decision reste humaine.", [["CONFIANCE", "94%"], ["SOURCE", "VIDEO"], ["DECISION", "HUMAINE"]]],
  };

  function biomechControls() {
    const frame = document.querySelector(".biomech-frame");
    const buttons = Array.from(document.querySelectorAll(".biomech-controls button"));
    buttons.forEach((button) => {
      button.addEventListener("click", () => {
        const [step, title, description, metrics] = BIOMECH_STAGES[button.dataset.stage];
        frame.dataset.stage = button.dataset.stage;
        buttons.forEach((other) => other.setAttribute("aria-pressed", String(other === button)));
        text("biomech-step", step);
        text("biomech-title", title);
        text("biomech-description", description);
        [["bio-label-one", "bio-value-one"], ["bio-label-two", "bio-value-two"], ["bio-label-three", "bio-value-three"]].forEach(([label, value], index) => {
          text(label, metrics[index][0]);
          text(value, metrics[index][1]);
        });
      });
    });
  }

  async function load() {
    try {
      const [game, integrity] = await Promise.all([
        fetch(DATA + "game.json").then((response) => {
          if (!response.ok) throw new Error(`game.json: ${response.status}`);
          return response.json();
        }),
        fetch(DATA + "integrity.json").then((response) => (response.ok ? response.json() : null)).catch(() => null),
      ]);
      text("demo-meta", `${game.game_id} · ${displayLabel(game.ruleset_id)} · ${game.shots.length} tirs · ${game.play_by_play.length} actions`);
      scoreboard(game);
      heroEvent(game);
      liveStats(game, integrity);
      boxscore(game);
      playByPlay(game);
      analytics(game, integrity);
      if (integrity) integrityPanel(integrity);
    } catch (error) {
      text("demo-meta", "Donnees de demonstration absentes. Lancer `make demo` pour les generer.");
      console.error(error);
    }
  }

  tabs();
  biomechControls();
  revealOnScroll();
  headerDepth();
  load();
})();
