/* True Kids – automatic chat assistant (floating button, bottom right, above the franchise button).
   Answers from the live home page content (/api/site, edited in /superadmin).
   Admission and franchise requests go to /api/enquiry → ERP "Website Enquiries" (marked as Chat).
   Every conversation is saved through /api/chat → ERP "Website Enquiries → Chat conversations" (Head Office). */
(function () {
  if (window.__tkChat || window.TK_ADMIN) return;
  window.__tkChat = true;

  const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (m) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));
  const RM = matchMedia("(prefers-reduced-motion:reduce)").matches;

  /* ---------- Content (live from /api/site, falling back to the copy inside the page) ---------- */
  let DATA = {};
  try { DATA = JSON.parse(document.getElementById("site-data").textContent) || {}; } catch (e) {}
  fetch("/api/site").then((r) => r.json()).then((j) => { if (j && j.data && j.data.site) DATA = j.data; refreshWa(); }).catch(() => {});
  const site = () => DATA.site || {};
  const list = (k) => (Array.isArray(DATA[k]) ? DATA[k] : []);
  const digits = (p) => String(p || "").replace(/\D/g, "");
  const realPhone = () => { const d = digits(site().phone); return d.length >= 10 && !/^(91)?0{10}$/.test(d) ? site().phone : ""; };
  const waNum = () => { const d = digits(site().whatsapp || ""); return d.length === 10 ? "91" + d : d.length >= 11 ? d : ""; };
  const waLink = () => waNum() ? "https://wa.me/" + waNum() + "?text=" + encodeURIComponent("Hello True Kids, I would like to know about admission.") : "";
  const mapLink = () => "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("True Kids Preschool " + (site().address || "Hanspal, Bhubaneswar"));

  /* ---------- Styles ---------- */
  const css = `
.tkfl{position:fixed;right:14px;bottom:calc(76px + env(safe-area-inset-bottom,0px));display:grid;gap:10px;z-index:31}
.tkfl>a,.tkfl>button{display:grid;place-items:center;width:56px;height:56px;border-radius:50%;border:0;cursor:pointer;color:#fff;box-shadow:0 5px 0 rgba(0,0,0,.18),0 10px 22px rgba(0,0,0,.25);transition:transform .2s;text-decoration:none}
.tkfl>a:hover,.tkfl>button:hover{transform:scale(1.07)}
.tkfl .tkwa{background:#25d366}.tkfl .tkwa[hidden]{display:none}
.tkfl svg{width:28px;height:28px;fill:none;stroke:#fff;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.tkcb-btn{background:linear-gradient(135deg,#E82D71,#F47B13 50%,#08633D);position:relative}
.tkcb-dot{position:absolute;top:2px;right:2px;width:13px;height:13px;border-radius:50%;background:#F8B900;border:2px solid #fff}
.tkcb-tip{position:absolute;right:68px;top:50%;transform:translateY(-50%);background:#fff;color:#1d2b24;font-weight:700;font-size:13.5px;line-height:1.3;font-family:inherit;padding:9px 13px;border-radius:14px 14px 4px 14px;white-space:normal;width:215px;font-weight:600;text-align:left;box-shadow:0 10px 28px rgba(0,0,0,.25);animation:tkcbIn .35s ease}
.tkcb-tip[hidden]{display:none}
#tkcb{position:fixed;right:84px;bottom:calc(14px + env(safe-area-inset-bottom,0px));width:380px;max-width:calc(100vw - 100px);height:min(590px,calc(100dvh - 40px));display:flex;flex-direction:column;background:#fff;color:#1d2b24;border:2px solid #f1e6c8;border-radius:24px;box-shadow:0 30px 70px -20px rgba(0,0,0,.45);z-index:60;overflow:hidden;animation:tkcbIn .25s ease;font-size:14.5px;font-family:inherit;text-align:left}
#tkcb[hidden]{display:none}
@keyframes tkcbIn{from{opacity:0;transform:translateY(10px)}}
.tkcb-hd{display:flex;align-items:center;gap:11px;padding:13px 13px 13px 15px;background:linear-gradient(120deg,#07502f,#08633D 55%,#2a9d6a);color:#fff}
.tkcb-av{width:42px;height:42px;border-radius:50%;background:#fff;display:grid;place-items:center;flex:none;position:relative;overflow:hidden}
.tkcb-av img{width:36px;height:36px;object-fit:contain}
.tkcb-av::after{content:"";position:absolute;right:1px;bottom:2px;width:10px;height:10px;border-radius:50%;background:#22c55e;border:2px solid #fff}
.tkcb-hd b{display:block;font-size:16px}.tkcb-hd small{opacity:.9;font-size:12.5px}
.tkcb-hd div{flex:1;min-width:0}
.tkcb-x{background:rgba(255,255,255,.18);border:0;color:#fff;width:34px;height:34px;border-radius:50%;cursor:pointer;font-size:20px;line-height:1;display:grid;place-items:center}
.tkcb-log{flex:1;overflow-y:auto;padding:16px 13px 8px;display:flex;flex-direction:column;gap:9px;background:#FFFBF0;overscroll-behavior:contain}
.tkcb-m{max-width:86%;padding:10px 13px;border-radius:16px;line-height:1.45;word-wrap:break-word;animation:tkcbIn .2s ease}
.tkcb-m.b{align-self:flex-start;background:#fff;border:1.5px solid #f1e6c8;border-bottom-left-radius:5px}
.tkcb-m.u{align-self:flex-end;background:#08633D;color:#fff;border-bottom-right-radius:5px}
.tkcb-m a{color:#08633D;font-weight:800}
.tkcb-m ul{margin:6px 0 0;padding-left:18px}.tkcb-m li{margin:3px 0}
.tkcb-typing{align-self:flex-start;display:flex;gap:4px;padding:13px 15px;background:#fff;border:1.5px solid #f1e6c8;border-radius:16px;border-bottom-left-radius:5px}
.tkcb-typing i{width:7px;height:7px;border-radius:50%;background:#F47B13;animation:tkcbDot 1s infinite}
.tkcb-typing i:nth-child(2){animation-delay:.15s;background:#E82D71}.tkcb-typing i:nth-child(3){animation-delay:.3s;background:#08633D}
@keyframes tkcbDot{0%,60%,100%{opacity:.35;transform:none}30%{opacity:1;transform:translateY(-3px)}}
.tkcb-chips{display:flex;flex-wrap:wrap;gap:7px;padding:2px 0 4px}
.tkcb-chips button,.tkcb-chips a{border:2px solid #08633D;background:#fff;color:#08633D;border-radius:99px;padding:6px 12px;font-weight:700;font-size:13px;line-height:1.2;font-family:inherit;cursor:pointer;text-decoration:none}
.tkcb-chips button:hover,.tkcb-chips a:hover{background:#08633D;color:#fff}
.tkcb-chips .wa{border-color:#16a34a;color:#16a34a}.tkcb-chips .wa:hover{background:#16a34a;color:#fff}
.tkcb-f{display:flex;gap:8px;padding:10px 12px;border-top:1.5px solid #f1e6c8;background:#fff}
.tkcb-f input{flex:1;min-width:0;border:2px solid #f1e6c8;background:#fff;color:inherit;border-radius:99px;padding:10px 15px;font:inherit;margin:0}
.tkcb-f input:focus{outline:none;border-color:#08633D}
.tkcb-f button{width:44px;height:44px;flex:none;border:0;border-radius:50%;background:linear-gradient(135deg,#F47B13,#E82D71);cursor:pointer;display:grid;place-items:center;padding:0;margin:0}
.tkcb-f button svg{width:19px;height:19px;fill:none;stroke:#fff;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}
.tkcb-ft{font-size:11px;text-align:center;color:#66756d;padding:0 0 8px;background:#fff}
@media (max-width:560px){
 #tkcb{right:8px;left:8px;width:auto;max-width:none;bottom:calc(8px + env(safe-area-inset-bottom,0px));height:calc(100dvh - 16px - env(safe-area-inset-top,0px) - env(safe-area-inset-bottom,0px));border-radius:20px}
 body.tkcb-open .tkfl,body.tkcb-open .float{display:none}
 .tkfl{bottom:calc(66px + env(safe-area-inset-bottom,0px))}
 .tkcb-tip{font-size:12.5px;width:190px}
}
@media (prefers-reduced-motion:reduce){#tkcb,.tkcb-m,.tkcb-tip{animation:none}.tkcb-typing i{animation:none}}
@media print{#tkcb,.tkfl{display:none!important}}`;
  const st = document.createElement("style");
  st.textContent = css;
  document.head.appendChild(st);

  /* ---------- Floating buttons: chat, and WhatsApp when a number is set in /superadmin ---------- */
  const fl = document.createElement("div");
  fl.className = "tkfl";
  fl.innerHTML = `<button type="button" class="tkcb-btn" aria-label="Chat with the True Kids assistant" aria-expanded="false" aria-controls="tkcb"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="7" width="16" height="12" rx="4"/><path d="M12 7V4M9 12h.01M15 12h.01M9.5 15.5h5M2 12v3M22 12v3"/><circle cx="12" cy="3.5" r=".8"/></svg><span class="tkcb-dot" aria-hidden="true"></span><span class="tkcb-tip" hidden><b>👋 Hi! I am the True Kids Assistant.</b><br>Can I help you with admission? Tap to chat.</span></button>
<a class="tkwa" href="#" target="_blank" rel="noopener" aria-label="WhatsApp True Kids"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg></a>`;
  document.body.appendChild(fl);
  const btn = fl.querySelector(".tkcb-btn"), tip = btn.querySelector(".tkcb-tip"), dot = btn.querySelector(".tkcb-dot"), waBtn = fl.querySelector(".tkwa");
  // Always shown. Until a WhatsApp number is saved in the home page editor, it opens the chat's "Talk to us" options instead.
  function refreshWa() { const l = waLink(); waBtn.href = l || "#"; if (l) waBtn.target = "_blank"; else waBtn.removeAttribute("target"); }
  waBtn.addEventListener("click", (e) => { if (waLink()) return; e.preventDefault(); if (box.hidden) open(); talk(); });
  refreshWa();

  /* ---------- Panel ---------- */
  const box = document.createElement("div");
  box.id = "tkcb";
  box.hidden = true;
  box.setAttribute("role", "dialog");
  box.setAttribute("aria-label", "True Kids chat assistant");
  box.innerHTML = `<div class="tkcb-hd"><span class="tkcb-av" aria-hidden="true"><img src="/logo.png" alt=""></span><div><b>True Kids Assistant</b><small>Online · replies instantly</small></div><button type="button" class="tkcb-x" aria-label="Close chat">×</button></div>
<div class="tkcb-log" aria-live="polite"></div>
<form class="tkcb-f" autocomplete="off"><input type="text" maxlength="500" placeholder="Type your question…" aria-label="Your message"><button type="submit" aria-label="Send"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-6 16-3-7z"/></svg></button></form>
<div class="tkcb-ft">Automatic assistant · for a person, choose “Talk to us”</div>`;
  document.body.appendChild(box);
  const log = box.querySelector(".tkcb-log"), form = box.querySelector("form"), inp = form.querySelector("input");

  /* ---------- Conversation record (saved for Head Office) ---------- */
  let SID = sessionStorage.getItem("tkcb-sid");
  if (!SID) { SID = (Date.now().toString(36) + Math.random().toString(36).slice(2, 10)).slice(0, 20); sessionStorage.setItem("tkcb-sid", SID); }
  // Also kept in sessionStorage, so a reload or a second page continues the same record instead of replacing it.
  let MSGS = [];
  try { const o = JSON.parse(sessionStorage.getItem("tkcb-msgs") || "[]"); if (Array.isArray(o)) MSGS = o.slice(-80); } catch (e) {}
  let sent = MSGS.length, leadId = sessionStorage.getItem("tkcb-lead") || "";
  const hhmm = () => { const d = new Date(); return String(d.getHours()).padStart(2, "0") + ":" + String(d.getMinutes()).padStart(2, "0"); };
  const rec = (who, text) => {
    MSGS.push([who, String(text).replace(/\s+/g, " ").trim().slice(0, 600), hhmm()]);
    if (MSGS.length > 80) { MSGS = MSGS.slice(-80); sent = Math.min(sent, 79); }
    try { sessionStorage.setItem("tkcb-msgs", JSON.stringify(MSGS)); } catch (e) {}
  };
  function saveChat(beacon) {
    if (!MSGS.some((m) => m[0] === "u") || MSGS.length === sent) return;
    sent = MSGS.length;
    const body = JSON.stringify({ sid: SID, msgs: MSGS.slice(-80), lead: leadId });
    try {
      if (beacon && navigator.sendBeacon) navigator.sendBeacon("/api/chat", new Blob([body], { type: "application/json" }));
      else fetch("/api/chat", { method: "POST", headers: { "content-type": "application/json" }, body, keepalive: true }).catch(() => {});
    } catch (e) {}
  }
  addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") saveChat(true); });
  addEventListener("pagehide", () => saveChat(true));
  let saveT = 0;
  const saveSoon = () => { clearTimeout(saveT); saveT = setTimeout(() => saveChat(false), 30000); };

  let started = false;
  const open = (auto) => {
    box.hidden = false;
    document.body.classList.add("tkcb-open");
    btn.setAttribute("aria-expanded", "true");
    tip.hidden = true;
    dot.remove();
    sessionStorage.setItem("tkcb-seen", "1");
    if (!started) { started = true; welcome(); }
    if (auto !== true) setTimeout(() => inp.focus({ preventScroll: true }), 50);
  };
  const close = () => {
    box.hidden = true;
    document.body.classList.remove("tkcb-open");
    btn.setAttribute("aria-expanded", "false");
    btn.focus({ preventScroll: true });
    saveChat(false);
  };
  btn.onclick = (e) => { e.preventDefault(); box.hidden ? open() : close(); };
  // Greet every new visitor once per visit: open the chat on bigger screens; on phones (where it fills the screen) show a greeting card instead.
  box.querySelector(".tkcb-x").onclick = close;
  box.addEventListener("keydown", (e) => { if (e.key === "Escape") close(); });
  box.addEventListener("click", (e) => { const a = e.target.closest("a[href^='#']"); if (a && matchMedia("(max-width:560px)").matches) close(); });

  if (!sessionStorage.getItem("tkcb-seen") && !sessionStorage.getItem("tkcb-greeted")) {
    setTimeout(() => {
      if (!box.hidden || sessionStorage.getItem("tkcb-seen")) return;
      sessionStorage.setItem("tkcb-greeted", "1");
      if (matchMedia("(min-width:561px)").matches) open(true);
      else { tip.hidden = false; setTimeout(() => { tip.hidden = true; }, 20000); }
    }, 4000);
  } else dot.remove();

  /* ---------- Messages ---------- */
  const scroll = () => { log.scrollTop = log.scrollHeight; };
  const clearChips = () => log.querySelectorAll(".tkcb-chips").forEach((c) => c.remove());
  const addUser = (t) => { clearChips(); const d = document.createElement("div"); d.className = "tkcb-m u"; d.textContent = t; log.appendChild(d); scroll(); rec("u", t); saveSoon(); };
  let queue = Promise.resolve();
  const say = (html, chips) => {
    queue = queue.then(() => new Promise((res) => {
      const ty = document.createElement("div");
      ty.className = "tkcb-typing";
      ty.innerHTML = "<i></i><i></i><i></i>";
      log.appendChild(ty); scroll();
      setTimeout(() => {
        ty.remove();
        const d = document.createElement("div");
        d.className = "tkcb-m b";
        d.innerHTML = html;
        log.appendChild(d);
        rec("b", d.innerText);
        chips = (chips || []).filter(Boolean);
        if (chips.length) {
          const c = document.createElement("div");
          c.className = "tkcb-chips";
          chips.forEach(([label, act]) => {
            let el;
            if (typeof act === "function") {
              el = document.createElement("button");
              el.type = "button";
              el.onclick = () => { addUser(label); act(); };
            } else {
              el = document.createElement("a");
              el.href = act.href;
              if (/^https?:|^tel:|^mailto:/.test(act.href)) { el.target = "_blank"; el.rel = "noopener"; }
              if (act.cls) el.className = act.cls;
            }
            el.textContent = label;
            c.appendChild(el);
          });
          log.appendChild(c);
        }
        scroll(); res();
      }, RM ? 150 : Math.min(1100, 380 + html.length * 2));
    }));
    return queue;
  };

  /* ---------- Menus and answers ---------- */
  const admYear = () => String(site().admYear || "").trim().replace(/\s*-\s*/, "–");
  const admOpen = () => site().admOpen !== "No" && !!admYear();
  const menuChip = ["Main menu", () => menu()];
  const talkChip = ["Talk to us", () => talk()];
  const admChip = (p) => ["Admission enquiry", () => lead("Admission", p)];
  const waChip = () => (waLink() ? ["Chat on WhatsApp", { href: waLink(), cls: "wa" }] : null);
  const callChip = () => (realPhone() ? ["Call us", { href: "tel:" + digits(realPhone()) }] : null);

  function welcome() {
    const h = new Date().getHours();
    const g = h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
    say(`${g}! 👋 I am the <b>True Kids Assistant</b>. Welcome to <b>True Kids Preschool &amp; Day Boarding</b>${site().area ? ", " + esc(site().area.split(",")[0]) : ""}.${admOpen() ? `<br>🎓 <b>Admissions are open for ${esc(admYear())}.</b>` : ""}`);
    menu("How can I help you today?");
  }
  function menu(text) {
    say(text || "What else would you like to know?", [
      ["Programs and classes", () => programs()],
      ["Admission enquiry", () => lead("Admission")],
      ["Fees", () => fees()],
      ["Timings and day boarding", () => timings()],
      ["Facilities", () => facilities()],
      ["Visit us", () => visit()],
      ["Start a franchise", () => franchise()],
      talkChip,
    ]);
  }
  function programs(only) {
    const p = only ? [only] : list("programs");
    if (!p.length) return say(`Please see <a href="#programs">our programs</a>.`, [admChip(), menuChip]);
    say(`${only ? "" : "We have these programs for children aged about 2 to 6:"}<ul>${p.map((x) => `<li>${esc(x.icon || "")} <b>${esc(x.title)}</b>: ${esc(x.desc)}</li>`).join("")}</ul>`,
      [admChip(only && only.title), ["Fees", () => fees()], ["Timings", () => timings()], menuChip]);
  }
  function fees() {
    say(`Fees depend on the program and on whether you choose day boarding. Our office will share the full fee details with you. 😊<br>Shall I ask them to call you?`,
      [["Yes, please call me", () => lead("Admission", "", "Please share the fee details.")], callChip(), waChip(), menuChip]);
  }
  function timings() {
    const s = list("schedule");
    say(`${site().hours ? `🕘 We are open <b>${esc(site().hours)}</b>.` : ""}${s.length ? `<br><b>A day at True Kids</b><ul>${s.map((x) => `<li>${esc(x.icon || "")} ${esc(x.title)}</li>`).join("")}</ul>` : ""}Day boarding is available for working parents.`,
      [["See a day at True Kids", { href: "#day" }], admChip(), menuChip]);
  }
  function facilities() {
    const f = list("facilities");
    say(f.length ? `Our facilities:<ul>${f.map((x) => `<li>${esc(x.icon || "")} <b>${esc(x.title)}</b>: ${esc(x.desc)}</li>`).join("")}</ul>` : "Please visit us to see our classrooms and play areas.",
      [["Visit us", () => visit()], admChip(), menuChip]);
  }
  function visit() {
    const s = site();
    say(`📍 ${esc(s.address || "Hanspal, Bhubaneswar")}${s.hours ? `<br>🕘 ${esc(s.hours)}` : ""}<br>You are welcome to visit with your child and see the school.`,
      [["Open in Google Maps", { href: mapLink() }], ["Book a visit", () => lead("Admission", "", "We would like to visit the school.")], callChip(), menuChip]);
  }
  function franchise() {
    const f = list("franchise");
    say(`Start a <b>True Kids preschool</b> in your city! ${f.length ? `You get:<ul>${f.map((x) => `<li>${esc(x.title)}</li>`).join("")}</ul>` : ""}`,
      [["Request franchise details", () => lead("Franchise")], ["See franchise section", { href: "#franchise" }], menuChip]);
  }
  function talk() {
    const s = site();
    say(`We are happy to talk to you.${s.hours ? `<br>🕘 ${esc(s.hours)}` : ""}${realPhone() ? `<br>📞 <a href="tel:${esc(digits(realPhone()))}">${esc(realPhone())}</a>` : ""}${s.email ? `<br>✉️ <a href="mailto:${esc(s.email)}">${esc(s.email)}</a>` : ""}<br>Or leave your number and we will call you back.`,
      [["Request a call back", () => lead("Admission")], waChip(), callChip(), menuChip]);
  }

  /* ---------- Admission / franchise request (becomes an ERP Website Enquiry) ---------- */
  let state = null;
  const cancelChip = ["Cancel", () => { state = null; menu(); }];
  function lead(kind, program, note) {
    state = { kind, step: "name", detail: program || "", note: note || "" };
    say(kind === "Franchise" ? "Wonderful! May I have <b>your name</b>?" : `Happy to help${program ? " with <b>" + esc(program) + "</b>" : ""}. May I have the <b>parent's name</b>?`, [cancelChip]);
  }
  async function leadStep(t) {
    const s = state;
    if (s.step === "name") {
      if (t.length < 2) return say("Please type your full name.");
      s.name = t; s.step = "phone";
      return say(`Thank you, ${esc(t.split(" ")[0])}! What is your <b>mobile number</b>?`, [cancelChip]);
    }
    if (s.step === "phone") {
      const d = t.replace(/\D/g, "").replace(/^(91|0)(?=\d{10}$)/, "");
      if (!/^[6-9]\d{9}$/.test(d)) return say("Please enter a valid 10-digit mobile number.");
      s.phone = d;
      if (s.kind === "Franchise") { s.step = "detail"; return say("Which <b>city</b> is it for, and do you have space available?"); }
      if (!s.detail) {
        s.step = "detail";
        const opts = list("programs").map((p) => p.title).filter(Boolean);
        if (!opts.includes("Day Boarding")) opts.push("Day Boarding");
        return say("Which <b>program</b> are you interested in?", [...opts.map((o) => [o, () => leadStep(o)]), ["Not sure yet", () => leadStep("Not sure yet")]]);
      }
      s.step = "msg";
      return say("Child's age, or anything else you would like to tell us? (Type it, or tap Skip.)", [["Skip", () => leadStep("")]]);
    }
    if (s.step === "detail") {
      s.detail = t; s.step = "msg";
      return say(s.kind === "Franchise" ? "Anything else you would like to tell us? (Type it, or tap Skip.)" : "Child's age, or anything else you would like to tell us? (Type it, or tap Skip.)", [["Skip", () => leadStep("")]]);
    }
    if (s.step === "msg") {
      state = null;
      const msg = [s.note, t].filter(Boolean).join(" ");
      await say("Sending your request…");
      try {
        const r = await fetch("/api/enquiry", { method: "POST", headers: { "content-type": "application/json" },
          body: JSON.stringify({ kind: s.kind === "Franchise" ? "franchise" : "admission", name: s.name, phone: s.phone, detail: s.detail, msg, src: "chat", sid: SID }) });
        const j = await r.json().catch(() => ({}));
        if (!r.ok) throw new Error(j.error || "Could not send");
        leadId = j.id || "sent";
        try { sessionStorage.setItem("tkcb-lead", leadId); } catch (e) {}
        say(`✅ Thank you, ${esc(s.name.split(" ")[0])}! Our team will call you on <b>${esc(s.phone)}</b> soon.${site().hours ? ` (${esc(site().hours)})` : ""}`, [waChip(), menuChip]);
      } catch (e) {
        say(`Sorry, I couldn't send that (${esc(e.message)}). Please call us${waLink() ? " or message us on WhatsApp" : ""}.`, [callChip(), waChip(), menuChip]);
      }
      saveChat(false);
    }
  }

  /* ---------- Understanding typed questions ---------- */
  const STOP = new Set("the and for you your are can how what which who does with have has want need about from this that please tell give more any our get some me my is it to of in on a an do we us there".split(" "));
  const words = (t) => t.toLowerCase().replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w));
  const stem = (w) => w.replace(/(ing|es|s)$/, "");
  function best(q, items) {
    const qw = words(q).map(stem);
    if (!qw.length) return [];
    return items.map((it) => {
      const tw = new Set(words(it.title || "").map(stem)), dw = new Set(words(it.desc || "").map(stem));
      let sc = 0;
      qw.forEach((w) => { if (tw.has(w)) sc += 2; else if (dw.has(w)) sc += 1; });
      return { ...it, sc };
    }).filter((x) => x.sc >= 2).sort((a, b) => b.sc - a.sc);
  }

  function answer(q) {
    const t = q.toLowerCase();
    if (state) return leadStep(q.trim());
    if (/^(hi+|hello+|hey+|namaste|namaskar|good (morning|afternoon|evening))\b/.test(t)) return menu("Hello! 😊 How can I help you today?");
    if (/\b(thank|thanks|thx|thankyou|dhanyavad|dhanyabad)\b/.test(t)) return say("You're welcome! 😊 Anything else?", [menuChip, talkChip]);
    if (/\b(bye|goodbye)\b/.test(t)) return say("Thank you for visiting True Kids. Have a lovely day! 👋", [menuChip]);
    if (/\b(franchise|branch|own school|partner|open a school|start a (pre)?school)\b/.test(t)) return franchise();
    if (/\b(fee|fees|cost|price|charges?|amount|monthly|admission fee)\b/.test(t)) return fees();
    if (/\b(call ?back|callback|call me|contact me)\b/.test(t)) return lead("Admission");
    const prog = list("programs").find((p) => p.title && t.includes(p.title.toLowerCase()));
    if (/\b(admission|admit|enrol|enroll|join|seat|register|registration|apply)\b/.test(t)) return lead("Admission", prog && prog.title);
    if (prog) return programs(prog);
    if (/\b(program|programs|programme|class|classes|age|years old|eligib|curriculum|syllabus)\b/.test(t)) return programs();
    if (/\b(day ?boarding|daycare|day care|timing|timings|time|hours|open|close|pick ?up|drop)\b/.test(t)) return timings();
    if (/\b(where|address|location|map|direction|visit|reach|come)\b/.test(t)) return visit();
    if (/\b(phone|call|contact|number|whatsapp|email|talk|speak|person|office)\b/.test(t)) return talk();
    if (/\b(facilit|cctv|safe|safety|security|play|transport|van|bus|food|meal|snack|lunch|classroom)/.test(t)) {
      const m = best(q, list("facilities"))[0];
      if (m) return say(`${esc(m.icon || "")} <b>${esc(m.title)}</b>: ${esc(m.desc)}`, [["All facilities", () => facilities()], talkChip, menuChip]);
      return facilities();
    }
    const all = [...list("programs"), ...list("facilities"), ...list("schedule")];
    const m = best(q, all)[0];
    if (m) return say(`${esc(m.icon || "")} <b>${esc(m.title)}</b>: ${esc(m.desc)}`, [admChip(), talkChip, menuChip]);
    say("Sorry, I didn't quite understand. 🤔 Choose an option below, or our team can answer you directly.",
      [["Programs and classes", () => programs()], ["Request a call back", () => lead("Admission")], waChip(), menuChip]);
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = inp.value.trim();
    if (!q) return;
    inp.value = "";
    addUser(q);
    answer(q);
  });
})();
