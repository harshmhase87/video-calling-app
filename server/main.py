from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from typing import Dict, Set, List
import json
import os
import uuid

app = FastAPI()

# Mount static files from the static folder
static_dir = os.path.join(os.path.dirname(__file__), "../static")

# Data structure: room_id -> {peer_id -> websocket}
rooms: Dict[str, Dict[str, WebSocket]] = {}

@app.get("/")
async def root():
    return FileResponse(os.path.join(static_dir, "index.html"))

@app.get("/{path:path}")
async def serve_static(path: str):
    file_path = os.path.join(static_dir, path)
    if os.path.isfile(file_path):
        return FileResponse(file_path)
    return FileResponse(os.path.join(static_dir, "index.html"))

@app.websocket("/ws/{room_id}")
async def websocket_endpoint(websocket: WebSocket, room_id: str):
    peer_id = f"peer-{uuid.uuid4()}"
    await websocket.accept()
    
    # Initialize room if not exists
    if room_id not in rooms:
        rooms[room_id] = {}
    
    # Add this peer to the room
    rooms[room_id][peer_id] = websocket
    print(f"[{room_id}] {peer_id} joined. Total peers: {len(rooms[room_id])}")
    
    # Send room info to new peer (list of existing peers)
    existing_peers = [pid for pid in rooms[room_id].keys() if pid != peer_id]
    try:
        await websocket.send_text(json.dumps({
            "type": "room-info",
            "peers": existing_peers,
            "yourPeerId": peer_id
        }))
    except:
        pass
    
    # Notify all other peers that new peer joined
    for other_id, other_ws in list(rooms[room_id].items()):
        if other_id != peer_id:
            try:
                await other_ws.send_text(json.dumps({
                    "type": "peer-joined",
                    "peerId": peer_id
                }))
            except:
                pass
    
    try:
        while True:
            data = await websocket.receive_text()
            try:
                msg = json.loads(data)
            except:
                continue
            
            # Forward message to specific peer (if "to" is specified)
            if "to" in msg:
                target_peer_id = msg["to"]
                if target_peer_id in rooms.get(room_id, {}):
                    target_ws = rooms[room_id][target_peer_id]
                    try:
                        await target_ws.send_text(json.dumps(msg))
                    except Exception as e:
                        print(f"Failed to send to {target_peer_id}: {e}")
            else:
                # Broadcast to all other peers in room (old behavior, for compatibility)
                for other_id, other_ws in list(rooms[room_id].items()):
                    if other_id != peer_id:
                        try:
                            await other_ws.send_text(json.dumps(msg))
                        except:
                            pass
                            
    except WebSocketDisconnect:
        print(f"[{room_id}] {peer_id} left")
        rooms[room_id].pop(peer_id, None)
        
        # Clean up empty rooms
        if not rooms[room_id]:
            del rooms[room_id]
        
        # Notify all remaining peers
        for other_id, other_ws in list(rooms.get(room_id, {}).items()):
            try:
                await other_ws.send_text(json.dumps({
                    "type": "peer-left",
                    "peerId": peer_id
                }))
            except:
                pass
