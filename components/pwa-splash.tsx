"use client";

import * as React from "react";

const SPLASH_SESSION_KEY = "orangeboys_pwa_splash_shown";

function isStandalonePwa(): boolean {
  if (typeof window === "undefined") return false;
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone)
  );
}

export function PwaSplash() {
  const [visible, setVisible] = React.useState(false);
  const [fadingOut, setFadingOut] = React.useState(false);

  React.useEffect(() => {
    if (!isStandalonePwa()) return;

    try {
      if (window.sessionStorage.getItem(SPLASH_SESSION_KEY) === "1") {
        return;
      }
      window.sessionStorage.setItem(SPLASH_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors
    }

    setVisible(true);

    const fadeTimer = window.setTimeout(() => {
      setFadingOut(true);
    }, 1500);

    const removeTimer = window.setTimeout(() => {
      setVisible(false);
    }, 2150);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(removeTimer);
    };
  }, []);

  if (!visible) return null;

  return (
    <div
      id="splash"
      aria-hidden="true"
      className={`ob-pwa-splash ${fadingOut ? "off" : ""}`}
    >
      <div className="ob-splash-stage">
        <div className="ob-splash-glow" />
        <div className="ob-splash-floor" />
        <div className="ob-splash-bounce">
          <img
            className="ob-splash-logo"
            src="/OrangeBoys-Logo-removebg.png"
            alt="OrangeBoys"
          />
        </div>
      </div>
    </div>
  );
}
