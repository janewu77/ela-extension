// ============================================================================
// Playback Module - 音频播放模块
// 功能：管理音频播放、内容块创建和删除
// ============================================================================

if (debug) {
  console.log("[Playback] Playback module loaded, debug mode:", debug);
}

// ============================================================================
// 状态管理
// ============================================================================

let myuuid = 0;
let lastNode = null;

// 使用 Map 管理每个内容块的资源
const mapAudioContext = new Map(); // AudioContext 实例
const mapAudioBufferCache = new Map(); // 缓存的音频数据
const mapSource = new Map(); // 当前的音频源
const mapMsg = new Map(); // 消息内容
const mapAudioLoop = new Map(); // 循环播放设置
const mapPendingAudio = new Map(); // Cancellable synthesis/decode per block

// ============================================================================
// CSS 类名常量
// ============================================================================

const ClassNameForPlayButton = `flex items-center justify-center gap-x-2.5 p-1 font-semibold text-gray-600 first:rounded-l last:rounded-r hover:bg-blue-100 disabled:bg-gray-50 disabled:cursor-not-allowed`;
const ClassNameForTxtAreaButton = `flex items-center justify-center gap-x-2.5 p-1 font-semibold text-gray-600 rounded rounded hover:bg-blue-100 disabled:bg-gray-50 disabled:cursor-not-allowed`;

// ============================================================================
// DOM 元素引用
// ============================================================================

const divContentContainer = document.getElementById("container-content");

// ============================================================================
// 内容块管理
// ============================================================================

/**
 * 添加内容块
 * @param {string} msg - 消息内容
 * 每次都插到最前面（从上往下为倒序，即最新的在最上面）
 */
function add_content_block(msg) {
  if (debug) {
    console.log("[Playback] Adding content block:", msg?.substring(0, 50));
  }

  try {
    if (!divContentContainer) {
      console.error("[Playback] Content container not found");
      return;
    }

    myuuid = myuuid + 1;

    const msgDiv = _createMsgDiv(msg || "", myuuid);

    if (lastNode === null) {
      divContentContainer.appendChild(msgDiv);
    } else {
      divContentContainer.insertBefore(msgDiv, lastNode);
    }

    lastNode = document.getElementById(myuuid);
  } catch (error) {
    console.error("[Playback] Error adding content block:", error);
  }
}

/**
 * 获取当前最后一个节点
 */
function get_current_lastNode() {
  try {
    let currLastNode = null;
    for (let uuid = myuuid; uuid >= 0; uuid--) {
      currLastNode = document.getElementById(uuid);
      if (currLastNode !== null) {
        break;
      }
    }
    lastNode = currLastNode;
  } catch (error) {
    console.error("[Playback] Error getting current last node:", error);
  }
}

/**
 * 删除所有内容块
 * -- 右上角删除按钮的功能，清除所有内容块，并清除map里的缓存数据
 */
function deleteAllBlocks() {
  if (debug) {
    console.log("[Playback] Deleting all blocks, count:", myuuid);
  }

  try {
    for (let uuid = 1; uuid <= myuuid; uuid++) {
      if (mapMsg.has(uuid)) {
        btnStopClicked(uuid); //先停止音频播放
        mapMsg.delete(uuid); //清除map里的缓存数据
        mapAudioLoop.delete(uuid);
        mapAudioBufferCache.delete(uuid); // 删除音频缓存

        const element = document.getElementById(uuid);
        if (element) {
          element.remove();
        }
      }
    }

    myuuid = 0;
    lastNode = null;
  } catch (error) {
    console.error("[Playback] Error deleting all blocks:", error);
  }
}

// ============================================================================
// 初始化函数
// ============================================================================

/**
 * 初始化 “删除所有” 按钮
 */
