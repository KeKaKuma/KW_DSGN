(() => {
const { PROJECTS, SHOWREEL_CLIPS } = window.KW_PORTFOLIO;

/* ==========================================================================
   State
   ========================================================================== */
const state = {
  currentRoute: "home",
  currentSlug: null,
  activeClip: 0,
  isReelPaused: false,
  fuseClicks: [],
  isBlown: false,
  isMobile: window.innerWidth <= 899,
  isWiping: false
};

/* ==========================================================================
   DOM References
   ========================================================================== */
const $ = (sel, ctx = document) => ctx.querySelector(sel);
const $$ = (sel, ctx = document) => Array.from(ctx.querySelectorAll(sel));

const els = {
  preloader: $("#preloader"),
  preloaderCount: $("#preloaderCount"),
  wipe: $("#wipe"),
  homeView: $("#homeView"),
  caseView: $("#caseView"),
  projectList: $("#projectList"),
  stage: $("#projectStage"),
  stageTile: $("#stageTile"),
  cursorChip: $("#cursorChip"),
  reelStart: $("#reelStart"),
  reelSlot: $("#reelSlot"),
  reel: $("#reel"),
  reelToggle: $("#reelToggle"),
  reelVideo: $("#reelVideo"),
  reelFlash: $("#reelFlash"),
  reelCaptionIdx: $("#reelChapterIdx"),
  reelCaptionTitle: $("#reelChapterTitle"),
  reelChapters: $("#reelChapters"),
  mobileProjectStage: $("#mobileProjectStage"),
  mobileProjectMedia: $("#mobileProjectMedia"),
  mobileProjectList: $("#mobileProjectList"),
  mobileProjectCounter: $("#mobileProjectCounter"),
  mobileProjectCta: $("#mobileProjectCta"),
  projectsSection: $("#work"),
  liveClock: $("#liveClock"),
  lightsToggle: $("#lightsToggle"),
  mobileLightsToggle: $("#mobileLightsToggle"),
  mobileMenu: $("#mobileMenu"),
  mobileMenuBtn: $("#mobileMenuBtn"),
  mobileDrawer: $("#mobileDrawer"),
  torch: $("#torch")
};

/* ==========================================================================
   1. Preloader
   ========================================================================== */
function initPreloader() {
  let progress = 0;
  const tick = () => {
    progress += Math.floor(Math.random() * 19) + 12;
    if (progress >= 100) {
      progress = 100;
      if (els.preloaderCount) els.preloaderCount.textContent = "100%";
      setTimeout(() => {
        els.preloader?.classList.add("is-done");
      }, 180);
      return;
    }
    if (els.preloaderCount) {
      els.preloaderCount.textContent = String(progress).padStart(2, "0") + "%";
    }
    setTimeout(tick, 45);
  };
  setTimeout(tick, 60);
}

/* ==========================================================================
   2. Character-Roll Link Decorator ([data-roll])
   ========================================================================== */
function applyCharacterRoll(root = document) {
  const targets = $$("[data-roll]", root);
  targets.forEach((el) => {
    if (el.dataset.rollReady) return;
    const text = el.textContent.trim();
    el.dataset.rollReady = "1";
    el.setAttribute("aria-label", text);
    el.classList.add("roll");
    el.innerHTML = "";

    [...text].forEach((ch, idx) => {
      const span = document.createElement("span");
      span.className = "roll__char";
      span.style.setProperty("--i", idx);
      span.setAttribute("aria-hidden", "true");

      const main = document.createElement("span");
      main.className = "roll__char-main";
      main.textContent = ch === " " ? "\u00A0" : ch;

      const clone = document.createElement("span");
      clone.className = "roll__char-clone";
      clone.textContent = ch === " " ? "\u00A0" : ch;

      span.append(main, clone);
      el.appendChild(span);
    });
  });
}

/* ==========================================================================
   3. Hero Rotating Discipline Words
   ========================================================================== */
function initRotatingWords() {
  const items = $$(".words__item");
  if (items.length < 2) return;
  let current = 0;

  setInterval(() => {
    const prev = items[current];
    current = (current + 1) % items.length;
    const next = items[current];

    prev.classList.remove("is-current");
    prev.classList.add("is-leaving");
    next.classList.remove("is-leaving");
    // Force reflow so transition always enters cleanly from bottom
    void next.offsetWidth;
    next.classList.add("is-current");

    setTimeout(() => {
      prev.classList.remove("is-leaving");
    }, 800);
  }, 2400);
}

/* ==========================================================================
   4. Interactive Draggable Em-Dash ([data-dash])
   ========================================================================== */
function initDraggableDash() {
  const dashes = $$("[data-dash] .dash-hit");
  dashes.forEach((dash) => {
    let dragging = false;
    let startX = 0;

    dash.addEventListener("pointerdown", (e) => {
      dragging = true;
      startX = e.clientX;
      dash.setPointerCapture(e.pointerId);
      dash.style.transition = "none";
    });

    dash.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = Math.max(-90, Math.min(90, e.clientX - startX));
      const scaleX = 1 + Math.abs(dx) / 140;
      dash.style.transform = `translateX(${dx * 0.25}px) scaleX(${scaleX.toFixed(3)})`;
    });

    const release = () => {
      if (!dragging) return;
      dragging = false;
      dash.style.transition = "";
      dash.style.transform = "";
    };

    dash.addEventListener("pointerup", release);
    dash.addEventListener("pointercancel", release);
  });
}

