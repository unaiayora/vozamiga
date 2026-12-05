"""VozAmiga · servidor local de la demo.

Sirve la web y las apps (igual que `python -m http.server`) y añade una voz
neuronal humana para la app de Carmen usando las voces de Microsoft Edge
(paquete libre `edge-tts`, sin claves de API).

    pip install edge-tts      # una sola vez (opcional, pero muy recomendable)
    python servidor.py        # abre http://localhost:5510

Si `edge-tts` no está instalado, todo funciona igual y Carmen usa la voz del
navegador. Las frases generadas se guardan en `.voz-cache/` para que la
siguiente vez suenen al instante (también sin conexión).
"""
import asyncio
import base64
import hashlib
import json
import os
import sys
import webbrowser
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

try:
    import edge_tts  # type: ignore
except Exception:  # pragma: no cover - el paquete es opcional
    edge_tts = None

ROOT = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.join(ROOT, ".voz-cache")
PORT = int(os.environ.get("PORT", "5510"))
DEFAULT_VOICE = "es-ES-XimenaNeural"
_voices_cache = None


def _clean(v, fallback, allowed_suffix):
    v = str(v or "").strip()
    if not v or len(v) > 6 or not v.endswith(allowed_suffix) or v[0] not in "+-":
        return fallback
    try:
        int(v[1:-len(allowed_suffix)])
    except ValueError:
        return fallback
    return v


async def _synth(text, voice, rate, pitch):
    """Devuelve (mp3 bytes, [[inicio_ms, duracion_ms, palabra], ...])."""
    try:
        com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch, boundary="WordBoundary")
    except TypeError:  # versiones antiguas de edge-tts: ya emiten WordBoundary
        com = edge_tts.Communicate(text, voice, rate=rate, pitch=pitch)
    audio = bytearray()
    words = []
    async for chunk in com.stream():
        t = chunk.get("type")
        if t == "audio":
            audio.extend(chunk["data"])
        elif t == "WordBoundary":
            words.append([round(chunk["offset"] / 10000), round(chunk["duration"] / 10000), chunk.get("text", "")])
    return bytes(audio), words


async def _list_voices():
    vs = await edge_tts.list_voices()
    out = []
    for v in vs:
        name = v.get("ShortName", "")
        if name.startswith("es-") or "Multilingual" in name:
            out.append({"id": name, "genero": v.get("Gender", ""), "locale": v.get("Locale", "")})
    out.sort(key=lambda x: (not x["id"].startswith("es-ES"), not x["id"].startswith("es-"), x["id"]))
    return out


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, fmt, *args):  # registro más limpio
        if "/api/" in (self.path or ""):
            sys.stderr.write("[voz] " + (fmt % args) + "\n")

    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    def _json(self, code, obj):
        body = json.dumps(obj, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        global _voices_cache
        if self.path.startswith("/api/health"):
            return self._json(200, {"neural": edge_tts is not None, "voz": DEFAULT_VOICE,
                                    "ayuda": None if edge_tts else "Instala la voz neuronal con: pip install edge-tts"})
        if self.path.startswith("/api/voices"):
            if edge_tts is None:
                return self._json(200, [])
            try:
                if _voices_cache is None:
                    _voices_cache = asyncio.run(_list_voices())
                return self._json(200, _voices_cache)
            except Exception as e:  # sin conexión
                return self._json(200, [{"id": DEFAULT_VOICE, "genero": "Female", "locale": "es-ES", "error": str(e)}])
        return super().do_GET()

    def do_POST(self):
        if not self.path.startswith("/api/tts"):
            return self._json(404, {"error": "no encontrado"})
        try:
            n = int(self.headers.get("Content-Length", "0"))
            if n > 20000:
                return self._json(413, {"error": "texto demasiado largo"})
            req = json.loads(self.rfile.read(n) or b"{}")
        except Exception:
            return self._json(400, {"error": "petición no válida"})
        text = str(req.get("text", "")).strip()[:1500]
        if not text:
            return self._json(400, {"error": "texto vacío"})
        voice = str(req.get("voice") or DEFAULT_VOICE)
        if not all(c.isalnum() or c == "-" for c in voice) or len(voice) > 60:
            voice = DEFAULT_VOICE
        rate = _clean(req.get("rate"), "+0%", "%")
        pitch = _clean(req.get("pitch"), "+0Hz", "Hz")

        key = hashlib.sha1(f"{voice}|{rate}|{pitch}|{text}".encode("utf-8")).hexdigest()
        path = os.path.join(CACHE, key + ".json")
        if os.path.exists(path):
            with open(path, "r", encoding="utf-8") as f:
                return self._json(200, json.load(f))
        if edge_tts is None:
            return self._json(503, {"error": "edge-tts no instalado", "ayuda": "pip install edge-tts"})
        try:
            audio, words = asyncio.run(_synth(text, voice, rate, pitch))
            if not audio:
                raise RuntimeError("sin audio")
        except Exception as e:
            return self._json(502, {"error": f"no se pudo generar la voz: {e}"})
        out = {"audio": base64.b64encode(audio).decode("ascii"), "mime": "audio/mpeg", "words": words}
        os.makedirs(CACHE, exist_ok=True)
        with open(path, "w", encoding="utf-8") as f:
            json.dump(out, f)
        return self._json(200, out)


def main():
    os.chdir(ROOT)
    srv, port = None, PORT
    for port in range(PORT, PORT + 20):  # si el puerto está ocupado, prueba el siguiente
        try:
            srv = ThreadingHTTPServer(("127.0.0.1", port), partial(Handler, directory=ROOT))
            break
        except OSError:
            continue
    if srv is None:
        sys.exit(f"No hay ningún puerto libre entre {PORT} y {PORT + 19}.")
    url = f"http://localhost:{port}"
    print(f"VozAmiga en {url}")
    print("Voz neuronal: " + ("ACTIVADA (edge-tts)" if edge_tts else "no disponible -> pip install edge-tts"))
    print("Ctrl+C para parar.")
    if "--no-abrir" not in sys.argv:
        try:
            webbrowser.open(url)
        except Exception:
            pass
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
