// frontend/public/js/main.js
import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import {
  getAuth, onAuthStateChanged, GoogleAuthProvider, signInWithPopup, signOut
} from "https://www.gstatic.com/firebasejs/10.13.1/firebase-auth.js";

// === Firebase init (firebaseConfig визначено у /js/firebaseConfig.js) ===
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);

// === Elements ===
const els = {
  homeBtn: document.getElementById("homeBtn"),
  signInBtn: document.getElementById("signInBtn"),
  signOutBtn: document.getElementById("signOutBtn"),
  userEmail: document.getElementById("userEmail"),
  input: document.getElementById("searchInput"),
  clearBtn: document.getElementById("clearBtn"),
  dropdown: document.getElementById("searchDropdown"),
  resultsGrid: document.getElementById("resultsGrid"),
  favoritesGrid: document.getElementById("favoritesGrid"),
  details: document.getElementById("details"),
  searchSection: document.getElementById("searchSection"),
};

// === Image helpers ===
const IMG = {
  poster: (path, w = 342) => path ? `https://image.tmdb.org/t/p/w${w}${path}` : '/img/placeholder.png',
  profile: (path, w = 92)  => path ? `https://image.tmdb.org/t/p/w${w}${path}` : '/img/avatar.png'
};

// === Auth UI ===
function setAuthUI(user) {
  if (user) {
    els.userEmail.textContent = user.email || user.displayName || user.uid;
    els.signInBtn.style.display = "none";
    els.signOutBtn.style.display = "inline-block";
  } else {
    els.userEmail.textContent = "";
    els.signInBtn.style.display = "inline-block";
    els.signOutBtn.style.display = "none";
  }
}

els.signInBtn?.addEventListener("click", async () => {
  const provider = new GoogleAuthProvider();
  await signInWithPopup(auth, provider);
});

els.signOutBtn?.addEventListener("click", async () => {
  await signOut(auth);
  renderFavorites([]);
});

// === Home feed (top recent high-rated) ===
async function loadHome() {
  try {
    closeDropdown();
    closeDetails();
    const r = await fetch("/api/movies/home");
    const data = await r.json();
    renderResults(data.results || []);
  } catch (e) { console.error(e); }
}
els.homeBtn?.addEventListener("click", loadHome);

// === Dropdown suggestions (movies + people) ===
let suggestTimer;
els.input.addEventListener("input", () => {
  clearTimeout(suggestTimer);
  const q = els.input.value.trim();
  if (!q) { closeDropdown(); closeDetails(); renderResults([]); return; }
  suggestTimer = setTimeout(() => doSuggest(q), 250);
});

// Enter → show movies in Results (not people)
els.input.addEventListener("keydown", (e) => {
  if (e.key === "Enter") {
    e.preventDefault();
    const q = els.input.value.trim();
    if (!q) return;
    closeDropdown();
    closeDetails();
    doSearch(q);
  }
});

// Focus → reopen dropdown with current text
els.input.addEventListener("focus", () => {
  const q = els.input.value.trim();
  if (q) doSuggest(q);
});

// Clear button
els.clearBtn?.addEventListener("click", () => {
  els.input.value = "";
  closeDropdown();
  closeDetails();
  loadHome();
  els.input.focus();
});

// Click outside closes dropdown
document.addEventListener("click", (e) => {
  if (!els.searchSection.contains(e.target)) closeDropdown();
});

function closeDropdown() {
  els.dropdown.innerHTML = "";
  els.dropdown.style.display = "none";
  els.searchSection.classList.remove("open");
}

async function doSuggest(q) {
  try {
    closeDetails(); // не заважаємо деталям
    const res = await fetch(`/api/movies/suggest?q=${encodeURIComponent(q)}`);
    const data = await res.json();
    renderDropdown(data.movies || [], data.people || []);
  } catch (e) { console.error(e); }
}