/* ==========================================================================
   5. Scroll-Morphing Showreel + Multi-Clip Playback
   ========================================================================== */
function loadShowreelClip(idx, autoplay = true) {
  state.activeClip = (idx + SHOWREEL_CLIPS.length) % SHOWREEL_CLIPS.length;
  const clip = SHOWREEL_CLIPS[state.activeClip];
  const vid = els.reelVideo;
  if (!vid) return;

  vid.style.opacity = "0.2";
  setTimeout(() => {
    vid.poster = clip.poster;
    vid.src = clip.src;
    vid.load();
    if (autoplay && !state.isReelPaused) {
      vid.play().catch(() => {});
    }
    vid.style.opacity = "1";
  }, 150);

  if (els.reelCaptionIdx) {
    els.reelCaptionIdx.textContent = `${String(state.activeClip + 1).padStart(2, "0")} / ${String(SHOWREEL_CLIPS.length).padStart(2, "0")}`;
  }
  if (els.reelCaptionTitle) {
    els.reelCaptionTitle.textContent = clip.title;
  }

  $$(".reel__chap", els.reelChapters).forEach((btn, i) => {
    btn.classList.toggle("is-active", i === state.activeClip);
  });
}

function initShowreel() {
  if (!els.reel || !els.reelSlot || !els.reelStart) return;

  // Toggle play/pause on click
  els.reelToggle.addEventListener("click", () => {
    const vid = els.reelVideo;
    if (!vid) return;

    if (vid.paused) {
      vid.play().catch(() => {});
      state.isReelPaused = false;
      els.reel.classList.remove("is-paused");
      els.reelToggle.setAttribute("aria-label", "Pause showreel");
    } else {
      vid.pause();
      state.isReelPaused = true;
      els.reel.classList.add("is-paused");
      els.reelToggle.setAttribute("aria-label", "Play showreel");
    }

    // Flash circular indicator
    els.reelFlash.classList.add("is-flashing");
    clearTimeout(els.reelFlash._timer);
    els.reelFlash._timer = setTimeout(() => {
      els.reelFlash.classList.remove("is-flashing");
    }, 520);
  });

  // Chapter buttons
  $$(".reel__chap", els.reelChapters).forEach((btn) => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      loadShowreelClip(Number(btn.dataset.clip), true);
    });
  });

  // Cycle clip automatically every 9s when playing
  setInterval(() => {
    if (!state.isReelPaused && state.currentRoute === "home" && !document.hidden) {
      loadShowreelClip(state.activeClip + 1, true);
    }
  }, 9000);

  // Scroll interpolation from .reel-start to .reel-slot on desktop
  const updateReelTransform = () => {
    if (state.currentRoute !== "home") return;
    if (window.innerWidth <= 899) {
      els.reel.style.transform = "";
      els.reel.classList.add("is-expanded");
      return;
    }

    const heroHeight = $("#hero")?.offsetHeight || window.innerHeight;
    const progress = Math.max(0, Math.min(1, window.scrollY / (heroHeight * 0.92)));
    const eased = 1 - Math.pow(1 - progress, 3);

    const startRect = els.reelStart.getBoundingClientRect();
    const slotRect = els.reelSlot.getBoundingClientRect();

    if (!slotRect.width || !startRect.width) return;

    const minScale = startRect.width / slotRect.width;
    const scale = minScale + (1 - minScale) * eased;

    const startX = startRect.left - slotRect.left;
    const startY = startRect.top - slotRect.top;

    const tx = startX * (1 - eased);
    const ty = startY * (1 - eased);

    els.reel.style.transform = `translate3d(${tx.toFixed(2)}px, ${ty.toFixed(2)}px, 0) scale(${scale.toFixed(5)})`;
    els.reel.classList.toggle("is-expanded", eased > 0.72);
  };

  window.addEventListener("scroll", () => requestAnimationFrame(updateReelTransform), { passive: true });
  window.addEventListener("resize", () => requestAnimationFrame(updateReelTransform), { passive: true });
  requestAnimationFrame(updateReelTransform);
}

