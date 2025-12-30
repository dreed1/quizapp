from __future__ import annotations
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Any
from fastapi import WebSocket
from uuid import uuid4
import random
from time import time
import json

@dataclass
class Connection:
    ws: WebSocket
    name: str
    is_admin: bool = False

@dataclass
class Room:
    quiz_id: str
    admin_name: str
    connections: Dict[str, Connection] = field(default_factory=dict)  # by name
    state: Dict[str, Any] = field(default_factory=dict)
    # cached leaderboard {name: score}
    leaderboard: Dict[str, int] = field(default_factory=dict)

class QuizManager:
    def __init__(self):
        self.rooms: Dict[str, Room] = {}

    def _human_room_id(self) -> str:
        adjectives = [
            "brave","calm","clever","bright","eager","fancy","gentle","happy","jolly","kind",
            "lively","merry","nice","proud","quick","silly","witty","zesty","friendly","bold"
        ]
        nouns = [
            "koala","panda","otter","puppy","kitten","bunny","fox","turtle","parrot","whale",
            "peach","mango","berry","cherry","lemon","kiwi","plum","grape","papaya","guava"
        ]
        for _ in range(100):
            slug = f"{random.choice(adjectives)}-{random.choice(nouns)}"
            if slug not in self.rooms:
                return slug
        return f"room-{uuid4().hex[:6]}"

    def create_room(self, quiz_id: str, admin_name: str) -> str:
        room_id = self._human_room_id()
        self.rooms[room_id] = Room(quiz_id=quiz_id, admin_name=admin_name)
        return room_id

    def get_room(self, room_id: str) -> Optional[Room]:
        return self.rooms.get(room_id)

    async def register(self, room_id: str, ws: WebSocket, name: str, is_admin: bool) -> bool:
        room = self.rooms.get(room_id)
        if not room:
            return False
        if name in room.connections:
            return False
        await ws.accept()
        room.connections[name] = Connection(ws=ws, name=name, is_admin=is_admin)
        await self.broadcast(room_id, {
            "type": "lobby:update",
            "participants": list(room.connections.keys()),
        })
        return True

    async def unregister(self, room_id: str, name: str):
        room = self.rooms.get(room_id)
        if not room:
            return
        room.connections.pop(name, None)
        await self.broadcast(room_id, {
            "type": "lobby:update",
            "participants": list(room.connections.keys()),
        })

    async def broadcast(self, room_id: str, message: dict):
        room = self.rooms.get(room_id)
        if not room:
            return
        dead: List[str] = []
        for name, conn in list(room.connections.items()):
            try:
                await conn.ws.send_json(message)
            except Exception:
                dead.append(name)
        for name in dead:
            room.connections.pop(name, None)

    async def send(self, room_id: str, name: str, message: dict):
        room = self.rooms.get(room_id)
        if not room:
            return
        conn = room.connections.get(name)
        if conn:
            await conn.ws.send_json(message)
    def is_admin(self, room_id: str, name: str) -> bool:
        room = self.rooms.get(room_id)
        if not room:
            return False
        conn = room.connections.get(name)
        return bool(conn and conn.is_admin)



manager = QuizManager()
