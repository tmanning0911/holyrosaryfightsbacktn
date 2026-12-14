(function () {
  const grid = document.getElementById("pressReleases");
  if (!grid) return;

  const esc = (s) =>
    String(s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  fetch("releases.json")
    .then((r) => {
      if (!r.ok) throw new Error("Could not load releases");
      return r.json();
    })
    .then((data) => {
      const releases = (data.releases || []).slice().sort((a, b) => (a.date < b.date ? 1 : -1));
      if (!releases.length) {
        grid.innerHTML = '<p class="empty">No releases listed yet.</p>';
        return;
      }

      grid.innerHTML = releases
        .map((item) => {
          const status =
            item.status === "issued"
              ? `<span class="status status-issued">${esc(item.issuedLabel || "Issued to media")}</span>`
              : item.status === "draft"
                ? '<span class="status status-draft">Draft</span>'
                : "";
          const pdf = item.pdf
            ? `<a class="card card-secondary" href="${esc(item.pdf)}"><strong>PDF</strong><span>Download for media</span></a>`
            : "";

          return `
        <div class="release-row">
          <a class="card" href="${esc(item.url)}">
            <span class="card-tag">${esc(item.tag || "Press release")} · ${esc(item.dateLabel || item.date || "")}</span>
            <strong>${esc(item.title)}</strong>
            <span>${esc(item.summary || "")}</span>
            ${status}
          </a>
          ${pdf}
        </div>`;
        })
        .join("");
    })
    .catch(() => {
      grid.innerHTML = '<p class="empty">Could not load releases.json.</p>';
    });
})();
