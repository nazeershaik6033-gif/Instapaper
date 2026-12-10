#!/usr/bin/env python3
"""Transcribe one YouTube video for the app's transcripts, automatically.

The pipeline follows wendy7756/AI-Video-Transcriber (Apache License 2.0,
https://github.com/wendy7756/AI-Video-Transcriber; see NOTICE):

  1. subtitles first: if the video has captions (manual ones before automatic
     ones, in AI-Video-Transcriber's language order), download them with
     yt-dlp and turn the VTT/SRT into clean text, removing the repeated lines
     of rolling auto-captions. No audio download, no Whisper: seconds.
  2. otherwise the audio: yt-dlp "bestaudio", converted by ffmpeg to mono
     16 kHz m4a, then faster-whisper on the CPU (int8) with
     AI-Video-Transcriber's decoding settings (beam 5, temperature fallback,
     VAD with 900 ms silences, no conditioning on previous text, which stops
     Whisper repeating itself).

Changes for GitHub's runners, which YouTube often treats as bots: yt-dlp is
tried with several player clients and an optional cookies file (the
YT_COOKIES repository secret), then pytubefix, then public Invidious servers
(their caption and audio endpoints), so one blocked route isn't the end.
Tidying the text into paragraphs and the summary are done in the app, with
the AI set in Settings -> AI (AI-Video-Transcriber's prompts).

Run by .github/workflows/transcribe.yml. Always writes the --out JSON, also on
failure ({"status": "error", ...}), so the app can show what went wrong.
"""
import argparse
import glob
import json
import os
import re
import sys
import tempfile
import time
import traceback
import urllib.request

MODELS = ["tiny", "base", "small", "medium", "large-v3"]
UNWANTED = ["Subtitles by the Amara.org community"]
YT_HOSTS = re.compile(r"^https?://([a-z0-9-]+\.)*(youtube\.com|youtu\.be|youtube-nocookie\.com)/", re.I)
# AI-Video-Transcriber's subtitle language order
SUB_LANGS = ["en", "en-orig", "zh-Hans", "zh-Hant", "zh", "ja", "ko", "fr", "de", "es"]
# yt-dlp player clients to try in turn (some get past the "not a bot" check when others don't)
CLIENTS = [None, ["tv", "web_safari"], ["mweb"], ["ios"], ["web_embedded"]]
UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126 Safari/537.36"


def log(*a):
    print(*a, flush=True)


def video_id(url):
    m = re.search(r"(?:v=|youtu\.be/|/shorts/|/live/|/embed/)([A-Za-z0-9_-]{11})", url)
    return m.group(1) if m else None


def first_line(e):
    return (str(e).strip().splitlines() or [e.__class__.__name__])[0][:220]


def ydl_opts(client, extra):
    o = {"quiet": True, "no_warnings": True, "noplaylist": True, "retries": 3, "socket_timeout": 30}
    if client:
        o["extractor_args"] = {"youtube": {"player_client": client}}
    cookies = os.environ.get("YT_COOKIES_FILE")
    if cookies and os.path.isfile(cookies) and os.path.getsize(cookies) > 0:
        o["cookiefile"] = cookies
    o.update(extra)
    return o


# ---------- 1. subtitles ----------

def parse_subs(raw):
    """VTT or SRT -> [{start, end, text}], without the rolling-caption repeats."""
    def ts(s):
        p = [float(x) for x in s.replace(",", ".").split(":")]
        return p[0] * 3600 + p[1] * 60 + p[2] if len(p) == 3 else p[0] * 60 + p[1]

    def clean(t):
        t = re.sub(r"<[^>]+>", "", t)            # <00:00:01.000><c> word timing tags
        t = re.sub(r"\{\\[^}]*\}", "", t)        # SSA styling
        t = (t.replace("&nbsp;", " ").replace("&amp;", "&").replace("&lt;", "<")
             .replace("&gt;", ">").replace("&#39;", "'").replace("&quot;", '"'))
        return re.sub(r"\s+", " ", t).strip()
    # read line by line (a cue's text can hold lines with just a space, so blank lines don't split cues reliably)
    cues, cur = [], None
    rows = raw.replace("\r", "").split("\n")
    for k, line in enumerate(rows):
        m = re.match(r"\s*([\d:.,]+)\s*-->\s*([\d:.,]+)", line)
        if m:
            try:
                cur = {"start": ts(m.group(1)), "end": ts(m.group(2)), "lines": []}
                cues.append(cur)
            except ValueError:
                cur = None
            continue
        if cur is None:
            continue
        if re.fullmatch(r"\s*\d+\s*", line) and k + 1 < len(rows) and "-->" in rows[k + 1]:
            continue  # SRT cue number
        cur["lines"].append(line)
    out, recent = [], []
    for c in cues:
        new = []
        for line in (clean(l) for l in c["lines"]):
            if not line or any(u in line for u in UNWANTED) or line in recent:
                continue  # rolling captions show the previous line again above the new one
            hit = next((r for r in recent if line.startswith(r + " ")), None)
            recent = (recent + [line])[-3:]
            new.append(line[len(hit):].strip() if hit else line)
        text = " ".join(x for x in new if x)
        if text:
            out.append({"start": round(c["start"], 2), "end": round(c["end"], 2), "text": text})
    return out