/* ==========================================================================
   6. Selected Projects (Desktop Hover Stage + Mobile Sticky Scroller)
   ========================================================================== */
function renderProjects() {
  if (!els.projectList || !els.stageTile) return;

  els.projectsSection.style.setProperty("--count", PROJECTS.length);

  // Desktop rows + fixed center 5:4 preview images
  els.projectList.innerHTML = "";
  els.stageTile.innerHTML = "";
  els.mobileProjectMedia.innerHTML = "";

  PROJECTS.forEach((proj, idx) => {
    // Desktop row
    const row = document.createElement("a");
    row.href = `#/work/${proj.slug}`;
    row.className = "projects__row";
    row.dataset.index = idx;
    row.dataset.slug = proj.slug;
    row.setAttribute("role", "listitem");

    row.innerHTML = `
      <span class="projects__num">${proj.num}</span>
      <span class="projects__name" data-roll>${proj.title}</span>
      <span class="projects__cat">${proj.category}</span>
      <span class="projects__year">${proj.year}</span>
    `;
    els.projectList.appendChild(row);

    // Desktop preview image
    const img = document.createElement("img");
    img.src = proj.cover;
    img.alt = proj.title;
    img.className = "tile__item";
    img.dataset.index = idx;
    img.loading = "eager";
    els.stageTile.appendChild(img);

    // Mobile preview image
    const mImg = document.createElement("img");
    mImg.src = proj.cover;
    mImg.alt = proj.title;
    mImg.dataset.index = idx;
    if (idx === 0) mImg.classList.add("is-active");
    els.mobileProjectMedia.appendChild(mImg);
  });

  applyCharacterRoll(els.projectList);

  // Desktop hover stage + custom cursor
  const rows = $$(".projects__row", els.projectList);
  const tiles = $$(".tile__item", els.stageTile);

  const activateRow = (idx) => {
    els.projectList.classList.add("has-hover");
    els.stage.classList.add("has-active");
    rows.forEach((r, i) => r.classList.toggle("is-active", i === idx));
    tiles.forEach((t, i) => t.classList.toggle("is-active", i === idx));
  };

  const deactivateAll = () => {
    els.projectList.classList.remove("has-hover");
    els.stage.classList.remove("has-active", "has-cursor");
    rows.forEach((r) => r.classList.remove("is-active"));
    tiles.forEach((t) => t.classList.remove("is-active"));
  };

  rows.forEach((row, idx) => {
    row.addEventListener("mouseenter", () => activateRow(idx));
    row.addEventListener("focus", () => activateRow(idx));
    row.addEventListener("click", (e) => {
      e.preventDefault();
      deactivateAll();
      navigateTo(`#/work/${PROJECTS[idx].slug}`);
    });
  });

  els.projectList.addEventListener("mouseleave", deactivateAll);

  els.projectList.addEventListener("mousemove", (e) => {
    if (window.innerWidth <= 899) return;
    els.stage.classList.add("has-cursor");
    els.cursorChip.style.transform = `translate3d(${e.clientX}px, ${e.clientY}px, 0) translate(-50%, -50%) scale(1)`;

    // Subtle vertical parallax on the fixed 5:4 image stage
    const relY = (e.clientY / window.innerHeight - 0.5) * 34;
    els.stageTile.style.setProperty("--tile-y", `${relY.toFixed(1)}px`);
  });

  // Mobile sticky scroll-driven showcase
  let lastMobileIdx = -1;
  const updateMobileProjects = (idx) => {
    if (idx === lastMobileIdx) return;
    lastMobileIdx = idx;

    const mImgs = $$("img", els.mobileProjectMedia);
    mImgs.forEach((img, i) => img.classList.toggle("is-active", i === idx));

    const current = PROJECTS[idx];
    if (els.mobileProjectCounter) {
      els.mobileProjectCounter.textContent = `${String(idx + 1).padStart(2, "0")}/${String(PROJECTS.length).padStart(2, "0")}`;
    }

    if (els.mobileProjectCta) {
      els.mobileProjectCta.href = `#/work/${current.slug}`;
    }

    // Show 3-row window with opacity 1 / 0.4 / 0.2
    els.mobileProjectList.innerHTML = "";
    for (let offset = 0; offset < 3; offset++) {
      const pIdx = idx + offset;
      if (pIdx >= PROJECTS.length) break;
      const p = PROJECTS[pIdx];
      const item = document.createElement("a");
      item.href = `#/work/${p.slug}`;
      item.className = "mobile-proj-item";
      item.dataset.rank = offset;
      item.innerHTML = `
        <span class="mobile-proj-name">${p.title}</span>
        <span class="muted">${p.year}</span>
      `;
      item.addEventListener("click", (e) => {
        e.preventDefault();
        navigateTo(`#/work/${p.slug}`);
      });
      els.mobileProjectList.appendChild(item);
    }
  };

  updateMobileProjects(0);

  els.mobileProjectCta?.addEventListener("click", (e) => {
    e.preventDefault();
    navigateTo(els.mobileProjectCta.getAttribute("href"));
  });

  window.addEventListener(
    "scroll",
    () => {
      if (window.innerWidth > 899 || state.currentRoute !== "home") return;
      const rect = els.projectsSection.getBoundingClientRect();
      const scrollable = els.projectsSection.offsetHeight - window.innerHeight;
      if (scrollable <= 0) return;
      const progress = Math.max(0, Math.min(0.9999, -rect.top / scrollable));
      const idx = Math.floor(progress * PROJECTS.length);
      updateMobileProjects(idx);
    },
    { passive: true }
  );
}

