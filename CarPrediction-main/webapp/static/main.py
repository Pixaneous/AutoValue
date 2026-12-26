"""
Aura Color Harmonizer: single-file prototype (FastAPI + Tailwind CDN).

Run:
    pip install fastapi uvicorn
    uvicorn main:app --reload
Then open http://127.0.0.1:8000
"""

import hashlib
from datetime import datetime

from fastapi import FastAPI
from fastapi.responses import HTMLResponse
from pydantic import BaseModel, ConfigDict, Field

app = FastAPI(title="Aura Color Harmonizer")


# ----------------------------------------------------------------------------
# Aura data
# ----------------------------------------------------------------------------

AURAS = [
    {"title": "Cosmic Indigo", "colors": ("#3b2bff", "#b14cff"),
     "moods": ("tired", "sleepy", "dreamy", "deep"),
     "reading": "You read the terms and conditions of the universe and still click accept. Deep, quiet, and faintly magnetic."},
    {"title": "Solar Flare Gold", "colors": ("#ffb100", "#ff5e3a"),
     "moods": ("happy", "joy", "excited", "great", "confident"),
     "reading": "Main-character lighting follows you around. Rooms get warmer when you walk in, and nobody has ever asked why."},
    {"title": "Tidal Jade", "colors": ("#2dd4bf", "#38bdf8"),
     "moods": ("calm", "peace", "chill", "relaxed", "zen"),
     "reading": "Calm on the surface, an entire ocean of opinions underneath. People tell you their secrets without meaning to."},
    {"title": "Velvet Ember", "colors": ("#ff3d6e", "#ff8a3d"),
     "moods": ("angry", "mad", "fired", "intense", "annoyed"),
     "reading": "Slow-burning and impossible to ignore. You never raise your voice; the room just leans toward you."},
    {"title": "Neon Orchid", "colors": ("#f472d0", "#7c3aed"),
     "moods": ("creative", "inspired", "artsy", "playful"),
     "reading": "Your brain runs fourteen tabs of pure imagination. Chaotic in the most photogenic way possible."},
    {"title": "Midnight Citrus", "colors": ("#c6ff3d", "#00c2a8"),
     "moods": ("energetic", "hyper", "wired", "restless"),
     "reading": "Sharp, zesty, slightly nocturnal. You carry the energy of a great idea at 1 a.m."},
    {"title": "Rose Quartz Static", "colors": ("#ffb3c7", "#c084fc"),
     "moods": ("love", "romantic", "tender", "soft", "grateful"),
     "reading": "Soft on the outside, high voltage within. You collect friends the way other people collect playlists."},
    {"title": "Glacier Voltage", "colors": ("#7dd3fc", "#6366f1"),
     "moods": ("focused", "productive", "driven", "sharp"),
     "reading": "Cool, precise, quietly electric. You finish things other people are still naming."},
    {"title": "Moss Oracle", "colors": ("#84cc16", "#0f766e"),
     "moods": ("anxious", "stressed", "worried", "overwhelmed"),
     "reading": "Grounded like an old forest and twice as wise. You are the friend who knows a good tea for every problem."},
    {"title": "Dusk Marmalade", "colors": ("#fb923c", "#db2777"),
     "moods": ("nostalgic", "wistful", "sentimental"),
     "reading": "Golden-hour nostalgia in human form. You make an ordinary Tuesday feel like the last scene of a film."},
    {"title": "Ultraviolet Hush", "colors": ("#a78bfa", "#312e81"),
     "moods": ("sad", "blue", "lonely", "melancholy", "low"),
     "reading": "Dreamy, nocturnal, a little mysterious. You speak rarely, and every sentence lands."},
    {"title": "Copper Aurora", "colors": ("#f59e0b", "#10b981"),
     "moods": ("curious", "adventurous", "hopeful", "excited for"),
     "reading": "Restless in the best way. Your energy points at the horizon and your shoes are already on."},
]

