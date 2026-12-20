# P2P WebRTC Chat with FastAPI

A truly peer-to-peer secure chat application built with modern web technologies and a lightweight Python backend. 

![Preview](screen.png)

## Overview

Unlike traditional chat applications (like WhatsApp or Slack) where every message you send goes through a central company server before reaching your friend, this application uses **WebRTC Data Channels** to establish a direct, browser-to-browser connection.

The Python backend (built with FastAPI) simply serves as an initial "Matchmaker" (Signaling Server). It helps the two browsers find each other. Once connected, the chat messages are sent encrypted, directly between peers, and the Python server is no longer involved.

## Architecture

This project is divided into two parts executing simultaneously:
1. **The Signaling Server (Python/FastAPI):** Serves the HTML, CSS, and JS files, and handles WebSockets.
2. **The Clients (Browsers):** Handle the user interface, WebRTC negotiation, and establish the P2P connection.

### How it Works (Signaling & Connection Flow)

WebRTC requires an exchange of connection information (called SDP Offers/Answers and ICE Candidates) before a direct connection can be established. 

![WebRTC P2P Chat Architecture](webrtc_architecture.png)

1. **Setup Phase:** Both peers load the web app from the FastAPI server.
2. **Signaling Phase:** They connect to the Server's WebSocket (`/ws`) to securely exchange connection parameters.
3. **P2P Phase:** A direct WebRTC Data Channel is established between the two browsers. All subsequent chat messages and emoji animations are sent horizontally across this P2P channel, completely bypassing the server.

### Feature Workflows & Sequence Diagrams

#### 1. Typing Indicator (`diagrams/typing.svg`)

Manages real-time typing status over the P2P Data Channel with debounce and idle timers:

![Typing Indicator Flow](diagrams/typing.svg)

- **State Notification:** Sends `{ type: 'typing', isTyping: true }` via `RTCDataChannel` as soon as the user types into the input field.
- **Debounce & Inactivity:** Resets a 2.5-second inactivity timeout on subsequent keypresses without saturating the channel. If 2.5 seconds elapse without typing, it emits `{ type: 'typing', isTyping: false }`.
- **Automatic Reset on Send:** Immediately cancels active timers and dispatches `{ type: 'typing', isTyping: false }` before sending `{ type: 'text', content: '...' }`, hiding the typing bubble on the receiving peer.

#### 2. P2P Voice Notes (`diagrams/audio.svg`)

Enables direct peer-to-peer voice recording, segmentation, and playback:

![Audio Streaming Flow](diagrams/audio.svg)

- **Audio Capture:** Uses the HTML5 `MediaRecorder` API with `getUserMedia({ audio: true })` to capture audio streams in WebM/Opus format.
- **Chunking (16 KB):** Converts the audio `Blob` into Base64 and splits it into 16 KB chunks (`CHUNK_SIZE = 16384`) to prevent buffer overflows and respect `RTCDataChannel` message size limits.
- **Chunked Transport & Reassembly:** Sequentially transmits `{ type: 'audio_chunk', id, index, total, chunk, duration }`. The receiving peer reassembles ordered chunks into an audio Blob and creates an `ObjectURL` for native HTML5 audio playback.

#### 3. Video Playback Synchronization (`diagrams/events.svg`)

Maintains bidirectional video sync between peers for the Netflix extension (`Chat2Peer-Netflix.user.js`):

![Video Event Sync Flow](diagrams/events.svg)

- **Native Event Capture:** Detects native playback actions (`pause`, `play`, `seek`, `speed`) directly from the video player and Netflix controls.
- **P2P Sync Payload:** Dispatches action commands `{ type: 'sync', action: 'pause'|'play'|'seek'|'speed', speed: rate, time: timestamp }` through the `RTCDataChannel`.
- **Echo-Loop Prevention:** Uses an `isApplyingRemoteUpdate` (`suppressBroadcast`) flag to ignore locally fired events while applying remote commands (`player.pause()`, `player.seek()`, `player.setPlaybackRate()`), preventing infinite feedback loops between peers.

#### 4. Video Call Signaling (`diagrams/videocall.svg`)

Shows the messages exchanged to invite, accept, negotiate and end a video call, along with camera and track handling.

![Video Call Signaling Flow](diagrams/videocall.svg)

#### 5. Video Call States (`diagrams/videocall_state.svg`)

Shows the call states and transitions for invitations, acceptance, cancellation, connection and termination.

![Video Call State Diagram](diagrams/videocall_state.svg)

## Features

- **True P2P:** Messages are completely private and never pass through a central database.
- **Single-Port Design:** The FastAPI server intelligently routes both standard HTTP requests (for your web interface) and WebSocket connections on exactly the same port (default `8080`), making it incredibly easy to deploy to cloud providers like Render, AWS, or Google Cloud Run.
- **Modern UI:** Features a dark mode with animated mesh gradients and floating emoji interactions synchronized between peers.

## Running Locally

1. Create a virtual environment and install dependencies:
   ```bash
   python3 -m venv .venv
   source .venv/bin/activate
   pip install -r requirements.txt
   ```
2. Run the server:
   ```bash
   python3 server.py
   ```
3. Open two separate tabs pointing to `http://localhost:8080` and click "Enter Lounge".
