const fs = require("fs");
const path = require("path");
const vm = require("vm");
const { mockConstants, setupMockConstants } = require("./mockConst.mock.js");

setupMockConstants();
const storage = require("../scripts/storage.js");
const background = require("../background.js");

describe("Chat model configuration and migration", () => {
  let saved;

  beforeEach(() => {
    jest.clearAllMocks();
    saved = {};
    chrome.storage.local.get.mockImplementation(async (keys) =>
      Object.fromEntries((Array.isArray(keys) ? keys : [keys]).map((key) => [key, saved[key]]))
    );
    chrome.storage.local.set.mockImplementation(async (values) => Object.assign(saved, values));
    chrome.sidePanel.setPanelBehavior.mockResolvedValue();
    chrome.action.setBadgeText.mockResolvedValue();
  });

  it("keeps test constants aligned with the actual shipped model configuration", () => {
    const source = fs.readFileSync(path.join(__dirname, "../scripts/const.js"), "utf8");
    const actual = vm.runInNewContext(
      `${source}\n({ default_chat_model, default_chat_endpoint, arrChatModel })`,
      { process: { env: { NODE_ENV: "production" } } }
    );
    expect(actual).toEqual({
      default_chat_model: "gpt-6-luna",
      default_chat_endpoint: mockConstants.default_chat_endpoint,
      arrChatModel: ["gpt-6-luna", "gpt-6.2-sol", "gpt-5.4-mini"],
    });
    expect(mockConstants).toMatchObject(actual);
  });

  it.each([
    "gpt-4.1-nano",
    "gpt-4.1-mini",
    "gpt-4.1",
    "gpt-4o-mini",
    "gpt-5-nano",
    "gpt-5-mini",
    "gpt-5.2",
    "gpt-5.4-nano",
    "gpt-5.4",
  ])("migrates the removed %s choice without changing other settings", async (model) => {
    saved = {
      chat_endpoint: default_chat_endpoint,
      chat_model: model,
      auth_token: "test-key",
      action_items: [{ prompt: "translate" }],
      tts_model: "custom-voice-model",
    };
    const original = { ...saved };
    await storage.migrateChatConfig();
    expect(saved).toEqual({ ...original, chat_model: "gpt-6-luna" });
    expect(chrome.storage.local.set).toHaveBeenCalledWith({ chat_model: "gpt-6-luna" });
    chrome.storage.local.set.mockClear();
    await storage.migrateChatConfig();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });

  it.each([undefined, null, "", `${default_chat_endpoint}/`])(
    "handles a missing or trailing-slash endpoint: %s",
    async (endpoint) => {
      saved = { chat_endpoint: endpoint, chat_model: "gpt-4.1-mini" };
      await storage.migrateChatConfig();
      expect(saved.chat_model).toBe("gpt-6-luna");
      expect(saved.chat_endpoint).toBe(endpoint || default_chat_endpoint);
    }
  );

  it.each([undefined, null, ""])("initializes a missing model: %s", async (model) => {
    saved = { chat_model: model };
    await storage.migrateChatConfig();
    expect(saved).toEqual({
      chat_model: "gpt-6-luna",
      chat_endpoint: default_chat_endpoint,
    });
  });

  it.each(["gpt-6-luna", "gpt-6.2-sol", "gpt-5.4-mini", "unknown-model"])(
    "preserves the existing %s choice",
    async (model) => {
      saved = { chat_endpoint: default_chat_endpoint, chat_model: model };
      await storage.migrateChatConfig();
      expect(chrome.storage.local.set).not.toHaveBeenCalled();
    }
  );

  it.each([
    "https://custom.example/v1/chat/completions",
    "https://api.openai.com.custom.example/v1/chat/completions",
    "https://api.openai.com/v1/responses",
  ])("preserves custom endpoint settings: %s", async (endpoint) => {
    saved = { chat_endpoint: endpoint, chat_model: "gpt-4.1-mini" };
    await storage.migrateChatConfig();
    expect(chrome.storage.local.set).not.toHaveBeenCalled();
  });

  it("propagates storage failures so initialization cannot silently use a retired model", async () => {
    saved = { chat_model: "gpt-4.1-nano" };
    chrome.storage.local.set.mockRejectedValueOnce(new Error("Storage unavailable"));
    await expect(storage.migrateChatConfig()).rejects.toThrow("Storage unavailable");
  });

  it("uses Luna on a fresh install", async () => {
    await background.initializeExtension();
    expect(saved.chat_model).toBe("gpt-6-luna");
    expect(saved.chat_endpoint).toBe(default_chat_endpoint);
    expect(chrome.sidePanel.setPanelBehavior).toHaveBeenCalled();
  });

  it.each([
    [default_chat_endpoint, "gpt-4.1-mini", "gpt-6-luna"],
    [default_chat_endpoint, "gpt-5.4-mini", "gpt-5.4-mini"],
    ["https://custom.example/chat", "gpt-4.1-mini", "gpt-4.1-mini"],
  ])("applies migration during extension update: %s / %s", async (endpoint, model, expected) => {
    saved = { chat_endpoint: endpoint, chat_model: model };
    await background.initializeExtension();
    expect(saved.chat_endpoint).toBe(endpoint);
    expect(saved.chat_model).toBe(expected);
    expect(chrome.sidePanel.setPanelBehavior).toHaveBeenCalled();
  });
});
