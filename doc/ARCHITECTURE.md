# ELA Extension System Architecture Documentation

[中文版本](./ARCHITECTURE.zh.md)

## Table of Contents

- [1. System Overview](#1-system-overview)
- [2. Architecture Design](#2-architecture-design)
- [3. Core Modules](#3-core-modules)
- [4. Data Flow](#4-data-flow)
- [5. Technology Stack](#5-technology-stack)
- [6. Build & Deployment](#6-build--deployment)
- [7. Security Considerations](#7-security-considerations)

---

## 1. System Overview

### 1.1 Project Introduction

ELA (Everyday Language Assistant) is a Chrome Extension-based language assistant that leverages OpenAI's TTS (Text-to-Speech) and LLM (Large Language Model) technologies to provide users with:

- **Text-to-Speech**: Convert selected text to speech playback
- **Translation**: Translate English to Chinese
- **Word Lookup**: Detailed explanations of English words
- **Custom Functions**: User-configurable custom AI action buttons

### 1.2 System Features

- Based on Chrome Extension Manifest V3
- Side Panel interface support
- Real-time text selection and content synchronization
- Streaming AI response processing
- Audio playback control (play, pause, stop, loop)
- English and Chinese UI; speech and custom AI actions for multiple languages
- Configurable AI models and parameters

---

## 2. Architecture Design

### 2.1 Overall Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                         Chrome Browser                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│ ┌──────────────┐      ┌───────────────┐      ┌───────────────┐  │
│ │ Web Page     │ ───► │ Content       │ ───► │ Side Panel    │  │
│ │ (User View)  │      │ Script        │      │ (Main UI)     │  │
│ └──────────────┘      └───────┬───────┘      └───────┬───────┘  │
│                               │                      │          │
│                               │      ┌───────────────┤          │
│                               ▼      ▼               │          │
│                       ┌──────────────────────┐       │          │
│                       │ Chrome Storage       │       │          │
│                       │ (Local Storage)      │       │          │
│                       └──────────────────────┘       │          │
│                                  │                   │          │
│                                  ↕                   │          │
│                       ┌──────────────────────┐       │          │
│                       │ Background           │       │          │
│                       │ Service Worker       │       │          │
│                       └──────────────────────┘       │          │
│                                                      │HTTPS/WSS │
│                                                      │          │
└──────────────────────────────────────────────────────┼──────────┘
                                                       │
                                                       ▼
                                       ┌──────────────────────────┐
                                       │ API Services             │
                                       │ Realtime / Chat API      │
                                       │ Custom endpoints         │
                                       └──────────────────────────┘
```

The side panel makes API requests directly, without an ELA backend. Background listens to runtime messages but does not forward selected text to the side panel.

### 2.2 Module Hierarchy

```
ELA Extension
│
├── Background Service Worker (background.js)
│   ├── Extension lifecycle management
│   ├── Storage initialization
│   └── Badge and side panel behavior management
│
├── Content Script (content.js)
│   ├── Text selection monitoring
│   ├── Message sending
│   └── State synchronization
│
├── Side Panel (sidepanel.js)
│   ├── UI management
│   ├── State management
│   └── Message handling
│
├── Playback Module (playback.js)
│   ├── Content block management
│   ├── Audio playback control
│   └── UI creation
│
├── Chat Action Module (chataction.js)
│   ├── Custom button management
│   ├── AI response display
│   └── Streaming response handling
│
├── API Module (api.js)
│   ├── TTS API calls
│   ├── Chat API calls
│   └── Streaming response handling
│
├── Realtime TTS Module (realtime-tts.js)
│   ├── Temporary credentials and WebSocket sessions
│   ├── PCM audio collection and WAV packaging
│   └── Cancellation, timeouts and cleanup
│
├── Storage Module (storage.js)
│   ├── Storage operation encapsulation
│   ├── Batch operations
│   └── Listener management
│
├── Options Page (options.js)
│   ├── Configuration management
│   ├── TTS settings
│   ├── Chat settings
│   └── Action Items configuration
│
└── Constants (const.js)
    ├── Default configuration
    ├── Model options
    └── Debug configuration
```

---

## 3. Core Modules

### 3.1 Background Service Worker

**File**: `src/background.js`

**Responsibilities**:
- Extension installation/update initialization
- Extension badge state management
- Monitor storage changes and update UI
- Handle extension lifecycle events

**Key Functions**:
```javascript
// Initialize extension configuration
initializeExtension()
  - Initialize storage default values
  - Call migrateTTSConfig() for legacy OpenAI speech settings
  - Set side panel behavior
  - Update badge state

// Storage listener
createStorageListener('onoff', callback)
  - Monitor on/off state changes
  - Update badge display
```

### 3.2 Content Script

**File**: `src/scripts/content.js`

**Responsibilities**:
- Injected into all web pages
- Monitor user text selection
- Send selected text to extension

**Key Functions**:
```javascript
// Text selection handling
handleTextSelection()
  - Get selected text
  - Check if extension is enabled
  - Send message to sidepanel

// State synchronization
initializeState()
  - Read onoff state from storage
  - Monitor storage changes
  - Update local state
```

**Message Format**:
```javascript
{
  type: "selectedText",
  msg: "Selected text content",
  isTopFrame: true/false
}
```

### 3.3 Side Panel

**File**: `src/sidepanels/sidepanel.js`

**Responsibilities**:
- Manage side panel UI
- Handle messages from content script
- Manage configuration state
- Initialize sub-modules

**Key Functions**:
```javascript
// Initialization
init()
  - Initialize UI elements
  - Load configuration
  - Set up storage listeners
  - Initialize buttons and message listeners

// Message handling
setupMessageListeners()
  - Receive selectedText messages
  - Create content blocks
  - Respond to messages

// Configuration management
initConfig()
  - Migrate legacy OpenAI speech settings and load TTS configuration
  - Load Chat configuration
  - Load Action Items
```

### 3.4 Playback Module

**File**: `src/sidepanels/playback.js`

**Responsibilities**:
- Manage content block creation and deletion
- Control audio playback (play, pause, stop)
- Manage audio resources (AudioContext, AudioBuffer)
- Provide audio download functionality (MP3 format)

**Key Functions**:
```javascript
// Content block management
add_content_block(msg)
  - Create new content block
  - Insert at top of container
  - Initialize resource mappings

// Audio playback
onTTSReqSuccess(data, request)
  - Check that the request is still active
  - Create AudioContext and decode the complete audio
  - Cache AudioBuffer and start playback

playAudioBuffer(uuid, onBefore, onEnded)
  - Use the existing AudioContext and AudioBuffer
  - Resume paused playback or create an audio source
  - Handle loop playback

// Audio download
downloadAudio(uuid)
  - Convert AudioBuffer to MP3 format
  - Create download link
  - Trigger file download

audioBufferToMp3(audioBuffer)
  - Encode AudioBuffer to MP3 using lamejs
  - Support mono and stereo
  - Return MP3 ArrayBuffer

// Resource management
btnStopClicked(uuid)
  - Cancel pending synthesis and ignore stale decode callbacks
  - Stop audio playback
  - Clean up AudioContext
  - Clear cache
```

**Resource Mappings**:
- `mapAudioContext`: Store AudioContext for each content block
- `mapAudioBufferCache`: Cache audio data
- `mapSource`: Current playing audio source
- `mapMsg`: Text content
- `mapAudioLoop`: Loop playback settings
- `mapPendingAudio`: Pending synthesis/decode request and cancellation function per content block

### 3.5 Chat Action Module

**File**: `src/sidepanels/chataction.js`

**Responsibilities**:
- Create custom action buttons
- Handle AI function calls
- Display AI responses (supports streaming)
- Provide copy and clear functionality

**Key Functions**:
```javascript
// Custom panel creation
createCustomPannel(uuid)
  - Create response display area
  - Create action button panel
  - Create menu buttons (copy/clear)

// AI call
fetchChat(msg, prompt, onSuccess, onError)
  - Call Chat API
  - Handle streaming responses
  - Update UI state
```

### 3.6 API Module

**File**: `src/sidepanels/api.js`

**Responsibilities**:
- Encapsulate TTS API calls
- Encapsulate Chat API calls
- Handle streaming responses

**Key Functions**:
```javascript
// TTS API
fetchAudio(msg, onSuccess, onError)
  - Delegate wss: endpoints to realtimeTTS.synthesize()
  - Use Speech-compatible HTTP POST for other endpoints
  - Deliver the audio ArrayBuffer through the success callback
  - Return a cancellation function once started; report failures through onError

// Chat API
fetchChat(msg, prompt, onSuccess, onError, stream)
  - POST request to Chat endpoint
  - Official OpenAI requests send model, messages and stream, using model defaults
  - Custom providers retain temperature/top_p = 1 and frequency/presence_penalty = 0
  - Support streaming and non-streaming responses
  - Error handling

// Streaming response handling
streamResponseRead(reader, afterGetContent, onDone)
  - Read stream data
  - Buffer incomplete SSE lines across network chunks and accept CRLF line endings
  - Parse JSON
  - Update content in real-time
```

### 3.7 Storage Module

**File**: `src/scripts/storage.js`

**Responsibilities**:
- Encapsulate Chrome Storage API
- Provide unified storage operation interface
- Manage storage listeners

**Key Functions**:
```javascript
// Basic operations
getStorageValue(key)
setStorageValue(key, value)
getStorageValues(keys)
setStorageValues(values)
removeStorageValue(key)
clearStorage()

// Initialization
initStorageValue(key, defaultValue)
initStorageValues(config)

// Migration (called during Background, Side Panel and Options initialization)
migrateTTSConfig()
  - Migrate matching legacy OpenAI Speech endpoints and models to Realtime defaults
  - Replace unsupported voices with marin
  - Preserve custom service settings

migrateChatConfig()
  - Migrate removed legacy choices to gpt-6-luna on the official Chat Completions endpoint
  - Preserve gpt-5.4-mini, new models, unknown IDs and custom service settings
  - Initialize missing model settings; repeated migration makes no further writes

// Listeners
createStorageListener(keys, callback)
  - Create filtered storage listener
  - Return removal function
```

**Storage Keys**:
- `onoff`: On/off state
- `auth_token`: API Key
- `tts_endpoint`: TTS API endpoint
- `tts_model`: TTS model
- `tts_voice`: TTS voice
- `chat_endpoint`: Chat API endpoint
- `chat_model`: Chat model
- `action_items`: Custom action button configuration

### 3.8 Options Page

**File**: `src/options/options.js`

**Responsibilities**:
- Manage extension configuration interface
- Configure TTS parameters
- Configure Chat parameters
- Manage Action Items

**Key Functions**:
```javascript
// TTS configuration
initTTSEndpoint(form)
initTTSModel(form)
initTTSVoice(form)
initAPIKey(form)

// Chat configuration
initChatEndpoint(form)
initChatModel(form)

// Action Items configuration
initActionItems(form)
  - Load existing configuration
  - Support add/delete/edit
  - Save configuration
```

### 3.9 Constants

**File**: `src/scripts/const.js`

**Responsibilities**:
- Define all constants
- Default configuration values
- Model option lists
- Debug configuration

**Key Constants**:
```javascript
// Debug
const debug = process.env.NODE_ENV !== "production"

// Default values
const defaultOnoff = false
const default_auth_token = "Your-OpenAI-API-Key"
const default_tts_endpoint = "wss://api.openai.com/v1/realtime"
const default_tts_model = "gpt-realtime-2.1-mini"
const default_tts_voice = "marin"
const default_chat_endpoint = "https://api.openai.com/v1/chat/completions"
const default_chat_model = "gpt-6-luna"

// Option lists
const arrTTSModel = [...]
const arrTTSVoice = [...]
const arrChatModel = ["gpt-6-luna", "gpt-6.2-sol", "gpt-5.4-mini"]
const default_action_items = [...]
```

### 3.10 Realtime TTS Module

**File**: `src/sidepanels/realtime-tts.js`

**Responsibilities**:
- Request temporary credentials and manage isolated WebSocket sessions
- Collect PCM audio and package it as WAV
- Handle cancellation, timeouts, errors and cleanup

**Key Functions**:
```javascript
// Speech generation
synthesize({ endpoint, model, voice, apiKey, text }, onSuccess, onError)
  - Request a temporary credential from the HTTPS /client_secrets endpoint using the API key
  - Validate the credential and expiry, then establish a WebSocket
  - Configure the session and confirm model, voice and audio format
  - Submit text and collect audio chunks by response ID
  - Deliver WAV ArrayBuffer through onSuccess after the response completes
  - Return a cancellation function; clean up request, connection, timer and chunks on completion

// Audio packaging
pcmToWav(chunks)
  - Validate and merge PCM chunks
  - Add a mono, 16-bit, 24 kHz WAV header
  - Return ArrayBuffer
```

Each generation uses an isolated session with text input and no microphone. Connection setup has a 30-second timeout; after requesting generation, each audio chunk resets a 60-second waiting timer.

---

## 4. Data Flow

### 4.1 Text Selection Flow

```
User selects text
    │
    ▼
Content Script listens to mouseup event
    │
    ▼
Check onoff state
    │
    ▼
Get selected text
    │
    ▼
Send message using chrome.runtime.sendMessage()
    │
    ▼
Side Panel receives message
    │
    ▼
Call add_content_block()
    │
    ▼
Create content block UI
    │
    ▼
Display in side panel
```

### 4.2 TTS Playback Flow

```
User clicks play button
    │
    ▼
Playback Module checks this block's cache
    │
    ├─ Has cache ──► Play directly
    │
    └─ No cache ──► Call fetchAudio()
            │
            ▼
        api.js calls realtimeTTS.synthesize()
            │
            ▼
        Request temporary credential over HTTPS
            │
            ▼
        Establish and configure Realtime WebSocket
            │
            ▼
        Submit text and receive PCM audio chunks
            │
            ▼
        Confirm complete response and package WAV
            │
            ▼
        Deliver WAV ArrayBuffer
            │
            ▼
        Create AudioContext
            │
            ▼
        Decode audio data
            │
            ▼
        Cache to mapAudioBufferCache
            │
            ▼
        Enable playback controls and download
            │
            ▼
        Play audio
            │
            ▼
        Handle loop playback
```

This is the default Realtime flow. Custom Speech-compatible HTTP endpoints still return an audio ArrayBuffer through POST, then use the same decoding and playback flow.

Playback starts after complete audio generation. Generation can be cancelled; stopping, deleting a block or editing its text invalidates the previous request.

### 4.3 Audio Download Flow

```
User clicks download button
    │
    ▼
Check if audio cache exists
    │
    ├─ No cache ──► Show error message
    │
    └─ Has cache ──► Call audioBufferToMp3()
            │
            ▼
        Encode AudioBuffer to MP3
            │
            ▼
        Create Blob with MP3 data
            │
            ▼
        Create download link
            │
            ▼
        Trigger file download
            │
            ▼
        Clean up URL object
```

### 4.4 Chat Function Flow

```
User clicks custom button
    │
    ▼
Chat Action Module gets message and prompt
    │
    ▼
Call fetchChat()
    │
    ▼
API Module sends request
    │
    ▼
OpenAI Chat API (streaming response)
    │
    ▼
streamResponseRead() reads stream
    │
    ▼
Update textarea content in real-time
    │
    ▼
Display complete, enable copy/clear buttons
```

### 4.5 Configuration Update Flow

```
User modifies configuration in Options Page
    │
    ▼
Options Module saves to Storage
    │
    ▼
Chrome Storage triggers onChanged event
    │
    ▼
Background and Side Panel listeners trigger
    │
    ▼
Update local state variables
    │
    ▼
Update UI display
```

---

## 5. Technology Stack

### 5.1 Core Technologies

- **Chrome Extension Manifest V3**: Extension framework
- **JavaScript (ES6+)**: Main programming language
- **Chrome Storage API**: Data persistence
- **Chrome Side Panel API**: Side panel interface
- **Web Audio API**: Audio playback
- **Fetch API**: HTTP requests
- **WebSocket API**: Realtime sessions and audio events
- **Streams API**: Streaming data processing

### 5.2 Build Tools

- **Parcel**: Bundler
- **Tailwind CSS**: CSS framework
- **ESLint**: Code linting
- **Prettier**: Code formatting
- **Jest**: Unit testing

### 5.3 External Dependencies

- **OpenAI API**: 
  - Realtime API (speech generation)
  - Chat API (GPT models)
- **Marked**: Markdown parsing (optional)
- **lamejs**: MP3 audio encoding library (for audio download functionality)

### 5.4 Development Tools

- **Chrome DevTools**: Debugging tools
- **Git**: Version control
- **npm**: Package management

---

## 6. Build & Deployment

### 6.1 Project Structure

```
ela-extension/
├── src/                    # Source code
│   ├── background.js       # Service Worker
│   ├── manifest.json       # Extension manifest
│   ├── scripts/            # Shared scripts
│   │   ├── const.js        # Constants
│   │   ├── content.js      # Content Script
│   │   ├── storage.js      # Storage utilities
│   │   └── ...
│   ├── sidepanels/         # Side panel related
│   │   ├── sidepanel.js    # Main logic
│   │   ├── playback.js     # Playback module
│   │   ├── api.js          # API calls
│   │   ├── realtime-tts.js # Realtime speech generation
│   │   └── chataction.js   # Chat actions
│   ├── options/            # Options page
│   ├── css/                # Stylesheets
│   └── images/             # Image resources
├── dist/                   # Build output
├── cfg/                    # Configuration files
├── doc/                    # Documentation
├── sh/                     # Script files
└── package.json            # Project configuration
```

### 6.2 Build Process

```bash
# Development mode
npm run watch
  - Sync version number
  - Build CSS
  - Copy assets
  - Watch for file changes

# Production build
npm run build
  - Sync version number
  - Production CSS
  - Parcel bundling
  - Copy assets

# Package for release
npm run pack
  - Clean old files
  - Build project
  - Package ZIP
```

### 6.3 Build Scripts

- `sync-version.sh`: Sync version number from `src/manifest.json` to `package.json`
- `copy-assets.sh`: Copy static assets to dist
- `zip.sh`: Package extension as ZIP file

### 6.4 Deployment Process

1. **Development**: Use `npm run watch` for development
2. **Testing**: Load `dist` directory in Chrome for testing
3. **Build**: Run `npm run build` to generate production version
4. **Package**: Run `npm run pack` to generate ZIP file
5. **Publish**: Upload ZIP to Chrome Web Store

---

## 7. Security Considerations

### 7.1 Data Security

- **API Key Storage**: Stored in Chrome Storage Local and sent to the configured API service, OpenAI by default, without an ELA backend.
- **Realtime Authentication**: The stored key obtains a temporary credential for the WebSocket. Temporary credentials are not persisted. Chat and custom Speech HTTP requests use the stored key.
- **Sensitive Information**: API Key masked in logs
- **Input Validation**: Speech requests check for non-empty text and required settings; Realtime validates the endpoint protocol, temporary credential and audio format.

### 7.2 XSS Protection

- **Text Content**: Use `textContent` instead of `innerHTML`
- **SVG Icons**: Only use predefined constant SVGs
- **User Input**: User text and error messages are assigned as text rather than executed as HTML.

### 7.3 Permission Management

**manifest.json permissions**:
```json
{
  "permissions": ["storage", "sidePanel"]
}
```

- Principle of least privilege
- Only request necessary permissions
- No `host_permissions` are currently declared.
- Content scripts use `content_scripts.matches: ["<all_urls>"]` and `all_frames: true` to monitor selections in matching pages and frames where the browser permits injection. This is separate from API request host permissions.

### 7.4 Error Handling

- Unified error handling mechanism
- User-friendly error messages
- Detailed debug logs (development mode only)

---

## 8. Extension Points

### 8.1 Configurable Items

- TTS models and voices
- Chat models
- Custom Action Items (up to 6)
- API endpoints (supports custom)

### 8.2 Internationalization

- Supports English and Chinese
- Uses Chrome i18n API
- Message files: `_locales/en/messages.json`, `_locales/zh_CN/messages.json`

### 8.3 Testing

- Unit tests: Jest
- Test files: `src/__tests__/`
- Coverage target: > 80%

---

## 9. Performance Optimization

### 9.1 Audio Caching

- Audio data cached to `mapAudioBufferCache`
- Cache by content block UUID for resume, replay and download; identical text in separate blocks does not share a cache.
- Stopping playback, editing text or deleting a block clears its cache.

### 9.2 Streaming Responses

- Chat API uses streaming responses
- Real-time UI updates for better user experience

### 9.3 Resource Management

- Timely cleanup of AudioContext
- Cancel pending speech requests and ignore stale callbacks
- Close WebSocket and clear timers and audio chunks when Realtime requests end
- Clean up related resources when deleting content blocks

---

## 10. Future Improvements

### 10.1 Planned Features

- [ ] Support more languages
- [ ] History functionality
- [ ] Export functionality
- [ ] Customizable shortcuts
- [ ] Theme switching

### 10.2 Technical Improvements

- [ ] TypeScript migration
- [ ] Modular refactoring (ES Modules)
- [ ] State management optimization
- [ ] Performance monitoring

---

## Appendix

### A. Related Documentation

- [Developer Guide](./DEVELOPMENT.md)
- [Changelog](../CHANGELOG.md)

### B. External Resources

- [Chrome Extension Documentation](https://developer.chrome.com/docs/extensions/)
- [OpenAI API Documentation](https://platform.openai.com/docs)
- [Web Audio API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Audio_API)

---

**Document Version**: 1.0  
**Last Updated**: 2026-11-30  
**Maintainer**: ELA Extension Team