QUIRKS = [
    "Your best ideas arrive right after you stop looking for them.",
    "You are one great playlist away from being unstoppable.",
    "Expect a small, oddly specific stroke of luck this week.",
    "Your energy is contagious, so wear it on purpose.",
    "Someone you have not talked to in a while is thinking of you.",
    "Trust the first instinct, then buy the second coffee.",
]

MANTRAS = [
    "Glow first, explain later.",
    "Soft power, loud color.",
    "Stay luminous, stay curious.",
    "Move like the room is yours.",
    "Let the colors do the talking.",
    "Make room for wonder.",
    "Nothing to prove, everything to shimmer.",
    "Be the light and the soundtrack.",
]

ZODIAC = [(1, 20, "Capricorn"), (2, 19, "Aquarius"), (3, 21, "Pisces"), (4, 20, "Aries"),
          (5, 21, "Taurus"), (6, 21, "Gemini"), (7, 23, "Cancer"), (8, 23, "Leo"),
          (9, 23, "Virgo"), (10, 23, "Libra"), (11, 22, "Scorpio"), (12, 22, "Sagittarius")]


def parse_birthdate(text: str):
    for fmt in ("%Y-%m-%d", "%d-%m-%Y", "%d/%m/%Y"):
        try:
            return datetime.strptime(text, fmt).date()
        except ValueError:
            continue
    return None


def sun_sign(d) -> str:
    for month, day, sign in ZODIAC:
        if (d.month, d.day) < (month, day):
            return sign
    return "Capricorn"


# ----------------------------------------------------------------------------
# API
# ----------------------------------------------------------------------------

