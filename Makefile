# Realtime Quiz App - Makefile helpers (local dev, no Docker)

SHELL := /bin/bash
BACKEND_DIR := backend
FRONTEND_DIR := frontend
BACKEND_PORT ?= 8000
FRONTEND_PORT ?= 5173

.PHONY: help setup migrate start backend frontend stop clean

help:
	@echo "Targets:"
	@echo "  setup     - Install deps, prepare DB, run migrations (no servers)"
	@echo "  migrate   - Apply Alembic migrations (backend/.venv required)"
	@echo "  start     - Start backend (Uvicorn) and frontend (Vite)"
	@echo "  backend   - Start backend only (Uvicorn)"
	@echo "  frontend  - Start frontend only (Vite)"
	@echo "  stop      - Attempt to stop dev servers (pkill)"
	@echo "  clean     - Remove backend venv and frontend node_modules"

setup:
	./scripts/setup_local.sh

migrate:
	cd $(BACKEND_DIR) && \
	if [ -d .venv ]; then \
		source .venv/bin/activate; \
		alembic -c alembic.ini upgrade head; \
	else \
		echo "Missing $(BACKEND_DIR)/.venv; run 'make setup' first"; exit 1; \
	fi

start:
	./scripts/setup_local.sh --start

backend:
	cd $(BACKEND_DIR) && source .venv/bin/activate && \
		uviCOrn app.main:app --reload --port $(BACKEND_PORT)

frontend:
	cd $(FRONTEND_DIR) && npm run dev -- --port $(FRONTEND_PORT)

stop:
	- pkill -f "uvicorn app.main:app" || true
	- pkill -f "vite" || true
	@echo "Stop attempted (best-effort). If terminals were started manually, close them."

clean:
	rm -rf $(BACKEND_DIR)/.venv $(FRONTEND_DIR)/node_modules
	@echo "Cleaned venv and node_modules."