/* ==========================================================================
   7. Case Study View & Wipe Router
   ========================================================================== */
function renderCaseStudy(slug) {
  const idx = PROJECTS.findIndex((p) => p.slug === slug);
  const project = idx >= 0 ? PROJECTS[idx] : PROJECTS[0];
  const nextProject = PROJECTS[(idx + 1) % PROJECTS.length];

  state.currentSlug = project.slug;
  document.title = `${project.title} — KW—DSGN · Karen Wang`;

  $("#caseTitle").textContent = project.title;
  $("#caseSummary").textContent = project.summary;

  const metaEl = $("#caseMeta");
  metaEl.innerHTML = project.meta
    .map((m) => `<dt>${m.label}</dt><dd>${m.value}</dd>`)
    .join("");

  // Next project links (desktop & mobile)
  const setNext = (linkId, nameId, catId) => {
    const link = $(linkId);
    $(nameId).textContent = nextProject.title;
    $(catId).textContent = nextProject.category;
    link.href = `#/work/${nextProject.slug}`;
    link.onclick = (e) => {
      e.preventDefault();
      navigateTo(`#/work/${nextProject.slug}`);
    };
  };
  setNext("#caseNextLinkDesktop", "#caseNextNameDesktop", "#caseNextCatDesktop");
  setNext("#caseNextLinkMobile", "#caseNextNameMobile", "#caseNextCatMobile");

  // Media stack
  const workEl = $("#caseWork");
  workEl.innerHTML = "";
  if (state.chipObserver) {
    state.chipObserver.disconnect();
    state.chipObserver = null;
  }

  const taggedCards = [];

  project.media.forEach((item) => {
    if (item.type === "quote") {
      const block = document.createElement("div");
      block.className = "case__quote";
      block.innerHTML = `
        <span class="case__quote-kicker">${item.kicker}</span>
        <p class="case__quote-text">“${item.text}”</p>
        <div class="case__quote-list">
          ${item.items
            .map(
              (pt) => `
            <div class="case__quote-item">
              <strong>${pt.title}</strong>
              <span>${pt.desc}</span>
            </div>`
            )
            .join("")}
        </div>
      `;
      workEl.appendChild(block);
      return;
    }

    const card = document.createElement("figure");
    card.className = "case__media-card";
    if (item.theme === "dark") card.classList.add("case__media-card--dark");
    if (item.theme === "white") card.classList.add("case__media-card--white");
    if (item.theme === "lab") card.classList.add("case__media-card--lab");
    if (item.fit === "contain") card.classList.add("case__media-card--contain");
    if (item.trimEdge) card.classList.add("case__media-card--trim-edge");
    if (item.natural) card.classList.add("case__media-card--natural");
    if (item.padded) card.classList.add("case__media-card--pad");

    if (item.type === "video") {
      const vid = document.createElement("video");
      vid.src = item.src;
      vid.poster = item.poster || "";
      vid.autoplay = true;
      vid.muted = true;
      vid.loop = true;
      vid.playsInline = true;
      vid.title = "Click to play or pause";
      vid.addEventListener("click", () => {
        if (vid.paused) vid.play().catch(() => {});
        else vid.pause();
      });
      card.appendChild(vid);
    } else {
      const img = document.createElement("img");
      img.src = item.src;
      img.alt = item.alt || item.caption || project.title;
      img.loading = "lazy";
      card.appendChild(img);
    }

    if (Array.isArray(item.tags) && item.tags.length) {
      item.tags.forEach((t, idx) => {
        const chip = document.createElement("div");
        chip.className = "case__chip";
        const dot = document.createElement("span");
        dot.className = "case__chip-dot";
        dot.setAttribute("aria-hidden", "true");
        const pill = document.createElement("span");
        pill.className = "case__chip-pill";
        pill.textContent = t.text;
        chip.append(dot, pill);
        if (t.top) chip.style.top = t.top;
        if (t.bottom) chip.style.bottom = t.bottom;
        if (t.left) chip.style.left = t.left;
        if (t.right) chip.style.right = t.right;
        chip.style.setProperty("--chip-delay", `${t.delay ?? idx * 180}ms`);
        card.appendChild(chip);
      });
      taggedCards.push(card);
    }

    workEl.appendChild(card);
  });

  if (taggedCards.length && "IntersectionObserver" in window) {
    state.chipObserver = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          entry.target.classList.toggle("is-inview", entry.isIntersecting);
        });
      },
      { threshold: 0.35 }
    );
    taggedCards.forEach((c) => state.chipObserver.observe(c));
  } else {
    taggedCards.forEach((c) => c.classList.add("is-inview"));
  }
}

