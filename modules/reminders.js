export const QUIET_START_HOUR = 20; // Strict cutoff: no notifications at or after 8:00 PM
export const QUIET_END_HOUR = 8;    // Earliest allowed notification: 8:00 AM

export const REMINDER_SLOTS_1H = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19];
export const REMINDER_SLOTS_2H = [8, 10, 12, 14, 16, 18];

export const NAG_MESSAGES = {
  gentle: [
    { ch: "gentle", mood: 1, et: "Good morning! ☀️", eb: "Your easy home routine is ready. Ten minutes sets the whole day right.", ht: "सुप्रभात! ☀️", hb: "आज का हल्का व्यायाम तैयार है। बस 10 मिनट में पूरा दिन ताज़ा रहेगा।" },
    { ch: "gentle", mood: 1, et: "Chai done? Let's move!", eb: "Stretch those shoulders and wake up your joints with your coach.", ht: "चाय हो गई? चलिए शुरू करें!", hb: "कंधे और घुटने थोड़े चला लीजिए, कोच आपका इंतज़ार कर रहा है।" },
    { ch: "gentle", mood: 1, et: "Fresh start today", eb: "A few calm moves now will keep your knees and back feeling great.", ht: "आज की अच्छी शुरुआत", hb: "अभी कुछ आसान व्यायाम करने से घुटने और कमर दिन भर हल्के रहेंगे।" },
    { ch: "gentle", mood: 1, et: "Morning stretch time", eb: "Stand tall, breathe deep, and knock out today's routine early.", ht: "सुबह की स्ट्रेचिंग का समय", hb: "सीधे खड़े हों, गहरी साँस लें और आज का रूटीन अभी पूरा कर लें।" },
    { ch: "gentle", mood: 1, et: "Coach is ready for you", eb: "Pick the Short break or Chair gentle routine—even 5 minutes helps.", ht: "कोच तैयार है", hb: "छोटा ब्रेक या कुर्सी वाला रूटीन चुनें—सिर्फ़ 5 मिनट भी बहुत फ़ायदा देते हैं।" },
    { ch: "gentle", mood: 1, et: "Quick morning energy", eb: "No gym, no rush—just you and a gentle routine right at home.", ht: "सुबह की नई ऊर्जा", hb: "न जिम की ज़रूरत, न भागदौड़—घर पर आराम से आज का व्यायाम करें।" },
    { ch: "gentle", mood: 1, et: "Keep the joints happy", eb: "Warm up your arms and legs now before the day gets busy.", ht: "जोड़ों को तंदुरुस्त रखें", hb: "दिन के काम बढ़ने से पहले बाहें और पैर थोड़ा चला लें।" },
    { ch: "gentle", mood: 1, et: "Namaste! Ready?", eb: "Prop the phone by the wall and let's get today's green tick.", ht: "नमस्ते! तैयार हैं?", hb: "फ़ोन दीवार के पास रखें और आज का हरा टिक पूरा कर लें।" },
    { ch: "gentle", mood: 1, et: "A gift to your body", eb: "Just one round today keeps balance steady and steps strong.", ht: "सेहत के लिए 10 मिनट", hb: "आज का एक राउंड आपका संतुलन और क़दम मज़बूत बनाए रखेगा।" },
    { ch: "gentle", mood: 1, et: "Easy morning win", eb: "Finish your workout now and relax guilt-free all day.", ht: "सुबह की आसान जीत", hb: "अभी व्यायाम पूरा कर लें और पूरे दिन निश्चिंत रहें।" },
    { ch: "gentle", mood: 1, et: "Time to loosen up", eb: "Stiff back or shoulders? Two gentle moves will melt it away.", ht: "शरीर की अकड़न दूर करें", hb: "कमर या कंधे में हल्की जकड़न है? दो आसान मूव से तुरंत आराम मिलेगा।" },
    { ch: "gentle", mood: 1, et: "Let's check in!", eb: "Your coach saved your spot—tap to start today's session.", ht: "चलिए आज का अभ्यास करें", hb: "कोच इंतज़ार कर रहा है—दबाएँ और आज का व्यायाम शुरू करें।" }
  ],
  firm: [
    { ch: "firm", mood: 2, et: "Still waiting on you", eb: "Midday already! Ten minutes before lunch and you're all set.", ht: "अभी तक शुरू नहीं किया?", hb: "दोपहर हो गई! खाने से पहले बस 10 मिनट निकाल लीजिए।" },
    { ch: "firm", mood: 2, et: "Workouts today: 0", eb: "I'm keeping score. Let's turn that zero into a proud 1.", ht: "आज के व्यायाम: 0", hb: "मैं हिसाब रख रहा हूँ। चलिए इस शून्य को 1 में बदलते हैं।" },
    { ch: "firm", mood: 2, et: "Don't put it off", eb: "Sitting too long stiffens the knees. Stand up for one quick set.", ht: "बाद पर मत टालिए", hb: "ज़्यादा देर बैठने से घुटने अकड़ते हैं। एक छोटे सेट के लिए उठ जाइए।" },
    { ch: "firm", mood: 2, et: "Afternoon check-in", eb: "Before tea or after tea—pick a moment and get your moves in.", ht: "दोपहर की याद दिलाना", hb: "चाय से पहले या बाद में—बस आज का व्यायाम ज़रूर पूरा करें।" },
    { ch: "firm", mood: 2, et: "Your chair misses you", eb: "Even the Chair gentle routine counts. Tap Start and let's go.", ht: "कुर्सी वाला रूटीन ही सही", hb: "समय कम है तो कुर्सी वाला हल्का रूटीन कर लें, पर आज छोड़ें नहीं।" },
    { ch: "firm", mood: 2, et: "Coach is watching 👀", eb: "Half the day is gone. Five minutes of movement beats zero.", ht: "कोच देख रहा है 👀", hb: "आधा दिन बीत गया। कुछ न करने से 5 मिनट का व्यायाम कहीं बेहतर है।" },
    { ch: "firm", mood: 2, et: "No excuses today", eb: "Put the phone down against the wall—your future self will thank you.", ht: "आज कोई बहाना नहीं", hb: "फ़ोन सामने रखिए और शुरू हो जाइए—आपकी सेहत आपको दुआ देगी।" },
    { ch: "firm", mood: 2, et: "Quick break from sitting", eb: "Your back needs a stretch right now. Open HomeCoach for 1 round.", ht: "बैठने से छोटा ब्रेक लें", hb: "कमर को अभी खिंचाव चाहिए। होम कोच खोलें और एक राउंड पूरा करें।" },
    { ch: "firm", mood: 2, et: "We made a promise", eb: "Daily movement is the secret. Come finish today's routine.", ht: "हमारा रोज़ का वादा है", hb: "रोज़ थोड़ा चलना ही असली ताक़त है। आइए आज का रूटीन पूरा करें।" },
    { ch: "firm", mood: 2, et: "Time is ticking", eb: "The afternoon goes fast—get your reps in before evening chores.", ht: "समय निकलता जा रहा है", hb: "दोपहर जल्दी बीत जाती है—शाम के काम से पहले व्यायाम निपटा लें।" },
    { ch: "firm", mood: 2, et: "Step up for 8 minutes", eb: "Your legs and heart are asking for a little attention today.", ht: "बस 8 मिनट सेहत के नाम", hb: "आपके पैर और दिल आज थोड़ी सी कसरत माँग रहे हैं।" },
    { ch: "firm", mood: 2, et: "Don't skip today!", eb: "No skip button here—let's finish today's workout together.", ht: "आज का दिन न छोड़ें!", hb: "आज बहाना नहीं चलेगा—आइए मिलकर आज का व्यायाम पूरा करते हैं।" }
  ],
  angry: [
    { ch: "angry", mood: 3, et: "That's enough sitting!", eb: "Put the TV remote down, pick up the phone, and start now.", ht: "बस, बहुत आराम हो गया!", hb: "रिमोट साइड में रखिए, फ़ोन उठाइए और अभी व्यायाम शुरू कीजिए।" },
    { ch: "angry", mood: 3, et: "Coach is getting cross", eb: "You promised yourself daily movement. It's evening—time to act.", ht: "कोच नाराज़ हो रहा है", hb: "आपने रोज़ व्यायाम का वादा किया था। शाम हो गई—अब शुरू कीजिए।" },
    { ch: "angry", mood: 4, et: "Zero moves all day?!", eb: "Come on! Stand up right now—ten minutes before dinner.", ht: "पूरे दिन एक भी व्यायाम नहीं?!", hb: "चलिए! अभी खड़े हो जाइए—रात के खाने से पहले 10 मिनट तो दीजिए।" },
    { ch: "angry", mood: 4, et: "Last call before 8 PM", eb: "Quiet hours start at 8 PM. Finish today's workout before I sign off!", ht: "रात 8 बजे से पहले आख़िरी मौका", hb: "रात 8 बजे के बाद मैं नहीं बोलूँगा। उससे पहले आज का व्यायाम पूरा करें!" },
    { ch: "angry", mood: 3, et: "Don't make me nag again", eb: "One quick session right now and I'll stop bothering you all evening.", ht: "मुझे बार-बार न बुलवाएँ", hb: "अभी एक छोटा सेशन पूरा कर लीजिए, फिर शाम भर बिल्कुल तंग नहीं करूँगा।" },
    { ch: "angry", mood: 4, et: "The coach is stern now", eb: "Every hour you wait makes it harder. Start your first rep now!", ht: "कोच अब सख़्त हो गया है", hb: "जितनी देर करेंगे उतना आलस बढ़ेगा। अभी पहला कदम उठाइए!" },
    { ch: "angry", mood: 3, et: "Evening warning ⚠️", eb: "The sun is going down and today's box is still empty. Fill it!", ht: "शाम की चेतावनी ⚠️", hb: "सूरज ढल रहा है और आज का खाना अभी भी ख़ाली है। इसे भरिए!" },
    { ch: "angry", mood: 4, et: "No skipping today!", eb: "Your streak and strength depend on showing up. Tap Start now.", ht: "आज छोड़ना मना है!", hb: "आपकी सेहत और लड़ी रोज़ करने से बनती है। अभी शुरू करें दबाएँ।" },
    { ch: "angry", mood: 3, et: "Almost 8 PM—move it!", eb: "Just 6 minutes left to save today. Do the Short break right now.", ht: "8 बजने वाले हैं—चलिए!", hb: "आज का दिन बचाने के लिए बस 6 मिनट। अभी छोटा ब्रेक रूटीन कर लें।" },
    { ch: "angry", mood: 4, et: "Seriously—still 0?", eb: "Get off the sofa! Your knees and back will feel 10x better after.", ht: "सच में—अभी भी 0?", hb: "सोफ़े से उठिए! करने के बाद घुटने और कमर दस गुना बेहतर लगेंगे।" },
    { ch: "angry", mood: 4, et: "Final evening nudge", eb: "After 8 PM it's rest time. Knock out today's routine right now!", ht: "शाम का आख़िरी रिमाइंडर", hb: "8 बजे के बाद आराम का समय है। उससे पहले आज का रूटीन पूरा कीजिए!" },
    { ch: "angry", mood: 3, et: "Prove the coach wrong", eb: "Show me you haven't forgotten today's workout. Start right now.", ht: "कोच को ग़लत साबित करें", hb: "दिखाइए कि आप आज का व्यायाम नहीं भूले। अभी शुरू कीजिए!" }
  ],
  sad: [
    { ch: "sad", mood: 5, et: "Your streak broke 😢", eb: "Yesterday slipped by, and that's okay—let's rebuild starting today.", ht: "लड़ी टूट गई 😢", hb: "कल व्यायाम छूट गया, कोई बात नहीं—आज से नई शुरुआत करते हैं।" },
    { ch: "sad", mood: 5, et: "Missed you yesterday", eb: "Your coach waited all day. Come back for a gentle 5-minute set.", ht: "कल आपकी याद आई", hb: "कोच कल दिन भर इंतज़ार करता रहा। आज हल्के 5 मिनट से वापस आइए।" },
    { ch: "sad", mood: 5, et: "Don't drift away", eb: "Two missed days turns into a week. Just one easy move today!", ht: "आदत न छूटने दें", hb: "दो दिन की छुट्टी कब हफ़्ता बन जाती है पता नहीं चलता। आज थोड़ा ज़रूर करें!" },
    { ch: "sad", mood: 5, et: "Starting fresh is easy", eb: "Forget yesterday—today is a brand new chance to move gently.", ht: "नई शुरुआत आसान है", hb: "कल की चिंता छोड़ें—आज फिर से प्यार से शुरुआत करते हैं।" },
    { ch: "sad", mood: 5, et: "Coach is a bit sad", eb: "The mat and chair are waiting. Even a short session lifts the mood.", ht: "कोच थोड़ा उदास है", hb: "आपकी जगह इंतज़ार कर रही है। थोड़ा सा व्यायाम मन भी खुश कर देगा।" },
    { ch: "sad", mood: 5, et: "Your joints miss moving", eb: "Gentle motion keeps stiffness away. Tap for an easy warm-up.", ht: "जोड़ों को आपकी याद है", hb: "हल्की कसरत जकड़न दूर रखती है। बस एक आसान राउंड कर लीजिए।" },
    { ch: "sad", mood: 5, et: "Come back gently", eb: "No pressure to do everything—try the Chair gentle routine today.", ht: "आराम से वापस आइए", hb: "पूरा करने का दबाव नहीं—आज बस कुर्सी वाला हल्का रूटीन कर लें।" },
    { ch: "sad", mood: 5, et: "One step restarts the habit", eb: "You've done this before and felt great. Let's do it again today.", ht: "एक कदम से आदत लौटती है", hb: "पहले भी आपने शानदार किया है। चलिए आज फिर वही शुरुआत करें।" },
    { ch: "sad", mood: 5, et: "Still cheering for you", eb: "Whenever you're ready today, your coach is right here.", ht: "हमेशा आपके साथ हूँ", hb: "आज जब भी समय मिले, बस ऐप खोलिए—कोच यहीं है।" },
    { ch: "sad", mood: 5, et: "Protect your progress", eb: "You worked hard to build strength. Don't let it fade—5 minutes today.", ht: "अपनी मेहनत बचाइए", hb: "आपने बड़ी मेहनत से ताक़त बनाई है। आज बस 5 मिनट दे दीजिए।" },
    { ch: "sad", mood: 5, et: "Gentle nudge from coach", eb: "Missed a couple of days? Targets are softened automatically for you.", ht: "कोच का प्यार भरा संदेश", hb: "कुछ दिन छूट गए? आज लक्ष्य अपने आप हल्का कर दिया गया है।" },
    { ch: "sad", mood: 5, et: "Pausing reminders for now", eb: "I'll stay quiet for now. Open HomeCoach any time and I'll be right back.", ht: "अभी रिमाइंडर रोक रहा हूँ", hb: "अभी के लिए शांत हो रहा हूँ। जब भी ऐप खोलेंगे, मैं फिर से साथ हूँ।" }
  ]
};

