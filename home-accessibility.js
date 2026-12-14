/**
 * Petition audio (ElevenLabs via /api/tts).
 */
(function () {
  const btn = document.getElementById("missionListen");
  const labelEl = btn?.querySelector(".mission-listen-label");

  if (!btn) return;

  const GOAL_DEFAULT = 0;
  const PLAYBACK_RATE = 1;
  const PREFETCH_AHEAD = 1;
  const CHUNK_MAX = 420;
  const SILENT_MP3 =
    "data:audio/mpeg;base64,SUQzBAAAAAAAI1RTU0UAAAAPAAADTGF2ZjU4Ljc2LjEwMAAAAAAAAAAAAAAA//tQAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAWGluZwAAAA8AAAACAAABhgC7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7u7//////////////////////////////////////////////////////////////////8AAAAATGF2YzU4LjEzAAAAAAAAAAAAAAAAJAAAAAAAAAAAAYYoRwmHAAAAAAD/+1DEAAAHAAGf9AAAIgAANIAAAAQAAAaEAAAAAABAAAAAAAAAAAAAAAAAAAAAAA//tQxAAADwAABpAAAACAAADSAAAAEAAAGkAAAAIAAANIAAAARMQU1FMy45OS41AAAAAAAAAAAAAAA//tQxAoADwAABpAAAACAAADSAAAAEVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV";

  let audio = null;
  let objectUrl = null;
  let chunks = [];
  let chunkIndex = 0;
  let playing = false;
  let paused = false;
  let prefetchCache = new Map();
  let audioUnlocked = false;
  const IDLE_LABEL = "Hear the petition";

  function ensureAudio() {
    if (!audio) {
      audio = new Audio();
      audio.preload = "auto";
      audio.playbackRate = PLAYBACK_RATE;
    }
    return audio;
  }

  function unlockAudioPlayback() {
    if (audioUnlocked) return;
    const player = ensureAudio();
    const prevSrc = player.src;
    player.src = SILENT_MP3;
    const attempt = player.play();
    if (!attempt || typeof attempt.then !== "function") return;
    attempt
      .then(() => {
        player.pause();
        player.currentTime = 0;
        audioUnlocked = true;
      })
      .catch(() => {})
      .finally(() => {
        if (player.src === SILENT_MP3) {
          player.removeAttribute("src");
          player.load();
        } else if (prevSrc) {
          player.src = prevSrc;
        }
      });
  }

  function playbackBlocked(err) {
    const name = err?.name || "";
    const msg = String(err?.message || "");
    return name === "NotAllowedError" || /not allowed|user gesture|interact/i.test(msg);
  }

  function setLabel(text) {
    if (labelEl) labelEl.textContent = text;
  }

  function formatPlaybackError(err) {
    if (playbackBlocked(err)) return "Tap Listen again to start audio";
    if (String(err?.message || "").includes("Failed to fetch")) {
      return "Audio unavailable — try again";
    }
    return "Audio unavailable";
  }

  /** e.g. 24432 → "twenty-four thousand four hundred thirty-two" */
  function speakNum(n) {
    const num = Math.floor(Number(n));
    if (!Number.isFinite(num) || num < 0) return "";

    const ones = [
      "zero", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine",
      "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen",
      "seventeen", "eighteen", "nineteen",
    ];
    const tens = [
      "", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety",
    ];

    function chunk(x) {
      if (x < 20) return ones[x];
      if (x < 100) {
        const t = Math.floor(x / 10);
        const o = x % 10;
        return o ? `${tens[t]}-${ones[o]}` : tens[t];
      }
      const h = Math.floor(x / 100);
      const rest = x % 100;
      return rest ? `${ones[h]} hundred ${chunk(rest)}` : `${ones[h]} hundred`;
    }

    if (num < 1000) return chunk(num);
    if (num < 1_000_000) {
      const th = Math.floor(num / 1000);
      const rest = num % 1000;
      const head = `${chunk(th)} thousand`;
      return rest ? `${head} ${chunk(rest)}` : head;
    }
    const mil = Math.floor(num / 1_000_000);
    const rest = num % 1_000_000;
    const head = `${chunk(mil)} million`;
    return rest ? `${head} ${speakNum(rest)}` : head;
  }

  function petitionStatsFromDom() {
    const raw = document.getElementById("sigNumber")?.textContent?.replace(/[^\d]/g, "");
    if (!raw) return null;
    const total = Number(raw);
    if (!Number.isFinite(total) || total <= 0) return null;
    return { total, goal: GOAL_DEFAULT };
  }

  async function fetchPetitionStats() {
    const fromDom = petitionStatsFromDom();
    if (fromDom) return fromDom;
    try {
      const res = await fetch("/api/petition-count", { cache: "no-store" });
      if (res.ok) return await res.json();
    } catch (_) {}
    try {
      const res = await fetch("data/petition-count.json", { cache: "no-store" });
      if (res.ok) return await res.json();
    } catch (_) {}
    return null;
  }

  function buildNarration(stats) {
    const total = stats?.total ?? stats?.displayed;
    const goal = stats?.goal || GOAL_DEFAULT;

    let countLine = "The petition is open on Change.org.";
    if (total != null && !Number.isNaN(Number(total))) {
      const n = Number(total);
      countLine = `${speakNum(n)} people have signed the petition on Change.org.`;
    }

    return [
      "Norwalk Takes Action.",
      "This is a coalition of parents, former Norwalk Public Schools students, residents, and taxpayers.",
      "We are asking Mayor Barbara Smyth, the Common Council, and the Board of Estimate and Taxation to invest four million dollars in children's mental health.",
      "In October 2024, nearly four thousand students in grades seven through twelve took the Norwalk Youth Survey.",
      "Nearly one in five felt sad or hopeless for two weeks or more.",
      "More than one in five felt anxious almost always or always.",
      "Nearly one in ten considered suicide in the past year.",
      "About one in three said they often feel lonely.",
      "On December 9, 2026, Mayor Smyth announced the Mayor's Cabinet for Children, focused first on middle school mental health.",
      "The petition asks where the money is, where the parents are, and what the plan is.",
      "We want a Children's Mental Health and Wellness Fund of no less than four million dollars, and a recurring city commitment after that.",
      "We want parents, caregivers, and students to have a voting seat, and we want the meetings open to the public.",
      "We want a public town forum, a public accounting of existing funding, and a funding plan within ninety days.",
      countLine,
      "Norwalk Takes Action started the petition on December 11, 2026.",
      "You can sign it, call the mayor at 203-854-7707, print the flyer, or text it to a neighbor.",
      "This site does not collect donations. We are not the City, and we are not the school district.",
    ].join(" ");
  }

  function splitChunks(text) {
    const sentences = text.match(/[^.!?]+[.!?]+|\S+$/g) || [text];
    const out = [];
    let buf = "";
    for (const s of sentences) {
      const next = (buf + " " + s).trim();
      if (next.length > CHUNK_MAX && buf) {
        out.push(buf.trim());
        buf = s.trim();
      } else {
        buf = next;
      }
    }
    if (buf.trim()) out.push(buf.trim());
    return out.length ? out : [text.slice(0, CHUNK_MAX)];
  }

  function revokeUrl() {
    if (objectUrl) {
      URL.revokeObjectURL(objectUrl);
      objectUrl = null;
    }
  }

  function clearPrefetch() {
    prefetchCache.clear();
  }

  function showError(message) {
    setLabel(message);
    btn.classList.remove("is-loading", "is-playing");
    btn.setAttribute("aria-busy", "false");
    btn.setAttribute("aria-pressed", "false");
    window.setTimeout(resetUi, 4500);
  }

  function resetUi() {
    btn.classList.remove("is-playing", "is-loading");
    btn.setAttribute("aria-pressed", "false");
    btn.setAttribute("aria-busy", "false");
    setLabel(IDLE_LABEL);
  }

  function stopPlayback() {
    playing = false;
    paused = false;
    chunkIndex = 0;
    chunks = [];
    clearPrefetch();
    if (audio) {
      audio.pause();
      audio.onended = null;
      audio.removeAttribute("src");
      audio.load();
    }
    revokeUrl();
    resetUi();
  }

  async function fetchChunkAudio(text, attempt = 0) {
    try {
      const res = await fetch("/api/tts", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "audio/mpeg" },
        body: JSON.stringify({ text }),
      });
      if (!res.ok) {
        let detail = "";
        try {
          const err = await res.json();
          detail = err.detail || err.error || "";
        } catch (_) {}
        throw new Error(detail || "audio_unavailable");
      }
      const type = res.headers.get("Content-Type") || "";
      if (!type.includes("audio")) {
        throw new Error("audio_unavailable");
      }
      return res.blob();
    } catch (err) {
      if (attempt < 1) {
        await new Promise((resolve) => window.setTimeout(resolve, 600));
        return fetchChunkAudio(text, attempt + 1);
      }
      throw err;
    }
  }

  function prefetchChunk(index) {
    if (index < 0 || index >= chunks.length) return null;
    if (prefetchCache.has(index)) return prefetchCache.get(index);

    const promise = fetchChunkAudio(chunks[index]).catch((err) => {
      prefetchCache.delete(index);
      throw err;
    });
    prefetchCache.set(index, promise);
    return promise;
  }

  function prefetchAhead(fromIndex) {
    for (let i = fromIndex; i < Math.min(fromIndex + PREFETCH_AHEAD, chunks.length); i++) {
      prefetchChunk(i);
    }
  }

  async function playChunkBlob(blob) {
    revokeUrl();
    objectUrl = URL.createObjectURL(blob);
    const player = ensureAudio();
    player.src = objectUrl;

    return new Promise((resolve, reject) => {
      player.onended = () => resolve();
      player.onerror = () => reject(new Error("playback_failed"));
      player.play().catch(reject);
    });
  }

  async function playNextChunk() {
    if (!playing || chunkIndex >= chunks.length) {
      stopPlayback();
      return;
    }

    const current = chunkIndex;
    prefetchAhead(current + 1);

    try {
      const blob = await prefetchChunk(current);
      if (!playing || current !== chunkIndex) return;

      btn.classList.remove("is-loading");
      btn.classList.add("is-playing");
      btn.setAttribute("aria-pressed", "true");
      btn.setAttribute("aria-busy", "false");
      setLabel("Pause");

      await playChunkBlob(blob);
      if (!playing) return;

      prefetchCache.delete(current);
      chunkIndex += 1;
      await playNextChunk();
    } catch (err) {
      stopPlayback();
      showError(formatPlaybackError(err));
    }
  }

  async function startPlayback() {
    unlockAudioPlayback();

    if (playing && paused && audio) {
      paused = false;
      audio.playbackRate = PLAYBACK_RATE;
      await audio.play();
      btn.classList.add("is-playing");
      btn.setAttribute("aria-pressed", "true");
      setLabel("Pause");
      return;
    }

    if (playing && !paused) {
      audio.pause();
      paused = true;
      btn.classList.remove("is-playing", "is-loading");
      btn.setAttribute("aria-pressed", "false");
      setLabel("Resume");
      return;
    }

    stopPlayback();
    playing = true;
    chunkIndex = 0;
    btn.classList.add("is-loading");
    btn.setAttribute("aria-busy", "true");
    setLabel("Loading…");

    try {
      const stats = petitionStatsFromDom() || (await fetchPetitionStats());
      chunks = splitChunks(buildNarration(stats));
      clearPrefetch();
      prefetchAhead(0);
      await playNextChunk();
    } catch (err) {
      stopPlayback();
      showError(formatPlaybackError(err));
    }
  }

  btn.addEventListener("click", startPlayback);

  async function init() {
    try {
      const res = await fetch("/api/tts", { cache: "no-store" });
      if (!res.ok) throw new Error("tts_status_failed");
      const cfg = await res.json();
      if (!cfg.enabled) {
        btn.hidden = true;
        return;
      }
      btn.hidden = false;
      setLabel(IDLE_LABEL);
    } catch (_) {
      btn.hidden = true;
    }
  }

  init();
})();
