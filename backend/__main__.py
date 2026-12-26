import threading
import time
import webbrowser

import uvicorn

from .app import app
from .database import ROOT


def open_browser(server):
    while not server.started:
        time.sleep(0.1)
    webbrowser.open("http://127.0.0.1:8000/")


if __name__ == "__main__":
    if not (ROOT / ".local/web/dist/index.html").exists():
        raise SystemExit("请先执行 npm run build:web")
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8000, access_log=False))
    threading.Thread(target=open_browser, args=(server,), daemon=True).start()
    try:
        server.run()
    except KeyboardInterrupt:
        pass
