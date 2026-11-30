const { setupMockConstants } = require("./mockConst.mock.js");
setupMockConstants();
const realtimeTTS = require("../sidepanels/realtime-tts.js");
const storage = require("../scripts/storage.js");
const api = require("../sidepanels/api.js");

const flush = async () => {
  for (let i = 0; i < 8; i++) {
    await Promise.resolve();
  }
};

describe("Realtime speech", () => {
  let sockets;
  let success;
  let error;
  let cancel;
  const config = {
    endpoint: "wss://api.openai.com/v1/realtime",
    model: "gpt-realtime-2.1-mini",
    voice: "marin",
    apiKey: "user-owned-key",
    text: "Wie geht es dir?",
  };
  const accepted = {
    model: config.model,
    audio: { output: { voice: config.voice, format: { type: "audio/pcm", rate: 24000 } } },
  };
  const emit = (event) => sockets[0].onmessage?.({ data: JSON.stringify(event) });
  async function start() {
    cancel = realtimeTTS.synthesize(config, success, error);
    await flush();
    emit({ type: "session.created" });
    emit({ type: "session.updated", session: accepted });
    emit({ type: "response.created", response: { id: "r1" } });
  }
  const delta = () =>
    emit({ type: "response.output_audio.delta", response_id: "r1", delta: "AACA/w==" });
  const done = (status = "completed") => {
    emit({ type: "response.output_audio.done", response_id: "r1" });
    emit({ type: "response.done", response: { id: "r1", status } });
  };

  beforeEach(() => {
    jest.useFakeTimers();
    sockets = [];
    success = jest.fn();
    error = jest.fn();
    global.chrome.i18n = { getMessage: jest.fn(() => "Invalid key") };
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ value: "ephemeral-only", expires_at: Date.now() / 1000 + 60 }),
    });
    global.WebSocket = jest.fn().mockImplementation((url, protocols) => {
      const socket = { url, protocols, send: jest.fn(), close: jest.fn() };
      sockets.push(socket);
      return socket;
    });
    global.realtimeTTS = realtimeTTS;
  });
  afterEach(() => {
    cancel?.();
    expect(jest.getTimerCount()).toBe(0);
    jest.useRealTimers();
  });

  it("uses a short-lived key, sends text only, waits for completion, and preserves PCM samples", async () => {
    await start();
    expect(fetch.mock.calls[0][0]).toBe("https://api.openai.com/v1/realtime/client_secrets");
    expect(fetch.mock.calls[0][1].headers.Authorization).toBe("Bearer user-owned-key");
    expect(sockets[0].protocols).toEqual(["realtime", "openai-insecure-api-key.ephemeral-only"]);
    const events = sockets[0].send.mock.calls.map(([value]) => JSON.parse(value));
    expect(events[0].session.audio.input.turn_detection).toBeNull();
    expect(events[1].response).toMatchObject({
      conversation: "none",
      output_modalities: ["audio"],
      input: [{ content: [{ type: "input_text", text: config.text }] }],
    });
    delta();
    expect(success).not.toHaveBeenCalled();
    // Ignore unrelated response data.
    emit({ type: "response.output_audio.delta", response_id: "other", delta: "AAAA" });
    done();
    expect(error).not.toHaveBeenCalled();
    const wav = success.mock.calls[0][0];
    expect(new TextDecoder().decode(wav.slice(0, 4))).toBe("RIFF");
    expect(new DataView(wav).getUint32(24, true)).toBe(24000);
    expect(Array.from(new Uint8Array(wav, 44))).toEqual([0, 0, 128, 255]);
    expect(sockets[0].close).toHaveBeenCalledTimes(1);
  });

  it.each(["incomplete", "failed", "cancelled"])(
    "never returns partial audio for %s responses",
    async (status) => {
      await start();
      delta();
      done(status);
      expect(success).not.toHaveBeenCalled();
      expect(error).toHaveBeenCalledTimes(1);
    }
  );
  it("rejects completion without audio or without audio.done", async () => {
    await start();
    done();
    expect(error).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });
  it("rejects a completion that omits audio.done", async () => {
    await start();
    delta();
    emit({ type: "response.done", response: { id: "r1", status: "completed" } });
    expect(error).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });
  it("cancels during credential retrieval without opening a socket", async () => {
    let resolve;
    fetch.mockReturnValue(
      new Promise((r) => {
        resolve = r;
      })
    );
    cancel = realtimeTTS.synthesize(config, success, error);
    cancel();
    expect(fetch.mock.calls[0][1].signal.aborted).toBe(true);
    resolve({ ok: true });
    await flush();
    expect(sockets).toHaveLength(0);
    expect(success).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
  it("cancels a live generation and ignores late events", async () => {
    await start();
    delta();
    const handler = sockets[0].onmessage;
    cancel();
    handler({
      data: JSON.stringify({ type: "response.done", response: { id: "r1", status: "completed" } }),
    });
    expect(sockets[0].close).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
  it("reports unexpected connection closure", async () => {
    await start();
    delta();
    sockets[0].onclose();
    expect(error).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });
  it("times out a stalled connection", async () => {
    cancel = realtimeTTS.synthesize(config, success, error);
    await flush();
    jest.advanceTimersByTime(30000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(sockets[0].close).toHaveBeenCalled();
  });
  it("times out stalled audio generation", async () => {
    await start();
    delta();
    jest.advanceTimersByTime(60000);
    expect(error).toHaveBeenCalledTimes(1);
    expect(success).not.toHaveBeenCalled();
  });
  it("allows generation beyond five minutes while audio keeps arriving", async () => {
    await start();
    for (let i = 0; i < 12; i++) {
      jest.advanceTimersByTime(30000);
      delta();
    }
    expect(error).not.toHaveBeenCalled();
    expect(sockets[0].close).not.toHaveBeenCalled();
    done();
    expect(success).toHaveBeenCalledTimes(1);
  });
  it("rejects unaccepted audio formats", async () => {
    cancel = realtimeTTS.synthesize(config, success, error);
    await flush();
    emit({
      type: "session.updated",
      session: {
        ...accepted,
        audio: { output: { voice: "marin", format: { type: "audio/pcmu" } } },
      },
    });
    expect(error).toHaveBeenCalledTimes(1);
    expect(sockets[0].send).not.toHaveBeenCalled();
  });
  it("surfaces API errors without returning audio", async () => {
    await start();
    emit({ type: "error", error: { message: "Rate limit exceeded" } });
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: "Rate limit exceeded" }));
    expect(success).not.toHaveBeenCalled();
  });
  it("handles unauthorized credential requests without opening a socket", async () => {
    fetch.mockResolvedValue({ ok: false, status: 401 });
    cancel = realtimeTTS.synthesize(config, success, error);
    await flush();
    expect(error).toHaveBeenCalledWith(expect.objectContaining({ message: "Invalid key [401]" }));
    expect(sockets).toHaveLength(0);
  });
  it("routes the new default through the public fetchAudio entry point", async () => {
    Object.assign(global, {
      current_tts_endpoint: config.endpoint,
      current_tts_model: config.model,
      current_tts_voice: config.voice,
      current_auth_token: config.apiKey,
    });
    cancel = api.fetchAudio(config.text, success, error);
    await flush();
    expect(sockets).toHaveLength(1);
    expect(typeof cancel).toBe("function");
  });
});

