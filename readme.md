# 🎧 ELA — Everyday Language Assistant

[![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)
[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/eepeblbmpkloajddpjlibamomldfhdga.svg)](https://chromewebstore.google.com/detail/ela-everyday-language-ass/eepeblbmpkloajddpjlibamomldfhdga)
[![Website](https://img.shields.io/badge/Website-janewu77.github.io-8b5cf6)](https://janewu77.github.io/ela-extension/)


[中文说明](./readme_zh.md) 

A Chrome extension that reads, translates, and explains content on any webpage — powered by OpenAI speech and language models.

## 📑 Table of Contents

- [Info](#info)
- [Key Features](#key-features)
- [How to install](#how-to-install)
- [Configuration](#configuration)
- [How to Use](#how-to-use)
- [FAQ](#faq)
- [Additional resources](#additional-resources)
- [Changelog](#changelog)
- [How to Contribute](#how-to-contribute)
- [Documentation](#documentation)

![hero](./materials/promo/01-hero.png)

## ℹ️ Info

ELA turns any webpage into a language learning workspace. Select any text — ELA reads it aloud, translates it, or explains it using AI, all inside Chrome's side panel.

Built for language learners, professionals reading in a foreign language, and anyone who wants to get more out of the web.

## ✨ Key Features

1. **🔊 Reading aloud**:

   - Utilizes TTS (Text to Speech) technology.
   - Reads selected text aloud while users browse the web.
   - Supports listening practice and improves foreign-language comprehension.

2. **🌐 Translation and word lookup**:

   - Comes pre-configured with [Translate] and [Word Lookup] buttons, ready to use out of the box.
   - Both buttons can be modified or replaced in Settings to suit any language or workflow.

3. **⚙️ Custom settings**:
   - Allows users to customize functions based on specific learning needs.
   - Define your own prompt-based buttons — tailor ELA to any language, subject, or workflow.

4. **🌍 Multi-language support**:
   - Use ELA to listen to and study content in multiple languages, including English, German, French, and Japanese.
   - Custom buttons can be configured for any language pair or learning task.

## 📥 How to install

### 1. Install through the Chrome Store.

[🛒 goto Chrome Store](https://chromewebstore.google.com/detail/ela-%E8%8B%B1%E6%96%87%E5%AD%A6%E4%B9%A0%E5%8A%A9%E6%89%8B/eepeblbmpkloajddpjlibamomldfhdga)

### 2. Install an unpacked extension in developer mode.

step1: download the latest zip from [GitHub Releases](https://github.com/janewu77/ela-extension/releases) & unzip

step2: follow the installation instructions below. When clicking "Load unpacked", select the extracted `dist` folder containing `manifest.json`.
https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=en#load-unpacked

## ⚙️ Configuration

- 🔑 Open the "Settings" and input your OpenAI-API-Key.
  ![how to setting - key](./materials/screenshot/0.3/en/setting1.png)
- 🎛️ Configure custom buttons
  ![how to setting - 1](./materials/screenshot/0.3/en/setting2.png)

### Language models

The default for new installations and resets is `gpt-6-luna`, for translation, word explanations, and summaries. Settings also offers `gpt-6.2-sol` for complex explanations and rewriting, and `gpt-5.4-mini` for comparison or fallback.

When using the official OpenAI Chat Completions endpoint, removed legacy model choices migrate automatically to `gpt-6-luna`. An existing `gpt-5.4-mini` selection is preserved. Custom service settings and unrecognized model IDs are left unchanged; the current model remains visible in Settings.

## 🚀 How to Use

1. Open the side panel, turn on the switch at the top right corner.
2. Select the text paragraph you want to process. The text will appear in the side panel.
3. Click the [Play] button below the text to start reading aloud.
4. Use the pre-configured [Translate] and [Word Lookup] buttons, or any custom buttons you've set up in Settings.

- 📺 demo
  ![func](./materials/screenshot/0.3/en/func1.png)

#### 🎛️ Description of button functions

![button functions](./materials/screenshot/0.3/en/sidepanel.png)

- 🔘 On/OFF: on, the content selected on the webpage will appear in the side panel.
- ⚙️ Setting: Parameter settings. You can specify the AI model for sound and language in the settings.
- 🗑️ Clear all: Clear all contents in the side panel.

- ▶️ Play: Play/Continue playing/Replay
- ⏸️ Pause: Pause
- ⏹️ Stop: Stop audio generation or playback. Clicking Play again will regenerate the audio and play it.
- 💾 Download: Download the generated audio as an MP3 file. The download button is only enabled after the audio has been successfully generated.

- 🌐 Translate: Pre-configured default button — translates to Chinese out of the box. Can be modified or replaced in Settings.
- 📖 Word Lookup: Pre-configured default button — looks up words and expressions. Can be modified or replaced in Settings.
- ✏️ Custom buttons: Your own AI-powered actions, defined in Settings.

#### ⌨️ Shortcut to Open/Close the side panel：

"windows": "Ctrl+Shift+S"  
"mac": "Command+Shift+S"  
"chromeos": "Ctrl+Shift+S"  
"linux": "Ctrl+Shift+S"

💡 p.s. After closing the sidebar, all content currently on the sidebar will be deleted.

## ❓ FAQ

- **🔑 Where do I find my openai api key?**  
  https://help.openai.com/en/articles/4936850-where-do-i-find-my-openai-api-key  
  https://platform.openai.com/api-keys

- **🔒 Is my OpenAI-API-Key safe？**  
  Your API key is stored locally in Chrome Storage. When you trigger a request, it is sent directly to your configured API service, which is OpenAI by default, without passing through an ELA backend. If you configure a custom service URL, that service receives the key. To remove your saved key, use "Reset" in Settings; this also resets your API settings and custom buttons. Saving an empty key field does not remove the existing key.  
  ELA is fully open source — you can verify this yourself on [GitHub](https://github.com/janewu77/ela-extension).

- **🌍 In which regions is this available?**  
  When using the default OpenAI service, availability depends on whether OpenAI supports your region. If you configure a custom API service, availability depends on that provider.

- **✏️ How to write prompts?**  
  https://developers.openai.com/api/docs/guides/prompt-engineering

## 📚 Additional resources
- [OpenAI prompt engineering guidelines](https://developers.openai.com/api/docs/guides/prompt-engineering): for writing prompts for OpenAI models.
  - [OpenAI playground](https://platform.openai.com/playground): for testing OpenAI prompts in a chat interface.



## 📝 Changelog

[Changelog](./CHANGELOG.md) | [更新日志](./CHANGELOG.zh.md)

## 🤝 How to Contribute

❤️Contributions are highly encouraged! Please fork and submit a PR.

For more details, see: [Developer Guide](./doc/DEVELOPMENT.md)

## 📑 Documentation

Full documentation index (user guide, developer guide, architecture, changelog): [doc/INDEX.md](./doc/INDEX.md)

<div align="center">

Built in Hamburg 🇩🇪 by [Jane Wu](https://github.com/janewu77)

</div>