function initDeleteAllButton() {
  try {
    const btnDeleteAll = document.getElementById("btnDeleteAll");
    if (!btnDeleteAll) {
      console.warn("[Playback] Delete all button not found");
      return;
    }

    btnDeleteAll.id = "DeleteAll";
    const btnName = chrome.i18n.getMessage("btn_clearall");
    // 安全地设置按钮内容：SVG（来自常量）+ 文本（来自 i18n，安全）
    btnDeleteAll.textContent = ""; // 清空内容
    const tempDiv = document.createElement("div");
    tempDiv.innerHTML = SVGDeleteAll_6; // SVG 来自常量，安全
    const svgElement = tempDiv.firstElementChild;
    if (svgElement) {
      btnDeleteAll.appendChild(svgElement);
    }
    // 使用 textContent 安全地添加文本
    if (btnName) {
      btnDeleteAll.appendChild(document.createTextNode(" " + btnName));
    }
    btnDeleteAll.addEventListener("click", deleteAllBlocks);
  } catch (error) {
    console.error("[Playback] Error initializing delete all button:", error);
  }
}

/**
 * 初始化 playback 模块
 */
function initPlayback() {
  if (debug) {
    console.log("[Playback] Initializing playback module...");
  }

  try {
    // 初始化删除所有按钮
    initDeleteAllButton();

    if (debug) {
      console.log("[Playback] Playback module initialized successfully");
    }
  } catch (error) {
    console.error("[Playback] Error during initialization:", error);
  }
}

// ============================================================================
// 内容块创建
// ============================================================================

/**
 * 创建消息内容块
 * @param {string} newContent - 新内容
 * @param {number} uuid - 唯一标识符
 * @returns {HTMLElement} 创建的内容块元素
 */
function _createMsgDiv(newContent, uuid) {
  if (debug) {
    console.log("[Playback] Creating message div, uuid:", uuid);
  }

  try {
    // 初始化资源映射
    mapMsg.set(uuid, newContent || "");
    mapAudioContext.set(uuid, null);
    mapAudioBufferCache.set(uuid, null);
    mapSource.set(uuid, null);
    mapAudioLoop.set(uuid, true);

    // 创建容器
    const divContainer = document.createElement("div");
    divContainer.id = uuid;
    divContainer.className =
      "relative pl-2 pr-2 pt-6 pb-2 flex-auto overflow-hidden bg-white ring-1 ring-gray-900/5";

    // 创建内容区域
    const contentElement = _createContentElement(uuid, newContent);
    divContainer.appendChild(contentElement);

    // 创建系统消息区域
    const divSysMsg = _createSysMsgElement(uuid);
    divContainer.appendChild(divSysMsg);

    // 创建播放器面板
    const pannelElement = createPlayerPannel(uuid, divContainer, divSysMsg);
    divContainer.appendChild(pannelElement);

    // 创建自定义面板（如果有激活的 action items）
    if (current_action_items_active && current_action_items_active.length >= 1) {
      const customPannelElement = createCustomPannel(uuid);
      divContainer.appendChild(customPannelElement);
    }

    return divContainer;
  } catch (error) {
    console.error("[Playback] Error creating message div:", error);
    return document.createElement("div"); // 返回空元素作为降级
  }
}

/**
 * 创建内容元素
 * @param {number} uuid - 唯一标识符
 * @param {string} content - 内容文本
 * @returns {HTMLElement} 内容元素
 */