describe("Speech settings migration", () => {
  beforeEach(() => {
    jest.clearAllMocks();
    chrome.storage.local.set.mockResolvedValue();
  });
  it.each([
    "tts-1",
    "tts-1-hd",
    "gpt-4o-mini-tts",
    "gpt-4o-mini-tts-2025-03-20",
    "gpt-4o-mini-tts-2025-12-15",
  ])("migrates %s while preserving a supported voice", async (model) => {
    chrome.storage.local.get.mockResolvedValue({
      tts_endpoint: "https://api.openai.com/v1/audio/speech",
      tts_model: model,
      tts_voice: "cedar",
    });
    await storage.migrateTTSConfig();
    expect(chrome.storage.local.set).toHaveBeenCalledWith({
      tts_endpoint: default_tts_endpoint,
      tts_model: default_tts_model,
    });
  });
  it("replaces a retired voice with marin", async () => {
    chrome.storage.local.get.mockResolvedValue({
      tts_endpoint: "https://api.openai.com/v1/audio/speech",
      tts_model: "tts-1",
      tts_voice: "nova",
    });
    await storage.migrateTTSConfig();
    expect(chrome.storage.local.set).toHaveBeenCalledWith(
      expect.objectContaining({ tts_voice: "marin" })
    );
  });
  it("does not touch custom providers or keys", async () => {
    chrome.storage.local.get.mockResolvedValue({
      tts_endpoint: "https://custom.example/speech",
      tts_model: "tts-1",
      tts_voice: "nova",
    });
    await storage.migrateTTSConfig();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });
  it("is idempotent", async () => {
    chrome.storage.local.get.mockResolvedValue({
      tts_endpoint: default_tts_endpoint,
      tts_model: default_tts_model,
      tts_voice: "marin",
    });
    await storage.migrateTTSConfig();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });
});
