# YojnaMitraa - all-in-one image (React frontend build + FastAPI backend + Tesseract OCR)

# --- Stage 1: build the Vite React frontend ---
FROM node:20-alpine AS frontend
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# --- Stage 2: Python backend that also serves the built frontend ---
FROM python:3.11-slim

# Tesseract OCR engine + English & Hindi language data (required for document scanning)
# libgl1/libglib2.0-0 are required by opencv-python on slim images
RUN apt-get update \
    && apt-get install -y --no-install-recommends \
        tesseract-ocr tesseract-ocr-hin libgl1 libglib2.0-0 \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app/backend
COPY backend/requirements.txt ./requirements.txt
RUN pip install --no-cache-dir -r requirements.txt

COPY backend/ ./
COPY --from=frontend /app/frontend/dist /app/frontend/dist
RUN mkdir -p /app/data

# SQLite DB and uploads default to /app/backend - mount a volume at /app/data
# and set these env vars to persist data across redeploys.
ENV YOJNAMITRAA_CORS_ORIGINS="*" \
    YOJNAMITRAA_DB="/app/data/yojnamitraa.db" \
    YOJNAMITRAA_UPLOAD_DIR="/app/data/uploads" \
    PYTHONUNBUFFERED=1

EXPOSE 8000
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