function renderDropdown(movies, people) {
  const movieItems = (movies || []).map(m => `
    <div class="searchItem movie" data-type="movie" data-id="${m.id}">
      <img src="${IMG.poster(m.poster_path, 92)}" alt="">
      <div>
        <div class="title">${m.title || 'Unknown'}</div>
        <div class="meta">${(m.release_date || '').slice(0,4) || ''} · ★ ${m.vote_average ?? '—'}</div>
      </div>
    </div>
  `).join("");

  const peopleItems = (people || []).map(p => `
    <div class="searchItem person" data-type="person" data-id="${p.id}" data-name="${encodeURIComponent(p.name || '')}">
      <img src="${IMG.profile(p.profile_path, 92)}" alt="">
      <div>
        <div class="title">${p.name || 'Unknown person'}</div>
        <div class="meta">Actor</div>
      </div>
    </div>
  `).join("");

  els.dropdown.innerHTML = `
    ${peopleItems ? `<div class="group"><div class="groupTitle">Actors</div>${peopleItems}</div>` : ""}
    ${movieItems ? `<div class="group"><div class="groupTitle">Movies</div>${movieItems}</div>` : ""}
  `.trim();

  const hasContent = Boolean(peopleItems || movieItems);
  els.dropdown.style.display = hasContent ? "block" : "none";
  els.searchSection.classList.toggle("open", hasContent);

  els.dropdown.querySelectorAll(".searchItem").forEach(item => {
    item.addEventListener("click", () => {
      const type = item.dataset.type;
      if (type === "movie") {
        openDetails(item.dataset.id);
      } else if (type === "person") {
        const name = decodeURIComponent(item.dataset.name || "");
        els.input.value = name;
        doSearch(name);      // показати фільми цього актора
      }
      closeDropdown();
      closeDetails();        // новий вибір → закриваємо попередні деталі
    });
  });
}

// === Search results (movies only) ===
let searchAbort;
async function doSearch(q) {
  try {
    if (searchAbort) searchAbort.abort();
    searchAbort = new AbortController();

    closeDropdown();
    const res = await fetch(`/api/movies/search?q=${encodeURIComponent(q)}`, {
      signal: searchAbort.signal
    });
    const data = await res.json();
    renderResults(data.results || []);
  } catch (e) {
    if (e.name !== "AbortError") console.error(e);
  }
}

// === Results grid (clickable cards) + Favorites ===
onAuthStateChanged(auth, async (user) => {
  setAuthUI(user);
  if (user) await refreshFavorites();
});

