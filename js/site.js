(function () {
  "use strict";

  const GITHUB_USER = "josephburt";
  const EXCLUDED_REPOS = new Set(["heyitsburt", "rdgwllc"]);
  const LIVE_URLS = {
    "lingbao-k98-panel": "https://lingbao.burtlabs.org/",
    "super-world-brawlers": "https://swb.burtlabs.org/",
    gameroom: "https://gameroom.burtlabs.org/",
    services: "https://services.burtlabs.org/",
    pbre: "https://pbre.burtlabs.org/"
  };
  const LANG_COLORS = {
    JavaScript: "#f1e05a",
    TypeScript: "#3178c6",
    Python: "#3572a5",
    HTML: "#e34c26",
    CSS: "#563d7c",
    Shell: "#89e051",
    C: "#555555",
    "C++": "#f34b7d",
    Rust: "#dea584",
    Go: "#00add8"
  };
  const CACHE_KEY = "heyitsburt:repos:v1";
  const CACHE_TTL_MS = 10 * 60 * 1000;

  const yearEl = document.getElementById("y");
  if (yearEl) yearEl.textContent = String(new Date().getFullYear());

  const gridEl = document.getElementById("repo-grid");
  const filterBarEl = document.getElementById("filter-bar");
  const syncStatusEl = document.getElementById("sync-status");
  const syncTextEl = document.getElementById("sync-text");
  const repoCountEl = document.getElementById("repo-count");

  if (!gridEl) return;

  let activeFilter = "All";

  function safeUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    const trimmed = raw.trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
    } catch (e) {
      return "";
    }
    return "";
  }

  function formatDate(iso) {
    if (!iso) return "";
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
  }

  function setSyncState(text, isLive) {
    if (syncTextEl) syncTextEl.textContent = text;
    if (syncStatusEl) syncStatusEl.classList.toggle("live", Boolean(isLive));
  }

  function applyFilter(lang) {
    activeFilter = lang;
    const cards = gridEl.querySelectorAll(".repo-card");
    cards.forEach(function (card) {
      const cardLang = card.getAttribute("data-lang") || "Other";
      card.hidden = lang !== "All" && cardLang !== lang;
    });
    if (filterBarEl) {
      const buttons = filterBarEl.querySelectorAll(".filter-btn");
      buttons.forEach(function (btn) {
        btn.setAttribute("aria-pressed", String(btn.dataset.lang === lang));
      });
    }
  }

  function renderFilters(langs) {
    if (!filterBarEl) return;
    const unique = Array.from(new Set(langs)).filter(Boolean).sort();
    filterBarEl.textContent = "";
    if (unique.length <= 1) return;

    const options = ["All"].concat(unique);
    if (!options.includes(activeFilter)) activeFilter = "All";

    options.forEach(function (lang) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "filter-btn";
      btn.dataset.lang = lang;
      btn.textContent = lang;
      btn.setAttribute("aria-pressed", String(lang === activeFilter));
      btn.addEventListener("click", function () {
        applyFilter(lang);
      });
      filterBarEl.appendChild(btn);
    });
  }

  function makeLink(text, href, className) {
    const a = document.createElement("a");
    if (className) a.className = className;
    a.href = href;
    a.rel = "noopener";
    a.textContent = text;
    return a;
  }

  function buildRepoCard(repo) {
    const name = String(repo.name || "");
    const repoUrl = safeUrl(repo.html_url);
    const liveUrl = safeUrl(repo.homepage) || safeUrl(LIVE_URLS[name.toLowerCase()]);
    const lang = repo.language ? String(repo.language) : "Other";
    const updated = formatDate(repo.pushed_at);
    const stars = Number(repo.stargazers_count || 0);

    const card = document.createElement("article");
    card.className = "repo-card";
    card.setAttribute("data-lang", lang);

    const head = document.createElement("div");
    head.className = "repo-head";
    head.appendChild(makeLink(name, repoUrl || "#", "repo-name"));
    if (liveUrl) {
      head.appendChild(makeLink("Live ↗", liveUrl, "repo-live-badge"));
    }
    card.appendChild(head);

    const desc = document.createElement("p");
    desc.className = repo.description ? "repo-desc" : "repo-desc empty";
    desc.textContent = repo.description || "No description on GitHub yet.";
    card.appendChild(desc);

    const foot = document.createElement("div");
    foot.className = "repo-foot";

    const meta = document.createElement("div");
    meta.className = "repo-meta";

    if (repo.language) {
      const langSpan = document.createElement("span");
      langSpan.className = "lang";
      const dot = document.createElement("span");
      dot.className = "lang-dot";
      dot.style.background = LANG_COLORS[lang] || "var(--amber)";
      langSpan.appendChild(dot);
      langSpan.appendChild(document.createTextNode(lang));
      meta.appendChild(langSpan);
    }

    if (stars > 0) {
      const starSpan = document.createElement("span");
      starSpan.textContent = "★ " + stars;
      meta.appendChild(starSpan);
    }

    if (updated) {
      const dateSpan = document.createElement("span");
      dateSpan.textContent = updated;
      meta.appendChild(dateSpan);
    }

    const links = document.createElement("div");
    links.className = "repo-links";
    if (repoUrl) links.appendChild(makeLink("Code ↗", repoUrl));
    if (liveUrl) links.appendChild(makeLink("Live ↗", liveUrl));

    foot.appendChild(meta);
    foot.appendChild(links);
    card.appendChild(foot);

    return card;
  }

  function renderRepos(repos, statusLabel, isLive) {
    const filtered = repos
      .filter(function (repo) {
        if (!repo || repo.fork || repo.archived || repo.private) return false;
        return !EXCLUDED_REPOS.has(String(repo.name || "").toLowerCase());
      })
      .sort(function (a, b) {
        return new Date(b.pushed_at || 0).getTime() - new Date(a.pushed_at || 0).getTime();
      });

    if (!filtered.length) return;

    const frag = document.createDocumentFragment();
    const langs = [];
    filtered.forEach(function (repo) {
      langs.push(repo.language ? String(repo.language) : "Other");
      frag.appendChild(buildRepoCard(repo));
    });

    gridEl.textContent = "";
    gridEl.appendChild(frag);
    if (repoCountEl) repoCountEl.textContent = filtered.length + " active";
    setSyncState(statusLabel + " · " + filtered.length + " repos", isLive);
    renderFilters(langs);
    applyFilter(activeFilter);
  }

  function readCache() {
    try {
      const raw = sessionStorage.getItem(CACHE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.repos)) return null;
      if (Date.now() - parsed.savedAt > CACHE_TTL_MS) return null;
      return parsed.repos;
    } catch (e) {
      return null;
    }
  }

  function writeCache(repos) {
    try {
      sessionStorage.setItem(CACHE_KEY, JSON.stringify({ savedAt: Date.now(), repos: repos }));
    } catch (e) {}
  }

  // Initialize filter buttons for the baked-in fallback cards immediately
  const initialLangs = Array.from(gridEl.querySelectorAll(".repo-card")).map(function (card) {
    return card.getAttribute("data-lang") || "Other";
  });
  renderFilters(initialLangs);

  const cached = readCache();
  if (cached) {
    renderRepos(cached, "Synced from GitHub", true);
    return;
  }

  const endpoint = "https://api.github.com/users/" + GITHUB_USER + "/repos?type=owner&sort=pushed&per_page=30";
  fetch(endpoint, { headers: { Accept: "application/vnd.github+json" } })
    .then(function (res) {
      if (!res.ok) throw new Error("GitHub API " + res.status);
      return res.json();
    })
    .then(function (repos) {
      if (!Array.isArray(repos)) return;
      writeCache(repos);
      renderRepos(repos, "Synced from GitHub", true);
    })
    .catch(function () {
      // Keep baked-in HTML fallback visible
      setSyncState("Snapshot · " + initialLangs.length + " repos", false);
    });
})();
