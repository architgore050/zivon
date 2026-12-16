/* Zivon Edition — the lesson voice dock.
   Same-origin guest session + /voice/ws (ws-contract v1). The typed fallback uses
   the same socket. No transcript or audio is persisted in browser storage. */
(() => {
  "use strict";

  const root = document.querySelector("[data-voice-root]");
  if (!root) return;

  const panel = root.querySelector("[data-voice-panel]");
  const launcher = root.querySelector("[data-voice-open]");
  const closeButton = root.querySelector("[data-voice-close]");
  const statusEl = root.querySelector("[data-voice-status]");
  const transcript = root.querySelector("[data-voice-transcript]");
  const empty = root.querySelector("[data-voice-empty]");
  const hold = root.querySelector("[data-voice-hold]");
  const holdLabel = root.querySelector("[data-voice-hold-label]");
  const typedDetails = root.querySelector(".voice-typed");
  const typedInput = root.querySelector("[data-voice-input]");
  const typedSend = root.querySelector("[data-voice-send]");
  const typedStatus = root.querySelector("[data-voice-typed-status]");
  const dialog = root.querySelector("[data-voice-consent]");
  const consentCheck = root.querySelector("[data-voice-consent-check]");
  const consentStatus = root.querySelector("[data-voice-consent-status]");
  const consentContinue = root.querySelector("[data-voice-consent-continue]");
  const consentDecline = root.querySelector("[data-voice-consent-decline]");
  const lessonRoot = document.querySelector("[data-lesson-root]");
  if (!panel || !launcher || !statusEl || !transcript) return;

  const strings = (() => {
    try {
      return JSON.parse(root.dataset.voiceStrings || "{}");
    } catch (_) {
      return {};
    }
  })();

  const locale = root.dataset.lessonLocale || document.documentElement.lang || "en";
  const DEVICE_KEY = "zivon.deviceId";
  const CONSENT_KEY = "zivon.voiceConsent";
  const CONSENT_VERSION = "v1";
  const TTS_SAMPLE_RATE = 48000;

  const state = {
    opened: false,
    started: false,
    ws: null,
    session: null,
    ready: false,
    connecting: false,
    voiceAllowed: false,
    voiceReason: "",
    agentState: "idle",
    consent: readConsent(),
    micDenied: false,
    pressing: false,
    capturing: false,
    pendingBarge: false,
    capture: null,
    lastTurnId: null,
    reconnectAttempts: 0,
    noReconnect: false,
    pageUnloading: false,
    keepalive: 0,
    lastPong: 0,
    replyLocale: "",
    snapshotTimer: 0,
    typedBusy: false,
    assistantMessages: new Map(),
    partialMessages: new Map(),
    playback: {
      ctx: null,
      gain: null,
      active: [],
      nextStart: 0,
      segments: new Map(),
    },
    captureResampler: null,
  };

  /* ---------------------------------------------------------------------
     storage + small helpers
     --------------------------------------------------------------------- */

  function safeGet(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (_) {
      return null;
    }
  }

  function safeSet(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch (_) {
      /* local persistence is optional */
    }
  }

  function readConsent() {
    const value = safeGet(CONSENT_KEY);
    return value === "granted" || value === "declined" ? value : null;
  }

  function storeConsent(value) {
    state.consent = value;
    safeSet(CONSENT_KEY, value);
  }

  function uuid() {
    if (window.crypto && typeof window.crypto.randomUUID === "function") {
      return window.crypto.randomUUID();
    }
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      const bytes = new Uint8Array(16);
      window.crypto.getRandomValues(bytes);
      bytes[6] = (bytes[6] & 0x0f) | 0x40;
      bytes[8] = (bytes[8] & 0x3f) | 0x80;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"));
      return `${hex.slice(0, 4).join("")}-${hex.slice(4, 6).join("")}-${hex
        .slice(6, 8)
        .join("")}-${hex.slice(8, 10).join("")}-${hex.slice(10).join("")}`;
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
      const r = (Math.random() * 16) | 0;
      const v = char === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function deviceId() {
    let value = safeGet(DEVICE_KEY);
    if (!value) {
      value = uuid();
      safeSet(DEVICE_KEY, value);
    }
    return value;
  }

  async function jsonRequest(url, options = {}) {
    const response = await fetch(url, {
      credentials: "same-origin",
      ...options,
      headers: {
        Accept: "application/json",
        ...(options.body ? { "Content-Type": "application/json" } : {}),
        ...(options.headers || {}),
      },
    });
    let body = null;
    try {
      body = await response.json();
    } catch (_) {
      body = null;
    }
    if (!response.ok) {
      const error = new Error((body && body.message) || "Request failed");
      error.code = body && body.code;
      error.status = response.status;
      error.retryable = body && body.retryable;
      throw error;
    }
    return body;
  }

  function setStatus(key, kind = "live") {
    const text = strings[key] || key || "";
    statusEl.textContent = text;
    statusEl.classList.toggle("is-error", kind === "error");
    statusEl.classList.toggle("is-live", kind === "live");
  }

  function statusForIdle() {
    if (state.voiceReason === "declined") return "voice_declined";
    if (state.voiceReason === "typed_only") return "voice_typed_only";
    if (!state.voiceAllowed) return "voice_voice_off";
    return "voice_idle";
  }

  function updateControls() {
    const online = navigator.onLine;
    const canHold =
      state.ready &&
      state.voiceAllowed &&
      !state.micDenied &&
      online &&
      Boolean(state.ws && state.ws.readyState === WebSocket.OPEN);
    if (hold) hold.disabled = !canHold;
    if (holdLabel) {
      holdLabel.textContent = state.pressing
        ? strings.voice_release || "Release to send"
        : strings.voice_hold || "Hold to speak";
    }
    if (typedSend) {
      const canSend =
        state.ready &&
        state.agentState === "idle" &&
        online &&
        Boolean(state.ws && state.ws.readyState === WebSocket.OPEN);
      typedSend.disabled = !canSend;
    }
    if (typedInput) typedInput.disabled = !online;
    if (launcher) launcher.setAttribute("aria-expanded", String(state.opened));
  }

  function focusTyped() {
    if (typedDetails) typedDetails.open = true;
    if (typedInput) {
      window.setTimeout(() => typedInput.focus(), 30);
    }
  }

  function showTypedStatus(text, kind = "") {
    if (!typedStatus) return;
    typedStatus.textContent = text || "";
    typedStatus.classList.toggle("is-ok", kind === "ok");
    typedStatus.classList.toggle("is-error", kind === "error");
  }

  /* ---------------------------------------------------------------------
     transcript
     --------------------------------------------------------------------- */

  function removeEmptyState() {
    if (empty && empty.isConnected) empty.remove();
  }

  function makeMessage(role, text, lang = "") {
    removeEmptyState();
    const node = document.createElement("div");
    node.className = `voice-msg voice-msg-${role}`;
    const roleEl = document.createElement("span");
    roleEl.className = "voice-msg-role";
    roleEl.textContent = role === "user" ? strings.voice_user || "You" : strings.voice_tutor || "Zivon";
    const textEl = document.createElement("span");
    textEl.className = "voice-msg-text";
    textEl.textContent = text || "";
    if (lang) textEl.lang = lang;
    node.append(roleEl, textEl);
    transcript.append(node);
    transcript.scrollTop = transcript.scrollHeight;
    return { node, textEl };
  }

  function appendText(target, text) {
    if (!text) return;
    const current = target.textEl.textContent || "";
    target.textEl.textContent = current ? `${current} ${text}` : text;
    transcript.scrollTop = transcript.scrollHeight;
  }

  function upsertUserFromSpeech(turnId, text, partial) {
    if (!turnId) return;
    const existing = state.partialMessages.get(turnId);
    if (existing) {
      existing.textEl.textContent = text;
      if (!partial) {
        existing.node.classList.remove("is-partial");
        state.partialMessages.delete(turnId);
      }
      transcript.scrollTop = transcript.scrollHeight;
      return;
    }
    const message = makeMessage("user", text, locale);
    if (partial) {
      message.node.classList.add("is-partial");
      state.partialMessages.set(turnId, message);
    }
  }

  function getTurnMessage(turnId) {
    const key = String(turnId || "current");
    let reply = state.assistantMessages.get(key);
    if (!reply) {
      reply = makeMessage("assistant", "", state.replyLocale || "");
      state.assistantMessages.set(key, reply);
    }
    return reply;
  }

  /* ---------------------------------------------------------------------
     playback: server PCM16 frames at 48 kHz over the WebSocket
     --------------------------------------------------------------------- */

  function ensurePlaybackContext() {
    if (!state.playback.ctx) {
      const Ctor = window.AudioContext || window.webkitAudioContext;
      if (!Ctor) return null;
      try {
        state.playback.ctx = new Ctor();
        state.playback.gain = state.playback.ctx.createGain();
        state.playback.gain.gain.value = 1;
        state.playback.gain.connect(state.playback.ctx.destination);
      } catch (_) {
        state.playback.ctx = null;
        return null;
      }
    }
    if (state.playback.ctx.state === "suspended") {
      state.playback.ctx.resume().catch(() => {});
    }
    return state.playback.ctx;
  }

  function stopPlayback() {
    const playback = state.playback;
    playback.segments.clear();
    if (!playback.ctx) return;
    const now = playback.ctx.currentTime;
    if (playback.gain) {
      playback.gain.gain.cancelScheduledValues(now);
      playback.gain.gain.setValueAtTime(playback.gain.gain.value, now);
      playback.gain.gain.linearRampToValueAtTime(0, now + 0.05);
    }
    const sources = playback.active;
    playback.active = [];
    sources.forEach((entry) => {
      try {
        entry.source.stop(now + 0.06);
      } catch (_) {
        /* already stopped */
      }
    });
    playback.nextStart = 0;
    window.setTimeout(() => {
      if (playback.gain && playback.ctx) {
        const at = playback.ctx.currentTime;
        playback.gain.gain.cancelScheduledValues(at);
        playback.gain.gain.setValueAtTime(1, at);
      }
    }, 130);
  }

  function schedulePcm(samples) {
    if (!samples.length) return;
    const ctx = ensurePlaybackContext();
    if (!ctx) return;
    const buffer = ctx.createBuffer(1, samples.length, TTS_SAMPLE_RATE);
    buffer.copyToChannel(samples, 0);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(state.playback.gain);
    const now = ctx.currentTime;
    if (state.playback.nextStart < now + 0.04) {
      state.playback.nextStart = now + 0.04;
    }
    if (state.playback.gain) {
      state.playback.gain.gain.cancelScheduledValues(now);
      state.playback.gain.gain.setValueAtTime(1, now);
    }
    source.start(state.playback.nextStart);
    state.playback.nextStart += buffer.duration;
    const entry = { source };
    state.playback.active.push(entry);
    source.onended = () => {
      state.playback.active = state.playback.active.filter((item) => item !== entry);
    };
  }

  function parseDownlinkFrame(frame) {
    if (!(frame instanceof ArrayBuffer) || frame.byteLength < 8) return null;
    const view = new DataView(frame);
    if (view.getUint8(0) !== 0xa5 || view.getUint8(1) !== 1) return null;
    if (view.getUint8(7) !== 0) return null;
    const segmentId = view.getUint16(2, false);
    const final = (view.getUint8(6) & 1) === 1;
    const payloadBytes = frame.byteLength - 8;
    if (payloadBytes % 2 !== 0) return null;
    const samples = new Float32Array(payloadBytes / 2);
    for (let i = 0; i < samples.length; i += 1) {
      samples[i] = view.getInt16(8 + i * 2, true) / 32768;
    }
    return { segmentId, final, samples };
  }

  function acceptDownlink(frame) {
    const parsed = parseDownlinkFrame(frame);
    if (!parsed) return;
    const playback = state.playback;
    let segment = playback.segments.get(parsed.segmentId);
    if (!segment) {
      segment = { chunks: [], length: 0 };
      playback.segments.set(parsed.segmentId, segment);
    }
    if (parsed.samples.length) {
      segment.chunks.push(parsed.samples);
      segment.length += parsed.samples.length;
    }
    if (!parsed.final) return;
    playback.segments.delete(parsed.segmentId);
    if (!segment.length) return;
    const all = new Float32Array(segment.length);
    let offset = 0;
    segment.chunks.forEach((chunk) => {
      all.set(chunk, offset);
      offset += chunk.length;
    });
    schedulePcm(all);
  }

  /* ---------------------------------------------------------------------
     microphone capture (PCM16 mono 16 kHz, 100 ms frames)
     --------------------------------------------------------------------- */

  function makeResampler(inputRate) {
    const ratio = inputRate / 16000;
    let buffer = [];
    let position = 0;
    return (samples) => {
      for (let i = 0; i < samples.length; i += 1) buffer.push(samples[i]);
      const output = [];
      while (Math.floor(position) + 1 < buffer.length) {
        const i0 = Math.floor(position);
        const frac = position - i0;
        output.push(buffer[i0] * (1 - frac) + buffer[i0 + 1] * frac);
        position += ratio;
      }
      const consumed = Math.floor(position);
      if (consumed > 0) {
        buffer = buffer.slice(consumed);
        position -= consumed;
      }
      return output;
    };
  }

  function sendAudioFrame(samples, final) {
    const ws = state.ws;
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const count = samples.length;
    if (!count) return;
    const payload = new ArrayBuffer(8 + count * 2);
    const view = new DataView(payload);
    view.setUint8(0, 0xa5);
    view.setUint8(1, 1);
    view.setUint16(2, 1, false);
    view.setUint16(4, state.capture ? state.capture.seq : 0, false);
    view.setUint8(6, final ? 1 : 0);
    view.setUint8(7, 0);
    for (let i = 0; i < count; i += 1) {
      const clamped = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(8 + i * 2, Math.round(clamped * 32767), true);
    }
    if (state.capture) state.capture.seq = (state.capture.seq + 1) & 0xffff;
    ws.send(payload);
  }

  function sendCaptureChunk() {
    if (!state.capture || !state.capturing) return;
    while (state.capture.pcm.length >= 1600) {
      const samples = state.capture.pcm.splice(0, 1600);
      sendAudioFrame(samples, false);
    }
  }

  function stopCapture({ sendEnd = true } = {}) {
    const capture = state.capture;
    if (!capture) {
      state.capturing = false;
      return;
    }
    state.capture = null;
    state.capturing = false;
    try {
      if (capture.processor) capture.processor.disconnect();
      if (capture.source) capture.source.disconnect();
      if (capture.gain) capture.gain.disconnect();
    } catch (_) {
      /* nodes may already be torn down */
    }
    if (capture.stream) {
      capture.stream.getTracks().forEach((track) => track.stop());
    }
    if (capture.context) capture.context.close().catch(() => {});
    if (sendEnd && state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ type: "audio.end" }));
    }
    if (sendEnd) {
      setStatus("voice_thinking", "live");
    }
    updateControls();
  }

  function sendBufferedRemainder() {
    if (!state.capture) return;
    const remainder = state.capture.pcm.splice(0, state.capture.pcm.length);
    if (!remainder.length) return;
    const min = 32;
    while (remainder.length < min) remainder.push(0);
    sendAudioFrame(remainder, true);
  }

  function beginCapture() {
    if (!state.pressing || state.capturing || state.voiceReason === "declined" || !state.voiceAllowed) {
      return;
    }
    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      state.micDenied = true;
      setStatus("voice_no_mic", "error");
      focusTyped();
      updateControls();
      return;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) {
      state.micDenied = true;
      setStatus("voice_no_mic", "error");
      focusTyped();
      updateControls();
      return;
    }
    navigator.mediaDevices
      .getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true,
          channelCount: 1,
        },
      })
      .then((stream) => {
        if (!state.pressing) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        const ws = state.ws;
        if (!ws || ws.readyState !== WebSocket.OPEN) {
          stream.getTracks().forEach((track) => track.stop());
          return;
        }
        let context;
        try {
          context = new Ctor({ sampleRate: 16000 });
        } catch (_) {
          context = new Ctor();
        }
        const source = context.createMediaStreamSource(stream);
        const processor = context.createScriptProcessor(2048, 1, 1);
        const gain = context.createGain();
        gain.gain.value = 0;
        const resampler = makeResampler(context.sampleRate);
        const capture = {
          stream,
          context,
          source,
          processor,
          gain,
          seq: 0,
          pcm: [],
          resampler,
        };
        state.capture = capture;
        state.capturing = true;
        state.captureResampler = resampler;
        state.agentState = "listening";
        state.pendingBarge = false;
        context.resume().catch(() => {});

        processor.onaudioprocess = (event) => {
          if (!state.capturing || state.capture !== capture) return;
          const input = event.inputBuffer.getChannelData(0);
          const output = resampler(input);
          if (output.length) {
            for (let i = 0; i < output.length; i += 1) capture.pcm.push(output[i]);
            sendCaptureChunk();
          }
        };
        source.connect(processor);
        processor.connect(gain);
        gain.connect(context.destination);
        ws.send(JSON.stringify({ type: "audio.start" }));
        setStatus("voice_listening", "live");
        updateControls();
      })
      .catch(() => {
        state.micDenied = true;
        state.pressing = false;
        state.pendingBarge = false;
        state.capturing = false;
        setStatus("voice_permission", "error");
        focusTyped();
        updateControls();
      });
  }

  /* ---------------------------------------------------------------------
     context snapshot for page anchoring
     --------------------------------------------------------------------- */

  function textOf(el) {
    if (!el) return "";
    return (el.innerText || el.textContent || "").replace(/\s+/g, " ").trim();
  }

  function blockTitle(block) {
    if (!block) return "";
    const heading = block.querySelector(
      ".check-question, .sim-title, .reveal-title, .worked-problem, .block-eyebrow"
    );
    let title = textOf(heading);
    if (!title) title = textOf(block).slice(0, 90);
    return title.slice(0, 140);
  }

  function visibleBlocks() {
    if (!lessonRoot) return [];
    const viewport = window.innerHeight || 800;
    return Array.from(lessonRoot.querySelectorAll("[data-block-id]"))
      .map((node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter(({ rect }) => rect.bottom > 0 && rect.top < viewport)
      .slice(0, 8)
      .map(({ node }) => ({
        id: node.dataset.blockId || "",
        type: node.dataset.blockType || "",
        title: blockTitle(node),
      }))
      .filter((item) => item.id);
  }

  function focusBlock() {
    if (!lessonRoot) return null;
    const viewport = window.innerHeight || 800;
    const blocks = Array.from(lessonRoot.querySelectorAll("[data-block-id]"));
    if (!blocks.length) return null;
    const target = window.scrollY + viewport * 0.35;
    let chosen = blocks[0];
    for (const block of blocks) {
      const rect = block.getBoundingClientRect();
      const top = rect.top + window.scrollY;
      if (top <= target) chosen = block;
      else break;
    }
    return chosen;
  }

  function byteLength(value) {
    if (window.TextEncoder) return new TextEncoder().encode(value).length;
    return value.length;
  }

  function buildSnapshot() {
    if (!lessonRoot) return null;
    const block = focusBlock();
    if (!block) return null;
    const blocks = blocksForSnapshot();
    const title = lessonRoot.dataset.lessonTitle || document.title || "";
    const snapshot = {
      topic_id: lessonRoot.dataset.chapterId || "",
      chapter: title,
      topic_title: title,
      class: lessonRoot.dataset.classLevel || "",
      block_id: block.dataset.blockId || "",
      block_type: block.dataset.blockType || "",
      block_title: blockTitle(block),
      block_text: textOf(block).slice(0, 600),
      visible_blocks: blocks,
      scroll_pct: Math.min(
        100,
        Math.max(
          0,
          Math.round(
            (window.scrollY /
              Math.max(1, document.documentElement.scrollHeight - window.innerHeight)) *
              100
          )
        )
      ),
      lang_pref: locale,
      ts: Date.now() / 1000,
    };
    const sim = block.querySelector(".block-sim");
    if (sim || block.dataset.blockType === "simulation") {
      snapshot.sim_id = block.dataset.blockId || "";
      const vars = {};
      block.querySelectorAll("[data-sim-control]").forEach((input) => {
        if (input.dataset.simControl) vars[input.dataset.simControl] = input.value;
      });
      snapshot.sim_vars = vars;
    }
    while (snapshot.block_text.length > 80 && byteLength(JSON.stringify(snapshot)) > 3900) {
      snapshot.block_text = snapshot.block_text.slice(0, Math.floor(snapshot.block_text.length / 2));
    }
    while (snapshot.visible_blocks.length > 2 && byteLength(JSON.stringify(snapshot)) > 3900) {
      snapshot.visible_blocks = snapshot.visible_blocks.slice(0, -1);
    }
    return snapshot;
  }

  function blocksForSnapshot() {
    if (!lessonRoot) return [];
    const viewport = window.innerHeight || 800;
    return Array.from(lessonRoot.querySelectorAll("[data-block-id]"))
      .map((node) => ({ node, rect: node.getBoundingClientRect() }))
      .filter(({ rect }) => rect.bottom > 0 && rect.top < viewport)
      .slice(0, 6)
      .map(({ node }) => ({
        id: node.dataset.blockId || "",
        type: node.dataset.blockType || "",
        title: blockTitle(node),
      }))
      .filter((item) => item.id);
  }

  function sendSnapshot() {
    if (!state.opened || !state.ready || !state.ws || state.ws.readyState !== WebSocket.OPEN) return;
    const snapshot = buildSnapshot();
    if (!snapshot) return;
    const message = { type: "context.snapshot", ...snapshot };
    if (byteLength(JSON.stringify(message)) > 4096) return;
    state.ws.send(JSON.stringify(message));
  }

  function scheduleSnapshot(delay = 450) {
    if (!state.opened) return;
    window.clearTimeout(state.snapshotTimer);
    state.snapshotTimer = window.setTimeout(sendSnapshot, delay);
  }

  /* ---------------------------------------------------------------------
     WebSocket + session lifecycle
     --------------------------------------------------------------------- */

  function socketUrl() {
    const scheme = window.location.protocol === "https:" ? "wss" : "ws";
    return `${scheme}://${window.location.host}/voice/ws`;
  }

  function stopKeepalive() {
    if (state.keepalive) {
      window.clearInterval(state.keepalive);
      state.keepalive = 0;
    }
  }

  function startKeepalive() {
    stopKeepalive();
    state.lastPong = Date.now();
    state.keepalive = window.setInterval(() => {
      const ws = state.ws;
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      if (Date.now() - state.lastPong > 60000) {
        ws.close();
        return;
      }
      ws.send(JSON.stringify({ type: "ping", t: Date.now() }));
    }, 15000);
  }

  function applySessionReady(message) {
    state.ready = true;
    state.connecting = false;
    state.agentState = "idle";
    state.lastPong = Date.now();
    if (message.credit_state === "text_only") {
      state.voiceAllowed = false;
      state.voiceReason = "typed_only";
    } else if (state.voiceReason !== "declined" && !state.voiceAllowed) {
      state.voiceReason = state.voiceReason || "off";
    }
    if (!state.voiceAllowed && state.voiceReason === "declined") {
      setStatus("voice_declined", "live");
      focusTyped();
    } else {
      setStatus(statusForIdle(), "live");
    }
    updateControls();
    startKeepalive();
    sendSnapshot();
    if (typedDetails && !state.voiceAllowed) typedDetails.open = true;
  }

  function closeSocket({ intentional = false } = {}) {
    state.closingIntentional = intentional;
    if (state.ws) {
      const ws = state.ws;
      state.ws = null;
      try {
        ws.close();
      } catch (_) {
        /* already closed */
      }
    }
    stopKeepalive();
    stopCapture({ sendEnd: false });
    stopPlayback();
    state.ready = false;
    state.connecting = false;
    state.agentState = "idle";
    updateControls();
  }

  function openSocket(session, { resume = false, allowVoice = false } = {}) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      try {
        state.ws.close();
      } catch (_) {
        /* noop */
      }
    }
    let ws;
    try {
      ws = new WebSocket(socketUrl());
    } catch (_) {
      state.connecting = false;
      state.voiceAllowed = false;
      setStatus("voice_error", "error");
      updateControls();
      return;
    }
    ws.binaryType = "arraybuffer";
    state.ws = ws;
    state.connecting = true;
    state.ready = false;
    state.voiceAllowed = allowVoice;
    state.closingIntentional = false;
    updateControls();

    ws.addEventListener("open", () => {
      if (state.ws !== ws) return;
      const start = {
        type: "session.start",
        v: 1,
        session_token: session.session_token,
        device: { id: deviceId() },
        locale,
        capabilities: { ptt: true, opus: false },
        resume: Boolean(resume),
      };
      if (resume && state.lastTurnId) start.last_turn_id = state.lastTurnId;
      ws.send(JSON.stringify(start));
    });

    ws.addEventListener("message", (event) => {
      if (state.ws !== ws) return;
      state.lastPong = Date.now();
      if (typeof event.data === "string") {
        let message;
        try {
          message = JSON.parse(event.data);
        } catch (_) {
          return;
        }
        handleMessage(message, ws);
      } else if (event.data instanceof ArrayBuffer) {
        acceptDownlink(event.data);
      }
    });

    ws.addEventListener("error", () => {
      if (state.ws !== ws) return;
      // The close handler owns the state transition and reconnect policy.
    });

    ws.addEventListener("close", (event) => {
      if (state.ws !== ws) return;
      state.ws = null;
      stopKeepalive();
      stopCapture({ sendEnd: false });
      stopPlayback();
      state.ready = false;
      state.connecting = false;
      state.agentState = "idle";
      updateControls();
      const noRetryCodes = new Set([1008, 4401, 4409]);
      if (
        state.pageUnloading ||
        state.closingIntentional ||
        state.noReconnect ||
        noRetryCodes.has(event.code) ||
        !state.session
      ) {
        setStatus("voice_error", "error");
        return;
      }
      if (!navigator.onLine) {
        setStatus("voice_offline", "error");
        return;
      }
      state.reconnectAttempts += 1;
      if (state.reconnectAttempts > 3) {
        setStatus("voice_connection_lost", "error");
        return;
      }
      state.connecting = true;
      setStatus("voice_connecting", "live");
      updateControls();
      const delay = 900 * state.reconnectAttempts;
      window.setTimeout(() => {
        if (state.ws || !navigator.onLine || state.pageUnloading) return;
        openSocket(state.session, {
          resume: true,
          allowVoice: state.voiceAllowed,
        });
      }, delay);
    });
  }

  function handleMessage(message, ws) {
    if (!message || typeof message.type !== "string") return;
    switch (message.type) {
      case "session.ready": {
        state.reconnectAttempts = 0;
        applySessionReady(message);
        break;
      }
      case "agent.state": {
        const next = message.state || "idle";
        state.agentState = next;
        if (next === "listening") {
          if (state.pendingBarge && state.pressing) {
            state.pendingBarge = false;
            beginCapture();
          } else {
            setStatus("voice_listening", "live");
          }
        } else if (next === "thinking") {
          setStatus("voice_thinking", "live");
        } else if (next === "speaking") {
          setStatus("voice_speaking", "live");
        } else if (next === "speaking_text") {
          setStatus("voice_speaking_text", "live");
        } else if (next === "idle") {
          state.pendingBarge = false;
          setStatus(statusForIdle(), "live");
        } else if (next === "error") {
          setStatus("voice_error", "error");
        } else if (next === "reconnecting") {
          setStatus("voice_connecting", "live");
        } else if (next === "offline") {
          setStatus("voice_offline", "error");
        }
        updateControls();
        break;
      }
      case "stt.partial": {
        upsertUserFromSpeech(message.turn_id, message.text || "", true);
        break;
      }
      case "stt.final": {
        upsertUserFromSpeech(message.turn_id, message.text || "", false);
        state.lastTurnId = message.turn_id || state.lastTurnId;
        break;
      }
      case "language.detected": {
        state.replyLocale = message.locale || "";
        state.assistantMessages.forEach((reply) => {
          if (state.replyLocale) reply.textEl.lang = state.replyLocale;
        });
        break;
      }
      case "tts.text": {
        if (message.turn_id) state.lastTurnId = message.turn_id;
        const reply = getTurnMessage(message.turn_id);
        if (state.replyLocale) reply.textEl.lang = state.replyLocale;
        appendText(reply, message.text || "");
        break;
      }
      case "tts.audio": {
        break;
      }
      case "highlight": {
        lessonRoot
          ?.querySelectorAll(".is-highlighted")
          .forEach((node) => node.classList.remove("is-highlighted"));
        (message.block_ids || []).forEach((id) => {
          const block = lessonRoot?.querySelector(`[data-block-id="${CSS.escape(String(id))}"]`);
          if (block) block.classList.add("is-highlighted");
        });
        break;
      }
      case "turn.end": {
        if (message.turn_id) state.lastTurnId = message.turn_id;
        state.agentState = "idle";
        state.pendingBarge = false;
        setStatus(statusForIdle(), "live");
        updateControls();
        break;
      }
      case "ping": {
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: "pong", t: message.t }));
        }
        break;
      }
      case "pong": {
        state.lastPong = Date.now();
        break;
      }
      case "error": {
        const code = String(message.code || "");
        if (code === "auth.invalid" || code === "version.mismatch") {
          state.noReconnect = true;
        }
        if (code.startsWith("credit.")) {
          state.voiceAllowed = false;
          state.voiceReason = "typed_only";
          setStatus("voice_typed_only", "live");
          if (typedDetails) typedDetails.open = true;
        } else if (code === "stt.unavailable") {
          state.capturing = false;
          setStatus("voice_stt_unavailable", "error");
          if (typedDetails) typedDetails.open = true;
        } else {
          setStatus("voice_error", "error");
        }
        updateControls();
        break;
      }
      default:
        break;
    }
  }

  async function postConsent(action, guardianFlag) {
    return jsonRequest("/v1/consent", {
      method: "PUT",
      body: JSON.stringify({
        device_pseudo_id: deviceId(),
        consent_version: CONSENT_VERSION,
        guardian_flag: Boolean(guardianFlag),
        action,
        source: "overlay",
      }),
    });
  }

  async function bootstrapSession() {
    const classLevel = lessonRoot?.dataset.classLevel || "";
    const courseId = lessonRoot?.dataset.courseId || "";
    const payload = {
      device_pseudo_id: deviceId(),
      lang: locale,
      mode: "guide",
      page: {
        course_id: courseId || undefined,
        class: classLevel ? Number(classLevel) : undefined,
      },
    };
    return jsonRequest("/v1/session", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  }

  async function connectFlow(allowVoice, { justConsented = false } = {}) {
    if (state.connecting) return;
    state.connecting = true;
    state.noReconnect = false;
    state.voiceAllowed = false;
    state.voiceReason = "";
    setStatus("voice_connecting", "live");
    updateControls();
    let session;
    try {
      session = await bootstrapSession();
    } catch (_) {
      state.connecting = false;
      state.voiceAllowed = false;
      state.ready = false;
      setStatus("voice_error", "error");
      updateControls();
      return;
    }
    state.session = session;
    const flags = session.flags_detail || {};
    if (allowVoice && session.consent_required && !justConsented) {
      state.connecting = false;
      showConsent({ updated: true });
      updateControls();
      return;
    }
    if (allowVoice && session.consent_required && justConsented) {
      allowVoice = false;
      state.voiceReason = "off";
    }
    if (!allowVoice) {
      state.voiceReason = state.consent === "declined" ? "declined" : "off";
    } else if (!flags.voice_enabled) {
      allowVoice = false;
      state.voiceReason = flags.typed_only ? "typed_only" : "off";
    } else {
      state.voiceReason = "";
    }
    state.voiceAllowed = Boolean(allowVoice && flags.voice_enabled);
    state.connecting = false;
    if (!state.voiceAllowed && state.voiceReason === "declined") {
      focusTyped();
    }
    openSocket(session, { allowVoice: state.voiceAllowed, resume: false });
  }

  function showConsent({ updated = false } = {}) {
    if (!dialog) {
      state.consent = state.consent || "declined";
      connectFlow(false);
      return;
    }
    if (consentCheck) consentCheck.checked = false;
    if (consentStatus) {
      consentStatus.textContent = updated
        ? strings.voice_consent_updated || "The voice notice was updated. Please confirm again."
        : "";
      consentStatus.classList.remove("is-error", "is-ok");
    }
    if (consentContinue) consentContinue.disabled = false;
    if (consentDecline) consentDecline.disabled = false;
    setStatus("voice_waiting_consent", "live");
    if (!dialog.open) dialog.showModal();
  }

  async function acceptConsent() {
    if (!consentCheck || !consentCheck.checked) {
      if (consentStatus) {
        consentStatus.textContent = strings.voice_consent_confirm || "Please confirm.";
        consentStatus.classList.add("is-error");
      }
      return;
    }
    if (consentStatus) {
      consentStatus.textContent = "";
      consentStatus.classList.remove("is-error");
    }
    if (consentContinue) consentContinue.disabled = true;
    try {
      await postConsent("granted", true);
      storeConsent("granted");
      if (dialog.open) dialog.close();
      connectFlow(true, { justConsented: true });
    } catch (_) {
      if (consentStatus) {
        consentStatus.textContent = strings.voice_consent_error || "Consent could not be saved.";
        consentStatus.classList.add("is-error");
      }
      if (consentContinue) consentContinue.disabled = false;
    }
  }

  function declineConsent() {
    storeConsent("declined");
    if (dialog && dialog.open) dialog.close();
    if (consentStatus) consentStatus.textContent = "";
    postConsent("declined", false).catch(() => {});
    focusTyped();
    connectFlow(false);
  }

  function prepareVoice() {
    if (!navigator.onLine) {
      setStatus("voice_offline", "error");
      updateControls();
      return;
    }
    if (state.consent === null) {
      showConsent({ updated: false });
      return;
    }
    if (state.consent === "declined") {
      state.voiceReason = "declined";
      setStatus("voice_declined", "live");
      focusTyped();
      connectFlow(false);
      return;
    }
    connectFlow(true);
  }

  function openPanel() {
    state.opened = true;
    panel.hidden = false;
    if (launcher) launcher.setAttribute("aria-expanded", "true");
    panel.focus();
    ensurePlaybackContext();
    if (!state.started) {
      state.started = true;
      prepareVoice();
    } else if (!state.ws && !state.connecting && navigator.onLine) {
      prepareVoice();
    } else if (!state.ws && !state.connecting && !navigator.onLine) {
      setStatus("voice_offline", "error");
    }
    updateControls();
    if (state.ready) sendSnapshot();
  }

  function closePanel() {
    if (!state.opened) return;
    stopCapture({ sendEnd: false });
    if (state.agentState !== "idle" && state.ws && state.ws.readyState === WebSocket.OPEN) {
      state.ws.send(JSON.stringify({ type: "interrupt" }));
    }
    stopPlayback();
    state.opened = false;
    panel.hidden = true;
    if (launcher) {
      launcher.setAttribute("aria-expanded", "false");
      launcher.focus();
    }
    state.pressing = false;
    state.pendingBarge = false;
    updateControls();
  }

  /* ---------------------------------------------------------------------
     microphone hold-to-talk
     --------------------------------------------------------------------- */

  function beginPress() {
    if (hold && hold.disabled) return;
    if (!navigator.onLine) {
      setStatus("voice_offline", "error");
      return;
    }
    ensurePlaybackContext();
    state.pressing = true;
    if (holdLabel) holdLabel.textContent = strings.voice_release || "Release to send";
    if (state.voiceReason === "declined" || !state.voiceAllowed) {
      focusTyped();
      updateControls();
      return;
    }
    if (state.agentState === "thinking" || state.agentState === "speaking" || state.agentState === "speaking_text") {
      if (state.ws && state.ws.readyState === WebSocket.OPEN) {
        state.ws.send(JSON.stringify({ type: "interrupt" }));
      }
      stopPlayback();
      state.pendingBarge = true;
      updateControls();
      return;
    }
    beginCapture();
    updateControls();
  }

  function endPress() {
    if (!state.pressing && !state.capturing && !state.pendingBarge) return;
    state.pressing = false;
    state.pendingBarge = false;
    if (holdLabel) holdLabel.textContent = strings.voice_hold || "Hold to speak";
    if (state.capturing) {
      sendBufferedRemainder();
      stopCapture({ sendEnd: true });
    }
    updateControls();
  }

  /* ---------------------------------------------------------------------
     typed fallback
     --------------------------------------------------------------------- */

  function sendTyped() {
    if (!typedInput) return;
    const text = typedInput.value.trim();
    if (!text) {
      focusTyped();
      return;
    }
    if (text.length > 1000) {
      showTypedStatus(strings.voice_send_error || "That message could not be sent.", "error");
      return;
    }
    const ws = state.ws;
    if (!state.ready || !ws || ws.readyState !== WebSocket.OPEN) {
      showTypedStatus(strings.voice_error || "The tutor service is not available.", "error");
      return;
    }
    if (state.agentState !== "idle") {
      showTypedStatus(strings.voice_typed_only || "Voice is busy right now.", "error");
      return;
    }
    try {
      ws.send(JSON.stringify({ type: "typed.doubt", text }));
    } catch (_) {
      showTypedStatus(strings.voice_send_error || "That message could not be sent.", "error");
      return;
    }
    typedInput.value = "";
    showTypedStatus("", "");
    makeMessage("user", text, locale);
    state.agentState = "thinking";
    setStatus("voice_thinking", "live");
    updateControls();
  }

  /* ---------------------------------------------------------------------
     events
     --------------------------------------------------------------------- */

  launcher?.addEventListener("click", () => {
    if (state.opened) closePanel();
    else openPanel();
  });
  closeButton?.addEventListener("click", closePanel);

  panel?.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      if (dialog && dialog.open) return;
      event.preventDefault();
      closePanel();
    }
  });

  consentContinue?.addEventListener("click", acceptConsent);
  consentDecline?.addEventListener("click", declineConsent);
  dialog?.addEventListener("cancel", (event) => {
    event.preventDefault();
    declineConsent();
  });
  dialog?.addEventListener("click", (event) => {
    if (event.target === dialog) {
      // A click on the backdrop should not silently dispose of the choice.
      event.preventDefault();
    }
  });

  hold?.addEventListener("pointerdown", (event) => {
    if (event.button !== undefined && event.button !== 0) return;
    event.preventDefault();
    try {
      hold.setPointerCapture(event.pointerId);
    } catch (_) {
      /* pointer capture is optional */
    }
    beginPress();
  });
  hold?.addEventListener("pointerup", (event) => {
    event.preventDefault();
    endPress();
  });
  hold?.addEventListener("pointercancel", endPress);
  hold?.addEventListener("lostpointercapture", endPress);
  hold?.addEventListener("keydown", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    if (event.repeat) return;
    event.preventDefault();
    beginPress();
  });
  hold?.addEventListener("keyup", (event) => {
    if (event.key !== " " && event.key !== "Enter") return;
    event.preventDefault();
    endPress();
  });
  hold?.addEventListener("blur", endPress);

  typedSend?.addEventListener("click", sendTyped);
  typedInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
      event.preventDefault();
      sendTyped();
    }
  });

  window.addEventListener(
    "scroll",
    () => {
      scheduleSnapshot(600);
    },
    { passive: true }
  );
  document.addEventListener("input", (event) => {
    if (event.target && event.target.matches && event.target.matches("[data-sim-control]")) {
      scheduleSnapshot(350);
    }
  });
  window.addEventListener("online", () => {
    if (state.opened && !state.ws && !state.connecting) prepareVoice();
  });
  window.addEventListener("offline", () => {
    stopCapture({ sendEnd: false });
    stopPlayback();
    if (state.ws && state.ws.readyState === WebSocket.OPEN) state.ws.close();
    state.voiceAllowed = false;
    setStatus("voice_offline", "error");
    updateControls();
  });
  window.addEventListener("pagehide", () => {
    state.pageUnloading = true;
    closeSocket({ intentional: true });
  });
  window.addEventListener("beforeunload", () => {
    state.pageUnloading = true;
    closeSocket({ intentional: true });
  });

  // Initial state: the panel is closed and the microphone is off.
  if (hold) hold.disabled = true;
  if (typedSend) typedSend.disabled = true;
  updateControls();
})();