function _createContentElement(uuid, content) {
  const contentElement = document.createElement("div");
  contentElement.id = `Content_${uuid}`;
  contentElement.className = "mb-2";
  contentElement.textContent = ""; // 使用 textContent 更安全

  if (debug) {
    // 安全地显示 debug 信息
    const debugP = document.createElement("p");
    debugP.className = "text-sm";
    debugP.textContent = String(uuid); // 使用 textContent 防止 XSS
    contentElement.appendChild(debugP);
  }

  // 创建可编辑的 textarea
  const textareaElement = document.createElement("textarea");
  textareaElement.name = "message";
  const textareaClassName =
    "block w-full rounded-md border-0 px-3.5 py-2 text-gray-900 shadow-sm ring-1 ring-inset ring-gray-300 placeholder:text-gray-400 focus:ring-2 focus:ring-inset focus:ring-blue-500 text-sm leading-6";
  textareaElement.className = textareaClassName;
  textareaElement.readOnly = false;
  textareaElement.textContent = content || "";

  // 监听内容变化
  textareaElement.addEventListener("change", (event) => {
    const newValue = event.target.value;
    if (debug) {
      console.log("[Playback] Content changed, uuid:", uuid);
    }

    btnStopClicked(uuid);

    // 更新消息内容
    mapMsg.set(uuid, newValue);

    // 重置音频资源（内容改变后需要重新生成音频）
    mapAudioContext.set(uuid, null);
    mapAudioBufferCache.set(uuid, null);
    mapSource.set(uuid, null);

    // 禁用下载按钮（因为音频已失效）
    const pannelElement = document.getElementById(`PlayerPannel_${uuid}`);
    if (pannelElement) {
      const btnDownload = pannelElement.querySelector('[id="downloadAudio"]');
      if (btnDownload) {
        btnDownload.disabled = true;
      }
    }
  });

  // 计算并设置 textarea 行数
  try {
    const lineCount = calculateLines(textareaElement, textareaClassName) + 2;
    if (debug) {
      console.log("[Playback] Line count:", lineCount, "uuid:", uuid);
    }
    textareaElement.rows = lineCount > 20 ? 20 : lineCount;
  } catch (error) {
    console.error("[Playback] Error calculating lines:", error);
    textareaElement.rows = 5; // 默认行数
  }

  contentElement.appendChild(textareaElement);
  return contentElement;
}

/**
 * 创建系统消息元素
 * @param {number} uuid - 唯一标识符
 * @returns {HTMLElement} 系统消息元素
 */
function _createSysMsgElement(uuid) {
  const divSysMsg = document.createElement("div");
  divSysMsg.id = `SysMsg_${uuid}`;
  divSysMsg.className = "p-1 text-red-600";
  divSysMsg.hidden = true;
  divSysMsg.innerHTML = "";
  return divSysMsg;
}

// ============================================================================
// 循环播放复选框
// ============================================================================

/**
 * 创建循环播放复选框
 * @param {string} id - 复选框 ID
 * @returns {HTMLElement} 复选框容器元素
 */
function createLoopCheckbox(id) {
  try {
    const btnName = chrome.i18n.getMessage("btn_player_loop");
    const divLoopPlay = document.createElement("div");
    divLoopPlay.className = "grid gap-x-2 bg-white justify-items-center";
    divLoopPlay.innerHTML = `
      <div class="relative flex gap-x-2 ml-2">
        <div class="flex h-6 items-center">
          <input id="${id}" name="${id}" type="checkbox" checked class="h-4 w-4 rounded border-gray-300 focus:ring-blue-500">
        </div>
        <div class="leading-6">
          <label for="${id}" class="text-gray-900">${btnName}</label>
        </div>
      </div>
    `;
    return divLoopPlay;
  } catch (error) {
    console.error("[Playback] Error creating loop checkbox:", error);
    return document.createElement("div");
  }
}

// ============================================================================
// 播放器面板创建
// ============================================================================

/**
 * 创建播放器面板
 * @param {number} uuid - 唯一标识符
 * @param {HTMLElement} container - 容器元素
 * @param {HTMLElement} divSysMsg - 系统消息元素
 * @returns {HTMLElement} 播放器面板元素
 */
