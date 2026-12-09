import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { useSubscribeFlow, getStoredSubscription } from "../context/SubscribeFlowContext";
import { trackAndDownloadApk, downloadWindows } from "../config/downloads";
import "./Download.css";

const STEPS = [
  { num: 1, title: "Choose Platform", desc: "Pick Android or Windows — both run BYPASS365 VPN." },
  { num: 2, title: "Subscribe", desc: "Enter your mobile number, select a plan and complete payment." },
  { num: 3, title: "Download App", desc: "Install BYPASS365 and sign in with your mobile number." },
  { num: 4, title: "Connect", desc: "Select a server and tap Connect. You're protected." },
];

const PLATFORMS = [
  {
    id: "android",
    icon: "📱",
    name: "BYPASS365 for Android",
    desc: "One-tap WireGuard VPN. 8 global servers, zero logs, AES-256 encryption.",
    tags: ["Android 8+", "WireGuard", "OTA Updates"],
    btnLabel: "Get Android APK",
  },
  {
    id: "windows",
    icon: "💻",
    name: "BYPASS365 for Windows",
    desc: "Full desktop VPN client with kill switch, auto-connect, and region picker.",
    tags: ["Windows 10+", "Kill Switch", "Auto Connect"],
    btnLabel: "Get Windows App",
  },
];

export default function Download() {
  const { openSubscribeFlow } = useSubscribeFlow();
  const [subscription, setSubscription] = useState(null);

  useEffect(() => {
    setSubscription(getStoredSubscription());
    const refresh = (e) => setSubscription(e?.detail || getStoredSubscription());
    window.addEventListener("storage", refresh);
    window.addEventListener("bypass365-subscribed", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("bypass365-subscribed", refresh);
    };
  }, []);

  const handleDownloadAgain = (platformId) => {
    if (platformId === "windows") {
      downloadWindows("bypass365-download-page");
    } else {
      trackAndDownloadApk("bypass365-download-page");
    }
  };

  return (
    <section className="dl" id="download">
      <div className="dl__orb" aria-hidden />

      <div className="dl__inner">
        <motion.div
          className="dl__header"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7 }}
        >
          <span className="dl__eyebrow">⬇ Get BYPASS365</span>
          <h2 className="dl__title">
            Download <span className="glow-text">BYPASS365 VPN</span>
          </h2>
          <p className="dl__sub">
            Subscribe with your mobile number, then download the app for Android or Windows.
          </p>
        </motion.div>

        {subscription ? (
          <motion.div
            className="dl__success"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <span className="dl__success-icon">✓</span>
            <div>
              <strong>Subscription active</strong>
              {subscription.mobile ? <p>+91 {subscription.mobile}</p> : null}
            </div>
          </motion.div>
        ) : null}

        <motion.div
          className="dl__steps"
          initial={{ opacity: 0, y: 24 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.6, delay: 0.1 }}
        >
          {STEPS.map((s) => (
            <div key={s.num} className="dl__step">
              <div className="dl__step-num">{s.num}</div>
              <span className="dl__step-title">{s.title}</span>
              <span className="dl__step-desc">{s.desc}</span>
            </div>
          ))}
        </motion.div>

        <motion.div
          className="dl__cards"
          initial={{ opacity: 0, y: 30 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true }}
          transition={{ duration: 0.7, delay: 0.15 }}
        >
          {PLATFORMS.map((p) => (
            <div key={p.id} className="dl__card">
              <span className="dl__card-icon">{p.icon}</span>
              <h3 className="dl__card-name">{p.name}</h3>
              <p className="dl__card-desc">{p.desc}</p>
              <div className="dl__card-tags">
                {p.tags.map((t) => (
                  <span key={t} className="dl__card-tag">{t}</span>
                ))}
              </div>

              {subscription ? (
                <button
                  type="button"
                  className="dl__btn dl__btn--primary"
                  onClick={() => handleDownloadAgain(p.id)}
                >
                  <span>⬇</span>
                  Download {p.id === "windows" ? "Windows" : "APK"} Again
                </button>
              ) : (
                <button
                  type="button"
                  className="dl__btn dl__btn--primary"
                  onClick={() => openSubscribeFlow(p.id)}
                >
                  <span>🔒</span>
                  {p.btnLabel}
                </button>
              )}
            </div>
          ))}
        </motion.div>

        <motion.div
          className="dl__note"
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 0.5, delay: 0.2 }}
        >
          <strong>Flow:</strong> Download → Enter mobile → Select plan → Subscribe → Pay via UPI → Download page opens automatically.
        </motion.div>
      </div>
    </section>
  );
}