function applyRoute(hash, scrollTarget = null) {
  const clean = hash || "#/";
  const match = clean.match(/^#\/work\/([a-z0-9-]+)$/i);

  if (match) {
    state.currentRoute = "case";
    renderCaseStudy(match[1]);
    els.homeView.hidden = true;
    els.caseView.hidden = false;
    window.scrollTo({ top: 0, behavior: "instant" });
  } else {
    state.currentRoute = "home";
    state.currentSlug = null;
    document.title = "KW—DSGN · Karen Wang — Creative UI/UX Designer";
    els.caseView.hidden = true;
    els.homeView.hidden = false;

    const anchor = scrollTarget || (clean.includes("#work") ? "work" : clean.includes("#bio") ? "bio" : null);
    if (anchor) {
      const targetEl = document.getElementById(anchor);
      if (targetEl) {
        requestAnimationFrame(() => {
          targetEl.scrollIntoView({ behavior: "smooth" });
        });
      }
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
    // Resume showreel if playing
    if (!state.isReelPaused) {
      els.reelVideo?.play().catch(() => {});
    }
  }
}

function navigateTo(hash, scrollTarget = null) {
  closeMobileDrawer();

  // Same-page smooth scroll when already on Home
  if (state.currentRoute === "home" && (hash === "#/" || hash === "#/#work" || hash === "#/#bio")) {
    try { history.pushState(null, "", hash); } catch (_) { window.location.hash = hash; }
    if (hash === "#/") {
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else {
      const id = hash.split("#")[2] || scrollTarget;
      document.getElementById(id)?.scrollIntoView({ behavior: "smooth" });
    }
    return;
  }

  if (state.isWiping) return;
  state.isWiping = true;

  els.wipe.classList.remove("is-leaving");
  els.wipe.classList.add("is-entering");

  setTimeout(() => {
    try { history.pushState(null, "", hash); } catch (_) { window.location.hash = hash; }
    applyRoute(hash, scrollTarget);
    els.wipe.classList.remove("is-entering");
    els.wipe.classList.add("is-leaving");
    setTimeout(() => {
      els.wipe.classList.remove("is-leaving");
      state.isWiping = false;
    }, 560);
  }, 520);
}

function initNavigation() {
  $$("[data-nav]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      const target = link.dataset.nav;
      if (target === "home") navigateTo("#/");
      if (target === "work") navigateTo("#/#work", "work");
      if (target === "bio") navigateTo("#/#bio", "bio");
    });
  });

  $$("[data-project-link]").forEach((link) => {
    link.addEventListener("click", (e) => {
      e.preventDefault();
      navigateTo(`#/work/${link.dataset.projectLink}`);
    });
  });

  window.addEventListener("popstate", () => {
    applyRoute(window.location.hash || "#/");
  });

  // Initial route
  applyRoute(window.location.hash || "#/");
}