function createPlayerPannel(uuid, container, divSysMsg) {
  if (debug) {
    console.log("[Playback] Creating player panel, uuid:", uuid);
  }

  try {
    const pannelElement = document.createElement("div");
    pannelElement.id = `PlayerPannel_${uuid}`;
    pannelElement.className =
      "mt-2 grid grid-cols-5 divide-x divide-gray-900/5 bg-gray-100 rounded";

    // 创建按钮
    const btnPlay = createButton("playAudio", ClassNameForPlayButton, SVGPlay, false);
    const btnPause = createButton("pauseAudio", ClassNameForPlayButton, SVGPause, true);
    const btnStop = createButton("stopAudio", ClassNameForPlayButton, SVGStop, true);
    const btnDownload = createButton("downloadAudio", ClassNameForPlayButton, SVGDownload, true);

    pannelElement.appendChild(btnPlay);
    pannelElement.appendChild(btnPause);
    pannelElement.appendChild(btnStop);
    pannelElement.appendChild(btnDownload);

    // 定义回调函数
    const onBeforePlay = function () {
      btnPlay.innerHTML = SVGPlay;
      btnPause.disabled = false;
      btnStop.disabled = false;
      btnDownload.disabled = false;
    };

    const onPlayEnded = function () {
      btnPlay.innerHTML = SVGPlay;
      btnPlay.disabled = false;
      btnPause.disabled = true;
      // btnDownload.disabled = false;
    };

    const onErrorAudio = function (error) {
      btnPlay.innerHTML = SVGPlay;
      btnPlay.disabled = false;
      btnPause.disabled = true;
      btnStop.disabled = true;
      btnDownload.disabled = true;

      // 显示错误消息
      // 使用 textContent 防止 XSS 攻击，安全地显示错误消息
      divSysMsg.hidden = false;
      const errorText = error instanceof Error ? error.message : String(error);
      divSysMsg.textContent = `!! ${errorText}`;
      divSysMsg.appendChild(getBtnSetting());
    };

    const onTTSReqSuccess = function (data, request) {
      if (mapPendingAudio.get(uuid) !== request) {
        return;
      }
      btnPlay.innerHTML = SVGPlay;

      try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        mapAudioContext.set(uuid, audioContext);
        mapAudioBufferCache.set(uuid, null);
        mapSource.set(uuid, null);

        audioContext.decodeAudioData(
          data,
          (buffer) => {
            if (mapPendingAudio.get(uuid) !== request) {
              return;
            }
            mapPendingAudio.delete(uuid);
            mapAudioBufferCache.set(uuid, buffer);
            playAudioBuffer(uuid, onBeforePlay, onPlayEnded);
          },
          (error) => {
            if (mapPendingAudio.get(uuid) !== request) {
              return;
            }
            mapPendingAudio.delete(uuid);
            btnStopClicked(uuid);
            console.error("[Playback] Audio decoding failed:", error);
            onErrorAudio("Audio decoding failed");
          }
        );
      } catch (error) {
        mapPendingAudio.delete(uuid);
        btnStopClicked(uuid);
        console.error("[Playback] Error creating audio context:", error);
        onErrorAudio("Failed to create audio context");
      }
    };

    // 播放按钮事件
    btnPlay.addEventListener("click", function () {
      if (debug) {
        console.log("[Playback] Play button clicked, uuid:", uuid);
      }

      btnPlay.innerHTML = SVGLoadingSpin;

      // 清除错误消息
      divSysMsg.innerHTML = "";
      divSysMsg.hidden = true;

      btnPlay.disabled = true;
      btnDownload.disabled = true;

      // 检查是否有缓存的音频数据
      const audioBufferCache = mapAudioBufferCache.get(uuid);
      if (audioBufferCache) {
        // 确保下载按钮已启用
        playAudioBuffer(uuid, onBeforePlay, onPlayEnded);
      } else {
        // 获取音频数据
        const msg = mapMsg.get(uuid);
        if (msg) {
          const request = { cancel: null };
          mapPendingAudio.set(uuid, request);
          btnStop.disabled = false;
          request.cancel = fetchAudio(
            msg,
            (data) => onTTSReqSuccess(data, request),
            (error) => {
              if (mapPendingAudio.get(uuid) !== request) {
                return;
              }
              mapPendingAudio.delete(uuid);
              onErrorAudio(error);
            }
          );
        } else {
          onErrorAudio("Empty message");
        }
      }
    });

    // 暂停按钮事件
    btnPause.addEventListener("click", function () {
      if (debug) {
        console.log("[Playback] Pause button clicked, uuid:", uuid);
      }

      const audioContext = mapAudioContext.get(uuid);

      if (audioContext && audioContext.state === "running") {
        btnPlay.disabled = false;
        btnPause.disabled = true;
        btnStop.disabled = false;

        audioContext
          .suspend()
          .then(() => {
            if (debug) {
              console.log("[Playback] Playback suspended, uuid:", uuid);
            }
          })
          .catch((error) => {
            console.error("[Playback] Error suspending playback:", error);
          });
      }
    });

    // 停止按钮事件
    btnStop.addEventListener("click", function () {
      if (debug) {
        console.log("[Playback] Stop button clicked, uuid:", uuid);
      }

      btnPlay.disabled = false;
      btnPause.disabled = true;
      btnStop.disabled = true;
      btnDownload.disabled = true;

      btnStopClicked(uuid);
    });

    // 下载按钮事件
    btnDownload.addEventListener("click", function () {
      if (debug) {
        console.log("[Playback] Download button clicked, uuid:", uuid);
      }

      downloadAudio(uuid);
    });

    // 创建删除按钮容器
    const divTxtAreaMenu = document.createElement("div");
    divTxtAreaMenu.className = "absolute top-1 right-1";
    container.appendChild(divTxtAreaMenu);

    // 删除按钮
    const btnDelete = createButton("btnDelete", ClassNameForTxtAreaButton, SVGClose_light, false);
    divTxtAreaMenu.appendChild(btnDelete);
    btnDelete.addEventListener("click", function () {
      if (debug) {
        console.log("[Playback] Delete button clicked, uuid:", uuid);
      }

      btnPlay.disabled = true;
      btnPause.disabled = true;
      btnStop.disabled = true;
      btnDownload.disabled = true;

      btnStopClicked(uuid);

      mapMsg.delete(uuid);
      mapAudioLoop.delete(uuid);
      mapAudioBufferCache.delete(uuid); // 删除音频缓存
      container.remove();

      get_current_lastNode();
    });

    // 循环播放复选框
    const btnLoopPlay = createLoopCheckbox("loop");
    pannelElement.appendChild(btnLoopPlay);
    const inputStatus = btnLoopPlay.querySelector("#loop");
    if (inputStatus) {
      inputStatus.addEventListener("change", (event) => {
        if (debug) {
          console.log(
            "[Playback] Loop checkbox changed, uuid:",
            uuid,
            "checked:",
            event.target.checked
          );
        }
        mapAudioLoop.set(uuid, event.target.checked);
      });
    }

    return pannelElement;
  } catch (error) {
    console.error("[Playback] Error creating player panel:", error);
    return document.createElement("div");
  }
}