export const ALL_NAG_MESSAGES = [
  ...NAG_MESSAGES.gentle,
  ...NAG_MESSAGES.firm,
  ...NAG_MESSAGES.angry,
  ...NAG_MESSAGES.sad
];

export function isWithinAllowedHours(dateOrHour) {
  const hour = typeof dateOrHour === "number"
    ? dateOrHour
    : (dateOrHour instanceof Date ? dateOrHour.getHours() : new Date(dateOrHour).getHours());
  return Number.isFinite(hour) && hour >= QUIET_END_HOUR && hour < QUIET_START_HOUR;
}

export function getReminderSlots(freqHours = 1) {
  return Number(freqHours) === 2 ? [...REMINDER_SLOTS_2H] : [...REMINDER_SLOTS_1H];
}

function moodBucketForHour(hour) {
  if (hour <= 10) return "gentle";
  if (hour <= 14) return "firm";
  return "angry";
}

export function buildDailyNagPlan({
  freqHours = 1,
  lang = "en",
  completedToday = false,
  streak = 0,
  days = 7,
  now = new Date()
} = {}) {
  const freq = Number(freqHours) === 2 ? 2 : 1;
  const slots = getReminderSlots(freq).filter(hr => isWithinAllowedHours(hr));
  const hi = lang === "hi";
  const last = completedToday ? 0 : -1;
  const daySeed = Math.floor(now.getTime() / 86400000);
  const items = [];

  const riskSuffix = streak >= 2
    ? (hi ? ` 🔥 ${streak} दिन की लड़ी दाँव पर है!` : ` 🔥 Your ${streak}-day streak is on the line!`)
    : "";

  for (let d = 0; d < days; d++) {
    const gap = d - last;
    if (gap < 1) continue;

    if (gap >= 4) {
      const quitMsg = NAG_MESSAGES.sad[NAG_MESSAGES.sad.length - 1];
      const at = new Date(now);
      at.setDate(at.getDate() + d);
      at.setHours(11, 0, 0, 0);
      if (at > now && isWithinAllowedHours(at)) {
        items.push({
          id: d * 20 + 1,
          at: +at,
          hour: 11,
          title: hi ? quitMsg.ht : quitMsg.et,
          body: hi ? quitMsg.hb : quitMsg.eb,
          ch: quitMsg.ch,
          mood: quitMsg.mood,
          lang: hi ? "hi" : "en"
        });
      }
      break;
    }

    slots.forEach((hr, idx) => {
      const at = new Date(now);
      at.setDate(at.getDate() + d);
      at.setHours(hr, 0, 0, 0);
      if (at <= now || !isWithinAllowedHours(at)) return;

      let msg;
      let extra = "";
      if (idx === 0 && gap === 2 && streak >= 2) {
        const sadPool = NAG_MESSAGES.sad.slice(0, -1);
        msg = sadPool[(daySeed + d) % sadPool.length];
      } else {
        const bucket = NAG_MESSAGES[moodBucketForHour(hr)];
        msg = bucket[(daySeed + d * 3 + idx) % bucket.length];
        if (gap === 1 && hr >= 17 && riskSuffix) extra = riskSuffix;
      }

      items.push({
        id: d * 20 + idx + 1,
        at: +at,
        hour: hr,
        title: hi ? msg.ht : msg.et,
        body: (hi ? msg.hb : msg.eb) + extra,
        ch: msg.ch,
        mood: msg.mood,
        lang: hi ? "hi" : "en"
      });
    });
  }

  return {
    items,
    freqHours: freq,
    slots,
    quietStartHour: QUIET_START_HOUR,
    quietEndHour: QUIET_END_HOUR
  };
}

