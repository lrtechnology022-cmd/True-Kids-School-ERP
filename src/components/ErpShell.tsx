"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect, useState } from "react";
import LrCredit from "./LrCredit";

const ROLES = [
  { k: "parent", icon: "👨‍👩‍👧", t: "Parent", lab: "Registered mobile number", ph: "e.g. 98610 12345", tip: "Use the mobile number you gave at admission. The school office shares your password." },
  { k: "staff", icon: "🏫", t: "School staff", lab: "Username or email", ph: "e.g. tk001.meera", tip: "Teachers, principal, front desk and school admin." },
  { k: "hq", icon: "🏢", t: "Head Office", lab: "Head Office username", ph: "Username", tip: "For the True Kids Head Office team." },
];

// Static shell of the app: login screen, sidebar, main area, modal and toast.
// The engine (src/lib/erp-engine.js) fills these in and handles every click.
export default function ErpShell() {
  const [role, setRole] = useState(0);
  const [show, setShow] = useState(false);
  const R = ROLES[role];
  useEffect(() => {
    import("@/lib/erp-engine").then((m) => m.startERP());
  }, []);

  return (
    <>
      <section id="login">
        <div className="lgbg" aria-hidden="true">
          <i className="b1"></i><i className="b2"></i><i className="b3"></i>
          <span className="d1">⭐</span><span className="d2">🎈</span><span className="d3">📚</span><span className="d4">🧸</span><span className="d5">🌈</span><span className="d6">✏️</span>
        </div>
        <div className="hero">
          <div className="logo">
            <img src="/logo.png" alt="True Kids" />
          </div>
          <a className="lgadm" id="lgadm" href="/#contact" hidden>🎓 <span id="lgadmt">Admissions open</span></a>
          <h2>
            Little minds, <em>big dreams.</em>
          </h2>
          <p>Everything a True Kids school and family needs, in one warm and simple place.</p>
          <ul className="feat">
            <li>
              <span>🎒</span>
              <div>
                <b>Joyful school days</b>
                <br />
                Attendance, homework and daily updates without paperwork.
              </div>
            </li>
            <li>
              <span>👨‍👩‍👧</span>
              <div>
                <b>Parents always in the loop</b>
                <br />
                Fees, receipts, report cards and photos on any phone.
              </div>
            </li>
            <li>
              <span>🏫</span>
              <div>
                <b>One family of schools</b>
                <br />
                Head Office and every franchise working together, safely.
              </div>
            </li>
          </ul>
          <p className="foot">A unit of True Kind Foundation</p>
        </div>
        <div className="formwrap">
          <div className="form lgcard">
            <img className="lgmlogo" src="/logo.png" alt="True Kids" />
            <div>
              <h1>Welcome back 👋</h1>
              <p className="lgsub">Log in to your True Kids account</p>
            </div>
            <div className="lgroles" role="group" aria-label="Who is logging in?">
              {ROLES.map((r, i) => (
                <button key={r.k} type="button" className={i === role ? "on" : ""} aria-pressed={i === role} onClick={() => setRole(i)}>
                  <span aria-hidden="true">{r.icon}</span>
                  {r.t}
                </button>
              ))}
            </div>
            <label className="lgf">
              {R.lab}
              <span className="lgin">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d={role === 0 ? "M7 3h10a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2" : "M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0"} /></svg>
                <input id="u" type="text" autoComplete="username" placeholder={R.ph} inputMode={role === 0 ? "tel" : "text"} />
              </span>
            </label>
            <label className="lgf">
              Password
              <span className="lgin">
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4" /></svg>
                <input id="pw" type={show ? "text" : "password"} autoComplete="current-password" placeholder="Your password" />
                <button type="button" className="lgeye" onClick={() => setShow(!show)} aria-label={show ? "Hide password" : "Show password"}>
                  {show ? "Hide" : "Show"}
                </button>
              </span>
            </label>
            <p className="lgtip">{R.tip}</p>
            <p className="err" id="err" role="alert"></p>
            <button className="btn lggo" id="go">
              Log in <span aria-hidden="true">→</span>
            </button>
            <p className="lghelp">Forgot your password? Please ask your school office to reset it.</p>
            <a className="lgback" href="/">← Back to the True Kids website</a>
          </div>
        </div>
      </section>

      <div id="app" className="hide">
        <aside>
          <button className="nav menu" data-x="menu" aria-label="Show or hide menu">
            <span className="ico" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
            </span>
            <span id="mi" hidden></span>
            <em id="mt">Hide menu</em>
          </button>
          <div className="brand">
            <img src="/logo.png" alt="True Kids" />
          </div>
          <small id="who"></small>
          <div id="nav" style={{ display: "contents" }}></div>
          <button className="nav out" data-x="logout">
            <span className="ico" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9" /></svg>
            </span>
            <em>Log out</em>
          </button>
        </aside>
        <main id="main"></main>
      </div>

      <footer className="noprint"><LrCredit /></footer>

      <div id="modal" className="hide"></div>
      <div id="toast" className="toast hide" role="status"></div>
    </>
  );
}
