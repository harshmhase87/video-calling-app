// DOM Elements
let localVideo = document.getElementById('localVideo');
let remoteVideo = document.getElementById('remoteVideo');
let joinBtn = document.getElementById('joinBtn');
let leaveBtn = document.getElementById('leaveBtn');
let roomInput = document.getElementById('roomInput');
let toggleMicBtn = document.getElementById('toggleMic');
let toggleCamBtn = document.getElementById('toggleCam');
let hangupBtn = document.getElementById('hangup');
let statusDiv = document.getElementById('status');

// State variables
let peerConnections = {}; // Map of peerId -> RTCPeerConnection
let ws = null;
let localStream = null;
let isMuted = false;
let camOff = false;
let currentRoom = null;
let myPeerId = null;
let remoteStreams = {}; // Map of peerId -> MediaStream

// STUN/TURN servers
const ICE_SERVERS = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' }
  ]
};

// Utility functions
function showStatus(message, type = 'info') {
  statusDiv.textContent = message;
  statusDiv.className = `status active ${type}`;
  setTimeout(() => {
    statusDiv.classList.remove('active');
  }, 4000);
}

function log(msg) {
  console.log(`[${new Date().toLocaleTimeString()}] ${msg}`);
}

// Get local media stream
async function startLocalStream() {
  try {
    // Check if mediaDevices is available
    let getUserMedia = null;
    
    if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
      getUserMedia = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    } else if (navigator.webkitGetUserMedia) {
      getUserMedia = navigator.webkitGetUserMedia.bind(navigator);
    } else if (navigator.mozGetUserMedia) {
      getUserMedia = navigator.mozGetUserMedia.bind(navigator);
    }
    
    if (!getUserMedia) {
      throw new Error('Browser does not support media capture');
    }

    // Try to get media with simple constraints first
    try {
      localStream = await getUserMedia({ 
        video: true,
        audio: true
      });
      log('Got video + audio stream');
    } catch (e1) {
      log('Video+Audio failed: ' + e1.message);
      // Try with video only
      try {
        localStream = await getUserMedia({ 
          video: true,
          audio: false
        });
        log('Got video only stream');
        showStatus('⚠️ Audio not available', 'info');
      } catch (e2) {
        log('Video failed: ' + e2.message);
        // Try with audio only
        try {
          localStream = await getUserMedia({ 
            video: false,
            audio: true
          });
          log('Got audio only stream');
          showStatus('⚠️ Video not available', 'info');
        } catch (e3) {
          log('Audio failed: ' + e3.message);
          throw new Error(e3.message);
        }
      }
    }
    
    if (localStream && localStream.getTracks().length > 0) {
      localVideo.srcObject = localStream;
      localVideo.play().catch(e => log('Play error: ' + e.message));
      showStatus('✓ Camera & Mic enabled', 'success');
      log('Local stream acquired with ' + localStream.getTracks().length + ' tracks');
      return true;
    } else {
      throw new Error('No tracks in stream');
    }
  } catch (error) {
    log('Error accessing media devices: ' + error.message);
    showStatus('❌ Camera/Mic Error: ' + error.message, 'error');
    throw error;
  }
}

// Create RTCPeerConnection for specific peer
function createPeerConnection(peerId) {
  try {
    log(`Creating peer connection with ${peerId}`);
    
    const pc = new RTCPeerConnection(ICE_SERVERS);
    peerConnections[peerId] = pc;
    
    // Add local tracks
    if (localStream) {
      localStream.getTracks().forEach(track => {
        log(`Adding ${track.kind} track to peer ${peerId}`);
        pc.addTrack(track, localStream);
      });
    }

    // Handle remote track
    pc.ontrack = (evt) => {
      log(`Received ${evt.track.kind} from ${peerId}`);
      if (evt.streams && evt.streams.length > 0) {
        remoteStreams[peerId] = evt.streams[0];
        // Display first remote stream in main video
        if (Object.keys(remoteStreams).length === 1) {
          remoteVideo.srcObject = remoteStreams[peerId];
          remoteVideo.play();
        }
      }
    };

    // Handle ICE candidates
    pc.onicecandidate = (evt) => {
      if (evt.candidate) {
        log(`Sending ICE candidate to ${peerId}`);
        ws.send(JSON.stringify({ 
          type: 'ice', 
          to: peerId,
          from: myPeerId,
          candidate: evt.candidate 
        }));
      }
    };

    // Connection state monitoring
    pc.onconnectionstatechange = () => {
      log(`Connection state with ${peerId}: ${pc.connectionState}`);
      if (pc.connectionState === 'failed' || pc.connectionState === 'disconnected') {
        showStatus(`❌ Connection lost with peer`, 'error');
        closePeerConnection(peerId);
      }
    };

    pc.oniceconnectionstatechange = () => {
      log(`ICE connection state with ${peerId}: ${pc.iceConnectionState}`);
    };

    return pc;
  } catch (error) {
    log('Error creating peer connection: ' + error.message);
    showStatus('❌ Error creating connection', 'error');
    throw error;
  }
}