export function buildNativeReminderPlan({
  hour = 8,
  minute = 0,
  days = [1, 2, 3, 4, 5, 6, 7],
  lang = "en",
  completedToday = false,
  now = new Date()
} = {}) {
  const safeHour = Math.max(QUIET_END_HOUR, Math.min(QUIET_START_HOUR - 1, Number(hour) || QUIET_END_HOUR));
  const todayWeekday = now.getDay() + 1; // Capacitor: 1=Sun .. 7=Sat
  const validDays = days.filter(d => d >= 1 && d <= 7);
  const targetDays = validDays.filter(d => !completedToday || d !== todayWeekday);
  const skippedToday = completedToday && targetDays.length < validDays.length;

  const notifications = targetDays.map(weekday => {
    const title = lang === "hi" ? "होम कोच रिमाइंडर" : "HomeCoach Daily Reminder";
    const body = lang === "hi"
      ? "आज के हल्के व्यायाम का समय हो गया है!"
      : "Time for your daily HomeCoach workout!";
    return {
      id: 7000 + weekday,
      title,
      body,
      schedule: {
        on: { weekday, hour: safeHour, minute },
        repeats: true,
        allowWhileIdle: true
      }
    };
  });

  return {
    notifications,
    skippedToday,
    activeDays: notifications.length,
    quietStartHour: QUIET_START_HOUR,
    quietEndHour: QUIET_END_HOUR
  };
}

