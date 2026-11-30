# 🎧 ELA — Everyday Language Assistant

[![License: MIT](https://img.shields.io/badge/License-MIT-purple.svg)](LICENSE)
[![Chrome Web Store](https://img.shields.io/chrome-web-store/v/eepeblbmpkloajddpjlibamomldfhdga.svg)](https://chromewebstore.google.com/detail/ela-everyday-language-ass/eepeblbmpkloajddpjlibamomldfhdga)
[![Website](https://img.shields.io/badge/Website-janewu77.github.io-8b5cf6)](https://janewu77.github.io/ela-extension/)


[English Version](./readme.md) 

一款 Chrome 插件，在网页上选中任意文字，即可朗读、翻译、AI 解析 —— 基于 OpenAI 语音与语言模型。

## 📑 目录

- [概述](#概述)
- [主要功能](#主要功能)
- [如何安装](#如何安装)
- [配置](#配置)
- [如何使用](#如何使用)
- [FAQ](#faq)
- [其他有用的资源](#其他有用的资源)
- [更新日志](#更新日志)
- [如何贡献](#如何贡献)
- [文档索引](#文档索引)

![hero](./materials/promo/01-hero-zh.png)

## ℹ️ 概述

ELA 让任意网页变成你的语言学习空间。选中文字，ELA 就能在 Chrome 侧边栏里帮你朗读、翻译或用 AI 解析。

适合外语学习者、需要阅读专业外文资料的职场人，以及所有想从网页内容中获得更多的人。

## ✨ 主要功能

1. **🔊 朗读功能**：

   - 利用 TTS（文字转语音）技术。
   - 当用户浏览网页时，能朗读选中的文字。
   - 辅助听力练习，提升外语理解能力。

2. **🌐 翻译查词**：

   - 预置了【英翻中】和【查单词】按钮，开箱即用。
   - 两个按钮均可在设置中修改或替换，适配任何语言或使用场景。

3. **⚙️ 自定义设置**：
   - 允许用户根据具体学习需求自定义功能。
   - 通过定义 prompt 来调整功能，实现个性化配置，适用于任何语言学习场景。

4. **🌍 多语言支持**：
   - 使用 ELA 收听和学习多种语言的内容，包括英语、德语、法语和日语等。
   - 自定义按钮可配置为任意语言对或学习任务。

## 📥 如何安装

### 1. 通过 Chrome 商店安装

[🛒 打开商店进行安装](https://chromewebstore.google.com/detail/ela-%E8%8B%B1%E6%96%87%E5%AD%A6%E4%B9%A0%E5%8A%A9%E6%89%8B/eepeblbmpkloajddpjlibamomldfhdga)

### 2. 用压缩包安装（开发者模式）

step1: 从 [GitHub Releases](https://github.com/janewu77/ela-extension/releases) 下载最新 zip 并解压

step2: 根据以下指令安装。点击“加载已解压的扩展程序”时，选择解压后的 `dist` 文件夹，即包含 `manifest.json` 的目录。  
https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world?hl=zh-cn#load-unpacked

## ⚙️ 配置

- 🔑 打开“设置”填入 openAI-API-key  
  ![how to setting - key](./materials/screenshot/0.3/zh/setting1.png)
- 🎛️ 配置自定义按钮
  ![how to setting - 1](./materials/screenshot/0.3/zh/setting2.png)

### 语言模型

新安装和重置设置时默认使用 `gpt-6-luna`，用于翻译、词语解释和总结。设置中还可选择 `gpt-6.2-sol` 用于复杂解释和改写，或选择 `gpt-5.4-mini` 进行比较和回退。

使用官方 OpenAI Chat Completions 端点时，已移出列表的旧型号会自动迁移到 `gpt-6-luna`。已有的 `gpt-5.4-mini` 选择保持不变；自定义服务配置和未识别的模型 ID 不会被修改，当前型号仍会显示在设置中。

## 🚀 如何使用

1. 打开侧边栏，打开右上角的开关。
2. 选中想要处理的文字段落。文字将会出现在侧边栏内。
3. 点击文字下方的【播放键】开始朗读。
4. 点击预置的【英翻中】【查单词】按钮，或使用你在设置中配置的自定义按钮。

- 📺 功能演示
  ![func](./materials/screenshot/0.3/zh/func1.png)

#### 🎛️ 按钮说明

![button description](./materials/screenshot/0.3/zh/sidepanel.png)

- 🔘 开/关：打开，网页上选中的内容，会出现在侧边栏内；关闭，网页上选中的内容不会出现在侧边栏内。
- ⚙️ 设置[选项]：进入参数设置。在设置里可以指定声音、语言的 AI 模型。
- 🗑️ 清除：清空侧边栏内的选中的内容。

- ▶️ 播放：播放/继续播放/重新播放
- ⏸️ 暂停
- ⏹️ 停止：停止语音生成或播放。再次点击播放，将会重新生成语音并播放。
- 💾 下载：将生成的音频下载为 MP3 格式文件。只有在音频生成成功后，下载按钮才会启用。

- 🌐 英翻中：预置的默认按钮，开箱即用，翻译成中文。可在设置中修改或替换。
- 📖 查单词：预置的默认按钮，查询单词和词组。可在设置中修改或替换。
- ✏️ 自定义按钮：在设置中定义你自己的 AI 功能，支持任意语言和任务场景。

#### ⌨️ 打开/关闭侧边栏的快捷方式：

"windows": "Ctrl+Shift+S"  
"mac": "Command+Shift+S"  
"chromeos": "Ctrl+Shift+S"  
"linux": "Ctrl+Shift+S"

💡 注意：关闭侧边栏后，当前侧边栏上的所有内容都会被清除。

## ❓ FAQ

- **🔑 在哪里能找到我的 OpenAI API Key?**  
  https://help.openai.com/en/articles/4936850-where-do-i-find-my-openai-api-key  
  https://platform.openai.com/api-keys

- **🔒 我的 OpenAI-API-Key 安全吗？**  
  您的 API Key 保存在本地 Chrome Storage 中。触发请求时，Key 会直接发送至您配置的 API 服务，默认使用 OpenAI，不经过 ELA 后端。如果配置了自定义服务地址，该服务会收到 Key。若需移除已保存的 Key，可在设置中使用重置功能；此操作也会重置 API 配置和自定义按钮。清空 Key 输入框后保存不会删除原有 Key。  
  ELA 完全开源，您可以随时在 [GitHub](https://github.com/janewu77/ela-extension) 上查看代码自行验证。

- **🌍 哪些地区可以使用？**  
  使用默认 OpenAI 服务时，可用性取决于 OpenAI 是否支持您所在的地区。如果配置了自定义 API 服务，则取决于该服务提供方。

- **✏️ 提示词怎么写？**
  https://developers.openai.com/api/docs/guides/prompt-engineering

## 📚 其他有用的资源

- [OpenAI 提示词工程指南](https://developers.openai.com/api/docs/guides/prompt-engineering): 针对 openAI 模型的提示词写作指南.
  - [OpenAI 试用入口](https://platform.openai.com/playground): 通过聊天界面调试 prompt.

## 📝 更新日志

[更新日志](./CHANGELOG.zh.md) | [Changelog](./CHANGELOG.md)

## 🤝 如何贡献

❤️欢迎贡献代码！请 Fork 项目并提交 Pull Request。

更多详细信息请参考：[开发者指南](./doc/DEVELOPMENT.zh.md)

## 📑 文档索引

完整文档索引（用户指南、开发者指南、架构、更新日志）：[doc/INDEX.md](./doc/INDEX.md)