class AuraRequest(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    name: str = Field(..., min_length=1, max_length=60)
    vibe: str = Field(..., min_length=1, max_length=120,
                      description="A mood ('calm') or a birthdate (YYYY-MM-DD, DD/MM/YYYY)")


@app.post("/generate-aura")
def generate_aura(req: AuraRequest):
    text = req.vibe.lower()
    seed = hashlib.sha256(f"{req.name.lower()}|{text}".encode()).hexdigest()

    def pick(pool, offset):  # deterministic pick from the hash
        return pool[int(seed[offset:offset + 8], 16) % len(pool)]

    born = parse_birthdate(req.vibe)
    aura = None
    if not born:  # a mood keyword steers the aura; otherwise the hash decides
        aura = next((a for a in AURAS if any(w in text for w in a["moods"])), None)
    aura = aura or pick(AURAS, 0)

    sign = sun_sign(born) if born else None
    reading = f"{aura['reading']} {pick(QUIRKS, 8)}"
    if sign:
        reading += f" Your {sign} sun only turns the volume up."

    c1, c2 = aura["colors"]
    return {
        "title": aura["title"],
        "colors": [c1, c2],
        "gradient": f"linear-gradient(135deg, {c1}, {c2})",
        "reading": reading,
        "mantra": pick(MANTRAS, 16),
        "intensity": 62 + int(seed[24:28], 16) % 38,
        "sign": sign,
    }


# ----------------------------------------------------------------------------
# Frontend
# ----------------------------------------------------------------------------

PAGE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Aura Color Harmonizer</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap" rel="stylesheet">
<script src="https://cdn.tailwindcss.com"></script>
<style>
  @property --c1 { syntax: '<color>'; inherits: true; initial-value: #6d5cff; }
  @property --c2 { syntax: '<color>'; inherits: true; initial-value: #e879c9; }
  :root { --c1: #6d5cff; --c2: #e879c9; transition: --c1 1.4s ease, --c2 1.4s ease; }
  html, body { min-height: 100%; }
  body { background: #07060d; color: #fff; font-family: 'DM Sans', system-ui, sans-serif; overflow-x: hidden; }
  .display { font-family: 'Fraunces', Georgia, serif; letter-spacing: -0.02em; }

  /* ambient glow that takes on the aura colours */
  .blob { position: fixed; width: 46vmax; height: 46vmax; border-radius: 50%; filter: blur(110px);
          opacity: .16; pointer-events: none; transition: opacity 1.4s ease; z-index: 0; }
  .blob.a { background: var(--c1); top: -18vmax; left: -14vmax; }
  .blob.b { background: var(--c2); bottom: -20vmax; right: -14vmax; }
  body.lit .blob { opacity: .5; }

  /* glowing button: dark fill, aura-coloured rim and halo */
  .glow-btn { border: 1.5px solid transparent; border-radius: 1rem; color: #fff; font-weight: 700;
    background: linear-gradient(#0d0b18, #0d0b18) padding-box,
                linear-gradient(120deg, var(--c1), var(--c2)) border-box;
    box-shadow: 0 0 28px -6px var(--c1), 0 0 44px -10px var(--c2);
    transition: transform .25s ease, box-shadow .25s ease, opacity .25s ease; }
  .glow-btn:hover:not(:disabled) { transform: translateY(-2px);
    box-shadow: 0 0 36px -2px var(--c1), 0 0 60px -6px var(--c2); }
  .glow-btn:disabled { opacity: .7; cursor: progress; }
  .glow-btn:focus-visible, .field:focus-visible, .chip:focus-visible { outline: 2px solid #fff; outline-offset: 3px; }

  /* the aura card */
  .aura-card { position: relative; border-radius: 30px; padding: 14px;
    border: 1px solid rgba(255,255,255,.22);
    background: radial-gradient(circle at 18% 12%, rgba(255,255,255,.38), transparent 42%),
                linear-gradient(135deg, var(--c1), var(--c2));
    box-shadow: 0 40px 90px -30px var(--c1), 0 20px 60px -30px var(--c2);
    opacity: 0; transform: translateY(30px) scale(.94); filter: blur(14px);
    transition: opacity .9s cubic-bezier(.2,.8,.2,1), transform .9s cubic-bezier(.2,.8,.2,1), filter .9s cubic-bezier(.2,.8,.2,1); }
  .aura-card.show { opacity: 1; transform: none; filter: blur(0); }
  .panel { border-radius: 20px; padding: 2rem 1.6rem 1.6rem; text-align: center;
    background: rgba(12,10,24,.5); border: 1px solid rgba(255,255,255,.16);
    -webkit-backdrop-filter: blur(22px) saturate(140%); backdrop-filter: blur(22px) saturate(140%);
    text-shadow: 0 1px 14px rgba(0,0,0,.35); }
  .rise { opacity: 0; transform: translateY(12px); transition: opacity .7s ease, transform .7s ease; transition-delay: var(--d, 0s); }
  .show .rise { opacity: 1; transform: none; }

  .chip { display: inline-flex; align-items: center; gap: .5rem; padding: .4rem .8rem; border-radius: 999px; font-size: .8rem;
    background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.2); cursor: pointer; transition: background .2s; }
  .chip:hover { background: rgba(255,255,255,.18); }
  .dot { width: .8rem; height: .8rem; border-radius: 50%; border: 1px solid rgba(255,255,255,.5); }

  @media (prefers-reduced-motion: reduce) {
    *, *::before, *::after { transition-duration: .01ms !important; transition-delay: 0s !important; }
  }
</style>
</head>
<body>
<div class="blob a"></div><div class="blob b"></div>

<main class="relative z-10 min-h-screen flex items-center justify-center px-5 py-14">
  <div class="w-full max-w-md">
    <header class="text-center mb-9">
      <h1 class="display text-4xl sm:text-5xl font-semibold">Aura Color Harmonizer</h1>
      <p class="mt-3 text-white/55 text-[15px] leading-relaxed">Share your name and how you feel, or your birthday, and see the color you give off.</p>
    </header>

    <form id="form" class="space-y-4" novalidate>
      <div>
        <label for="name" class="block text-sm text-white/60 mb-1.5">Your name</label>
        <input id="name" class="field w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white placeholder-white/30 focus:border-white/40 focus:bg-white/[.07] transition"
               placeholder="Ananya" maxlength="60" autocomplete="given-name" required>
      </div>
      <div>
        <label for="vibe" class="block text-sm text-white/60 mb-1.5">Mood or birthdate</label>
        <input id="vibe" class="field w-full rounded-2xl bg-white/5 border border-white/10 px-4 py-3.5 text-white placeholder-white/30 focus:border-white/40 focus:bg-white/[.07] transition"
               placeholder="calm, or 1998-07-14" maxlength="120" required>
      </div>
      <button id="btn" type="submit" class="glow-btn w-full py-4 text-base">
        <span id="label">Harmonize My Vibe</span>
      </button>
      <p id="err" class="text-center text-sm text-rose-300 min-h-[1.25rem]" role="alert"></p>
    </form>

    <section id="card" class="aura-card mt-6" hidden aria-live="polite">
      <div class="panel">
        <p id="for" class="rise text-sm text-white/70" style="--d:.15s"></p>
        <h2 id="title" class="rise display text-4xl sm:text-5xl font-semibold mt-2 leading-tight" style="--d:.3s"></h2>
        <p id="reading" class="rise mt-5 text-[15px] leading-relaxed text-white/90" style="--d:.5s"></p>
        <p id="mantra" class="rise display mt-5 text-lg text-white" style="--d:.7s"></p>
        <div id="chips" class="rise mt-6 flex flex-wrap items-center justify-center gap-2" style="--d:.9s"></div>
      </div>
    </section>
  </div>
</main>

<script>
  const $ = (id) => document.getElementById(id);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const root = document.documentElement;

  function chip(text, hex) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'chip';
    if (hex) {
      const dot = document.createElement('span');
      dot.className = 'dot'; dot.style.background = hex; b.append(dot);
      b.title = 'Copy ' + hex;
      b.addEventListener('click', async () => {
        try { await navigator.clipboard.writeText(hex); } catch (e) {}
        const old = b.lastChild.textContent; b.lastChild.textContent = 'Copied';
        setTimeout(() => (b.lastChild.textContent = old), 1100);
      });
    } else { b.style.cursor = 'default'; }
    b.append(document.createTextNode(text));
    return b;
  }

  async function render(d) {
    const card = $('card');
    if (!card.hidden) { card.classList.remove('show'); await sleep(450); }
    root.style.setProperty('--c1', d.colors[0]);
    root.style.setProperty('--c2', d.colors[1]);
    document.body.classList.add('lit');
    $('for').textContent = 'The aura of ' + $('name').value.trim() + (d.sign ? ' (' + d.sign + ')' : '');
    $('title').textContent = d.title;
    $('reading').textContent = d.reading;
    $('mantra').textContent = d.mantra;
    const chips = $('chips'); chips.replaceChildren(
      chip(d.colors[0], d.colors[0]), chip(d.colors[1], d.colors[1]), chip(d.intensity + '% luminous')
    );
    card.hidden = false;
    void card.offsetWidth;                      // restart the transition
    card.classList.add('show');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const name = $('name').value.trim(), vibe = $('vibe').value.trim();
    if (!name || !vibe) { $('err').textContent = 'Add your name and a mood or birthdate.'; return; }
    $('err').textContent = '';
    $('btn').disabled = true; $('label').textContent = 'Reading your colors...';
    try {
      const [res] = await Promise.all([
        fetch('/generate-aura', { method: 'POST', headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({ name, vibe }) }),
        sleep(700),                              // a beat of anticipation
      ]);
      if (!res.ok) throw new Error(res.status === 422 ? 'Check your name and mood, then try again.' : 'Something went wrong. Try again.');
      await render(await res.json());
    } catch (ex) {
      $('err').textContent = ex.message;
    } finally {
      $('btn').disabled = false; $('label').textContent = 'Harmonize My Vibe';
    }
  });
</script>
</body>
</html>
"""


@app.get("/", response_class=HTMLResponse)
def index():
    return PAGE


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="127.0.0.1", port=8000, reload=True)