function renderResults(items) {
  els.resultsGrid.innerHTML = items.map(m => `
    <div class="card" data-id="${m.id}">
      <img class="poster" src="${IMG.poster(m.poster_path, 342)}" alt="">
      <div class="card-body">
        <h3>${m.title || m.name || 'Unknown'}</h3>
        <p class="muted">${(m.release_date || '').slice(0,4) || ''} · ★ ${m.vote_average ?? '—'}</p>
        ${auth.currentUser
          ? `<button class="btn addFav" data-id="${m.id}" data-title="${encodeURIComponent(m.title || m.name || '')}" data-poster="${m.poster_path || ''}" data-date="${m.release_date || ''}" data-vote="${m.vote_average ?? ''}">Add to Favorites</button>`
          : `<div class="hint">Sign in to add to favorites</div>`
        }
      </div>
    </div>
  `).join("");

  // Вся картка клікабельна → відкриває details (крім кліку на кнопку addFav)
  els.resultsGrid.querySelectorAll(".card").forEach(card => {
    card.addEventListener("click", (e) => {
      if (e.target.closest(".addFav")) return;  // не перехоплюємо клік по кнопці
      const id = card.dataset.id;
      openDetails(id);
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  });

  // Add to favorites
  els.resultsGrid.querySelectorAll(".addFav").forEach(btn => {
    btn.addEventListener("click", async () => {
      const user = auth.currentUser;
      if (!user) return alert("Please sign in first.");
      const token = await user.getIdToken();
      const payload = {
        movieId: btn.dataset.id,
        title: decodeURIComponent(btn.dataset.title),
        poster_path: btn.dataset.poster || null,
        release_date: btn.dataset.date || null,
        vote_average: btn.dataset.vote ? Number(btn.dataset.vote) : null,
      };
      try {
        const res = await fetch("/api/favorites", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": `Bearer ${token}` },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error("Failed to add favorite");
        await refreshFavorites();
      } catch (e) { console.error(e); alert("Failed to add favorite"); }
    });
  });
}

// === Details panel ===
async function openDetails(id) {
  try {
    const res = await fetch(`/api/movies/${id}`);
    const m = await res.json();
    renderDetails(m);
  } catch (e) { console.error(e); }
}

function closeDetails() {
  els.details.style.display = "none";
  els.details.innerHTML = "";
}

function renderDetails(m) {
  const studios = (m.production_companies || []).map(s => s.name).join(", ");
  const cast = (m.credits?.cast || []).slice(0, 10).map(c => `
    <div class="castItem">
      <img src="${IMG.profile(c.profile_path, 92)}" alt="">
      <div>
        <div class="title">${c.name}</div>
        <div class="meta muted">${c.character || ""}</div>
      </div>
    </div>
  `).join("");

  els.details.innerHTML = `
    <div class="detailsCard">
      <button class="detailsClose" aria-label="Close">×</button>
      <img class="detailsPoster" src="${IMG.poster(m.poster_path, 342)}" alt="">
      <div class="detailsBody">
        <h2>${m.title} <span class="muted">(${(m.release_date || '').slice(0,4) || ''})</span></h2>
        <p>${m.overview || ""}</p>
        <div class="facts">
          <div><strong>Rating:</strong> ${m.vote_average ?? "—"}</div>
          <div><strong>Budget:</strong> ${m.budget ? `$${m.budget.toLocaleString()}` : "—"}</div>
          <div><strong>Revenue:</strong> ${m.revenue ? `$${m.revenue.toLocaleString()}` : "—"}</div>
          <div><strong>Studios:</strong> ${studios || "—"}</div>
          <div><strong>Release:</strong> ${m.release_date || "—"}</div>
        </div>
        <h3>Cast</h3>
        <div class="castGrid">${cast || "<div class='muted'>No data</div>"}</div>
      </div>
    </div>
  `;
  els.details.style.display = "block";
  els.details.querySelector(".detailsClose").addEventListener("click", closeDetails);
}

// === Favorites ===
async function refreshFavorites() {
  const user = auth.currentUser;
  if (!user) { renderFavorites([]); return; }
  const token = await user.getIdToken();
  const res = await fetch("/api/favorites", { headers: { "Authorization": `Bearer ${token}` } });
  const data = await res.json();
  renderFavorites(data.items || []);
}

function renderFavorites(items) {
  if (!items.length) {
    els.favoritesGrid.innerHTML = `<div class="muted">No favorites yet.</div>`;
    return;
  }
  els.favoritesGrid.innerHTML = items.map(m => `
    <div class="card">
      <img class="poster" src="${IMG.poster(m.poster_path, 185)}" alt="">
      <div class="card-body">
        <h3>${m.title}</h3>
        <p class="muted">${(m.release_date || '').slice(0,4) || ''} · ★ ${m.vote_average ?? '—'}</p>
        <button class="btn btn-secondary removeFav" data-id="${m.id}">Remove</button>
      </div>
    </div>
  `).join("");

  els.favoritesGrid.querySelectorAll(".removeFav").forEach(btn => {
    btn.addEventListener("click", async () => {
      try {
        const user = auth.currentUser;
        const token = await user.getIdToken();
        const res = await fetch(`/api/favorites/${btn.dataset.id}`, {
          method: "DELETE",
          headers: { "Authorization": `Bearer ${token}` }
        });
        if (!res.ok) throw new Error("Failed to remove");
        await refreshFavorites();
      } catch (e) { console.error(e); alert("Failed to remove favorite"); }
    });
  });
}

// === Boot ===
loadHome();
