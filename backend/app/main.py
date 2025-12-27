from __future__ import annotations
from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from .routers import admin as admin_router
from .routers import participant as participant_router
from .services.quiz_manager import manager
from .db import Base, engine
import os

app = FastAPI(title="Realtime Quiz API")

origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

@app.on_event("startup")
def _create_tables():
    Base.metadata.create_all(bind=engine)

app.include_router(admin_router.router)
app.include_router(participant_router.router)

QUIZ_ADMIN_USERNAME = os.getenv("QUIZ_ADMIN_USERNAME", "admin")

@app.websocket("/ws/{roomId}")
async def websocket_endpoint(websocket: WebSocket, roomId: str):
    params = websocket.query_params
    name = params.get("name")
    if not name:
        await websocket.close(code=1008)
        return
    is_admin = name == QUIZ_ADMIN_USERNAME
    ok = await manager.register(roomId, websocket, name, is_admin)
    if not ok:
        await websocket.close(code=1008)
        return
    try:
        while True:
            data = await websocket.receive_json()
            # Relay actions and answers
            if isinstance(data, dict) and data.get('type') == 'admin:action' and manager.is_admin(roomId, name):
                await manager.broadcast(roomId, {'type': 'admin:action', 'action': data.get('action')})
            else:
                await manager.broadcast(roomId, {'type': 'client:event', 'from': name, **data})
    except WebSocketDisconnect:
        await manager.unregister(roomId, name)