def pick_lang(tracks, auto=False):
    """AI-Video-Transcriber's language order (en-US etc. count as en). Automatic captions also list a machine
    translation into every language, so for those the video's own language ("-orig") comes first."""
    if not tracks:
        return None
    if auto:
        orig = [l for l in tracks if l.endswith("-orig")]
        if orig:
            return orig[0]
    for l in SUB_LANGS:
        if l in tracks:
            return l
        if l == "en":
            en = [t for t in tracks if t.startswith("en-") and t != "en-orig"]
            if en:
                return en[0]
    return next(iter(tracks))


def subs_ytdlp(url, tmp):
    import yt_dlp
    errors = []
    for client in CLIENTS:
        try:
            with yt_dlp.YoutubeDL(ydl_opts(client, {"skip_download": True})) as ydl:
                info = ydl.extract_info(url, download=False)
            manual, auto = info.get("subtitles") or {}, info.get("automatic_captions") or {}
            lang, kind = pick_lang(manual), "manual"
            if not lang:
                lang, kind = pick_lang(auto, True), "auto"
            meta = {"title": info.get("title"), "duration": info.get("duration")}
            if not lang:
                return None, meta, "no captions"
            d = os.path.join(tmp, "subs")
            os.makedirs(d, exist_ok=True)
            with yt_dlp.YoutubeDL(ydl_opts(client, {
                "skip_download": True, "writesubtitles": kind == "manual", "writeautomaticsub": kind == "auto",
                "subtitleslangs": [lang], "subtitlesformat": "vtt/srt/best",
                "outtmpl": os.path.join(d, "s.%(ext)s")})) as ydl:
                ydl.download([url])
            files = sorted(glob.glob(os.path.join(d, "*.vtt")) + glob.glob(os.path.join(d, "*.srt")))
            if not files:
                raise RuntimeError("subtitle file missing")
            segs = parse_subs(open(files[0], encoding="utf-8", errors="replace").read())
            if segs:
                return {"segments": segs, "language": lang.replace("-orig", ""), "kind": kind,
                        "via": "yt-dlp" + ("" if not client else " (" + client[0] + ")")}, meta, ""
            return None, meta, "empty captions"
        except Exception as e:
            errors.append(f"yt-dlp {client[0] if client else 'default'}: {first_line(e)}")
            log(errors[-1])
            if re.search(r"private video|video unavailable|members-only|removed", str(e), re.I):
                raise
    return None, {}, "; ".join(errors)


def get_json(url, timeout=20):
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8", "replace"))


def get_text(url, timeout=30):
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


_inv = None


def invidious_hosts():
    """Healthy public Invidious servers that offer the API (tried after YouTube itself)."""
    global _inv
    if _inv is not None:
        return _inv
    hosts = []
    try:
        for name, d in get_json("https://api.invidious.io/instances.json?sort_by=health", 15):
            if d.get("type") == "https" and d.get("api") and d.get("uri"):
                hosts.append(d["uri"].rstrip("/"))
    except Exception as e:
        log("invidious list:", first_line(e))
    for h in ("https://inv.nadeko.net", "https://invidious.nerdvpn.de", "https://yewtu.be", "https://invidious.f5.si"):
        if h not in hosts:
            hosts.append(h)
    _inv = hosts[:8]
    return _inv


def subs_invidious(vid):
    errors = []
    for host in invidious_hosts():
        try:
            caps = (get_json(f"{host}/api/v1/captions/{vid}") or {}).get("captions") or []
            if not caps:
                return None, "no captions"
            by = {}
            for c in caps:
                code = c.get("language_code") or c.get("languageCode") or ""
                auto = "auto" in (c.get("label") or "").lower()
                by.setdefault(code, []).append((auto, c))
            lang = pick_lang({k: 1 for k in by})
            auto, c = sorted(by[lang], key=lambda x: x[0])[0]  # manual before auto
            u = c.get("url") or ""
            raw = get_text(u if u.startswith("http") else host + u)
            segs = parse_subs(raw)
            if segs:
                return {"segments": segs, "language": lang, "kind": "auto" if auto else "manual", "via": "Invidious"}, ""
        except Exception as e:
            errors.append(f"{host}: {first_line(e)}")
    return None, "; ".join(errors[:3])