// ============================================================================
// 音频下载功能
// ============================================================================

/**
 * 将 AudioBuffer 转换为 MP3 格式的 ArrayBuffer
 * @param {AudioBuffer} audioBuffer - 音频缓冲区
 * @returns {ArrayBuffer} MP3 格式的音频数据
 */
function audioBufferToMp3(audioBuffer) {
  const numChannels = audioBuffer.numberOfChannels;
  const sampleRate = audioBuffer.sampleRate;
  const length = audioBuffer.length;

  // 创建 MP3 编码器
  const mp3encoder = new lamejs.Mp3Encoder(numChannels, sampleRate, 128); // 128 kbps bitrate
  const sampleBlockSize = 1152; // MP3 编码的块大小
  const mp3Data = [];

  // 获取音频数据
  const leftChannel = numChannels > 0 ? audioBuffer.getChannelData(0) : null;
  const rightChannel = numChannels > 1 ? audioBuffer.getChannelData(1) : leftChannel;

  // 将浮点音频数据转换为 16 位 PCM
  const leftInt16 = leftChannel ? new Int16Array(leftChannel.length) : null;
  const rightInt16 = rightChannel ? new Int16Array(rightChannel.length) : null;

  if (leftInt16) {
    for (let i = 0; i < leftChannel.length; i++) {
      const sample = Math.max(-1, Math.min(1, leftChannel[i]));
      leftInt16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
  }

  if (rightInt16 && rightChannel !== leftChannel) {
    for (let i = 0; i < rightChannel.length; i++) {
      const sample = Math.max(-1, Math.min(1, rightChannel[i]));
      rightInt16[i] = sample < 0 ? sample * 0x8000 : sample * 0x7fff;
    }
  }

  // 编码音频数据
  let remaining = length;
  let offset = 0;

  while (remaining >= sampleBlockSize) {
    const leftChunk = leftInt16
      ? leftInt16.subarray(offset, offset + sampleBlockSize)
      : new Int16Array(0);
    const rightChunk =
      rightInt16 && rightChannel !== leftChannel
        ? rightInt16.subarray(offset, offset + sampleBlockSize)
        : leftChunk; // 单声道时使用左声道数据

    let mp3buf;
    if (numChannels === 1) {
      mp3buf = mp3encoder.encodeBuffer(leftChunk);
    } else {
      mp3buf = mp3encoder.encodeBuffer(leftChunk, rightChunk);
    }

    if (mp3buf.length > 0) {
      mp3Data.push(mp3buf);
    }

    offset += sampleBlockSize;
    remaining -= sampleBlockSize;
  }

  // 编码剩余数据
  if (remaining > 0) {
    const leftChunk = leftInt16
      ? leftInt16.subarray(offset, offset + remaining)
      : new Int16Array(0);
    const rightChunk =
      rightInt16 && rightChannel !== leftChannel
        ? rightInt16.subarray(offset, offset + remaining)
        : leftChunk; // 单声道时使用左声道数据

    let mp3buf;
    if (numChannels === 1) {
      mp3buf = mp3encoder.encodeBuffer(leftChunk);
    } else {
      mp3buf = mp3encoder.encodeBuffer(leftChunk, rightChunk);
    }

    if (mp3buf.length > 0) {
      mp3Data.push(mp3buf);
    }
  }

  // 刷新编码器，获取最后的 MP3 数据
  const finalMp3buf = mp3encoder.flush();
  if (finalMp3buf.length > 0) {
    mp3Data.push(finalMp3buf);
  }

  // 合并所有 MP3 数据块
  const totalLength = mp3Data.reduce((sum, buf) => sum + buf.length, 0);
  const result = new Uint8Array(totalLength);
  let pos = 0;
  for (const buf of mp3Data) {
    result.set(buf, pos);
    pos += buf.length;
  }

  return result.buffer;
}

/**
 * 下载音频文件
 * @param {number} uuid - 唯一标识符
 */
function downloadAudio(uuid) {
  if (debug) {
    console.log("[Playback] Downloading audio, uuid:", uuid);
  }

  try {
    const audioBufferCache = mapAudioBufferCache.get(uuid);

    if (!audioBufferCache) {
      const errorMsg =
        chrome.i18n?.getMessage("err_no_audio_to_download") ||
        "No audio available to download. Please generate audio first.";
      console.error("[Playback]", errorMsg);
      // 可以在这里显示错误消息给用户
      return;
    }

    // 将 AudioBuffer 转换为 MP3
    const mp3ArrayBuffer = audioBufferToMp3(audioBufferCache);

    // 创建 Blob
    const blob = new Blob([mp3ArrayBuffer], { type: "audio/mpeg" });

    // 创建下载链接
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;

    // 生成文件名（使用 uuid 和时间戳）
    const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, -5);
    const msg = mapMsg.get(uuid);
    // 使用消息的前30个字符作为文件名的一部分（清理特殊字符）
    const safeMsg = msg
      ? msg
          .substring(0, 30)
          .replace(/[^a-zA-Z0-9\u4e00-\u9fa5]/g, "_")
          .trim() || "audio"
      : "audio";
    link.download = `ela_${safeMsg}_${uuid}_${timestamp}.mp3`;

    // 触发下载
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);

    // 清理 URL 对象
    setTimeout(() => {
      URL.revokeObjectURL(url);
    }, 100);

    if (debug) {
      console.log("[Playback] Audio download started, uuid:", uuid);
    }
  } catch (error) {
    console.error("[Playback] Error downloading audio:", error);
  }
}

