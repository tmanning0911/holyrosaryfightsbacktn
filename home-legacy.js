/**
 * Legacy showcase — text-only milestone timeline.
 */
(function () {
  const ASSET_V = "20260826g";
  const root = document.getElementById("legacyShowcase");
  if (!root) return;

  const heroTag = root.querySelector("#legacyHeroTag");
  const heroTitle = root.querySelector("#legacyHeroTitle");
  const heroBody = root.querySelector("#legacyHeroBody");
  const heroSource = root.querySelector("#legacyHeroSource");
  const heroStep = root.querySelector("#legacyHeroStep");
  const heroProgress = root.querySelector("#legacyHeroProgress");
  const prevBtn = root.querySelector("#legacyPrev");
  const nextBtn = root.querySelector("#legacyNext");
  const picker = root.querySelector(".legacy-picker");

  let milestones = [];
  let activeId = null;

  function indexOf(id) {
    return milestones.findIndex((m) => m.id === id);
  }

  function renderPicker() {
    if (!picker) return;
    picker.innerHTML = "";
    milestones.forEach((item, index) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "legacy-pick";
      btn.id = `legacy-pick-${item.id}`;
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", "false");
      btn.setAttribute("aria-controls", "legacyHeroPanel");
      btn.setAttribute("tabindex", index === 0 ? "0" : "-1");
      btn.innerHTML = `<span class="legacy-pick-label">${item.tag}</span>`;
      btn.addEventListener("click", () => select(item.id));
      picker.appendChild(btn);
    });
  }

  function updateChrome(item) {
    const idx = indexOf(item.id);
    const total = milestones.length;
    if (heroStep) heroStep.textContent = `${idx + 1} of ${total}`;
    if (heroProgress) heroProgress.style.width = `${((idx + 1) / total) * 100}%`;
    if (prevBtn) prevBtn.disabled = total <= 1;
    if (nextBtn) nextBtn.disabled = total <= 1;
  }

  function scrollPickIntoView(id) {
    const btn = picker?.querySelector(`#legacy-pick-${id}`);
    if (!btn) return;
    btn.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
  }

  function applyHero(item) {
    if (heroTag) heroTag.textContent = item.tag;
    if (heroTitle) heroTitle.textContent = item.title;
    if (heroBody) heroBody.textContent = item.body;
    if (heroSource) {
      if (item.source) {
        heroSource.href = item.source;
        heroSource.textContent = item.sourceLabel || "Learn more";
        heroSource.hidden = false;
      } else {
        heroSource.hidden = true;
      }
    }
    updateChrome(item);
  }

  function select(id, { focus = false } = {}) {
    const item = milestones.find((m) => m.id === id);
    if (!item || id === activeId) return;

    activeId = id;
    picker?.querySelectorAll(".legacy-pick").forEach((btn) => {
      const on = btn.id === `legacy-pick-${id}`;
      btn.classList.toggle("is-active", on);
      btn.setAttribute("aria-selected", on ? "true" : "false");
      btn.setAttribute("tabindex", on ? "0" : "-1");
      if (on && focus) btn.focus();
    });

    applyHero(item);
    scrollPickIntoView(id);
  }

  function step(delta) {
    const idx = indexOf(activeId);
    if (idx < 0) return;
    const next = (idx + delta + milestones.length) % milestones.length;
    select(milestones[next].id, { focus: true });
  }

  prevBtn?.addEventListener("click", () => step(-1));
  nextBtn?.addEventListener("click", () => step(1));

  picker?.addEventListener("keydown", (e) => {
    const idx = indexOf(activeId);
    if (idx < 0) return;

    let next = idx;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") {
      e.preventDefault();
      next = (idx + 1) % milestones.length;
    } else if (e.key === "ArrowLeft" || e.key === "ArrowUp") {
      e.preventDefault();
      next = (idx - 1 + milestones.length) % milestones.length;
    } else if (e.key === "Home") {
      e.preventDefault();
      next = 0;
    } else if (e.key === "End") {
      e.preventDefault();
      next = milestones.length - 1;
    } else {
      return;
    }

    select(milestones[next].id, { focus: true });
  });

  async function init() {
    try {
      const res = await fetch(`data/legacy-milestones.json?v=${ASSET_V}`, { cache: "no-store" });
      if (!res.ok) throw new Error("load_failed");
      const data = await res.json();
      milestones = data.milestones || [];
      if (!milestones.length) return;

      renderPicker();

      const startId = data.defaultId && milestones.some((m) => m.id === data.defaultId)
        ? data.defaultId
        : milestones[0].id;
      activeId = null;
      select(startId);
    } catch (err) {
      console.warn("legacy-milestones.json failed to load — static HTML fallback", err);
    }
  }

  init();
})();
