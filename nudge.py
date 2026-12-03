#!/usr/bin/env python3
"""Daily workout nudges for Home Coach, sent to the parents' phones through ntfy.sh.

GitHub Actions runs this every 2 hours, 9am to 9pm IST (.github/workflows/nudge.yml).
If no workout is logged today, it sends the nudge for that time slot; each slot is
angrier than the last (higher priority = louder on the phone, crosser mascot).
The app posts to DONE_TOPIC when a workout finishes, which stops the nudges for the day.

ntfy.sh keeps messages only 12 hours, so the anger level comes from the clock, and the streak
lives in STATE (state.json, carried between runs by the Actions cache). The app sends its own
streak count with the done marker ("done 2026-12-03 7"), so the phone stays the source of truth.
While a streak is alive, every nudge says it is at risk. The morning after a missed day, the first
nudge is a sad "streak broken" one instead.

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
STATE = os.environ.get("STATE", "state.json")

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
BROKEN = (4, 5, "broken_heart", "लड़ी टूट गई", "कल कसरत नहीं हुई और {n} दिन की लड़ी टूट गई। कोई बात नहीं, आज से फिर शुरू करते हैं।")
AT_RISK = " 🔥 {n} दिन की लड़ी दाँव पर है!"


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


def load():
    try:
        return json.load(open(STATE))
    except (OSError, ValueError):
        return {"last_done": "", "streak": 0}


def nudge_body(nudge, streak=0):
    prio, mood, tag, title, msg = nudge
    msg = msg.format(n=streak) + (AT_RISK.format(n=streak) if streak and nudge is not BROKEN else "")
    return {"topic": NUDGE_TOPIC, "title": title, "message": msg, "priority": prio, "tags": [tag, "nudge"],
            "icon": f"{APP}mascot/{mood}.png", "click": APP,
            "actions": [{"action": "view", "label": "कसरत शुरू करें", "url": APP, "clear": True}]}


def streak_from(done, st, today):
    """Streak after today's workout: the app's own count when it sent one, else carried on from state."""
    sent = [int(w[2]) for w in (m.get("message", "").split() for m in done) if len(w) == 3 and w[2].isdigit()]
    if sent:
        return max(sent)
    return st["streak"] + 1 if st["last_done"] == str(today - dt.timedelta(days=1)) else 1


def run(now=None):
    """One check. Returns 'done', 'quiet', 'broken' or the nudge index sent."""
    now = now or dt.datetime.now(IST)
    today, st = now.astimezone(IST).date(), load()
    done = poll(DONE_TOPIC, midnight(now))
    if done:
        if st["last_done"] != str(today):
            st = {"last_done": str(today), "streak": streak_from(done, st, today)}
            json.dump(st, open(STATE, "w"))
        return "done"
    i = level(now)
    if i is None:
        return "quiet"
    gap = (today - dt.date.fromisoformat(st["last_done"])).days if st["last_done"] else 99
    if i == 0 and gap == 2 and st["streak"] >= 2:
        post(nudge_body(BROKEN, st["streak"]))
        return "broken"
    post(nudge_body(NUDGES[i], st["streak"] if gap == 1 else 0))
    return i


def test():
    global NUDGE_TOPIC, DONE_TOPIC
    at = lambda h, m=0: dt.datetime.now(IST).replace(hour=h, minute=m)
    assert [level(at(h)) for h in (8, 9, 10, 11, 13, 15, 17, 19, 21, 22, 23)] == [None, 0, 0, 1, 2, 3, 4, 5, 6, 6, None]
    assert [n[0] for n in NUDGES] == sorted(n[0] for n in NUDGES), "priority must never drop"
    assert [n[1] for n in NUDGES] == sorted(n[1] for n in NUDGES), "mascot must never calm down"
    for _, mood, *_ in NUDGES + [BROKEN]:
        assert os.path.exists(os.path.join(os.path.dirname(os.path.abspath(__file__)), "mascot", f"{mood}.png"))
    # End to end on throwaway topics: nudges escalate until a workout is posted, then stop.
    global STATE
    STATE = os.path.join(os.environ.get("TMPDIR", "/tmp"), f"hc-state-{os.getpid()}.json")
    NUDGE_TOPIC, DONE_TOPIC = "hc-test-" + secrets.token_urlsafe(8), "hc-test-done-" + secrets.token_urlsafe(8)
    assert run(at(8)) == "quiet"
    assert run(at(9, 30)) == 0 and run(at(17, 30)) == 4 and run(at(21, 30)) == 6
    post({"topic": DONE_TOPIC, "message": f"done {at(9).date()} 6"})  # what the app sends
    time.sleep(2)
    assert run(at(21, 30)) == "done" and load()["streak"] == 6
    for _ in range(5):
        time.sleep(1)
        got = poll(NUDGE_TOPIC, "all")
        if len(got) == 3:
            break
    assert [(m["priority"], m["title"]) for m in got] == [(3, NUDGES[0][3]), (5, NUDGES[4][3]), (5, NUDGES[6][3])], got
    # Streak wording, from state alone (no network).
    d = at(9).date()
    assert streak_from([{"message": "done x"}], {"last_done": str(d - dt.timedelta(days=1)), "streak": 4}, d) == 5
    assert streak_from([], {"last_done": str(d - dt.timedelta(days=3)), "streak": 4}, d) == 1
    assert "6 दिन" in nudge_body(NUDGES[3], 6)["message"] and "दाँव" not in nudge_body(NUDGES[3], 0)["message"]
    b = nudge_body(BROKEN, 6)
    assert b["icon"].endswith("/5.png") and "6 दिन" in b["message"] and "दाँव" not in b["message"]
    # Missed yesterday with a 6-day streak: the first nudge of the day is the sad one; no streak = normal nudge.
    tomorrow2 = at(9, 30) + dt.timedelta(days=2)
    assert run(tomorrow2) == "broken"
    json.dump({"last_done": "", "streak": 0}, open(STATE, "w"))
    assert run(tomorrow2) == 0
    os.remove(STATE)
    print(f"ok: nudges escalated on {NUDGE_TOPIC}, stopped after done, streak 6 kept, broken-streak nudge sent")


if __name__ == "__main__":
    if sys.argv[1:2] == ["--test"]:
        test()
    else:
        print(run())
        json.dump(load(), open(STATE, "w"))  # always leave a file for the Actions cache to save
