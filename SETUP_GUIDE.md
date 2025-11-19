# Video Calling Application (Microsoft Teams Clone)

A real-time video calling application built with **FastAPI**, **WebRTC**, and **WebSockets**. Supports multiple participants, real-time video/audio streaming, and works like Microsoft Teams.

## 🎯 Features

- **Real-time Video Calls** - Peer-to-peer video streaming
- **Multi-Participant** - Support for 3+ users in same room
- **Audio Streaming** - Crystal clear audio with echo cancellation
- **Mute Control** - Mute/unmute microphone
- **Video Control** - Start/stop camera
- **Room-based** - Multiple rooms, each with independent calls
- **Web-based** - No installation needed, just open in browser
- **Responsive UI** - Works on desktop and tablets

## 🏗️ Architecture

```
Browser Client 1 ─┐
                 ├─ WebSocket ─ FastAPI Server ─ WebSocket ─ Browser Client 2
Browser Client 3 ┘
                        ↓
                   WebRTC Mesh
                (Peer-to-Peer Streams)
```

## 📋 Requirements

- Python 3.8+
- Modern browser (Chrome, Firefox, Edge, Safari)
- Microphone & Camera

## 🚀 Quick Start

### 1. Setup Virtual Environment

```bash
cd video-calling-app/server
python -m venv .venv
.\.venv\Scripts\Activate.ps1  # On Windows PowerShell
source .venv/bin/activate      # On Mac/Linux
```

### 2. Install Dependencies

```bash
pip install -r requirements.txt
```

### 3. Start Server

```bash
python -m uvicorn main:app --host 0.0.0.0 --port 8000 --reload
```

Server will start at: `http://localhost:8000`

### 4. Open in Browser

**Same Machine (Two Browsers):**
```
Browser 1: http://localhost:8000
Browser 2: http://localhost:8000 (incognito/private)
```

**Different Machines (Same Network):**
```
Machine 1: http://localhost:8000
Machine 2: http://192.168.x.x:8000  # Replace with actual IP
```

## 📱 How to Use

1. **Enter Room Name** - Type any name (e.g., "meeting-1")
2. **Click "Join Room"** - Allow camera/microphone when prompted
3. **Wait 2-3 Seconds** - WebRTC connection establishing
4. **See Your Video** - "You" box shows your camera feed
5. **Other Joins** - Open same room in another browser/machine
6. **See Remote Video** - "Remote" box shows their camera
7. **Start Talking** - Audio automatically enabled
8. **Controls Available:**
   - 🎤 **Mute** - Toggle microphone
   - 📹 **Stop Video** - Toggle camera
   - 📞 **End Call** - Disconnect

## 🔧 Configuration

### Change Port
```bash
python -m uvicorn main:app --port 9000
```

## 🌐 Cross-Device (Different Machines)

### Using Firefox (Recommended for HTTP)
1. Server machine: `http://localhost:8000`
2. Client machine: `http://SERVER_IP:8000`
3. Firefox allows camera on HTTP

### Using Chrome + HTTPS
Generate certificates:
```bash
python setup_https.py
python main_https.py
```
Then access: `https://SERVER_IP:8000`

## 📂 Project Structure

```
video-calling-app/
├── server/
│   ├── main.py                 # FastAPI server
│   ├── requirements.txt        # Dependencies
│   └── .venv/                 # Virtual environment
├── static/
│   ├── index.html             # UI template
│   ├── styles.css             # Styling
│   └── app.js                 # WebRTC + Signaling
├── PROJECT_STATUS.md          # Project status & checklist
└── README.md                  # This file
```

## 🧪 Testing

### Same Machine Test
```bash
# Terminal 1: Start server
cd server && python -m uvicorn main:app --port 8000

# Browser 1: http://localhost:8000 (Enter room: "test")
# Browser 2: http://localhost:8000 (incognito, Enter room: "test")
# Result: Both should show video ✅
```

### Different Machines Test
```bash
# Server machine: http://localhost:8000 or http://IP:8000
# Client machine: http://SERVER_IP:8000
# Use Firefox if Chrome blocks camera on HTTP
```

## 🎯 What Works Now

✅ **Fully Working on Same Machine (localhost)**
- Video call between two browsers
- Audio streaming
- Mute/Stop Video controls
- Real-time peer connection

⚠️ **Partially Working on Different Machines**
- Firefox: 100% working
- Chrome: Needs HTTPS (security policy)
- WebRTC connection: Working ✅
- Camera permission: Issue on HTTP + different IPs

## 🚀 Next Steps

1. **For Testing:** Use Firefox on different machines (no setup needed)
2. **For Production:** Setup HTTPS with proper SSL certificate
3. **For Internet:** Add TURN server (coturn)
4. **Enhancements:** Screen sharing, recording, chat

## 📚 Technology Stack

- **Backend:** FastAPI + Uvicorn
- **Signaling:** WebSockets
- **P2P:** WebRTC
- **Frontend:** HTML5 + CSS3 + JavaScript

---

**Your video calling app is ready! 🎥**

See `PROJECT_STATUS.md` for detailed testing checklist.
