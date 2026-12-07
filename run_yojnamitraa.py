"""
YojnaMitraa - Unified Application Runner
Launches both Python FastAPI Backend (port 8000) and Vite React Frontend (port 5173).
"""

import os
import sys
import subprocess
import time
import webbrowser
import urllib.request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
BACKEND_DIR = os.path.join(BASE_DIR, "backend")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

def run_servers():
    print("=" * 65)
    print("    YOJNAMITRAA (योजनामित्रा) - LOCAL APPLICATION RUNNER")
    print("=" * 65)
    print("Starting FastAPI Backend on http://127.0.0.1:8000 ...")

    # Start FastAPI Backend via uvicorn
    backend_proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "main:app", "--host", "127.0.0.1", "--port", "8000", "--reload"],
        cwd=BACKEND_DIR
    )

    # Wait for backend to respond before launching browser
    print("Waiting for FastAPI backend to initialize...")
    for _ in range(12):
        try:
            with urllib.request.urlopen("http://127.0.0.1:8000/", timeout=1) as resp:
                if resp.status == 200:
                    print("✓ Backend is ready and listening.")
                    break
        except Exception:
            time.sleep(0.5)

    print("Starting Vite React Frontend on http://localhost:5173 ...")
    # Start Vite Frontend
    is_windows = sys.platform.startswith("win")
    npm_cmd = "npm.cmd" if is_windows else "npm"

    frontend_proc = subprocess.Popen(
        [npm_cmd, "run", "dev"],
        cwd=FRONTEND_DIR
    )

    time.sleep(2)

    print("\n" + "=" * 65)
    print("✓ YojnaMitraa is now running locally!")
    print("  • Frontend Citizen Portal:  http://localhost:5173")
    print("  • Backend REST API Docs:    http://127.0.0.1:8000/docs")
    print("=" * 65)
    print("Press Ctrl+C to terminate both servers.\n")

    try:
        webbrowser.open("http://localhost:5173")
        while True:
            time.sleep(1)
    except KeyboardInterrupt:
        print("\nStopping YojnaMitraa servers...")
        backend_proc.terminate()
        frontend_proc.terminate()
        print("Done.")

if __name__ == "__main__":
    run_servers()