// Close specific peer connection
function closePeerConnection(peerId) {
  if (peerConnections[peerId]) {
    peerConnections[peerId].close();
    delete peerConnections[peerId];
    delete remoteStreams[peerId];
    log(`Closed connection with ${peerId}`);
  }
}

// Setup WebSocket connection
function setupWebSocket(room) {
  return new Promise((resolve, reject) => {
    // Always use HTTP/WS for now (avoid HTTPS complexity)
    const wsUrl = `ws://${location.host}/ws/${encodeURIComponent(room)}`;
    
    log('Connecting to WebSocket: ' + wsUrl);
    ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      log('WebSocket connected');
      showStatus('✓ Connected to room: ' + room, 'success');
      resolve(ws);
    };

    ws.onmessage = async (evt) => {
      try {
        const msg = JSON.parse(evt.data);
        log('Received message: ' + msg.type + ' from ' + (msg.from || 'server'));

        // Handle room info (list of peers)
        if (msg.type === 'room-info') {
          const peers = msg.peers || [];
          log('Peers in room: ' + peers.join(', '));
          
          // Create connections with all existing peers
          for (const peerId of peers) {
            if (peerId !== myPeerId && !peerConnections[peerId]) {
              createPeerConnection(peerId);
              // I will send offer to existing peers
              setTimeout(async () => {
                try {
                  const offer = await peerConnections[peerId].createOffer();
                  await peerConnections[peerId].setLocalDescription(offer);
                  ws.send(JSON.stringify({ 
                    type: 'offer', 
                    to: peerId,
                    from: myPeerId,
                    sdp: peerConnections[peerId].localDescription 
                  }));
                  log('Sent offer to ' + peerId);
                } catch (error) {
                  log('Error creating offer: ' + error.message);
                }
              }, 300);
            }
          }
          return;
        }

        // Handle new peer joined
        if (msg.type === 'peer-joined') {
          const peerId = msg.peerId;
          log('New peer joined: ' + peerId);
          if (peerId !== myPeerId && !peerConnections[peerId]) {
            createPeerConnection(peerId);
            // New peer will send offer, I will answer
          }
          return;
        }

        // Handle offer
        if (msg.type === 'offer') {
          const peerId = msg.from;
          log('Received offer from ' + peerId);
          
          if (!peerConnections[peerId]) {
            createPeerConnection(peerId);
          }
          
          const pc = peerConnections[peerId];
          try {
            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            ws.send(JSON.stringify({ 
              type: 'answer', 
              to: peerId,
              from: myPeerId,
              sdp: pc.localDescription 
            }));
            log('Sent answer to ' + peerId);
          } catch (error) {
            log('Error handling offer: ' + error.message);
          }
          return;
        }

        // Handle answer
        if (msg.type === 'answer') {
          const peerId = msg.from;
          log('Received answer from ' + peerId);
          
          if (peerConnections[peerId]) {
            try {
              await peerConnections[peerId].setRemoteDescription(
                new RTCSessionDescription(msg.sdp)
              );
              log('Remote description set for ' + peerId);
            } catch (error) {
              log('Error setting remote description: ' + error.message);
            }
          }
          return;
        }

        // Handle ICE candidate
        if (msg.type === 'ice') {
          const peerId = msg.from;
          if (peerConnections[peerId]) {
            try {
              await peerConnections[peerId].addIceCandidate(
                new RTCIceCandidate(msg.candidate)
              );
              log('Added ICE candidate from ' + peerId);
            } catch (e) {
              log('Warning: ICE candidate addition failed: ' + e.message);
            }
          }
          return;
        }

      } catch (error) {
        log('Error processing WebSocket message: ' + error.message);
        showStatus('Error: ' + error.message, 'error');
      }
    };

    ws.onerror = (error) => {
      log('WebSocket error: ' + error);
      showStatus('❌ WebSocket error', 'error');
      reject(error);
    };

    ws.onclose = () => {
      log('WebSocket closed');
    };
  });
}