export function buildSnoozeNotification({ minutes = 30, lang = "en", now = new Date() } = {}) {
  const clamped = Math.max(5, Math.min(240, Number(minutes) || 30));
  const snoozeTime = new Date(now.getTime() + clamped * 60000);
  const allowed = isWithinAllowedHours(snoozeTime);
  const title = lang === "hi" ? "व्यायाम रिमाइंडर (स्नूज़)" : "Workout Reminder (Snoozed)";
  const body = lang === "hi"
    ? (allowed ? `${clamped} मिनट हो गए — चलिए शुरू करते हैं!` : "रात 8 बजे के बाद कोई रिमाइंडर नहीं — कल सुबह 8 बजे मिलते हैं।")
    : (allowed ? `${clamped} minutes are up — ready for a quick session?` : "No reminders after 8 PM — see you tomorrow morning at 8 AM.");

  if (!allowed) {
    return {
      id: 9090,
      minutes: clamped,
      suppressedByQuietHours: true,
      title,
      body,
      schedule: null
    };
  }

  return {
    id: 9090,
    minutes: clamped,
    suppressedByQuietHours: false,
    title,
    body,
    schedule: {
      at: snoozeTime,
      allowWhileIdle: true
    }
  };
}

export async function syncNativeReminders(LN, opts = {}) {
  if (!LN || typeof LN.schedule !== "function") {
    return { scheduled: 0, skippedToday: false, native: false };
  }

  try {
    if (typeof LN.getPending === "function" && typeof LN.cancel === "function") {
      const pending = await LN.getPending();
      const list = Array.isArray(pending) ? pending : pending?.notifications || [];
      if (list.length > 0) {
        await LN.cancel({ notifications: list.map(n => ({ id: n.id })) });
      }
    }

    const plan = buildNativeReminderPlan(opts);
    if (plan.notifications.length > 0) {
      await LN.schedule({ notifications: plan.notifications });
    }
    return { scheduled: plan.notifications.length, skippedToday: plan.skippedToday, native: true };
  } catch (e) {
    console.warn("Failed to sync native reminders:", e);
    return { scheduled: 0, skippedToday: false, native: false };
  }
}