# ---------- 2. audio + Whisper ----------

def audio_ytdlp(url, tmp):
    import yt_dlp
    errors = []
    for client in CLIENTS:
        try:
            for f in glob.glob(os.path.join(tmp, "audio.*")):
                os.remove(f)
            opts = ydl_opts(client, {
                "format": "bestaudio/best",
                "outtmpl": os.path.join(tmp, "audio.%(ext)s"),
                "postprocessors": [{"key": "FFmpegExtractAudio", "preferredcodec": "m4a", "preferredquality": "192"}],
                "postprocessor_args": ["-ac", "1", "-ar", "16000"],  # mono 16 kHz, what Whisper wants
            })
            with yt_dlp.YoutubeDL(opts) as ydl:
                info = ydl.extract_info(url, download=True)
            files = glob.glob(os.path.join(tmp, "audio.*"))
            if files:
                return files[0], {"title": info.get("title"), "duration": info.get("duration")}, "yt-dlp" + ("" if not client else " (" + client[0] + ")")
            raise RuntimeError("no audio file")
        except Exception as e:
            errors.append(f"yt-dlp {client[0] if client else 'default'}: {first_line(e)}")
            log(errors[-1])
            if re.search(r"private video|video unavailable|members-only|removed", str(e), re.I):
                raise
    raise RuntimeError("; ".join(errors))


def audio_pytubefix(url, tmp):
    from pytubefix import YouTube
    last = None
    for client in ("WEB", None):
        try:
            yt = YouTube(url, client) if client else YouTube(url)
            stream = yt.streams.filter(only_audio=True).order_by("abr").desc().first()
            if not stream:
                raise RuntimeError("no audio-only stream")
            return stream.download(output_path=tmp, filename="audio_pt.m4a"), {"title": yt.title, "duration": yt.length}, "pytubefix"
        except Exception as e:
            last = e
            log(f"pytubefix ({client or 'default'}): {first_line(e)}")
    raise last


def audio_invidious(vid, tmp):
    errors = []
    for host in invidious_hosts():
        try:
            d = get_json(f"{host}/api/v1/videos/{vid}?fields=title,lengthSeconds,adaptiveFormats")
            fmts = [f for f in d.get("adaptiveFormats") or [] if str(f.get("type", "")).startswith("audio/")]
            if not fmts:
                raise RuntimeError("no audio formats")
            itag = sorted(fmts, key=lambda f: ("mp4" not in f.get("type", ""), -int(f.get("bitrate") or 0)))[0].get("itag")
            path = os.path.join(tmp, "audio_inv.m4a")
            req = urllib.request.Request(f"{host}/latest_version?id={vid}&itag={itag}&local=true", headers={"User-Agent": UA})
            with urllib.request.urlopen(req, timeout=60) as r, open(path, "wb") as f:
                while True:
                    b = r.read(1 << 16)
                    if not b:
                        break
                    f.write(b)
            if os.path.getsize(path) < 50_000:
                raise RuntimeError("audio too small")
            return path, {"title": d.get("title"), "duration": d.get("lengthSeconds")}, "Invidious"
        except Exception as e:
            errors.append(f"{host}: {first_line(e)}")
    raise RuntimeError("; ".join(errors[:3]) or "no Invidious server answered")


def download_audio(url, vid, tmp):
    errors = []
    for name, fn in (("yt-dlp", lambda: audio_ytdlp(url, tmp)), ("pytubefix", lambda: audio_pytubefix(url, tmp)),
                     ("Invidious", lambda: audio_invidious(vid, tmp))):
        try:
            t = time.time()
            path, meta, via = fn()
            log(f"audio via {via} in {time.time() - t:.0f}s: {meta.get('title')!r}")
            return path, meta, via
        except Exception as e:
            errors.append(f"{name}: {first_line(e)}")
    joined = "; ".join(errors)
    if re.search(r"not a bot|sign in to confirm|429|too many requests", joined, re.I):
        raise RuntimeError("YouTube blocked this server (\"confirm you're not a bot\") and the backup routes failed. "
                           "It will be tried again later; the app also gets captions itself, or use Gemini / a transcript website.")
    raise RuntimeError("Couldn't get the audio (" + joined[:400] + ")")