// Join room
joinBtn.onclick = async () => {
  const room = roomInput.value.trim();
  if (!room) {
    showStatus('❌ Please enter a room name', 'error');
    return;
  }

  try {
    // Disable button immediately
    joinBtn.disabled = true;
    showStatus('⏳ Joining room...', 'info');
    
    currentRoom = room;
    myPeerId = 'peer-' + Date.now() + '-' + Math.random().toString(36).substr(2, 9);
    log('My peer ID: ' + myPeerId);
    
    // Start local stream FIRST (with retries)
    if (!localStream) {
      log('Starting local stream...');
      let streamSuccess = false;
      for (let i = 0; i < 2; i++) {
        try {
          await startLocalStream();
          streamSuccess = true;
          break;
        } catch (error) {
          log('Stream attempt ' + (i + 1) + ' failed');
          if (i === 0) {
            await new Promise(r => setTimeout(r, 1000));
          }
        }
      }
      if (!streamSuccess) {
        log('Could not get media stream, continuing anyway...');
        showStatus('⚠️ No camera/mic, but connecting...', 'info');
      }
    }

    // Then setup WebSocket
    log('Setting up WebSocket...');
    await setupWebSocket(room);

    // Update UI
    leaveBtn.disabled = false;
    hangupBtn.disabled = false;
    toggleMicBtn.disabled = false;
    toggleCamBtn.disabled = false;
    roomInput.disabled = true;
    
    showStatus('✓ Joined room: ' + room, 'success');
  } catch (error) {
    log('Error joining room: ' + error.message);
    showStatus('❌ Error: ' + error.message, 'error');
    joinBtn.disabled = false;
    myPeerId = null;
  }
};

// Leave room
leaveBtn.onclick = () => {
  cleanup();
};

// Cleanup function
function cleanup() {
  if (ws) {
    ws.close();
    ws = null;
  }
  // Close all peer connections
  Object.keys(peerConnections).forEach(peerId => {
    if (peerConnections[peerId]) {
      peerConnections[peerId].close();
    }
  });
  peerConnections = {};
  remoteStreams = {};
  
  if (localStream) {
    localStream.getTracks().forEach(t => t.stop());
    localVideo.srcObject = null;
    remoteVideo.srcObject = null;
    localStream = null;
  }

  // Reset UI
  joinBtn.disabled = false;
  leaveBtn.disabled = true;
  hangupBtn.disabled = true;
  toggleMicBtn.disabled = true;
  toggleCamBtn.disabled = true;
  roomInput.disabled = false;
  isMuted = false;
  camOff = false;
  toggleMicBtn.textContent = '🎤 Mute';
  toggleCamBtn.textContent = '📹 Stop Video';
  myPeerId = null;

  showStatus('✓ Left room', 'success');
  log('Cleanup complete');
}

// Toggle microphone
toggleMicBtn.onclick = () => {
  if (!localStream) return;
  isMuted = !isMuted;
  localStream.getAudioTracks().forEach(t => t.enabled = !isMuted);
  toggleMicBtn.textContent = isMuted ? '🎤 Unmute' : '🎤 Mute';
  showStatus(isMuted ? 'Microphone muted' : 'Microphone unmuted', 'success');
  log('Microphone toggled: ' + (isMuted ? 'muted' : 'unmuted'));
};

// Toggle camera
toggleCamBtn.onclick = () => {
  if (!localStream) return;
  camOff = !camOff;
  localStream.getVideoTracks().forEach(t => t.enabled = !camOff);
  toggleCamBtn.textContent = camOff ? '📹 Start Video' : '📹 Stop Video';
  showStatus(camOff ? 'Video stopped' : 'Video started', 'success');
  log('Camera toggled: ' + (camOff ? 'off' : 'on'));
};

// Hangup
hangupBtn.onclick = () => {
  cleanup();
};

// Keyboard shortcuts
document.addEventListener('keydown', (e) => {
  if (e.code === 'KeyM' && !roomInput.disabled) {
    toggleMicBtn.click();
  } else if (e.code === 'KeyV' && !roomInput.disabled) {
    toggleCamBtn.click();
  } else if (e.code === 'Escape' && !hangupBtn.disabled) {
    hangupBtn.click();
  }
});

log('Page loaded');
