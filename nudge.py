#!/usr/bin/env python3
"""Daily workout nudges for Home Coach, sent to the parents' phones through ntfy.sh.

GitHub Actions runs this every 2 hours, 9am to 9pm IST (.github/workflows/nudge.yml).
If no workout is logged today, it sends the nudge for that time slot; each slot is
angrier than the last (higher priority = louder on the phone, crosser mascot).
The app posts to DONE_TOPIC when a workout finishes, which stops the nudges for the day.

ntfy.sh keeps messages only 12 hours, so the anger level comes from the clock, not from
counting earlier nudges, and the done marker is re-posted while it is still fresh.

Phones: install the ntfy app, subscribe to NUDGE_TOPIC. Anyone who knows the topic names
can read or post to them; they are random but this repo is public.
`python3 nudge.py --test` runs the self-check against throwaway topics."""
import datetime as dt, json, os, secrets, sys, time, urllib.request

SERVER = "https://ntfy.sh"
NUDGE_TOPIC = os.environ.get("NUDGE_TOPIC", "hc-fqY63yH7AITQ")
DONE_TOPIC = os.environ.get("DONE_TOPIC", "hc-done-cI0WB6i7RtS5")  # same name is in index.html
APP = "https://devonburnedead.github.io/homecoach/"
IST = dt.timezone(dt.timedelta(hours=5, minutes=30))
FIRST_HOUR, LAST_HOUR = 9, 22  # slots start 9am; runs delayed past 22:59 are skipped
REFRESH_AFTER = 6 * 3600  # re-post the done marker before ntfy's 12 h cache drops it

# One per 2-hour slot from 9am. (priority 1-5, mascot mood 1-4, emoji tag, title, message)
NUDGES = [
    (3, 1, "wave", "सुप्रभात!", "आज की कसरत बस 12 मिनट की है। चलिए शुरू करें?"),
    (3, 1, "eyes", "कोच इंतज़ार कर रहा है", "आज अभी तक कसरत नहीं हुई। 12 मिनट निकालिए।"),
    (4, 2, "neutral_face", "हम्म… कसरत?", "दोपहर हो गई। खाने से पहले या बाद में, पर आज ज़रूर।"),
    (4, 2, "unamused", "अभी भी नहीं?", "मैं गिन रहा हूँ। आज 0 कसरत। ये ठीक नहीं है।"),
    (5, 3, "angry", "बस, बहुत हो गया", "फ़ोन उठाइए, कसरत शुरू कीजिए। अभी।"),
    (5, 4, "rage", "कोच नाराज़ है", "पूरा दिन निकल गया। बहाने नहीं, सिर्फ़ 12 मिनट।"),
    (5, 4, "skull", "आख़िरी मौका", "आज का दिन ख़त्म होने वाला है। अभी कसरत कीजिए, वरना कल फिर याद दिलाऊँगा।"),
]


def level(now):
    """Index into NUDGES for this IST time, or None outside nudge hours."""
    h = now.astimezone(IST).hour
    if not FIRST_HOUR <= h <= LAST_HOUR:
        return None
    return min((h - FIRST_HOUR) // 2, len(NUDGES) - 1)


def midnight(now):
    return int(now.astimezone(IST).replace(hour=0, minute=0, second=0, microsecond=0).timestamp())


def poll(topic, since):
    with urllib.request.urlopen(f"{SERVER}/{topic}/json?poll=1&since={since}", timeout=15) as r:
        return [m for m in map(json.loads, r.read().decode().splitlines()) if m.get("event") == "message"]


def post(body):
    req = urllib.request.Request(SERVER, data=json.dumps(body).encode(), headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=15) as r:
        return json.load(r)


def nudge_body(i):
    prio, mood, tag, title, msg = NUDGES[i]
    return {"topic": NUDGE_TOPIC, "title": title, "message": msg, "priority": prio, "tags": [tag, "nudge"],
            "icon": f"{APP}mascot/{mood}.png", "click": APP,
            "actions": [{"action": "view", "label": "कसरत शुरू करें", "url": APP, "clear": True}]}


def run(now=None):
    """One check. Returns 'done', 'quiet' or the nudge index sent."""
    now = now or dt.datetime.now(IST)
    done = poll(DONE_TOPIC, midnight(now))
    if done:
        if now.timestamp() - max(m["time"] for m in done) > REFRESH_AFTER:
            post({"topic": DONE_TOPIC, "message": "done (kept)"})
        return "done"
    i = level(now)
    if i is None:
        return "quiet"
    post(nudge_body(i))
    return i


def test():
    global NUDGE_TOPIC, DONE_TOPIC
    at = lambda h, m=0: dt.datetime.now(IST).replace(hour=h, minute=m)
    assert [level(at(h)) for h in (8, 9, 10, 11, 13, 15, 17, 19, 21, 22, 23)] == [None, 0, 0, 1, 2, 3, 4, 5, 6, 6, None]
    assert [n[0] for n in NUDGES] == sorted(n[0] for n in NUDGES), "priority must never drop"
    assert [n[1] for n in NUDGES] == sorted(n[1] for n in NUDGES), "mascot must never calm down"
    for _, mood, *_ in NUDGES:
        assert os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mascot", f"{mood}.png"))
    # End to end on throwaway topics: nudges escalate until a workout is posted, then stop.
    NUDGE_TOPIC, DONE_TOPIC = "hc-test-" + secrets.token_urlsafe(8), "hc-test-done-" + secrets.token_urlsafe(8)
    assert run(at(8)) == "quiet"
    assert run(at(9, 30)) == 0 and run(at(17, 30)) == 4 and run(at(21, 30)) == 6
    post({"topic": DONE_TOPIC, "message": "done"})  # what the app sends
    time.sleep(2)
    assert run(at(21, 30)) == "done"
    for _ in range(5):
        time.sleep(1)
        got = poll(NUDGE_TOPIC, "all")
        if len(got) == 3:
            break
    assert [(m["priority"], m["title"]) for m in got] == [(3, NUDGES[0][3]), (5, NUDGES[4][3]), (5, NUDGES[6][3])], got
    print(f"ok: 3 nudges escalated on {NUDGE_TOPIC}, stopped after done")


if __name__ == "__main__":
    test() if sys.argv[1:2] == ["--test"] else print(run())
