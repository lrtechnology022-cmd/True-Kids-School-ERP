"use client";
/* eslint-disable @next/next/no-img-element */
import { useEffect } from "react";

// Static shell of the app: login screen, sidebar, main area, modal and toast.
// The engine (src/lib/erp-engine.js) fills these in and handles every click.
export default function ErpShell() {
  useEffect(() => {
    import("@/lib/erp-engine").then((m) => m.startERP());
  }, []);

  return (
    <>
      <section id="login">
        <div className="hero">
          <div className="logo">
            <img src="/logo.png" alt="True Kids" />
          </div>
          <h2>Little minds, big dreams.</h2>
          <p>Everything a True Kids school and family needs, in one warm and simple place.</p>
          <ul className="feat">
            <li>
              <span>🎒</span>
              <div>
                <b>Joyful school days</b>
                <br />
                Admissions, attendance and daily activity updates without paperwork.
              </div>
            </li>
            <li>
              <span>👨‍👩‍👧</span>
              <div>
                <b>Parents always in the loop</b>
                <br />
                Fees, report cards, homework and photos on any phone.
              </div>
            </li>
            <li>
              <span>🏫</span>
              <div>
                <b>One family of schools</b>
                <br />
                Head office and every franchise working together, safely.
              </div>
            </li>
          </ul>
          <p className="foot">A unit of True Kind Foundation</p>
        </div>
        <div className="formwrap">
          <div className="form">
            <h1 style={{ fontSize: 32, color: "var(--g)" }}>Welcome back</h1>
            <label>
              Username, mobile number or email
              <input id="u" type="text" autoComplete="username" />
            </label>
            <label>
              Password
              <input id="pw" type="password" autoComplete="current-password" />
            </label>
            <p className="err" id="err" role="alert"></p>
            <button className="btn" id="go">Log in</button>
            <p style={{ margin: 0, color: "var(--mut)", fontSize: 14 }}>Try a demo account (password: demo):</p>
            <div className="chips" id="chips"></div>
          </div>
        </div>
      </section>

      <div id="app" className="hide">
        <aside>
          <button className="nav" data-x="menu" style={{ background: "rgba(255,255,255,.12)" }}>
            <span id="mi">◀</span>
            <em id="mt">Hide menu</em>
          </button>
          <div className="brand">
            <img src="/logo.png" alt="True Kids" />
          </div>
          <small id="who"></small>
          <div id="nav" style={{ display: "contents" }}></div>
          <button className="nav out" data-x="logout">
            <span>🚪</span>
            <em>Log out</em>
          </button>
        </aside>
        <main id="main"></main>
      </div>

      <div id="modal" className="hide"></div>
      <div id="toast" className="toast hide" role="status"></div>
    </>
  );
}