def transcribe(audio_path, model_name):
    from faster_whisper import WhisperModel
    threads = os.cpu_count() or 2
    t = time.time()
    model = WhisperModel(model_name, device="cpu", compute_type="int8", cpu_threads=threads)
    log(f"loaded {model_name} in {time.time() - t:.0f}s on {threads} threads")
    # AI-Video-Transcriber's settings
    segs, info = model.transcribe(
        audio_path, language=None, beam_size=5, best_of=5, temperature=[0.0, 0.2, 0.4],
        vad_filter=True, vad_parameters={"min_silence_duration_ms": 900, "speech_pad_ms": 300},
        no_speech_threshold=0.7, compression_ratio_threshold=2.3, log_prob_threshold=-1.0,
        condition_on_previous_text=False)
    out, t, last_log = [], time.time(), 0
    for s in segs:
        text = s.text.strip()
        if not text or any(u in text for u in UNWANTED):
            continue
        out.append({"start": round(s.start, 2), "end": round(s.end, 2), "text": text})
        if s.end - last_log > 120:
            last_log = s.end
            log(f"  {s.end / 60:.1f} of {info.duration / 60:.1f} min transcribed")
    log(f"transcribed {info.duration / 60:.1f} min of audio in {(time.time() - t) / 60:.1f} min")
    return out, info


def paragraphs(segments):
    """Readable paragraphs: break on long pauses, or every ~5 sentences (or ~60 s of captions without punctuation)."""
    paras, cur, sentences, prev_end, para_start = [], [], 0, None, None
    for s in segments:
        if cur and prev_end is not None and s["start"] - prev_end > 2.5:
            paras.append(" ".join(cur)); cur, sentences = [], 0
        if not cur:
            para_start = s["start"]
        cur.append(s["text"])
        sentences += len(re.findall(r"[.!?。！？।]+(\s|$)", s["text"]))
        prev_end = s["end"]
        if sentences >= 5 or (sentences == 0 and s["end"] - para_start > 60):
            paras.append(" ".join(cur)); cur, sentences = [], 0
    if cur:
        paras.append(" ".join(cur))
    return "\n\n".join(re.sub(r"\s+", " ", p).strip() for p in paras if p.strip())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--url", required=True)
    ap.add_argument("--model", default="base")
    ap.add_argument("--id", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--no-subs", action="store_true", help="skip captions, always run Whisper")
    a = ap.parse_args()

    result = {"id": a.id, "url": a.url, "model": a.model, "status": "error", "created": int(time.time())}
    code = 1
    try:
        if not re.fullmatch(r"[A-Za-z0-9_-]{6,64}", a.id):
            raise ValueError("bad request id")
        if a.model not in MODELS:
            raise ValueError("unknown Whisper model " + a.model)
        vid = video_id(a.url)
        if not YT_HOSTS.match(a.url) or not vid:
            raise ValueError("not a YouTube video link")
        url = "https://www.youtube.com/watch?v=" + vid
        with tempfile.TemporaryDirectory() as tmp:
            sub, meta, why = (None, {}, "skipped")
            if not a.no_subs:
                sub, meta, why = subs_ytdlp(url, tmp)
                if not sub and why != "no captions":
                    sub, why2 = subs_invidious(vid)
                    why = why + "; " + why2
            if sub:
                log(f"captions: {sub['kind']} {sub['language']} via {sub['via']}, {len(sub['segments'])} lines")
                segs = sub["segments"]
                result.update({"engine": "captions", "caption_kind": sub["kind"], "language": sub["language"],
                               "downloader": sub["via"], "title": meta.get("title"),
                               "duration": round(meta.get("duration") or (segs[-1]["end"] if segs else 0))})
            else:
                log("no captions (" + str(why)[:300] + "), transcribing the audio with Whisper")
                path, m2, via = download_audio(url, vid, tmp)
                segs, info = transcribe(path, a.model)
                result.update({"engine": "faster-whisper", "language": info.language,
                               "language_probability": round(info.language_probability, 2), "downloader": via,
                               "title": m2.get("title") or meta.get("title"), "duration": round(info.duration)})
        if not segs:
            raise RuntimeError("no speech found in this video")
        result.update({"status": "done", "text": paragraphs(segs), "segments": segs})
        code = 0
    except Exception as e:
        traceback.print_exc()
        result["error"] = str(e)[:500] or e.__class__.__name__
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(result, f, ensure_ascii=False)
    sys.exit(code)


if __name__ == "__main__":
    main()