/* ==========================================================================
   8. Copy-to-Clipboard (Email & WeChat)
   ========================================================================== */
function copyText(text) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  }
  return Promise.resolve(fallbackCopy(text));
}

function fallbackCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text;
  ta.style.position = "fixed";
  ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand("copy");
  } catch (_) {}
  document.body.removeChild(ta);
}

function initCopyButtons() {
  $$("[data-copy-email]").forEach((btn) => {
    btn.addEventListener("click", () => {
      copyText(btn.dataset.copyEmail);
      btn.classList.add("is-copied");
      clearTimeout(btn._t);
      btn._t = setTimeout(() => btn.classList.remove("is-copied"), 2200);
    });
  });

  $$("[data-copy-text]").forEach((btn) => {
    btn.addEventListener("click", () => {
      copyText(btn.dataset.copyText);
      btn.classList.add("is-copied");
      clearTimeout(btn._t);
      btn._t = setTimeout(() => btn.classList.remove("is-copied"), 2200);
    });
  });
}

/* ==========================================================================
   9. Live Shanghai Clock
   ========================================================================== */
function initClock() {
  const ordinal = (d) => {
    if (d > 3 && d < 21) return `${d}th`;
    switch (d % 10) {
      case 1: return `${d}st`;
      case 2: return `${d}nd`;
      case 3: return `${d}rd`;
      default: return `${d}th`;
    }
  };

  const render = () => {
    if (!els.liveClock) return;
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-GB", {
      timeZone: "Asia/Shanghai",
      hour: "2-digit",
      minute: "2-digit",
      day: "numeric",
      month: "short",
      year: "2-digit",
      hour12: false
    }).formatToParts(now);

    const get = (t) => parts.find((p) => p.type === t)?.value || "";
    els.liveClock.textContent = `${get("hour")}:${get("minute")}, ${ordinal(Number(get("day")))} ${get("month")} ${get("year")}`;
  };

  render();
  setInterval(render, 15000);
}