// ============================================================================
// 音频播放控制
// ============================================================================

/**
 * 停止音频播放
 * @param {number} uuid - 唯一标识符
 */
function btnStopClicked(uuid) {
  if (debug) {
    console.log("[Playback] Stopping audio, uuid:", uuid);
  }

  try {
    const request = mapPendingAudio.get(uuid);
    mapPendingAudio.delete(uuid);
    if (request?.cancel) {
      request.cancel();
    }

    const audioContext = mapAudioContext.get(uuid);
    const source = mapSource.get(uuid);

    // 清理资源
    mapAudioContext.delete(uuid);
    mapAudioBufferCache.delete(uuid);
    mapSource.delete(uuid);

    // 停止音频源
    if (source) {
      try {
        source.onended = null;
        source.stop(0);
        source.disconnect();
      } catch (error) {
        // 忽略已停止的源错误
        if (debug) {
          console.warn("[Playback] Error stopping source (may already be stopped):", error);
        }
      }
    }

    // 关闭音频上下文
    if (audioContext) {
      audioContext
        .close()
        .then(() => {
          if (debug) {
            console.log("[Playback] Audio context closed, uuid:", uuid);
          }
        })
        .catch((error) => {
          console.error("[Playback] Error closing audio context:", error);
        });
    }
    const panel = document.getElementById(`PlayerPannel_${uuid}`);
    if (panel) {
      const play = panel.querySelector('[id="playAudio"]');
      if (play) {
        play.disabled = false;
        play.innerHTML = SVGPlay;
      }
      for (const id of ["pauseAudio", "stopAudio", "downloadAudio"]) {
        const button = panel.querySelector(`[id="${id}"]`);
        if (button) {
          button.disabled = true;
        }
      }
    }
  } catch (error) {
    console.error("[Playback] Error in btnStopClicked:", error);
  }
}

