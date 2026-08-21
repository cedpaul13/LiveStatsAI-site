/* EIGEN LiveStatsAI — static demo.
 *
 * Everything shown here was derived by the engine and written to assets/generated/ by
 * `livestats demo`. This file renders; it never computes a statistic.
 *
 * Two rules it must respect, the same two the API states:
 *   - null means unknown, never zero;
 *   - a verdict of "indéterminé" is displayed as such, never rounded into confidence.
 */
(() => {
  "use strict";

  const DATA = "assets/generated/";
  const $ = (id) => document.getElementById(id);

  const fmt = {
    ratio: (made, attempted) => (attempted ? `${made}/${attempted}` : "—"),
    signed: (value) => (value > 0 ? `+${value.toFixed(1)}` : value.toFixed(1)),
    pct: (value) => (value === null || value === undefined ? "—" : `${Math.round(value * 100)}%`),
  };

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

  function scoreboard(game) {
    const [home, visitor] = game.teams;
    $("home-abbr").textContent = home.abbreviation || "DOM";
    $("visitor-abbr").textContent = visitor.abbreviation || "VIS";
    $("home-pts").textContent = game.score.home;
    $("visitor-pts").textContent = game.score.visitor;
    $("period").textContent = `P${game.period}`;
    $("clock").textContent = game.clock || "";
    $("scoreboard").hidden = false;
  }

  const COLUMNS = [
    ["MIN", (p) => p.minutes],
    ["PTS", (p) => p.points],
    ["FG", (p) => fmt.ratio(p.field_goals_made, p.field_goals_attempted)],
    ["3PT", (p) => fmt.ratio(p.three_points_made, p.three_points_attempted)],
    ["LF", (p) => fmt.ratio(p.free_throws_made, p.free_throws_attempted)],
    ["REB", (p) => p.rebounds],
    ["PD", (p) => p.assists],
    ["INT", (p) => p.steals],
    ["CTR", (p) => p.blocks],
    ["PB", (p) => p.turnovers],
    ["FTE", (p) => p.personal_fouls],
    ["+/-", (p) => (p.plus_minus > 0 ? `+${p.plus_minus}` : p.plus_minus)],
  ];

  function played(player) {
    return (
      player.points || player.field_goals_attempted || player.free_throws_attempted ||
      player.rebounds || player.assists || player.steals || player.blocks ||
      player.turnovers || player.personal_fouls
    );
  }

  function boxscore(game) {
    const body = document.querySelector("#box-table tbody");
    body.replaceChildren();

    game.teams.forEach((team) => {
      const head = document.createElement("tr");
      head.className = "team-head";
      const cell = document.createElement("td");
      cell.colSpan = COLUMNS.length + 1;
      cell.textContent = `${team.name || team.side} (${team.abbreviation || team.side})`;
      head.append(cell);
      body.append(head);

      const labels = document.createElement("tr");
      labels.append(th("Joueur"));
      COLUMNS.forEach(([label]) => labels.append(th(label)));
      body.append(labels);

      game.players
        .filter((player) => player.side === team.side && played(player))
        .sort((a, b) => b.points - a.points)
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

  function th(text) {
    const cell = document.createElement("th");
    cell.textContent = text;
    return cell;
  }

  function playByPlay(game) {
    const list = $("pbp-list");
    list.replaceChildren();
    game.play_by_play
      .slice()
      .reverse()
      .forEach((line) => {
        const item = document.createElement("li");
        if (line.scoring) item.classList.add("scoring");

        const row = document.createElement("div");
        row.className = "row";
        const left = document.createElement("span");
        left.innerHTML = line.actor
          ? `<span class="who"></span> `
          : "";
        if (line.actor) left.querySelector(".who").textContent = line.actor;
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

        if (line.actor_summary) {
          const summary = document.createElement("div");
          summary.className = "summary";
          summary.textContent = line.actor_summary;
          item.append(summary);
        }
        list.append(item);
      });
  }

  function analytics(game, integrity) {
    const model = game.analytics;
    const caption = $("surface-caption");
    const parts = [];
    if (integrity && integrity.total_cells) {
      parts.push(
        `${integrity.confident_cells} cellules sur ${integrity.total_cells} se distinguent ` +
          `de l’attendu (${fmt.pct(integrity.coverage)}).`
      );
    }
    parts.push("Le gris signifie « indéterminé » : l’intervalle contient encore l’attendu.");
    if (model.model_is_placeholder) {
      parts.push(
        "Priors de calibration — ces chiffres ne sont pas des statistiques de ligue."
      );
    }
    caption.textContent = parts.join(" ");

    const footer = $("footer-model");
    footer.textContent =
      `Modèle ${model.model_id} · référence ligue ` +
      `${model.league_points_per_attempt.toFixed(2)} points par tentative` +
      (model.model_is_placeholder ? " · priors non ajustés sur des matchs réels" : "");
  }

  function integrityPanel(report) {
    const list = $("integrity");
    list.replaceChildren();
    const rows = [
      ["Enregistrements au journal", report.records, null],
      ["Chaîne de hachage", report.chain_valid ? "intacte" : "ROMPUE", report.chain_valid],
      ["Rejeu réconcilié", report.reconciled ? "oui" : "NON", report.reconciled],
      ["En attente de révision humaine", report.pending_review, null],
    ];
    rows.forEach(([label, value, ok]) => {
      const dt = document.createElement("dt");
      dt.textContent = label;
      const dd = document.createElement("dd");
      dd.textContent = value;
      if (ok === true) dd.className = "ok";
      if (ok === false) dd.className = "warn";
      list.append(dt, dd);
    });
  }

  async function load() {
    const meta = $("demo-meta");
    try {
      const [game, integrity] = await Promise.all([
        fetch(DATA + "game.json").then((r) => {
          if (!r.ok) throw new Error(`game.json: ${r.status}`);
          return r.json();
        }),
        fetch(DATA + "integrity.json")
          .then((r) => (r.ok ? r.json() : null))
          .catch(() => null),
      ]);

      meta.textContent =
        `${game.game_id} · règlement ${game.ruleset_id} · ` +
        `${game.shots.length} tirs, ${game.play_by_play.length} actions`;

      scoreboard(game);
      boxscore(game);
      playByPlay(game);
      analytics(game, integrity);
      if (integrity) integrityPanel(integrity);
      tabs();
    } catch (error) {
      meta.textContent =
        "Données de démonstration absentes. Lancer `make demo` pour les générer.";
      console.error(error);
    }
  }

  load();
})();