/* ==========================================================================
   10. Lights Theme Toggle + Blown-Fuse Torch Easter Egg
   ========================================================================== */
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  const isLight = theme === "light";
  els.lightsToggle?.setAttribute("aria-pressed", String(isLight));
  try {
    localStorage.setItem("kw_theme", theme);
  } catch (_) {}
}

function toggleLights() {
  if (state.isBlown) {
    state.isBlown = false;
    state.fuseClicks = [];
    document.documentElement.removeAttribute("data-blown");
    setTheme("dark");
    return;
  }

  const now = Date.now();
  state.fuseClicks = state.fuseClicks.filter((t) => now - t < 2400);
  state.fuseClicks.push(now);

  if (state.fuseClicks.length >= 6) {
    state.isBlown = true;
    document.documentElement.setAttribute("data-blown", "");
    setTheme("dark");
    return;
  }

  const current = document.documentElement.getAttribute("data-theme") || "dark";
  setTheme(current === "dark" ? "light" : "dark");
}

function initLights() {
  try {
    const saved = localStorage.getItem("kw_theme");
    if (saved === "light" || saved === "dark") setTheme(saved);
  } catch (_) {}

  els.lightsToggle?.addEventListener("click", toggleLights);
  els.mobileLightsToggle?.addEventListener("click", toggleLights);

  window.addEventListener("pointermove", (e) => {
    if (!state.isBlown) return;
    els.torch.style.setProperty("--tx", `${e.clientX}px`);
    els.torch.style.setProperty("--ty", `${e.clientY}px`);
  });

  // Press 'G' to toggle 12-column architectural grid overlay
  window.addEventListener("keydown", (e) => {
    if (e.key.toLowerCase() === "g" && !e.metaKey && !e.ctrlKey && !e.altKey) {
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      document.documentElement.classList.toggle("show-grid");
    }
  });
}

/* ==========================================================================
   11. Mobile Floating Pill & Drawer
   ========================================================================== */
function closeMobileDrawer() {
  els.mobileMenu?.classList.remove("is-open");
  els.mobileMenuBtn?.setAttribute("aria-expanded", "false");
  els.mobileDrawer?.setAttribute("aria-hidden", "true");
}

function initMobileMenu() {
  if (!els.mobileMenu || !els.mobileMenuBtn) return;

  els.mobileMenuBtn.addEventListener("click", () => {
    const open = els.mobileMenu.classList.toggle("is-open");
    els.mobileMenuBtn.setAttribute("aria-expanded", String(open));
    els.mobileDrawer.setAttribute("aria-hidden", String(!open));
  });

  window.addEventListener(
    "scroll",
    () => {
      if (window.innerWidth > 899) return;
      const show = window.scrollY > 120 || state.currentRoute === "case";
      els.mobileMenu.classList.toggle("is-visible", show);
    },
    { passive: true }
  );
}

/* ==========================================================================
   Boot
   ========================================================================== */
document.addEventListener("DOMContentLoaded", () => {
  initPreloader();
  applyCharacterRoll(document);
  initRotatingWords();
  initDraggableDash();
  renderProjects();
  initShowreel();
  initNavigation();
  initCopyButtons();
  initClock();
  initLights();
  initMobileMenu();
});
})();