/**
 * 播放音频缓冲区
 * @param {number} uuid - 唯一标识符
 * @param {Function} onBefore - 播放前回调
 * @param {Function} onEnded - 播放结束回调
 */
function playAudioBuffer(uuid, onBefore, onEnded) {
  if (debug) {
    console.log("[Playback] Playing audio buffer, uuid:", uuid);
  }

  try {
    if (onBefore) {
      onBefore();
    }

    const audioContext = mapAudioContext.get(uuid);
    const audioBufferCache = mapAudioBufferCache.get(uuid);
    let source = mapSource.get(uuid);

    if (!audioContext || !audioBufferCache) {
      console.error("[Playback] Missing audio context or buffer, uuid:", uuid);
      if (onEnded) {
        onEnded();
      }
      return;
    }

    // 如果上下文被暂停，恢复它
    if (audioContext.state === "suspended") {
      audioContext.resume().catch((error) => {
        console.error("[Playback] Error resuming audio context:", error);
      });
      return;
    }

    // 停止之前的源（如果存在）
    if (source) {
      try {
        source.stop(0);
        source.disconnect();
      } catch {
        // 忽略已停止的源错误
      }
    }

    // 创建新的音频源
    source = audioContext.createBufferSource();
    mapSource.set(uuid, source);

    source.buffer = audioBufferCache;
    source.connect(audioContext.destination);
    source.start(0);

    // 播放结束处理
    source.onended = function () {
      const loop = mapAudioLoop.get(uuid);
      if (loop) {
        // 循环播放：延迟 200ms 后重新播放
        setTimeout(function () {
          if (mapSource.get(uuid) === source) {
            playAudioBuffer(uuid, onBefore, onEnded);
          }
        }, 200);
      } else {
        // 正常结束
        if (source) {
          try {
            source.disconnect();
          } catch {
            // 忽略断开连接错误
          }
        }
        mapSource.set(uuid, null);
        if (onEnded) {
          onEnded();
        }
        if (debug) {
          console.log("[Playback] Playback finished, uuid:", uuid);
        }
      }
    };
  } catch (error) {
    console.error("[Playback] Error playing audio buffer:", error);
    if (onEnded) {
      onEnded();
    }
  }
}

// ============================================================================
// 启动初始化
// ============================================================================

// 等待 DOM 加载完成后再初始化
if (typeof window !== "undefined" && typeof module === "undefined") {
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initPlayback);
  } else {
    // DOM 已经加载完成
    initPlayback();
  }
}

// 导出函数供测试使用（在 Node.js 环境中）
if (typeof module !== "undefined" && module.exports) {
  module.exports = {
    add_content_block,
    get_current_lastNode,
    deleteAllBlocks,
    initDeleteAllButton,
    initPlayback,
    _createMsgDiv,
    _createContentElement,
    _createSysMsgElement,
    createLoopCheckbox,
    createPlayerPannel,
    btnStopClicked,
    downloadAudio,
    audioBufferToMp3,
    playAudioBuffer,
    // 导出常量供其他模块使用
    ClassNameForTxtAreaButton,
  };
}
