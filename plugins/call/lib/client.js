// src/client.tsx
import { installPackageStyles, registerCallControl, registerDefaultOccupant, scopedToPackage } from "@timon/system";

// timon:styles
var styles_default = ":where([data-timon-in-call]) .pointer-events-none, :where([data-timon-in-call]).pointer-events-none {\npointer-events: none\n}\n:where([data-timon-in-call]) .visible, :where([data-timon-in-call]).visible {\nvisibility: visible\n}\n:where([data-timon-in-call]) .static, :where([data-timon-in-call]).static {\nposition: static\n}\n:where([data-timon-in-call]) .fixed, :where([data-timon-in-call]).fixed {\nposition: fixed\n}\n:where([data-timon-in-call]) .absolute, :where([data-timon-in-call]).absolute {\nposition: absolute\n}\n:where([data-timon-in-call]) .inset-x-0, :where([data-timon-in-call]).inset-x-0 {\nleft: 0px;\nright: 0px\n}\n:where([data-timon-in-call]) .left-1\\/2, :where([data-timon-in-call]).left-1\\/2 {\nleft: 50%\n}\n:where([data-timon-in-call]) .top-0, :where([data-timon-in-call]).top-0 {\ntop: 0px\n}\n:where([data-timon-in-call]) .mt-0\\.5, :where([data-timon-in-call]).mt-0\\.5 {\nmargin-top: 0.125rem\n}\n:where([data-timon-in-call]) .mt-1, :where([data-timon-in-call]).mt-1 {\nmargin-top: 0.25rem\n}\n:where([data-timon-in-call]) .mt-2, :where([data-timon-in-call]).mt-2 {\nmargin-top: 0.5rem\n}\n:where([data-timon-in-call]) .mt-8, :where([data-timon-in-call]).mt-8 {\nmargin-top: 2rem\n}\n:where([data-timon-in-call]) .line-clamp-2, :where([data-timon-in-call]).line-clamp-2 {\noverflow: hidden;\ndisplay: -webkit-box;\n-webkit-box-orient: vertical;\n-webkit-line-clamp: 2\n}\n:where([data-timon-in-call]) .\\!block, :where([data-timon-in-call]).\\!block {\ndisplay: block !important\n}\n:where([data-timon-in-call]) .block, :where([data-timon-in-call]).block {\ndisplay: block\n}\n:where([data-timon-in-call]) .flex, :where([data-timon-in-call]).flex {\ndisplay: flex\n}\n:where([data-timon-in-call]) .table, :where([data-timon-in-call]).table {\ndisplay: table\n}\n:where([data-timon-in-call]) .hidden, :where([data-timon-in-call]).hidden {\ndisplay: none\n}\n:where([data-timon-in-call]) .size-14, :where([data-timon-in-call]).size-14 {\nwidth: 3.5rem;\nheight: 3.5rem\n}\n:where([data-timon-in-call]) .size-4, :where([data-timon-in-call]).size-4 {\nwidth: 1rem;\nheight: 1rem\n}\n:where([data-timon-in-call]) .size-9, :where([data-timon-in-call]).size-9 {\nwidth: 2.25rem;\nheight: 2.25rem\n}\n:where([data-timon-in-call]) .size-\\[max\\(5rem\\2c min\\(clamp\\(10rem\\2c 52cqw-6\\.4rem\\2c 14rem\\)\\2c 115cqw-14\\.5rem\\)\\)\\], :where([data-timon-in-call]).size-\\[max\\(5rem\\2c min\\(clamp\\(10rem\\2c 52cqw-6\\.4rem\\2c 14rem\\)\\2c 115cqw-14\\.5rem\\)\\)\\] {\nwidth: max(5rem, min(clamp(10rem, 52cqw - 6.4rem, 14rem), 115cqw - 14.5rem));\nheight: max(5rem, min(clamp(10rem, 52cqw - 6.4rem, 14rem), 115cqw - 14.5rem))\n}\n:where([data-timon-in-call]) .h-0, :where([data-timon-in-call]).h-0 {\nheight: 0px\n}\n:where([data-timon-in-call]) .h-7, :where([data-timon-in-call]).h-7 {\nheight: 1.75rem\n}\n:where([data-timon-in-call]) .h-full, :where([data-timon-in-call]).h-full {\nheight: 100%\n}\n:where([data-timon-in-call]) .min-h-0, :where([data-timon-in-call]).min-h-0 {\nmin-height: 0px\n}\n:where([data-timon-in-call]) .w-56, :where([data-timon-in-call]).w-56 {\nwidth: 14rem\n}\n:where([data-timon-in-call]) .min-w-0, :where([data-timon-in-call]).min-w-0 {\nmin-width: 0px\n}\n:where([data-timon-in-call]) .max-w-2xl, :where([data-timon-in-call]).max-w-2xl {\nmax-width: 42rem\n}\n:where([data-timon-in-call]) .max-w-full, :where([data-timon-in-call]).max-w-full {\nmax-width: 100%\n}\n:where([data-timon-in-call]) .flex-1, :where([data-timon-in-call]).flex-1 {\nflex: 1 1 0%\n}\n:where([data-timon-in-call]) .shrink-0, :where([data-timon-in-call]).shrink-0 {\nflex-shrink: 0\n}\n:where([data-timon-in-call]) .grow, :where([data-timon-in-call]).grow {\nflex-grow: 1\n}\n:where([data-timon-in-call]) .basis-56, :where([data-timon-in-call]).basis-56 {\nflex-basis: 14rem\n}\n:where([data-timon-in-call]) .-translate-x-1\\/2, :where([data-timon-in-call]).-translate-x-1\\/2 {\n--tw-translate-x: -50%;\ntransform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y))\n}\n:where([data-timon-in-call]) .-translate-y-1\\/4, :where([data-timon-in-call]).-translate-y-1\\/4 {\n--tw-translate-y: -25%;\ntransform: translate(var(--tw-translate-x), var(--tw-translate-y)) rotate(var(--tw-rotate)) skewX(var(--tw-skew-x)) skewY(var(--tw-skew-y)) scaleX(var(--tw-scale-x)) scaleY(var(--tw-scale-y))\n}\n:where([data-timon-in-call]) .flex-col, :where([data-timon-in-call]).flex-col {\nflex-direction: column\n}\n:where([data-timon-in-call]) .flex-wrap, :where([data-timon-in-call]).flex-wrap {\nflex-wrap: wrap\n}\n:where([data-timon-in-call]) .items-center, :where([data-timon-in-call]).items-center {\nalign-items: center\n}\n:where([data-timon-in-call]) .items-stretch, :where([data-timon-in-call]).items-stretch {\nalign-items: stretch\n}\n:where([data-timon-in-call]) .justify-end, :where([data-timon-in-call]).justify-end {\njustify-content: flex-end\n}\n:where([data-timon-in-call]) .justify-between, :where([data-timon-in-call]).justify-between {\njustify-content: space-between\n}\n:where([data-timon-in-call]) .gap-1, :where([data-timon-in-call]).gap-1 {\ngap: 0.25rem\n}\n:where([data-timon-in-call]) .gap-2, :where([data-timon-in-call]).gap-2 {\ngap: 0.5rem\n}\n:where([data-timon-in-call]) .gap-3, :where([data-timon-in-call]).gap-3 {\ngap: 0.75rem\n}\n:where([data-timon-in-call]) .gap-6, :where([data-timon-in-call]).gap-6 {\ngap: 1.5rem\n}\n:where([data-timon-in-call]) :is(.space-y-4 > :not([hidden]) ~ :not([hidden])), :where([data-timon-in-call]):is(.space-y-4 > :not([hidden]) ~ :not([hidden])) {\n--tw-space-y-reverse: 0;\nmargin-top: calc(1rem * calc(1 - var(--tw-space-y-reverse)));\nmargin-bottom: calc(1rem * var(--tw-space-y-reverse))\n}\n:where([data-timon-in-call]) :is(.space-y-5 > :not([hidden]) ~ :not([hidden])), :where([data-timon-in-call]):is(.space-y-5 > :not([hidden]) ~ :not([hidden])) {\n--tw-space-y-reverse: 0;\nmargin-top: calc(1.25rem * calc(1 - var(--tw-space-y-reverse)));\nmargin-bottom: calc(1.25rem * var(--tw-space-y-reverse))\n}\n:where([data-timon-in-call]) .truncate, :where([data-timon-in-call]).truncate {\noverflow: hidden;\ntext-overflow: ellipsis;\nwhite-space: nowrap\n}\n:where([data-timon-in-call]) .rounded-lg, :where([data-timon-in-call]).rounded-lg {\nborder-radius: var(--radius)\n}\n:where([data-timon-in-call]) .bg-card, :where([data-timon-in-call]).bg-card {\nbackground-color: hsl(var(--card))\n}\n:where([data-timon-in-call]) .p-2, :where([data-timon-in-call]).p-2 {\npadding: 0.5rem\n}\n:where([data-timon-in-call]) .p-3, :where([data-timon-in-call]).p-3 {\npadding: 0.75rem\n}\n:where([data-timon-in-call]) .p-4, :where([data-timon-in-call]).p-4 {\npadding: 1rem\n}\n:where([data-timon-in-call]) .text-\\[12px\\], :where([data-timon-in-call]).text-\\[12px\\] {\nfont-size: 12px\n}\n:where([data-timon-in-call]) .text-\\[13px\\], :where([data-timon-in-call]).text-\\[13px\\] {\nfont-size: 13px\n}\n:where([data-timon-in-call]) .font-medium, :where([data-timon-in-call]).font-medium {\nfont-weight: 500\n}\n:where([data-timon-in-call]) .font-semibold, :where([data-timon-in-call]).font-semibold {\nfont-weight: 600\n}\n:where([data-timon-in-call]) .leading-snug, :where([data-timon-in-call]).leading-snug {\nline-height: 1.375\n}\n:where([data-timon-in-call]) .tracking-\\[-0\\.01em\\], :where([data-timon-in-call]).tracking-\\[-0\\.01em\\] {\nletter-spacing: -0.01em\n}\n:where([data-timon-in-call]) .text-destructive, :where([data-timon-in-call]).text-destructive {\ncolor: hsl(var(--destructive))\n}\n:where([data-timon-in-call]) .text-muted-foreground, :where([data-timon-in-call]).text-muted-foreground {\ncolor: hsl(var(--muted-foreground))\n}\n:where([data-timon-in-call]) .shadow-elev-1, :where([data-timon-in-call]).shadow-elev-1 {\n--tw-shadow: var(--shadow-1);\n--tw-shadow-colored: var(--shadow-1);\nbox-shadow: var(--tw-ring-offset-shadow, 0 0 #0000), var(--tw-ring-shadow, 0 0 #0000), var(--tw-shadow)\n}\n:where([data-timon-in-call]) .outline, :where([data-timon-in-call]).outline {\noutline-style: solid\n}\n:where([data-timon-in-call]) .ring, :where([data-timon-in-call]).ring {\n--tw-ring-offset-shadow: var(--tw-ring-inset) 0 0 0 var(--tw-ring-offset-width) var(--tw-ring-offset-color);\n--tw-ring-shadow: var(--tw-ring-inset) 0 0 0 calc(3px + var(--tw-ring-offset-width)) var(--tw-ring-color);\nbox-shadow: var(--tw-ring-offset-shadow), var(--tw-ring-shadow), var(--tw-shadow, 0 0 #0000)\n}\n:where([data-timon-in-call]) .filter, :where([data-timon-in-call]).filter {\nfilter: var(--tw-blur) var(--tw-brightness) var(--tw-contrast) var(--tw-grayscale) var(--tw-hue-rotate) var(--tw-invert) var(--tw-saturate) var(--tw-sepia) var(--tw-drop-shadow)\n}\n:where([data-timon-in-call]) .transition, :where([data-timon-in-call]).transition {\ntransition-property: color, background-color, border-color, text-decoration-color, fill, stroke, opacity, box-shadow, transform, filter, backdrop-filter;\ntransition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);\ntransition-duration: 150ms\n}\n@keyframes enter {\nfrom {\nopacity: var(--tw-enter-opacity, 1);\ntransform: translate3d(var(--tw-enter-translate-x, 0), var(--tw-enter-translate-y, 0), 0) scale3d(var(--tw-enter-scale, 1), var(--tw-enter-scale, 1), var(--tw-enter-scale, 1)) rotate(var(--tw-enter-rotate, 0))\n}\n}\n@keyframes exit {\nto {\nopacity: var(--tw-exit-opacity, 1);\ntransform: translate3d(var(--tw-exit-translate-x, 0), var(--tw-exit-translate-y, 0), 0) scale3d(var(--tw-exit-scale, 1), var(--tw-exit-scale, 1), var(--tw-exit-scale, 1)) rotate(var(--tw-exit-rotate, 0))\n}\n}\n:where([data-timon-in-call]) .paused, :where([data-timon-in-call]).paused {\nanimation-play-state: paused\n}\n:where([data-timon-in-call]) .\\[container-type\\:inline-size\\], :where([data-timon-in-call]).\\[container-type\\:inline-size\\] {\ncontainer-type: inline-size\n}\n:where([data-timon-in-call]) .\\[overflow-wrap\\:anywhere\\], :where([data-timon-in-call]).\\[overflow-wrap\\:anywhere\\] {\noverflow-wrap: anywhere\n}";

// src/client/bubble.tsx
import { createElement as createElement3 } from "react";

// ../../app/node_modules/lucide-react/dist/esm/createLucideIcon.js
import { forwardRef as forwardRef2, createElement as createElement2 } from "react";

// ../../app/node_modules/lucide-react/dist/esm/shared/src/utils.js
var toKebabCase = (string) => string.replace(/([a-z0-9])([A-Z])/g, "$1-$2").toLowerCase();
var mergeClasses = (...classes) => classes.filter((className, index, array) => {
  return Boolean(className) && className.trim() !== "" && array.indexOf(className) === index;
}).join(" ").trim();

// ../../app/node_modules/lucide-react/dist/esm/Icon.js
import { forwardRef, createElement } from "react";

// ../../app/node_modules/lucide-react/dist/esm/defaultAttributes.js
var defaultAttributes = {
  xmlns: "http://www.w3.org/2000/svg",
  width: 24,
  height: 24,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round"
};

// ../../app/node_modules/lucide-react/dist/esm/Icon.js
var Icon = forwardRef(
  ({
    color = "currentColor",
    size = 24,
    strokeWidth = 2,
    absoluteStrokeWidth,
    className = "",
    children,
    iconNode,
    ...rest
  }, ref) => {
    return createElement(
      "svg",
      {
        ref,
        ...defaultAttributes,
        width: size,
        height: size,
        stroke: color,
        strokeWidth: absoluteStrokeWidth ? Number(strokeWidth) * 24 / Number(size) : strokeWidth,
        className: mergeClasses("lucide", className),
        ...rest
      },
      [
        ...iconNode.map(([tag, attrs]) => createElement(tag, attrs)),
        ...Array.isArray(children) ? children : [children]
      ]
    );
  }
);

// ../../app/node_modules/lucide-react/dist/esm/createLucideIcon.js
var createLucideIcon = (iconName, iconNode) => {
  const Component = forwardRef2(
    ({ className, ...props }, ref) => createElement2(Icon, {
      ref,
      iconNode,
      className: mergeClasses(`lucide-${toKebabCase(iconName)}`, className),
      ...props
    })
  );
  Component.displayName = `${iconName}`;
  return Component;
};

// ../../app/node_modules/lucide-react/dist/esm/icons/message-square.js
var MessageSquare = createLucideIcon("MessageSquare", [
  ["path", { d: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z", key: "1lielz" }]
]);

// ../../app/node_modules/lucide-react/dist/esm/icons/mic-off.js
var MicOff = createLucideIcon("MicOff", [
  ["line", { x1: "2", x2: "22", y1: "2", y2: "22", key: "a6p6uj" }],
  ["path", { d: "M18.89 13.23A7.12 7.12 0 0 0 19 12v-2", key: "80xlxr" }],
  ["path", { d: "M5 10v2a7 7 0 0 0 12 5", key: "p2k8kg" }],
  ["path", { d: "M15 9.34V5a3 3 0 0 0-5.68-1.33", key: "1gzdoj" }],
  ["path", { d: "M9 9v3a3 3 0 0 0 5.12 2.12", key: "r2i35w" }],
  ["line", { x1: "12", x2: "12", y1: "19", y2: "22", key: "x3vr5v" }]
]);

// ../../app/node_modules/lucide-react/dist/esm/icons/mic.js
var Mic = createLucideIcon("Mic", [
  ["path", { d: "M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z", key: "131961" }],
  ["path", { d: "M19 10v2a7 7 0 0 1-14 0v-2", key: "1vc78b" }],
  ["line", { x1: "12", x2: "12", y1: "19", y2: "22", key: "x3vr5v" }]
]);

// ../../app/node_modules/lucide-react/dist/esm/icons/phone.js
var Phone = createLucideIcon("Phone", [
  [
    "path",
    {
      d: "M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z",
      key: "foiqr5"
    }
  ]
]);

// src/client/bubble.tsx
import { CallSphere } from "@timon/system";
import { Button, cn, useCallBubble } from "@timon/ui";

// src/client/strings.ts
import { createTranslator } from "@timon/ui";

// locales/de.json
var de_default = {
  settingsTitle: "Sprachanrufe",
  engine: "Sprach-Engine",
  engineAuto: "Automatisch",
  engineGone: "{engine} (nicht mehr installiert)",
  account: "Konto",
  accountAutoHint: "Dein übliches Konto. Hat es sein Limit erreicht, übernimmt das nächste.",
  accountChosenHint: "Hat es sein Limit erreicht, übernimmt ein anderes deiner Konten.",
  accountUntil: "Limit erreicht bis {when}. Bis dahin übernimmt ein anderes deiner Konten.",
  accountUnavailable: "Derzeit nicht verfügbar. Ein anderes deiner Konten übernimmt.",
  accountGone: "{account} kann nicht mehr für Anrufe verwendet werden. Das Konto wird jetzt automatisch gewählt.",
  accountSwitched: "{from} ist derzeit nicht verfügbar. Dieser Anruf läuft über {to}.",
  quotaUntil: "Das Nutzungslimit ist erreicht. Du kannst wieder anrufen ab: {when}.",
  noEngine: "Es ist keine Sprach-Engine installiert.",
  refused: "Du hast {engine} in deinen Anrufen nicht erlaubt.",
  openSettings: "Spracheinstellungen",
  consentRefused: "{engine} ist in deinen Anrufen nicht erlaubt",
  consentGranted: "{engine} ist in deinen Anrufen erlaubt",
  consentAgain: "Erneut fragen",
  mute: "Mikrofon stummschalten",
  unmute: "Mikrofon wieder einschalten",
  openConversation: "Unterhaltung öffnen",
  restart: "Erneut anrufen",
  phase: {
    connecting: "Verbindung wird aufgebaut…",
    reconnecting: "Verbindung wird wiederhergestellt…",
    ended: "Anruf beendet"
  },
  activity: {
    listening: "Hört zu",
    hearing: "Hört dich",
    working: "Arbeitet daran",
    speaking: "Spricht"
  },
  news: {
    sentence: "{news}.",
    done: "{jobs} {count, plural, one {ist} other {sind}} fertig",
    merged: "{jobs} {count, plural, one {ist} other {sind}} fertig und zusammengeführt",
    blocked: "{jobs} {count, plural, one {ist} other {sind}} blockiert",
    failed: "{jobs} {count, plural, one {ist} other {sind}} fehlgeschlagen",
    needsDecision: "{jobs} {count, plural, one {braucht} other {brauchen}} eine Entscheidung",
    needsPerson: "{jobs} {count, plural, one {wartet} other {warten}} auf dich",
    others: "{count, plural, one {eine weitere Aufgabe} other {# weitere Aufgaben}}",
    untitled: "{count, plural, one {eine Aufgabe aus diesem Gespräch} other {# Aufgaben aus diesem Gespräch}}",
    again: "Zu dem, was ich dir schon gesagt habe:",
    muted: "In Ordnung, bis zum Ende des Anrufs melde ich keine Aufgaben mehr."
  },
  didNotCatch: "Das habe ich nicht verstanden. Kannst du es wiederholen?",
  noWrittenAnswer: "Der Agent hat ohne schriftliche Antwort abgeschlossen.",
  stillLoading: "Die Unterhaltung wird noch geladen. Versuche es gleich noch einmal.",
  notLoaded: "Die Unterhaltung konnte nicht geladen werden, es wurde nichts gesendet.",
  tooMany: "Es warten schon zu viele Anfragen. Versuche es erneut, sobald eine erledigt ist.",
  requestFailed: "Die Anfrage konnte nicht gesendet werden.",
  sendUnconfirmed: "Versand nicht bestätigt. Prüfe das Gespräch, bevor du deine Anfrage wiederholst.",
  answerUnconfirmed: "Anfrage gesendet. Die Antwort wird möglicherweise nicht vorgelesen. Sieh im Gespräch nach.",
  notOpened: "Der Anruf konnte nicht gestartet werden.",
  microphoneLost: "Das Mikrofon wurde getrennt.",
  endedLimit: "Der Anruf hat seine maximale Dauer erreicht.",
  dropped: "Der Anruf wurde unterbrochen.",
  replaced: "Der Anruf wurde von einem anderen Fenster oder Gerät übernommen.",
  problem: {
    unavailable: "Die Sprach-Engine ist nicht verfügbar.",
    "needs-setup": "Die Sprach-Engine ist noch nicht eingerichtet.",
    busy: "Ein anderer Anruf wird bereits gestartet.",
    denied: "Der Zugriff auf das Mikrofon wurde verweigert.",
    quota: "Das Nutzungslimit des Sprachdienstes ist erreicht.",
    account: "Das für deine Anrufe gewählte Konto kann nicht verwendet werden. Wähle in den Spracheinstellungen ein anderes.",
    network: "Der Sprachdienst ist nicht erreichbar.",
    crashed: "Die Sprach-Engine funktioniert nicht mehr.",
    unsupported: "Die Sprach-Engine funktioniert nicht mit dieser Version."
  }
};

// locales/en.json
var en_default = {
  settingsTitle: "Voice calls",
  engine: "Voice engine",
  engineAuto: "Automatic",
  engineGone: "{engine} (no longer installed)",
  account: "Account",
  accountAutoHint: "Your usual account. If it has reached its limit, the next one takes over.",
  accountChosenHint: "If it has reached its limit, another of your accounts takes over.",
  accountUntil: "Limit reached until {when}. Another of your accounts takes over until then.",
  accountUnavailable: "Not available right now. Another of your accounts takes over.",
  accountGone: "{account} can no longer be used for calls. The account is now chosen automatically.",
  accountSwitched: "{from} is not available right now. This call runs on {to}.",
  quotaUntil: "The usage limit is reached. You can call again from {when}.",
  noEngine: "No voice engine is installed.",
  refused: "You did not allow {engine} in your calls.",
  openSettings: "Voice settings",
  consentRefused: "{engine} is not allowed in your calls",
  consentGranted: "{engine} is allowed in your calls",
  consentAgain: "Ask again",
  mute: "Mute the microphone",
  unmute: "Turn the microphone back on",
  openConversation: "Open the conversation",
  restart: "Call again",
  phase: {
    connecting: "Connecting…",
    reconnecting: "Reconnecting…",
    ended: "Call ended"
  },
  activity: {
    listening: "Listening",
    hearing: "Hearing you",
    working: "Working on it",
    speaking: "Speaking"
  },
  news: {
    sentence: "{news}.",
    done: "{jobs} {count, plural, one {is} other {are}} finished",
    merged: "{jobs} {count, plural, one {is} other {are}} finished and merged",
    blocked: "{jobs} {count, plural, one {is} other {are}} blocked",
    failed: "{jobs} {count, plural, one {has} other {have}} failed",
    needsDecision: "{jobs} {count, plural, one {needs} other {need}} a decision",
    needsPerson: "{jobs} {count, plural, one {is} other {are}} waiting for you",
    others: "{count, plural, one {another job} other {# other jobs}}",
    untitled: "{count, plural, one {a job from this conversation} other {# jobs from this conversation}}",
    again: "About what I already told you:",
    muted: "OK, no more job news until the end of the call."
  },
  didNotCatch: "I did not catch that. Could you say it again?",
  noWrittenAnswer: "The agent finished without a written answer.",
  stillLoading: "The conversation is still loading. Try again in a moment.",
  notLoaded: "The conversation could not be loaded, so nothing was sent.",
  tooMany: "Too many requests are already waiting. Try again once one is done.",
  requestFailed: "The request could not be sent.",
  sendUnconfirmed: "Delivery not confirmed. Check the conversation before repeating your request.",
  answerUnconfirmed: "Request sent. I may not read the reply aloud. Check the conversation.",
  notOpened: "The call could not start.",
  microphoneLost: "The microphone was disconnected.",
  endedLimit: "The call reached its maximum length.",
  dropped: "The call was interrupted.",
  replaced: "The call was taken over by another window or device.",
  problem: {
    unavailable: "The voice engine is not available.",
    "needs-setup": "The voice engine is not set up yet.",
    busy: "Another call is already starting.",
    denied: "Microphone access was denied.",
    quota: "The usage limit of the voice service is reached.",
    account: "The account chosen for your calls cannot be used. Choose another one in the voice settings.",
    network: "The voice service cannot be reached.",
    crashed: "The voice engine stopped working.",
    unsupported: "The voice engine does not work with this version."
  }
};

// locales/es.json
var es_default = {
  settingsTitle: "Llamadas de voz",
  engine: "Motor de voz",
  engineAuto: "Automático",
  engineGone: "{engine} (ya no está instalado)",
  account: "Cuenta",
  accountAutoHint: "Tu cuenta habitual. Si ha alcanzado su límite, la siguiente toma el relevo.",
  accountChosenHint: "Si ha alcanzado su límite, otra de tus cuentas toma el relevo.",
  accountUntil: "Límite alcanzado hasta: {when}. Mientras tanto, otra de tus cuentas toma el relevo.",
  accountUnavailable: "No disponible por ahora. Otra de tus cuentas toma el relevo.",
  accountGone: "{account} ya no se puede usar para las llamadas. Ahora la cuenta se elige automáticamente.",
  accountSwitched: "{from} no está disponible por ahora. Esta llamada usa {to}.",
  quotaUntil: "Se alcanzó el límite de uso. Podrás volver a llamar a partir de: {when}.",
  noEngine: "No hay ningún motor de voz instalado.",
  refused: "No permitiste {engine} en tus llamadas.",
  openSettings: "Ajustes de voz",
  consentRefused: "{engine} no está permitido en tus llamadas",
  consentGranted: "{engine} está permitido en tus llamadas",
  consentAgain: "Volver a preguntar",
  mute: "Silenciar el micrófono",
  unmute: "Volver a activar el micrófono",
  openConversation: "Abrir la conversación",
  restart: "Llamar de nuevo",
  phase: {
    connecting: "Conectando…",
    reconnecting: "Reconectando…",
    ended: "Llamada finalizada"
  },
  activity: {
    listening: "Escuchando",
    hearing: "Te oye",
    working: "Trabajando en ello",
    speaking: "Hablando"
  },
  news: {
    sentence: "{news}.",
    done: "{jobs} {count, plural, one {ha terminado} other {han terminado}}",
    merged: "{jobs} {count, plural, one {ha terminado} other {han terminado}}, con la fusión hecha",
    blocked: "hay un bloqueo en {jobs}",
    failed: "{jobs} {count, plural, one {ha fallado} other {han fallado}}",
    needsDecision: "{jobs} {count, plural, one {necesita} other {necesitan}} una decisión",
    needsPerson: "{jobs} {count, plural, one {te espera} other {te esperan}}",
    others: "{count, plural, one {otra tarea} other {# tareas más}}",
    untitled: "{count, plural, one {una tarea de esta conversación} other {# tareas de esta conversación}}",
    again: "Sobre lo que ya te he dicho:",
    muted: "De acuerdo, no anunciaré más tareas hasta el final de la llamada."
  },
  didNotCatch: "No te he entendido. ¿Puedes repetirlo?",
  noWrittenAnswer: "El agente terminó sin una respuesta escrita.",
  stillLoading: "La conversación aún se está cargando. Inténtalo de nuevo en un momento.",
  notLoaded: "No se pudo cargar la conversación, así que no se envió nada.",
  tooMany: "Ya hay demasiadas peticiones en espera. Inténtalo cuando termine alguna.",
  requestFailed: "No se pudo enviar la petición.",
  sendUnconfirmed: "Envío sin confirmar. Revisa la conversación antes de repetir tu petición.",
  answerUnconfirmed: "Petición enviada. Es posible que la respuesta no se lea en voz alta. Consulta la conversación.",
  notOpened: "No se pudo iniciar la llamada.",
  microphoneLost: "El micrófono se desconectó.",
  endedLimit: "La llamada alcanzó su duración máxima.",
  dropped: "La llamada se interrumpió.",
  replaced: "Otra ventana u otro dispositivo se quedó con la llamada.",
  problem: {
    unavailable: "El motor de voz no está disponible.",
    "needs-setup": "El motor de voz aún no está configurado.",
    busy: "Ya se está iniciando otra llamada.",
    denied: "Se denegó el acceso al micrófono.",
    quota: "Se alcanzó el límite de uso del servicio de voz.",
    account: "La cuenta elegida para tus llamadas no se puede usar. Elige otra en los ajustes de voz.",
    network: "No se puede acceder al servicio de voz.",
    crashed: "El motor de voz dejó de funcionar.",
    unsupported: "El motor de voz no funciona con esta versión."
  }
};

// locales/fr.json
var fr_default = {
  settingsTitle: "Appels vocaux",
  engine: "Moteur vocal",
  engineAuto: "Automatique",
  engineGone: "{engine} (n’est plus installé)",
  account: "Compte",
  accountAutoHint: "Votre compte habituel. S’il a atteint sa limite, le suivant prend le relais.",
  accountChosenHint: "S’il a atteint sa limite, un autre de vos comptes prend le relais.",
  accountUntil: "Limite atteinte jusqu’à : {when}. Un autre de vos comptes prend le relais d’ici là.",
  accountUnavailable: "Indisponible pour le moment. Un autre de vos comptes prend le relais.",
  accountGone: "Le compte « {account} » n’est plus utilisable pour les appels. Le choix est désormais automatique.",
  accountSwitched: "Le compte « {from} » est indisponible pour le moment. Cet appel utilise « {to} ».",
  quotaUntil: "La limite d’utilisation est atteinte. Vous pourrez rappeler à partir de : {when}.",
  noEngine: "Aucun moteur vocal n’est installé.",
  refused: "Vous n’avez pas autorisé {engine} dans vos appels.",
  openSettings: "Réglages de la voix",
  consentRefused: "{engine} n’est pas autorisé dans vos appels",
  consentGranted: "{engine} est autorisé dans vos appels",
  consentAgain: "Redemander",
  mute: "Couper le micro",
  unmute: "Rouvrir le micro",
  openConversation: "Ouvrir la conversation",
  restart: "Rappeler",
  phase: {
    connecting: "Connexion…",
    reconnecting: "Reconnexion…",
    ended: "Appel terminé"
  },
  activity: {
    listening: "À l’écoute",
    hearing: "Vous entend",
    working: "Au travail",
    speaking: "Parle"
  },
  news: {
    sentence: "{news}.",
    done: "c’est terminé pour {jobs}",
    merged: "c’est terminé et fusionné pour {jobs}",
    blocked: "c’est bloqué pour {jobs}",
    failed: "c’est un échec pour {jobs}",
    needsDecision: "il faut une décision pour {jobs}",
    needsPerson: "on vous attend pour {jobs}",
    others: "{count, plural, one {un autre travail} other {# autres travaux}}",
    untitled: "{count, plural, one {un travail de cette conversation} other {# travaux de cette conversation}}",
    again: "À propos de ce que je vous ai déjà annoncé :",
    muted: "D’accord, je n’annonce plus rien jusqu’à la fin de l’appel."
  },
  didNotCatch: "Je n’ai pas compris. Pouvez-vous répéter ?",
  noWrittenAnswer: "L'agent a terminé sans réponse écrite.",
  stillLoading: "La conversation est encore en cours de chargement. Réessayez dans un instant.",
  notLoaded: "La conversation n’a pas pu être chargée : rien n’a été envoyé.",
  tooMany: "Trop de demandes attendent déjà. Réessayez quand l’une d’elles sera terminée.",
  requestFailed: "La demande n’a pas pu être envoyée.",
  sendUnconfirmed: "Envoi non confirmé. Vérifiez la conversation avant de répéter votre demande.",
  answerUnconfirmed: "Demande envoyée. La réponse risque de ne pas être lue à voix haute. Consultez la conversation.",
  notOpened: "L’appel n’a pas pu démarrer.",
  microphoneLost: "Le micro a été débranché.",
  endedLimit: "L’appel a atteint sa durée maximale.",
  dropped: "L’appel a été interrompu.",
  replaced: "L’appel a été repris par une autre fenêtre ou un autre appareil.",
  problem: {
    unavailable: "Le moteur vocal n’est pas disponible.",
    "needs-setup": "Le moteur vocal n’est pas encore configuré.",
    busy: "Un autre appel est déjà en train de démarrer.",
    denied: "L’accès au micro a été refusé.",
    quota: "La limite d’utilisation du service vocal est atteinte.",
    account: "Le compte choisi pour vos appels n’est pas utilisable. Choisissez-en un autre dans les réglages de la voix.",
    network: "Le service vocal est injoignable.",
    crashed: "Le moteur vocal a cessé de fonctionner.",
    unsupported: "Le moteur vocal ne fonctionne pas avec cette version."
  }
};

// locales/it.json
var it_default = {
  settingsTitle: "Chiamate vocali",
  engine: "Motore vocale",
  engineAuto: "Automatico",
  engineGone: "{engine} (non più installato)",
  account: "Account",
  accountAutoHint: "Il tuo account abituale. Se ha raggiunto il limite, subentra il successivo.",
  accountChosenHint: "Se ha raggiunto il limite, subentra un altro dei tuoi account.",
  accountUntil: "Limite raggiunto fino a: {when}. Nel frattempo subentra un altro dei tuoi account.",
  accountUnavailable: "Al momento non disponibile. Subentra un altro dei tuoi account.",
  accountGone: "{account} non può più essere usato per le chiamate. Ora l’account viene scelto automaticamente.",
  accountSwitched: "{from} al momento non è disponibile. Questa chiamata usa {to}.",
  quotaUntil: "È stato raggiunto il limite d’uso. Potrai richiamare a partire da: {when}.",
  noEngine: "Nessun motore vocale installato.",
  refused: "Non hai consentito {engine} nelle tue chiamate.",
  openSettings: "Impostazioni vocali",
  consentRefused: "{engine} non è consentito nelle tue chiamate",
  consentGranted: "{engine} è consentito nelle tue chiamate",
  consentAgain: "Chiedi di nuovo",
  mute: "Disattiva il microfono",
  unmute: "Riattiva il microfono",
  openConversation: "Apri la conversazione",
  restart: "Richiama",
  phase: {
    connecting: "Connessione…",
    reconnecting: "Riconnessione…",
    ended: "Chiamata terminata"
  },
  activity: {
    listening: "In ascolto",
    hearing: "Ti sente",
    working: "Al lavoro",
    speaking: "Sta parlando"
  },
  news: {
    sentence: "{news}.",
    done: "il lavoro è finito per {jobs}",
    merged: "il lavoro è finito e integrato per {jobs}",
    blocked: "il lavoro è bloccato per {jobs}",
    failed: "il lavoro non è riuscito per {jobs}",
    needsDecision: "serve una decisione per {jobs}",
    needsPerson: "si aspetta te per {jobs}",
    others: "{count, plural, one {un’altra attività} other {altre # attività}}",
    untitled: "{count, plural, one {un’attività di questa conversazione} other {# attività di questa conversazione}}",
    again: "A proposito di quello che ti ho già detto:",
    muted: "Va bene, non annuncio più nulla fino alla fine della chiamata."
  },
  didNotCatch: "Non ho capito. Puoi ripetere?",
  noWrittenAnswer: "L’agente ha terminato senza una risposta scritta.",
  stillLoading: "La conversazione è ancora in caricamento. Riprova tra un momento.",
  notLoaded: "Non è stato possibile caricare la conversazione: non è stato inviato nulla.",
  tooMany: "Ci sono già troppe richieste in attesa. Riprova quando una sarà conclusa.",
  requestFailed: "Non è stato possibile inviare la richiesta.",
  sendUnconfirmed: "Invio non confermato. Controlla la conversazione prima di ripetere la richiesta.",
  answerUnconfirmed: "Richiesta inviata. La risposta potrebbe non essere letta ad alta voce. Controlla la conversazione.",
  notOpened: "Non è stato possibile avviare la chiamata.",
  microphoneLost: "Il microfono è stato scollegato.",
  endedLimit: "La chiamata ha raggiunto la durata massima.",
  dropped: "La chiamata è stata interrotta.",
  replaced: "La chiamata è stata presa da un’altra finestra o da un altro dispositivo.",
  problem: {
    unavailable: "Il motore vocale non è disponibile.",
    "needs-setup": "Il motore vocale non è ancora configurato.",
    busy: "Un’altra chiamata si sta già avviando.",
    denied: "L’accesso al microfono è stato negato.",
    quota: "È stato raggiunto il limite d’uso del servizio vocale.",
    account: "L’account scelto per le tue chiamate non può essere usato. Scegline un altro nelle impostazioni della voce.",
    network: "Il servizio vocale non è raggiungibile.",
    crashed: "Il motore vocale ha smesso di funzionare.",
    unsupported: "Il motore vocale non funziona con questa versione."
  }
};

// locales/ja.json
var ja_default = {
  settingsTitle: "音声通話",
  engine: "音声エンジン",
  engineAuto: "自動",
  account: "アカウント",
  accountAutoHint: "いつものアカウントを使います。上限に達している場合は、次のアカウントに切り替わります。",
  accountChosenHint: "上限に達している場合は、ご自身の別のアカウントに切り替わります。",
  accountUntil: "{when} まで上限に達しています。それまでは別のアカウントに切り替わります。",
  accountUnavailable: "現在利用できません。ご自身の別のアカウントに切り替わります。",
  accountGone: "{account} は通話に使えなくなりました。アカウントは自動で選択されます。",
  accountSwitched: "{from} は現在利用できません。この通話では {to} を使います。",
  quotaUntil: "利用上限に達しました。{when} 以降にもう一度通話できます。",
  engineGone: "{engine}(インストールされていません)",
  noEngine: "音声エンジンがインストールされていません。",
  refused: "{engine} の通話での使用は許可されていません。",
  openSettings: "音声の設定",
  consentRefused: "{engine} は通話で許可されていません",
  consentGranted: "{engine} は通話で許可されています",
  consentAgain: "もう一度確認する",
  mute: "マイクをミュート",
  unmute: "マイクをオンに戻す",
  openConversation: "会話を開く",
  restart: "もう一度通話する",
  phase: {
    connecting: "接続中…",
    reconnecting: "再接続中…",
    ended: "通話終了"
  },
  activity: {
    listening: "待機中",
    hearing: "聞き取り中",
    working: "作業中",
    speaking: "発話中"
  },
  news: {
    sentence: "{news}。",
    done: "{jobs}が完了しました",
    merged: "{jobs}が完了し、マージされました",
    blocked: "{jobs}が止まっています",
    failed: "{jobs}が失敗しました",
    needsDecision: "{jobs}には判断が必要です",
    needsPerson: "{jobs}があなたの対応を待っています",
    others: "{count, plural, other {ほか#件の作業}}",
    untitled: "{count, plural, other {この会話の作業#件}}",
    again: "すでにお伝えした件についてです。",
    muted: "わかりました。この通話が終わるまで、作業のお知らせはしません。"
  },
  didNotCatch: "聞き取れませんでした。もう一度お願いします。",
  noWrittenAnswer: "エージェントは文章での回答なしで完了しました。",
  stillLoading: "会話を読み込んでいます。少し待ってからもう一度お試しください。",
  notLoaded: "会話を読み込めなかったため、何も送信していません。",
  tooMany: "待機中の依頼が多すぎます。いずれかが終わってからもう一度お試しください。",
  requestFailed: "依頼を送信できませんでした。",
  sendUnconfirmed: "送信を確認できません。依頼を繰り返す前に会話を確認してください。",
  answerUnconfirmed: "依頼を送信しました。回答が読み上げられない場合があります。会話を確認してください。",
  notOpened: "通話を開始できませんでした。",
  microphoneLost: "マイクが切断されました。",
  endedLimit: "通話が最大時間に達しました。",
  dropped: "通話が中断されました。",
  replaced: "別のウィンドウまたはデバイスが通話を引き継ぎました。",
  problem: {
    unavailable: "音声エンジンを利用できません。",
    "needs-setup": "音声エンジンがまだ設定されていません。",
    busy: "別の通話を開始しているところです。",
    denied: "マイクへのアクセスが拒否されました。",
    quota: "音声サービスの利用上限に達しました。",
    account: "通話用に選んだアカウントは使えません。音声の設定で別のアカウントを選んでください。",
    network: "音声サービスに接続できません。",
    crashed: "音声エンジンが停止しました。",
    unsupported: "音声エンジンはこのバージョンでは動作しません。"
  }
};

// locales/ko.json
var ko_default = {
  settingsTitle: "음성 통화",
  engine: "음성 엔진",
  engineAuto: "자동",
  account: "계정",
  accountAutoHint: "평소 사용하는 계정입니다. 한도에 도달하면 다음 계정으로 전환됩니다.",
  accountChosenHint: "한도에 도달하면 내 다른 계정으로 전환됩니다.",
  accountUntil: "{when}까지 한도에 도달한 상태입니다. 그때까지 내 다른 계정으로 전환됩니다.",
  accountUnavailable: "지금은 사용할 수 없습니다. 내 다른 계정으로 전환됩니다.",
  accountGone: "{account} 계정은 더 이상 통화에 사용할 수 없습니다. 이제 계정이 자동으로 선택됩니다.",
  accountSwitched: "{from} 계정은 지금 사용할 수 없습니다. 이 통화는 {to} 계정을 사용합니다.",
  quotaUntil: "사용 한도에 도달했습니다. {when}부터 다시 통화할 수 있습니다.",
  engineGone: "{engine}(더 이상 설치되어 있지 않음)",
  noEngine: "설치된 음성 엔진이 없습니다.",
  refused: "통화에서 {engine} 사용을 허용하지 않았습니다.",
  openSettings: "음성 설정",
  consentRefused: "{engine}이(가) 통화에서 허용되지 않음",
  consentGranted: "{engine}이(가) 통화에서 허용됨",
  consentAgain: "다시 묻기",
  mute: "마이크 음소거",
  unmute: "마이크 다시 켜기",
  openConversation: "대화 열기",
  restart: "다시 통화하기",
  phase: {
    connecting: "연결 중…",
    reconnecting: "다시 연결 중…",
    ended: "통화 종료"
  },
  activity: {
    listening: "듣는 중",
    hearing: "말씀을 듣는 중",
    working: "작업 중",
    speaking: "말하는 중"
  },
  news: {
    sentence: "{news}.",
    done: "{jobs} 작업이 끝났습니다",
    merged: "{jobs} 작업이 끝나고 병합되었습니다",
    blocked: "{jobs} 작업이 막혀 있습니다",
    failed: "{jobs} 작업이 실패했습니다",
    needsDecision: "{jobs} 작업에 결정이 필요합니다",
    needsPerson: "{jobs} 작업이 사용자의 확인을 기다리고 있습니다",
    others: "{count, plural, other {그 외 #건의}}",
    untitled: "{count, plural, other {이 대화에서 시작한 #건의}}",
    again: "이미 말씀드린 내용에 대해 덧붙이면:",
    muted: "알겠습니다. 통화가 끝날 때까지 작업 소식을 알리지 않겠습니다."
  },
  didNotCatch: "잘 듣지 못했습니다. 다시 말씀해 주시겠어요?",
  noWrittenAnswer: "에이전트가 글로 된 답변 없이 작업을 마쳤습니다.",
  stillLoading: "대화를 아직 불러오는 중입니다. 잠시 후 다시 시도하세요.",
  notLoaded: "대화를 불러오지 못해 아무것도 보내지 않았습니다.",
  tooMany: "이미 대기 중인 요청이 너무 많습니다. 하나가 끝나면 다시 시도하세요.",
  requestFailed: "요청을 보내지 못했습니다.",
  sendUnconfirmed: "전송 여부를 확인할 수 없습니다. 요청을 반복하기 전에 대화를 확인하세요.",
  answerUnconfirmed: "요청을 보냈습니다. 답변이 음성으로 재생되지 않을 수 있으니 대화를 확인하세요.",
  notOpened: "통화를 시작하지 못했습니다.",
  microphoneLost: "마이크 연결이 끊어졌습니다.",
  endedLimit: "통화가 최대 시간에 도달했습니다.",
  dropped: "통화가 중단되었습니다.",
  replaced: "다른 창이나 기기가 통화를 이어받았습니다.",
  problem: {
    unavailable: "음성 엔진을 사용할 수 없습니다.",
    "needs-setup": "음성 엔진이 아직 설정되지 않았습니다.",
    busy: "다른 통화가 이미 시작되고 있습니다.",
    denied: "마이크 접근이 거부되었습니다.",
    quota: "음성 서비스의 사용 한도에 도달했습니다.",
    account: "통화용으로 선택한 계정을 사용할 수 없습니다. 음성 설정에서 다른 계정을 선택하세요.",
    network: "음성 서비스에 연결할 수 없습니다.",
    crashed: "음성 엔진이 작동을 멈췄습니다.",
    unsupported: "음성 엔진이 이 버전에서 작동하지 않습니다."
  }
};

// locales/nl.json
var nl_default = {
  settingsTitle: "Spraakoproepen",
  engine: "Spraakengine",
  engineAuto: "Automatisch",
  account: "Account",
  accountAutoHint: "Je gebruikelijke account. Als de limiet daarvan is bereikt, neemt het volgende het over.",
  accountChosenHint: "Als de limiet daarvan is bereikt, neemt een ander account van jou het over.",
  accountUntil: "Limiet bereikt tot {when}. Tot dan neemt een ander account van jou het over.",
  accountUnavailable: "Nu niet beschikbaar. Een ander account van jou neemt het over.",
  accountGone: "{account} kan niet meer voor oproepen worden gebruikt. Het account wordt nu automatisch gekozen.",
  accountSwitched: "{from} is nu niet beschikbaar. Deze oproep gebruikt {to}.",
  quotaUntil: "De gebruikslimiet is bereikt. Je kunt weer bellen vanaf {when}.",
  engineGone: "{engine} (niet meer geïnstalleerd)",
  noEngine: "Er is geen spraakengine geïnstalleerd.",
  refused: "Je hebt {engine} niet toegestaan in je oproepen.",
  openSettings: "Steminstellingen",
  consentRefused: "{engine} is niet toegestaan in je oproepen",
  consentGranted: "{engine} is toegestaan in je oproepen",
  consentAgain: "Opnieuw vragen",
  mute: "Microfoon dempen",
  unmute: "Microfoon weer aanzetten",
  openConversation: "Gesprek openen",
  restart: "Opnieuw bellen",
  phase: {
    connecting: "Verbinden…",
    reconnecting: "Opnieuw verbinden…",
    ended: "Oproep beëindigd"
  },
  activity: {
    listening: "Luistert",
    hearing: "Hoort je",
    working: "Is ermee bezig",
    speaking: "Spreekt"
  },
  news: {
    sentence: "{news}.",
    done: "{jobs} {count, plural, one {is} other {zijn}} klaar",
    merged: "{jobs} {count, plural, one {is} other {zijn}} klaar en samengevoegd",
    blocked: "{jobs} {count, plural, one {is} other {zijn}} geblokkeerd",
    failed: "{jobs} {count, plural, one {is} other {zijn}} mislukt",
    needsDecision: "voor {jobs} is een beslissing nodig",
    needsPerson: "{jobs} {count, plural, one {wacht} other {wachten}} op jou",
    others: "{count, plural, one {nog een taak} other {nog # taken}}",
    untitled: "{count, plural, one {een taak uit dit gesprek} other {# taken uit dit gesprek}}",
    again: "Over wat ik je al vertelde:",
    muted: "Goed, ik meld geen taken meer tot het einde van het gesprek."
  },
  didNotCatch: "Dat heb ik niet verstaan. Kun je het herhalen?",
  noWrittenAnswer: "De agent is klaar zonder geschreven antwoord.",
  stillLoading: "Het gesprek wordt nog geladen. Probeer het zo opnieuw.",
  notLoaded: "Het gesprek kon niet worden geladen, er is niets verzonden.",
  tooMany: "Er wachten al te veel verzoeken. Probeer het opnieuw als er een klaar is.",
  requestFailed: "Het verzoek kon niet worden verzonden.",
  sendUnconfirmed: "Verzending niet bevestigd. Controleer het gesprek voordat je je verzoek herhaalt.",
  answerUnconfirmed: "Verzoek verzonden. Het antwoord wordt mogelijk niet voorgelezen. Kijk in het gesprek.",
  notOpened: "De oproep kon niet starten.",
  microphoneLost: "De microfoon is losgekoppeld.",
  endedLimit: "De oproep heeft de maximale duur bereikt.",
  dropped: "De oproep is onderbroken.",
  replaced: "De oproep is overgenomen door een ander venster of apparaat.",
  problem: {
    unavailable: "De spraakengine is niet beschikbaar.",
    "needs-setup": "De spraakengine is nog niet ingesteld.",
    busy: "Er wordt al een andere oproep gestart.",
    denied: "Toegang tot de microfoon is geweigerd.",
    quota: "De gebruikslimiet van de spraakdienst is bereikt.",
    account: "Het account dat je voor je oproepen hebt gekozen, kan niet worden gebruikt. Kies een ander in de spraakinstellingen.",
    network: "De spraakdienst is niet bereikbaar.",
    crashed: "De spraakengine werkt niet meer.",
    unsupported: "De spraakengine werkt niet met deze versie."
  }
};

// locales/pl.json
var pl_default = {
  settingsTitle: "Rozmowy głosowe",
  engine: "Silnik głosowy",
  engineAuto: "Automatycznie",
  account: "Konto",
  accountAutoHint: "Twoje zwykłe konto. Jeśli osiągnęło limit, używane jest następne.",
  accountChosenHint: "Jeśli osiągnęło limit, używane jest inne z Twoich kont.",
  accountUntil: "Limit osiągnięty do: {when}. Do tego czasu używane jest inne z Twoich kont.",
  accountUnavailable: "Chwilowo niedostępne. Używane jest inne z Twoich kont.",
  accountGone: "Konta {account} nie można już używać do rozmów. Konto jest teraz wybierane automatycznie.",
  accountSwitched: "Konto {from} jest chwilowo niedostępne. Ta rozmowa korzysta z konta {to}.",
  quotaUntil: "Osiągnięto limit użycia. Możesz zadzwonić ponownie od: {when}.",
  engineGone: "{engine} (już niezainstalowany)",
  noEngine: "Nie zainstalowano żadnego silnika głosowego.",
  refused: "Nie zezwolono na {engine} w rozmowach.",
  openSettings: "Ustawienia głosu",
  consentRefused: "{engine} nie ma zgody na udział w rozmowach",
  consentGranted: "{engine} ma zgodę na udział w rozmowach",
  consentAgain: "Zapytaj ponownie",
  mute: "Wycisz mikrofon",
  unmute: "Włącz ponownie mikrofon",
  openConversation: "Otwórz rozmowę",
  restart: "Zadzwoń ponownie",
  phase: {
    connecting: "Łączenie…",
    reconnecting: "Ponowne łączenie…",
    ended: "Rozmowa zakończona"
  },
  activity: {
    listening: "Słucha",
    hearing: "Słyszy Cię",
    working: "Pracuje nad tym",
    speaking: "Mówi"
  },
  news: {
    sentence: "{news}.",
    done: "zakończono: {jobs}",
    merged: "zakończono i scalono: {jobs}",
    blocked: "zablokowane: {jobs}",
    failed: "nie powiodło się: {jobs}",
    needsDecision: "potrzebna decyzja: {jobs}",
    needsPerson: "czeka na ciebie: {jobs}",
    others: "{count, plural, one {jeszcze jedno zadanie} few {jeszcze # zadania} many {jeszcze # zadań} other {jeszcze # zadania}}",
    untitled: "{count, plural, one {zadanie z tej rozmowy} few {# zadania z tej rozmowy} many {# zadań z tej rozmowy} other {# zadania z tej rozmowy}}",
    again: "W sprawie, o której była już mowa:",
    muted: "Dobrze, do końca rozmowy nie będzie więcej wiadomości o zadaniach."
  },
  didNotCatch: "Nie zrozumiałem. Czy możesz powtórzyć?",
  noWrittenAnswer: "Agent zakończył bez pisemnej odpowiedzi.",
  stillLoading: "Rozmowa wciąż się wczytuje. Spróbuj ponownie za chwilę.",
  notLoaded: "Nie udało się wczytać rozmowy, więc nic nie wysłano.",
  tooMany: "Zbyt wiele próśb już czeka. Spróbuj ponownie, gdy któraś się zakończy.",
  requestFailed: "Nie udało się wysłać prośby.",
  sendUnconfirmed: "Brak potwierdzenia wysłania. Sprawdź rozmowę, zanim powtórzysz prośbę.",
  answerUnconfirmed: "Prośba wysłana. Odpowiedź może nie zostać odczytana na głos. Sprawdź rozmowę.",
  notOpened: "Nie udało się rozpocząć rozmowy.",
  microphoneLost: "Mikrofon został odłączony.",
  endedLimit: "Rozmowa osiągnęła maksymalną długość.",
  dropped: "Rozmowa została przerwana.",
  replaced: "Rozmowę przejęło inne okno lub urządzenie.",
  problem: {
    unavailable: "Silnik głosowy jest niedostępny.",
    "needs-setup": "Silnik głosowy nie jest jeszcze skonfigurowany.",
    busy: "Inna rozmowa już się rozpoczyna.",
    denied: "Odmówiono dostępu do mikrofonu.",
    quota: "Osiągnięto limit użycia usługi głosowej.",
    account: "Nie można użyć konta wybranego do Twoich rozmów. Wybierz inne w ustawieniach głosu.",
    network: "Nie można połączyć się z usługą głosową.",
    crashed: "Silnik głosowy przestał działać.",
    unsupported: "Silnik głosowy nie działa z tą wersją."
  }
};

// locales/pt-BR.json
var pt_BR_default = {
  settingsTitle: "Chamadas de voz",
  engine: "Motor de voz",
  engineAuto: "Automático",
  account: "Conta",
  accountAutoHint: "Sua conta habitual. Se ela atingiu o limite, a próxima assume.",
  accountChosenHint: "Se ela atingiu o limite, outra das suas contas assume.",
  accountUntil: "Limite atingido até: {when}. Enquanto isso, outra das suas contas assume.",
  accountUnavailable: "Indisponível no momento. Outra das suas contas assume.",
  accountGone: "{account} não pode mais ser usada nas chamadas. Agora a conta é escolhida automaticamente.",
  accountSwitched: "{from} não está disponível no momento. Esta chamada usa {to}.",
  quotaUntil: "O limite de uso foi atingido. Você poderá ligar de novo a partir de: {when}.",
  engineGone: "{engine} (não está mais instalado)",
  noEngine: "Nenhum motor de voz instalado.",
  refused: "Você não permitiu {engine} nas suas chamadas.",
  openSettings: "Configurações de voz",
  consentRefused: "{engine} não é permitido nas suas chamadas",
  consentGranted: "{engine} é permitido nas suas chamadas",
  consentAgain: "Perguntar de novo",
  mute: "Silenciar o microfone",
  unmute: "Reativar o microfone",
  openConversation: "Abrir a conversa",
  restart: "Ligar de novo",
  phase: {
    connecting: "Conectando…",
    reconnecting: "Reconectando…",
    ended: "Chamada encerrada"
  },
  activity: {
    listening: "Ouvindo",
    hearing: "Ouvindo você",
    working: "Trabalhando nisso",
    speaking: "Falando"
  },
  news: {
    sentence: "{news}.",
    done: "o trabalho em {jobs} terminou",
    merged: "o trabalho em {jobs} terminou e foi integrado",
    blocked: "o trabalho em {jobs} está bloqueado",
    failed: "o trabalho em {jobs} falhou",
    needsDecision: "é preciso uma decisão sobre {jobs}",
    needsPerson: "{jobs} {count, plural, one {espera} other {esperam}} por você",
    others: "{count, plural, one {mais uma tarefa} other {mais # tarefas}}",
    untitled: "{count, plural, one {uma tarefa desta conversa} other {# tarefas desta conversa}}",
    again: "Sobre o que eu já disse:",
    muted: "Certo, não vou anunciar mais tarefas até o fim da chamada."
  },
  didNotCatch: "Não entendi. Você pode repetir?",
  noWrittenAnswer: "O agente terminou sem uma resposta escrita.",
  stillLoading: "A conversa ainda está carregando. Tente de novo em instantes.",
  notLoaded: "Não foi possível carregar a conversa, então nada foi enviado.",
  tooMany: "Já há pedidos demais esperando. Tente de novo quando um terminar.",
  requestFailed: "Não foi possível enviar o pedido.",
  sendUnconfirmed: "Envio não confirmado. Confira a conversa antes de repetir o pedido.",
  answerUnconfirmed: "Pedido enviado. Talvez a resposta não seja lida em voz alta. Confira a conversa.",
  notOpened: "Não foi possível iniciar a chamada.",
  microphoneLost: "O microfone foi desconectado.",
  endedLimit: "A chamada atingiu a duração máxima.",
  dropped: "A chamada foi interrompida.",
  replaced: "A chamada foi assumida por outra janela ou dispositivo.",
  problem: {
    unavailable: "O motor de voz não está disponível.",
    "needs-setup": "O motor de voz ainda não foi configurado.",
    busy: "Outra chamada já está começando.",
    denied: "O acesso ao microfone foi negado.",
    quota: "O limite de uso do serviço de voz foi atingido.",
    account: "A conta escolhida para suas chamadas não pode ser usada. Escolha outra nas configurações de voz.",
    network: "Não é possível acessar o serviço de voz.",
    crashed: "O motor de voz parou de funcionar.",
    unsupported: "O motor de voz não funciona com esta versão."
  }
};

// locales/zh-CN.json
var zh_CN_default = {
  settingsTitle: "语音通话",
  engine: "语音引擎",
  engineAuto: "自动",
  account: "账号",
  accountAutoHint: "使用你常用的账号。如果它已达到上限，则改用下一个账号。",
  accountChosenHint: "如果它已达到上限，则改用你的另一个账号。",
  accountUntil: "已达到上限，{when} 恢复。在此之前改用你的另一个账号。",
  accountUnavailable: "暂时不可用。改用你的另一个账号。",
  accountGone: "{account} 已无法用于通话。现在将自动选择账号。",
  accountSwitched: "{from} 暂时不可用。本次通话使用 {to}。",
  quotaUntil: "已达到使用上限。{when} 之后可以再次通话。",
  engineGone: "{engine}(已不再安装)",
  noEngine: "未安装语音引擎。",
  refused: "你没有允许在通话中使用 {engine}。",
  openSettings: "语音设置",
  consentRefused: "通话中不允许使用 {engine}",
  consentGranted: "通话中允许使用 {engine}",
  consentAgain: "重新询问",
  mute: "将麦克风静音",
  unmute: "重新打开麦克风",
  openConversation: "打开对话",
  restart: "重新通话",
  phase: {
    connecting: "正在连接…",
    reconnecting: "正在重新连接…",
    ended: "通话已结束"
  },
  activity: {
    listening: "正在聆听",
    hearing: "正在听你说",
    working: "正在处理",
    speaking: "正在说话"
  },
  news: {
    sentence: "{news}。",
    done: "{jobs}已完成",
    merged: "{jobs}已完成并合并",
    blocked: "{jobs}遇到阻碍",
    failed: "{jobs}失败了",
    needsDecision: "{jobs}需要做出决定",
    needsPerson: "{jobs}在等你处理",
    others: "{count, plural, other {另外 # 项任务}}",
    untitled: "{count, plural, other {本次对话的 # 项任务}}",
    again: "关于我刚才说过的事:",
    muted: "好的,通话结束前不再播报任务消息。"
  },
  didNotCatch: "我没听清,可以再说一遍吗?",
  noWrittenAnswer: "智能体已完成,但没有书面回复。",
  stillLoading: "对话仍在加载,请稍后再试。",
  notLoaded: "无法加载对话,因此没有发送任何内容。",
  tooMany: "等待中的请求过多,请等其中一个完成后再试。",
  requestFailed: "无法发送请求。",
  sendUnconfirmed: "无法确认是否已发送。请先查看对话，再决定是否重复请求。",
  answerUnconfirmed: "请求已发送。回复可能不会朗读，请查看对话。",
  notOpened: "无法开始通话。",
  microphoneLost: "麦克风已断开。",
  endedLimit: "通话已达到最长时长。",
  dropped: "通话已中断。",
  replaced: "通话已被另一个窗口或设备接管。",
  problem: {
    unavailable: "语音引擎不可用。",
    "needs-setup": "语音引擎尚未设置。",
    busy: "另一个通话正在开始。",
    denied: "麦克风访问被拒绝。",
    quota: "已达到语音服务的使用上限。",
    account: "无法使用为通话选择的账号。请在语音设置中选择其他账号。",
    network: "无法连接语音服务。",
    crashed: "语音引擎已停止工作。",
    unsupported: "语音引擎不支持此版本。"
  }
};

// src/client/strings.ts
var t = createTranslator({ de: de_default, en: en_default, es: es_default, fr: fr_default, it: it_default, ja: ja_default, ko: ko_default, nl: nl_default, pl: pl_default, "pt-BR": pt_BR_default, "zh-CN": zh_CN_default });

// src/client/bubble.tsx
function CallBubble() {
  const { call: call2, commands, size, docked } = useCallBubble();
  const speaking = call2.activity === "speaking";
  const working = call2.pendingRequests > 0;
  if (docked) {
    return /* @__PURE__ */ createElement3("div", { "data-voice-stage": "", className: "pointer-events-none absolute inset-x-0 top-0 h-0 [container-type:inline-size]" }, /* @__PURE__ */ createElement3(
      CallSphere,
      {
        working,
        speaking,
        className: "absolute left-1/2 top-0 size-[max(5rem,min(clamp(10rem,52cqw-6.4rem,14rem),115cqw-14.5rem))] -translate-x-1/2 -translate-y-1/4"
      }
    ));
  }
  const ended = call2.phase === "ended";
  const { label } = call2.interlocutor;
  const status = call2.problem?.message ?? t(call2.phase === "live" ? `activity.${call2.activity}` : `phase.${call2.phase}`);
  const last = call2.turns.at(-1);
  const mute = t(call2.muted ? "unmute" : "mute");
  return /* @__PURE__ */ createElement3("div", { className: cn("flex h-full min-h-0 items-center gap-2 p-2", size !== "mini" && "flex-col items-stretch p-3") }, /* @__PURE__ */ createElement3("div", { className: "flex min-w-0 flex-1 items-center gap-3" }, !ended && size !== "mini" && /* @__PURE__ */ createElement3(CallSphere, { working, speaking, className: "size-14 shrink-0" }), /* @__PURE__ */ createElement3("div", { className: "min-w-0 flex-1" }, /* @__PURE__ */ createElement3("p", { className: "truncate text-[13px] font-medium leading-snug", title: label }, label), /* @__PURE__ */ createElement3(
    "p",
    {
      role: "status",
      className: cn("text-[12px] leading-snug", size === "mini" && "truncate", call2.problem ? "text-destructive" : "text-muted-foreground"),
      title: size === "mini" ? status : void 0
    },
    status
  ), size !== "mini" && !call2.problem && last && /* @__PURE__ */ createElement3("p", { className: "mt-1 line-clamp-2 text-[12px] leading-snug [overflow-wrap:anywhere]" }, last.text))), /* @__PURE__ */ createElement3("div", { className: "flex shrink-0 items-center justify-end gap-1" }, !ended && /* @__PURE__ */ createElement3(
    Button,
    {
      type: "button",
      variant: "ghost",
      size: "icon",
      className: "size-9",
      "aria-label": mute,
      title: mute,
      "aria-pressed": call2.muted,
      onClick: () => commands.setMuted(!call2.muted)
    },
    call2.muted ? /* @__PURE__ */ createElement3(MicOff, { className: "size-4", "aria-hidden": true }) : /* @__PURE__ */ createElement3(Mic, { className: "size-4", "aria-hidden": true })
  ), /* @__PURE__ */ createElement3(
    Button,
    {
      type: "button",
      variant: "ghost",
      size: "icon",
      className: "size-9",
      "aria-label": t("openConversation"),
      title: t("openConversation"),
      onClick: () => commands.openConversation()
    },
    /* @__PURE__ */ createElement3(MessageSquare, { className: "size-4", "aria-hidden": true })
  ), ended && /* @__PURE__ */ createElement3(
    Button,
    {
      type: "button",
      variant: "ghost",
      size: "icon",
      className: "size-9",
      "aria-label": t("restart"),
      title: t("restart"),
      onClick: () => commands.restart()
    },
    /* @__PURE__ */ createElement3(Phone, { className: "size-4", "aria-hidden": true })
  )));
}

// src/client/control.ts
import {
  callHost as callHost2,
  consentRequest,
  currentAccount as currentAccount3,
  hangUpCall,
  openSettingsFromAnywhere,
  toast
} from "@timon/system";

// src/client/engine.ts
import { callEngines, chosenEngine, currentAccount, onAccountChange, subscribeCallEngines } from "@timon/system";

// src/client/noises.ts
var SOUNDS = [
  "sniff",
  "sniffs",
  "sniffles",
  "sniffing",
  "sigh",
  "sighs",
  "sighing",
  "cough",
  "coughs",
  "coughing",
  "laugh",
  "laughs",
  "laughing",
  "laughter",
  "chuckle",
  "chuckles",
  "chuckling",
  "giggle",
  "giggles",
  "breath",
  "breathes",
  "breathing",
  "inhale",
  "inhales",
  "exhale",
  "exhales",
  "gasp",
  "gasps",
  "clears throat",
  "clearing throat",
  "throat clearing",
  "sneeze",
  "sneezes",
  "yawn",
  "yawns",
  "hiccup",
  "burp",
  "lip smack",
  "smack",
  "tsk",
  "hum",
  "hums",
  "humming",
  "grunt",
  "grunts",
  "groan",
  "groans",
  "whistle",
  "whistling",
  "swallow",
  "swallows",
  "click",
  "clicks",
  "clicking",
  "typing",
  "knock",
  "knocking",
  "beep",
  "noise",
  "noises",
  "background noise",
  "static",
  "silence",
  "pause",
  "music",
  "applause",
  "unintelligible",
  "inaudible",
  "crosstalk",
  "blank_audio"
];
var SOUND = `(?:${SOUNDS.map((sound) => sound.replace(/ /g, "\\s+")).join("|")})`;
var CLOSED = new RegExp(`\\s*\\[\\s*${SOUND}\\s*\\]\\s*`, "gi");
var UNCLOSED = new RegExp(`\\s*\\[\\s*${SOUND}\\b(?![^\\[\\]]*\\])\\s*`, "gi");
var STARTS_CLOSED = new RegExp(`^\\s*\\[\\s*${SOUND}\\s*\\]`, "i");
function gap(match, offset, text) {
  return /^[,.]/.test(text.slice(offset + match.length)) ? "" : " ";
}
function headless(text) {
  return text.replace(/^\s*([a-z_ ]*)\]/i, (match, rest) => {
    const tail = rest.trim().toLowerCase();
    return !tail || tail.length >= 3 && SOUNDS.some((sound) => sound.endsWith(tail)) ? "" : match;
  });
}
function footless(text) {
  return text.replace(/\[\s*([a-z_]+)$/i, (match, start) => SOUNDS.some((sound) => sound.startsWith(start.toLowerCase())) ? "" : match);
}
function withoutNoises(text) {
  if (!text.includes("[") && !text.includes("]")) return text;
  return footless(headless(text.replace(CLOSED, gap).replace(UNCLOSED, gap)));
}
function isNoiseOnly(text) {
  return (text.includes("[") || text.includes("]")) && !/[\p{L}\p{N}]/u.test(withoutNoises(text));
}
function closesNoise(opening, next) {
  return !!opening && STARTS_CLOSED.test(opening + next);
}

// src/client/bridge.ts
var TURN_GAP_MS = 1200;
var VOICE_GAP_MS = 6e3;
function isSpeaking(state, now) {
  const turn = state.open.voice;
  return !!turn && now - turn.lastAt <= TURN_GAP_MS;
}
var MAX_CONTEXT_TURNS = 12;
var MAX_CONTEXT_CHARS = 4e3;
function emptyTranscript() {
  return {
    open: { user: null, voice: null },
    held: [],
    aside: [],
    recent: [],
    relaying: false,
    heardUntil: null,
    noise: ""
  };
}
var ORPHAN_PUNCTUATION = /^[\s,.;:!?…]+/;
function turnText(turn) {
  return withoutNoises(turn.text).replace(/\s+/g, " ").replace(ORPHAN_PUNCTUATION, "").trim();
}
function letters(text) {
  return text.toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
}
function remember(recent, turns) {
  return [...recent, ...turns].slice(-MAX_CONTEXT_TURNS);
}
function shown(turn) {
  if (!turn.hidden) return turn;
  const { hidden: _hidden, ...rest } = turn;
  return rest;
}
function settle(state, last = []) {
  const journal = [...state.held, ...state.aside, ...last].filter((turn) => !!turnText(turn)).map(shown);
  return { state: { ...state, held: [], aside: [], recent: remember(state.recent, journal) }, journal };
}
function empty(turn) {
  return !turnText(turn) || !!turn.hidden && !letters(turnText(turn));
}
function close(state, speaker) {
  const turn = state.open[speaker];
  if (!turn) return { state, journal: [] };
  const closed = { ...state, open: { ...state.open, [speaker]: null } };
  if (empty(turn)) return { state: closed, journal: [] };
  if (speaker === "user") return { state: { ...closed, held: [...closed.held, turn] }, journal: [] };
  if (closed.open.user && turn.hidden) return { state: { ...closed, aside: [...closed.aside, turn] }, journal: [] };
  return settle(closed, [turn]);
}
function chain(first, next) {
  const second = next(first.state);
  return { state: second.state, journal: [...first.journal, ...second.journal] };
}
function grow(turn, fragment, now) {
  return { ...turn, text: turn.text + fragment.delta, endMs: fragment.endMs ?? turn.endMs, lastAt: now };
}
function startTurn(state, speaker, fragment, now, newId) {
  return {
    id: newId(),
    speaker,
    text: fragment.delta,
    startMs: fragment.startMs ?? null,
    endMs: fragment.endMs ?? null,
    lastAt: now,
    ...speaker === "voice" && state.relaying ? { relay: true } : {}
  };
}
function withTurn(state, speaker, turn) {
  return { ...state, open: { ...state.open, [speaker]: turn } };
}
var ACK_MAX_LETTERS = 24;
var REPLY_SILENCE_MS = 4e3;
var REPLY_PAUSE_MS = 500;
function publish(state) {
  const block = state.open.user;
  if (!block) return state;
  const voice = state.open.voice;
  return {
    ...state,
    open: { user: null, voice: voice ? shown(voice) : null },
    held: [...state.held, block, ...state.aside.map(shown)],
    aside: []
  };
}
function voiceTurnIsOver(state, speaker, at, now) {
  const voice = state.open.voice;
  if (!voice) return false;
  const paused = at === null || voice.endMs === null ? null : at - voice.endMs;
  if (speaker === "voice" && now - voice.lastAt > VOICE_GAP_MS) return paused === null || paused > TURN_GAP_MS;
  if (at === null || voice.endMs === null || paused === null) return false;
  if (speaker === "user") return paused > TURN_GAP_MS;
  if (paused > TURN_GAP_MS && (state.heardUntil ?? -1) > voice.endMs) return true;
  const block = state.open.user;
  return !!block && !voice.hidden && paused > REPLY_PAUSE_MS && block.endMs !== null && block.endMs <= at;
}
function appendToBlock(state, speaker, fragment, now, newId) {
  const at = fragment.startMs ?? null;
  let step = voiceTurnIsOver(state, speaker, at, now) ? close(state, "voice") : { state, journal: [] };
  if (speaker === "user") {
    const block2 = step.state.open.user;
    const said = { ...step.state, relaying: false, heardUntil: fragment.endMs ?? step.state.heardUntil };
    if (block2) return { state: withTurn(said, "user", grow(block2, fragment, now)), journal: step.journal };
    const last = [...said.held].reverse().find((turn2) => turn2.speaker === "user");
    if (last && at !== null && last.endMs !== null && at - last.endMs <= TURN_GAP_MS) {
      const held = said.held.map((turn2) => turn2 === last ? grow(turn2, fragment, now) : turn2);
      return { state: { ...said, held }, journal: step.journal };
    }
    step = chain({ state: said, journal: step.journal }, (s) => settle(s));
    return { state: withTurn(step.state, "user", startTurn(step.state, "user", fragment, now, newId)), journal: step.journal };
  }
  const current = step.state.open.voice;
  const block = step.state.open.user;
  const turn = current ? grow(current, fragment, now) : {
    ...startTurn(step.state, "voice", fragment, now, newId),
    ...block && (at ?? 0) >= (block.startMs ?? 0) ? { hidden: true } : {}
  };
  const next = withTurn(step.state, "voice", turn);
  const outlasts = !block || turn.endMs === null || block.endMs === null || turn.endMs - block.endMs > TURN_GAP_MS;
  const answers = turn.hidden && !turn.relay && outlasts && letters(turnText(turn)).length > ACK_MAX_LETTERS;
  return { state: answers ? publish(next) : next, journal: step.journal };
}
function appendFragment(state, speaker, fragment, now, newId) {
  let from = state;
  let said = fragment;
  if (speaker === "user") {
    if (closesNoise(from.noise, said.delta)) said = { ...said, delta: from.noise + said.delta };
    if (from.noise) from = { ...from, noise: "" };
    if (!from.open.user && isNoiseOnly(said.delta)) {
      return { state: { ...from, noise: /\]\s*$/.test(said.delta) ? "" : said.delta }, journal: [] };
    }
  }
  return appendToBlock(from, speaker, said, now, newId);
}
function reviseFragment(state, speaker, before, after) {
  const revised = (turn) => ({ ...turn, text: turn.text.slice(0, turn.text.length - before.length) + after });
  const has = (turn) => !!turn && turn.speaker === speaker && turn.text.endsWith(before);
  const open = state.open[speaker];
  if (has(open)) return withTurn(state, speaker, revised(open));
  for (const list of ["held", "aside"]) {
    const last = [...state[list]].reverse().find(has);
    if (last) return { ...state, [list]: state[list].map((turn) => turn === last ? revised(turn) : turn) };
  }
  return state;
}
function startRelay(state) {
  const step = close(state, "voice");
  return { state: { ...step.state, relaying: true }, journal: step.journal };
}
function endRelay(state) {
  const step = close(state, "voice");
  return { state: { ...step.state, relaying: false }, journal: step.journal };
}
function publishAnswered(state, now) {
  const block = state.open.user;
  if (!block) return state;
  const reply = state.open.voice?.hidden ? state.open.voice : state.aside.at(-1);
  if (!reply || reply.relay || reply.lastAt < block.lastAt || now - reply.lastAt <= REPLY_SILENCE_MS) return state;
  return publish(state);
}
function closeIdle(state, now) {
  const answered = publishAnswered(state, now);
  const voice = answered.open.voice;
  return voice && now - voice.lastAt > VOICE_GAP_MS ? close(answered, "voice") : { state: answered, journal: [] };
}
function flushAll(state) {
  const pending = [
    ...state.held,
    ...state.aside,
    ...[state.open.user, state.open.voice].filter((t2) => !!t2 && !empty(t2))
  ].filter((turn) => !!turnText(turn)).map(shown).sort((a, b) => (a.startMs ?? a.lastAt) - (b.startMs ?? b.lastAt));
  return { state: emptyTranscript(), journal: pending };
}
function voiceContext(turns) {
  const lines = [];
  let budget = MAX_CONTEXT_CHARS;
  for (let i = turns.length - 1; i >= 0; i -= 1) {
    const turn = turns[i];
    const line = `${turn.speaker === "user" ? "User" : "Voice assistant"}: ${turnText(turn)}`;
    if (line.length > budget) break;
    budget -= line.length;
    lines.unshift(line);
  }
  return lines.join("\n");
}
function words(text) {
  return [...text.matchAll(/[\p{L}\p{N}]+/gu)].map((match) => ({ word: match[0].toLowerCase(), end: match.index + match[0].length }));
}
function stitch(heard, announced) {
  const head = words(heard);
  const tail = words(announced);
  let shared = Math.min(head.length, tail.length);
  while (shared > 0 && !tail.slice(0, shared).every((part, i) => part.word === head[head.length - shared + i].word)) shared -= 1;
  return shared > 0 ? `${heard}${announced.slice(tail[shared - 1].end)}` : null;
}
function covered(heard, announced) {
  const head = words(heard);
  const tail = words(announced);
  let row = new Array(tail.length + 1).fill(0);
  for (const part of head) {
    const next = [0];
    tail.forEach((other, i) => next.push(part.word === other.word ? row[i] + 1 : Math.max(row[i + 1], next[i])));
    row = next;
  }
  return head.length > 0 ? row[tail.length] / head.length : 1;
}
var SAME_SPEECH = 0.7;
function wholeRequest(heard, announced) {
  const head = letters(heard);
  const tail = letters(announced);
  const only = (request2) => ({ request: request2, asHeard: "" });
  if (!tail || head.includes(tail)) return only(heard);
  if (!head || tail.includes(head)) return only(announced);
  const joined2 = stitch(heard, announced);
  if (joined2 !== null) return only(joined2);
  if (tail.length >= head.length && covered(heard, announced) >= SAME_SPEECH) return { request: announced, asHeard: heard };
  return only(`${heard} ${announced}`);
}
function takeDelegation(state, announced = "") {
  const closed = close(state, "user").state;
  const consumed = closed.held.filter((turn) => turn.speaker === "user");
  const heard = consumed.map(turnText).filter(Boolean).join(" ");
  const whole = wholeRequest(heard, withoutNoises(announced).trim());
  const request2 = whole.request.replace(ORPHAN_PUNCTUATION, "");
  const from = consumed[0]?.startMs ?? null;
  const over = [];
  const anchor = (turn) => {
    const said = turn.speaker === "voice" && !turn.relay && (turn.hidden || consumed.length > 0 && from !== null && turn.startMs !== null && turn.startMs >= from);
    if (!said) return turn;
    const anchored = { ...shown(turn), anchored: true };
    over.push(anchored);
    return anchored;
  };
  const voice = closed.open.voice;
  return {
    state: {
      ...closed,
      open: { user: null, voice: voice ? anchor(voice) : null },
      held: closed.held.filter((turn) => turn.speaker === "voice").map(anchor),
      aside: closed.aside.map(anchor),
      recent: []
    },
    request: request2,
    context: [voiceContext(closed.recent), whole.asHeard && `User (as heard): ${whole.asHeard}`].filter(Boolean).join("\n"),
    consumed,
    over
  };
}
function journalAnchored(state) {
  const done = [...state.held, ...state.aside].filter((turn) => turn.anchored);
  const open = state.open.voice?.anchored ? [state.open.voice] : [];
  return {
    state: {
      ...state,
      held: state.held.filter((turn) => !turn.anchored),
      aside: state.aside.filter((turn) => !turn.anchored),
      recent: remember(state.recent, done)
    },
    journal: [...done, ...open].filter((turn) => !!turnText(turn))
  };
}

// src/client/daemon.ts
var BEAT_MS = 5e3;
var RETRY_MS = 1e3;
var MAX_FAILURES = 5;
var HISTORY_MESSAGES = 20;
var HISTORY_CHARS = 1500;
var HISTORY_EVENTS = 300;
var mission = (id) => `/api/ui/missions/${encodeURIComponent(id)}`;
var call = (id) => `/api/ui/call/${encodeURIComponent(id)}`;
async function request(url, init) {
  try {
    return await fetch(url, init);
  } catch {
    return null;
  }
}
var post = (url, body, keepalive = false, signal) => request(url, {
  method: "POST",
  redirect: "error",
  headers: { "content-type": "application/json" },
  body: JSON.stringify(body),
  ...signal ? { signal } : {},
  ...keepalive ? { keepalive } : {}
});
var bodyOf = async (res) => {
  const body = await res.clone().json().catch(() => null);
  return body !== null && typeof body === "object" ? body : {};
};
async function readStatus() {
  const res = await request("/api/ui/call/status", { cache: "no-store" });
  if (!res?.ok) return void 0;
  const { engine } = await bodyOf(res);
  return engine ?? null;
}
async function openCall({ pluginId, engineId }, missionId) {
  const res = await post("/api/ui/call", { engine: { pluginId, engineId }, replace: true, ...missionId ? { missionId } : {} });
  const { callId } = res?.ok ? await bodyOf(res) : {};
  return typeof callId === "string" ? callId : null;
}
function closeCall(callId) {
  void request(call(callId), { method: "DELETE", keepalive: true });
}
function tellHidden(callId, hidden) {
  void post(`${call(callId)}/visibility`, { hidden }, true);
}
function tellConversation(callId, missionId) {
  void post(`${call(callId)}/conversation`, { missionId });
}
async function takeNews(callId, again) {
  const res = await post(`${call(callId)}/news`, { again });
  const { news } = res?.ok ? await bodyOf(res) : {};
  return Array.isArray(news) ? news : [];
}
function muteNews(callId) {
  void request(`${call(callId)}/news`, { method: "DELETE", keepalive: true });
}
function tellPlayback(report) {
  void post("/api/ui/call/diagnostics", report, true);
}
async function expectAnswer(callId, asked, sentAt, waiting) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    if (attempt) await new Promise((resolve) => setTimeout(resolve, RETRY_MS));
    if (!waiting()) return null;
    const body = { ...asked, text: asked.text.slice(0, 2e4), askedMsAgo: Math.max(0, Date.now() - sentAt) };
    const res = await post(`${call(callId)}/requests`, body, true, AbortSignal.timeout(8e3));
    if (res?.status === 204) return "answer";
    if (res?.status === 200 && (await bodyOf(res)).noted === true) return "note";
  }
  return null;
}
function sendRequest(missionId, input, context) {
  return post(`${mission(missionId)}/send`, { input: `${input}
`, voiceContext: context || "No earlier spoken exchange in this session." });
}
function startMission(who, input, context) {
  return post("/api/ui/missions", { ...who.launch, agent: who.agent, input, voiceContext: context || "No earlier spoken exchange in this session." });
}
async function writeTurn(missionId, turn, engine) {
  const res = await post(`${mission(missionId)}/voice-transcript`, {
    role: turn.speaker,
    text: turnText(turn).slice(0, 4e3),
    clientId: turn.id,
    engine: engine.slice(0, 80),
    ...turn.relay ? { relay: true } : {},
    ...turn.startMs !== null ? { startMs: turn.startMs } : {},
    ...turn.endMs !== null ? { endMs: turn.endMs } : {}
  }, true);
  return res !== null;
}
async function readEvents(missionId, tail) {
  const res = await request(`${mission(missionId)}?tail=${tail}`, { cache: "no-store", signal: AbortSignal.timeout(3e3) });
  const { events } = res?.ok ? await bodyOf(res) : {};
  return Array.isArray(events) && events.every((row) => row !== null && typeof row === "object") ? events : null;
}
function payloadOf({ payload }) {
  let value = payload;
  if (typeof payload === "string") {
    try {
      value = JSON.parse(payload);
    } catch {
      return {};
    }
  }
  return value !== null && typeof value === "object" ? value : {};
}
function wordsOf(payload) {
  const content = payload.message?.content;
  if (typeof content === "string") return content;
  if (!Array.isArray(content)) return "";
  return content.filter((block) => block?.type === "text" && typeof block.text === "string").map((block) => block.text).join("\n");
}
async function readHistory(missionId) {
  const history = [];
  for (const row of await readEvents(missionId, HISTORY_EVENTS) ?? []) {
    const payload = payloadOf(row);
    if (payload.parent_tool_use_id || row.type === "user" && payload.origin) continue;
    const spoken = row.type === "voice_transcript" && payload.relay !== true && typeof payload.text === "string" ? payload.text : null;
    if (spoken === null && row.type !== "user" && row.type !== "assistant") continue;
    const text = (spoken ?? wordsOf(payload)).replace(/\s+/g, " ").trim().slice(0, HISTORY_CHARS);
    if (text) history.push({ role: row.type === "user" || payload.role === "user" ? "user" : "assistant", text });
  }
  return history.slice(-HISTORY_MESSAGES);
}
async function lastEventId(missionId) {
  const rows = await readEvents(missionId, 1);
  if (!rows) return null;
  if (!rows.length) return 0;
  const id = rows.at(-1)?.id;
  return typeof id === "number" && Number.isSafeInteger(id) && id > 0 ? id : null;
}
async function holdsMessage(missionId, input, after) {
  const rows = await readEvents(missionId, 50);
  if (!rows) return null;
  return rows.some((row) => {
    if (row.type !== "user" || typeof row.id !== "number" || row.id <= after) return false;
    const payload = payloadOf(row);
    if (payload.origin || payload.parent_tool_use_id) return false;
    return wordsOf(payload).split("\n\n<voice_conversation>", 1)[0].trim() === input.trim();
  });
}
function createBell(realtime, callId, signal) {
  let rung = false;
  let wake = () => {
  };
  const ring = () => {
    rung = true;
    wake();
  };
  const off = realtime.subscribe("changed", (payload) => {
    if (payload?.callId === callId) ring();
  });
  const stop = () => {
    off();
    ring();
  };
  signal.addEventListener("abort", stop, { once: true });
  return {
    /** Before a read: what rings during it asks for another. */
    reset() {
      rung = false;
    },
    async wait(ms) {
      if (rung) return;
      await new Promise((resolve) => {
        const timer = setTimeout(resolve, ms);
        wake = () => {
          clearTimeout(timer);
          resolve();
        };
      });
    },
    off() {
      off();
      signal.removeEventListener("abort", stop);
    }
  };
}
async function watchCall(realtime, callId, handlers, signal, retryMs = RETRY_MS) {
  let after = 0;
  let failures = 0;
  const bell = createBell(realtime, callId, signal);
  try {
    while (!signal.aborted) {
      bell.reset();
      const res = await request(`${call(callId)}/events?after=${after}`, { cache: "no-store", signal });
      const body = res?.ok ? await bodyOf(res) : null;
      if (signal.aborted) return;
      if (!body) {
        if (res && [401, 403, 404].includes(res.status)) {
          handlers.ended("expired");
          return;
        }
        failures += 1;
        if (failures >= MAX_FAILURES) {
          handlers.ended("unreachable");
          return;
        }
        await bell.wait(retryMs);
        continue;
      }
      failures = 0;
      for (const event of body.events ?? []) {
        after = Math.max(after, event.seq);
        handlers.event(event);
      }
      if (body.ended) {
        handlers.ended(body.ended);
        return;
      }
      await bell.wait(BEAT_MS);
    }
  } finally {
    bell.off();
  }
}

// src/client/engine.ts
var CHANGED = "timon:call-settings-changed";
function followEngine(changed) {
  let install;
  let chosen = null;
  let asked = 0;
  const read = () => {
    const user = currentAccount();
    let next = null;
    if (user && install !== void 0) {
      const mine = chosenEngine(user, "voice");
      const ref = mine ?? install;
      const here = ref && callEngines("voice").find((one) => one.pluginId === ref.pluginId && one.engineId === ref.engineId);
      const label = here?.label ?? mine?.label;
      if (ref && label) next = { pluginId: ref.pluginId, engineId: ref.engineId, label };
    }
    if (next?.pluginId === chosen?.pluginId && next?.engineId === chosen?.engineId && next?.label === chosen?.label) return;
    chosen = next;
    changed();
  };
  const refresh = async () => {
    const mine = asked += 1;
    const answer = currentAccount() ? await readStatus() : void 0;
    if (mine !== asked) return;
    install = answer;
    read();
  };
  const onChanged = () => {
    void refresh();
  };
  const offs = [subscribeCallEngines(read), onAccountChange(() => {
    install = void 0;
    read();
    void refresh();
  })];
  window.addEventListener(CHANGED, onChanged);
  void refresh();
  return {
    current: () => chosen,
    /** The person chose another one, on this page. */
    reread: read,
    dispose() {
      asked += 1;
      for (const off of offs) off();
      window.removeEventListener(CHANGED, onChanged);
    }
  };
}

// src/client/session.ts
import { getLocale } from "@timon/ui";
import {
  callEngines as callEngines2,
  callHost,
  CallOpenError,
  chatHref,
  chooseAccount,
  chosenAccount,
  currentAccount as currentAccount2,
  requestNavigation
} from "@timon/system";

// src/client/accounts.ts
import { formatDateTime, formatTime } from "@timon/ui";
var USUAL = { id: null, label: null };
function planAccounts(listed, chosen) {
  if (!listed) {
    const only = chosen ?? USUAL;
    return { attempts: [only], expected: only, gone: null };
  }
  const mine = chosen && listed.find((account) => account.id === chosen.id);
  const gone = chosen && !mine ? chosen : null;
  if (listed.length < 2) return { attempts: [USUAL], expected: USUAL, gone };
  const expected = mine ?? listed[0];
  const ordered = [expected, ...listed.filter((account) => account !== expected)];
  const attempts = [...ordered.filter((account) => account.usable), ...ordered.filter((account) => !account.usable)];
  return { attempts: attempts.map(({ id, label }) => ({ id, label })), expected: { id: expected.id, label: expected.label }, gone };
}
function firstReopening(listed, now = Date.now()) {
  if (!listed?.length || listed.some((account) => account.usable)) return null;
  const times = listed.flatMap(({ reopensAt }) => reopensAt !== void 0 && reopensAt > now ? [reopensAt] : []);
  return times.length ? Math.min(...times) : null;
}
function whenText(at, now = Date.now()) {
  return new Date(at).toDateString() === new Date(now).toDateString() ? formatTime(at) : formatDateTime(at, { weekday: "long", day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

// src/client/hearing.ts
var joined = (before, text) => before && !/\s$/.test(before) && /^[\p{L}\p{N}]/u.test(text) ? ` ${text}` : text;
function createHearing(newId, now = Date.now) {
  const startedAt = now();
  const told = { user: null, voice: null };
  return function hear(state, event) {
    const speaker = event.type === "heard" ? "user" : "voice";
    const before = told[speaker];
    const same = before?.turnId === event.turnId ? before : null;
    if (same?.text === event.text) return { state, journal: [] };
    const clock = Math.max(0, now() - startedAt);
    const startMs = Math.round(same ? same.endMs : event.startMs ?? clock);
    const endMs = Math.max(startMs, Math.round(event.endMs ?? clock));
    told[speaker] = { turnId: event.turnId, text: event.text, endMs };
    if (same && !event.text.startsWith(same.text)) return { state: reviseFragment(state, speaker, same.text, event.text), journal: [] };
    const delta = same ? event.text.slice(same.text.length) : joined(before?.text, event.text);
    return delta ? appendFragment(state, speaker, { delta, startMs, endMs }, now(), newId) : { state, journal: [] };
  };
}

// src/client/news.ts
import { formatList } from "@timon/ui";

// src/client/quiet.ts
var plain = (text) => text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC").toLowerCase().replace(/[’ʼ`]/g, "'").replace(/[^\p{L}\p{N}']+/gu, " ").trim();
var QUIET = [
  // en
  /\b(?:stop|quit) (?:telling|announcing|notifying|updating|informing)(?: me| us)?(?: (?:it|that|this|about (?:it|that|this|them)|all that|these things|every time|each time|any ?more|now|please|thanks|thank you))*$/,
  /\b(?:(?:stop|quit) (?:telling|notifying|updating|informing) (?:me|us)|no need to (?:tell|notify|update|inform) (?:me|us)|(?:don't|do not) (?:tell|notify|update|inform) (?:me|us) (?:when|what|which|about|every|each|any ?more))\b.*\b(?:finish\w*|done|over|complet\w*|merged|blocked|jobs?|tasks?|news)\b/,
  /^(?:(?:ok|okay|please|and|so|now|no) )*(?:stop|quit|no more) (?:(?:with|announcing|the|these|those|your|all|finished) )*(?:(?:jobs?|tasks?) )?(?:jobs|tasks|announcements|notifications|updates|news)(?: (?:now|please|thanks|thank you|any ?more|for now|during (?:the|this) call))*$/,
  // fr
  /\b(?:arrete[sz]?|cesse[sz]?|(?:pas|plus) (?:la peine|besoin)) de (?:me |m'|nous )?(?:l'|les? |en )?(?:dire|prevenir|annoncer|avertir|informer|notifier|tenir au courant)(?: (?:ca|cela|tout|a chaque fois|maintenant|s'il te plait|s'il vous plait|stp|merci))*$/,
  /\b(?:arrete[sz]?|cesse[sz]?|(?:pas|plus) (?:la peine|besoin)) de (?:me |m'|nous )(?:dire|prevenir|annoncer|avertir|informer|notifier|tenir au courant)\b.*\b(?:fini\w*|termin\w*|fusionn\w*|bloqu\w*|taches?|travaux|nouvelles)\b/,
  /\bne (?:me |m'|nous )(?:le |l'|les )?(?:dis|dites|previens|prevenez|annonce[sz]?|avertis|avertissez|informe[sz]?) plus\b/,
  /^(?:(?:ok|bon|et|non|allez|s'il te plait|s'il vous plait) )*(?:(?:arrete[sz]?|stop|coupe[sz]?) (?:avec )?(?:les |ces |tes |vos )?|plus (?:de |d'))(?:annonces|notifications|nouvelles)(?: (?:maintenant|merci|s'il te plait|s'il vous plait|stp|pendant l'appel))*$/,
  // de
  /\bhor(?:en sie)? (?:bitte )?auf (?:mir |mich |uns )?(?:das |alles |immer |standig )*(?:zu sagen|bescheid zu (?:sagen|geben)|zu informieren|zu benachrichtigen|anzukundigen)\b/,
  /\b(?:sag|sagen sie|gib|geben sie|melde|informiere?|benachrichtige?) (?:mir|mich|uns) (?:bitte )?nicht mehr\b/,
  /^(?:(?:ok|okay|gut|bitte|und|nein) )*(?:keine|stopp?e? die) (?:ansagen|ankundigungen|benachrichtigungen|meldungen)(?: (?:mehr|bitte|danke|jetzt))*$/,
  // es
  /\b(?:deja|deje|para|pare) de (?:decirme|avisarme|anunciar(?:me)?|informarme|notificarme)(?: (?:eso|esto|todo|cada vez|ya|ahora|por favor|gracias))*$/,
  /\b(?:deja|deje|para|pare) de (?:decirme|avisarme|anunciarme|informarme|notificarme)\b.*\b(?:termin\w*|acab\w*|list[oa]s?|fusion\w*|bloque\w*|tareas?|trabajos?|noticias)\b/,
  /\bno me (?:digas|diga|avises|avise|anuncies|anuncie|informes|informe) mas\b/,
  // it
  /\bsmett(?:i|a|ila|etela|ete) di (?:dirmi|avvisarmi|annunciar(?:mi|e)|informarmi|notificarmi)(?: (?:questo|tutto|ogni volta|adesso|ora|per favore|grazie))*$/,
  /\bsmett(?:i|a|ila|etela|ete) di (?:dirmi|avvisarmi|annunciarmi|informarmi|notificarmi)\b.*\b(?:finit\w*|terminat\w*|pront\w*|bloccat\w*|lavor\w*|attivita|compit\w*|notizie)\b/,
  /\bnon (?:mi dire|dirmi|avvisarmi|mi avvisare|annunciarmi|informarmi) piu\b/,
  // pt
  /\b(?:para|pare|deixa|deixe) de (?:me )?(?:dizer|avisar|anunciar|informar|notificar)(?: me)?(?: (?:isso|isto|tudo|toda vez|agora|por favor|obrigad[oa]))*$/,
  /\b(?:para|pare|deixa|deixe) de (?:me (?:dizer|avisar|anunciar|informar|notificar)|(?:dizer|avisar|anunciar|informar|notificar) me)\b.*\b(?:termin\w*|acab\w*|pront\w*|conclui\w*|bloque\w*|tarefas?|trabalhos?|novidades|noticias)\b/,
  /\bnao me (?:diga|digas|avise|avises|anuncie|informe) mais\b/,
  // nl
  /\b(?:stop|hou op) (?:met|er mee) (?:het )?(?:me |mij |ons )?(?:te )?(?:vertellen|zeggen|melden|aankondigen|informeren)(?: (?:dat|dit|het|nu|alsjeblieft|graag|bedankt))*$/,
  /\b(?:vertel|zeg|meld) (?:me|mij|ons|het me|het) niet meer\b/,
  /^(?:(?:ok|oke|goed|en|nee|graag) )*(?:geen|stop met de) (?:meldingen|aankondigingen|berichten)(?: (?:meer|nu|graag|alsjeblieft|bedankt))*$/,
  // pl
  /\bprzestan(?:cie)? (?:mi |mnie |nam )?(?:mowic|informowac|powiadamiac|oglaszac)(?: (?:o tym|tego|to|za kazdym razem|teraz|prosze|dziekuje))*$/,
  /\bprzestan(?:cie)? (?:mi |mnie |nam )(?:mowic|informowac|powiadamiac|oglaszac)\b.*(?:skoncz|zakoncz|gotow|zablokow|zadan|prac|nowosc)/,
  /\bnie (?:mow|informuj|powiadamiaj) (?:mi|mnie|nas) (?:juz|wiecej)\b/,
  // ja
  /(?:知らせ|報告し?|通知し?|言わ|教え)(?:なくて(?:も)?いい|ないで|るのを?やめて|しなくて(?:も)?いい)(?:です|ください|よ|ね)*$/,
  /(?:報告|通知|お知らせ|アナウンス)(?:は|を)?(?: )?(?:もう)?(?:いらない|いりません|不要|止めて|やめて|しなくていい)(?:です|ください|よ|ね)*$/,
  // ko
  /(?:알려 ?주지|말해 ?주지|말하지|알리지|보고하지|안내하지) ?(?:마|않아도)\S*(?: \S+)?$/,
  /(?:알림|보고|안내)(?:은|는|을|를)? ?(?:그만|필요 ?없|꺼)\S*$/,
  // zh
  /(?:别|不要|不用|不必|停止)(?:再)?(?:告诉我|通知我|提醒我|汇报|播报|报告)(?:了|任务|进度|消息|吧|谢谢| )*$/
];
var sentences = (text) => text.split(/(?<=[.!?…])\s+|(?<=[。！？])/u).map(plain).filter(Boolean);
var MAX_WORDS = 16;
var MAX_UNSPACED = 30;
var UNSPACED = /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}]/u;
var short = (sentence) => UNSPACED.test(sentence) ? sentence.length <= MAX_UNSPACED : sentence.split(" ").length <= MAX_WORDS;
var asksIt = (sentence) => short(sentence) && QUIET.some((said) => said.test(sentence));
function asksForQuiet(text) {
  const all = sentences(text);
  const quiet = all.filter(asksIt).length;
  return { asked: quiet > 0, only: quiet > 0 && quiet === all.length };
}

// src/client/news.ts
var QUIET_MS = 1500;
var GATHER_MS = 2e3;
var GATHER_MAX_MS = 8e3;
var ANSWER_MS = 2e4;
var START_MS = 3e3;
var MAX_TITLES = 3;
var KINDS = ["merged", "done", "needsPerson", "needsDecision", "blocked", "failed"];
var kindOf = ({ outcome, merged }) => {
  if (outcome === "done") return merged ? "merged" : "done";
  if (outcome === "needs_person") return "needsPerson";
  return outcome === "needs_decision" ? "needsDecision" : outcome;
};
function jobs(news) {
  const titles = news.flatMap(({ title }) => title ?? []).slice(0, MAX_TITLES);
  const rest = news.length - titles.length;
  if (rest === 0) return formatList(titles);
  return formatList([...titles, t(titles.length > 0 ? "news.others" : "news.untitled", { count: rest })]);
}
function newsSentence(news) {
  const clauses = KINDS.flatMap((kind) => {
    const same = news.filter((one) => kindOf(one) === kind);
    return same.length > 0 ? [t(`news.${kind}`, { jobs: jobs(same), count: same.length })] : [];
  });
  const sentence = t("news.sentence", { news: formatList(clauses) });
  const summary = news.length === 1 ? news[0].summary : null;
  return `${sentence.charAt(0).toLocaleUpperCase()}${sentence.slice(1)}${summary ? ` ${summary}` : ""}`;
}
function createCallNews(host, now = Date.now) {
  let first = null;
  let last = 0;
  let quietSince = null;
  let taking = false;
  let muted = false;
  let ready = [];
  const words2 = /* @__PURE__ */ new Map();
  const mute = () => {
    if (muted) return false;
    muted = true;
    first = null;
    ready = [];
    host.mute();
    return true;
  };
  const say = () => {
    const news = ready;
    ready = [];
    quietSince = now() + START_MS;
    host.say(newsSentence(news));
  };
  const take = async () => {
    taking = true;
    first = null;
    const news = await host.take().catch(() => []);
    taking = false;
    if (muted || news.length === 0) return;
    ready = [...ready, ...news];
    if (!host.busy()) say();
  };
  return {
    /** The daemon has something new. */
    arrived() {
      if (muted) return;
      last = now();
      first ??= last;
    },
    heard(turnId, text) {
      words2.set(turnId, text);
    },
    /** The voice was given something else to say: it has not started yet. */
    speaking() {
      quietSince = now() + START_MS;
    },
    /** Whether a request to the agent is only that, and is done with. */
    settles(request2) {
      const { asked, only } = asksForQuiet(request2);
      if (asked && mute() && !only) host.muted();
      words2.clear();
      return only;
    },
    tick() {
      if (host.busy()) {
        quietSince = Math.max(quietSince ?? 0, now());
        return;
      }
      const at = now();
      quietSince ??= at;
      if (at - quietSince < QUIET_MS) return;
      if (words2.size > 0) {
        const { asked } = asksForQuiet([...words2.values()].join(" "));
        words2.clear();
        if (asked && mute()) host.muted();
      }
      if (muted) return;
      if (ready.length > 0) {
        say();
        return;
      }
      if (first === null || taking) return;
      if (at - last < GATHER_MS && at - first < GATHER_MAX_MS) return;
      if (host.answering() && at - first < ANSWER_MS) return;
      void take();
    }
  };
}

// src/client/requests.ts
import { apiErrorMessage } from "@timon/system";
var MAX_WAITING = 5;
var WRITTEN_MS = 1500;
var LOADING_MS = 2e4;
var BUSY_RETRY_MS = 2e3;
var BUSY_MS = 30 * 6e4;
var REPLACED_MS = 1500;
var pause = (ms) => new Promise((resolve) => {
  setTimeout(resolve, ms);
});
function createRequests(thread, host) {
  let queue = [];
  let busy = false;
  const show = (item, shown2) => {
    if (item.shown === shown2) return;
    item.shown = shown2;
    host.changed();
  };
  async function send(item) {
    const loading = Date.now();
    while (thread.who().blocked === "loading" && Date.now() - loading < LOADING_MS) await pause(100);
    const { blocked } = thread.who();
    if (blocked) return { why: t(blocked === "loading" ? "stillLoading" : "notLoaded") };
    const giveUpAt = Date.now() + BUSY_MS;
    let waitedForReplacement = false;
    for (; ; ) {
      const who = thread.who();
      const { missionId } = who;
      const input = who.prefix ? `${who.prefix}

${item.text}` : item.text;
      if (missionId) await thread.settled(WRITTEN_MS);
      const before = missionId ? await lastEventId(missionId) : null;
      host.delegated([...item.consumed, ...item.over].map((turn) => turn.id));
      show(item, false);
      const at = Date.now();
      const res = missionId ? await sendRequest(missionId, input, item.context) : await startMission(who, input, item.context);
      if (res?.ok) {
        const started = missionId ?? (await bodyOf(res)).mission_id;
        return typeof started === "string" && started ? { missionId: started, at } : { why: t("sendUnconfirmed") };
      }
      if (!res || res.status >= 500 || res.status === 408) {
        if (missionId && before !== null) {
          await pause(WRITTEN_MS);
          if (await holdsMessage(missionId, input, before)) return { missionId, at };
        }
        return { why: t("sendUnconfirmed") };
      }
      show(item, true);
      const body = await bodyOf(res);
      if (missionId && res.status === 409 && body.code === "turn_in_progress" && Date.now() < giveUpAt) {
        await pause(BUSY_RETRY_MS);
        continue;
      }
      if (missionId && res.status === 404 && body.code === "mission_not_running" && !waitedForReplacement) {
        waitedForReplacement = true;
        await pause(REPLACED_MS);
        continue;
      }
      return { why: apiErrorMessage(body, { status: res.status }) };
    }
  }
  async function drain() {
    if (busy) return;
    busy = true;
    try {
      while (queue.length > 0) {
        const item = queue[0];
        const result = await send(item).catch(() => ({ why: t("requestFailed") }));
        queue = queue.slice(1);
        if ("why" in result) {
          host.failed(item, result.why);
          continue;
        }
        if (thread.who().missionId !== result.missionId) thread.bind(result.missionId);
        host.sent(item, result.missionId, result.at);
      }
    } finally {
      busy = false;
    }
  }
  return {
    /** The turns of the requests not sent yet, for the thread to keep showing them. */
    waiting: () => queue.filter((item) => item.shown).flatMap((item) => item.consumed),
    /** `false`: too many already wait. */
    add(asked) {
      if (queue.length >= MAX_WAITING) return false;
      queue = [...queue, { ...asked, shown: true }];
      void drain();
      host.changed();
      return true;
    }
  };
}

// src/client/thread.ts
var RETRY_MS2 = 2e3;
function createThread(start, engine, changed) {
  let who = start;
  let queue = [];
  let busy = false;
  let flushing = Promise.resolve();
  const flush = () => {
    if (!busy) flushing = run();
  };
  async function run() {
    busy = true;
    try {
      while (who.missionId && queue.length > 0) {
        const turn = queue[0];
        if (!await writeTurn(who.missionId, turn, engine)) {
          await new Promise((resolve) => {
            setTimeout(resolve, RETRY_MS2);
          });
          await writeTurn(who.missionId, turn, engine);
        }
        queue = queue.filter((other) => other !== turn);
        changed();
      }
    } finally {
      busy = false;
    }
  }
  return {
    who: () => who,
    waiting: () => queue,
    settled: (withinMs) => Promise.race([flushing, new Promise((resolve) => {
      setTimeout(resolve, withinMs);
    })]),
    write(turns) {
      const said = turns.filter((turn) => !!turnText(turn));
      if (said.length === 0) return;
      queue = [...queue, ...said];
      flush();
    },
    is: (other) => who.missionId && other.missionId ? who.missionId === other.missionId : who.draftKey === other.draftKey,
    learn(next) {
      const { missionId, draftKey } = who;
      who = { ...next, missionId: missionId ?? next.missionId, draftKey };
      const given = missionId === null && who.missionId !== null;
      if (given) flush();
      return given;
    },
    bind(missionId) {
      who = { ...who, missionId, prefix: "" };
      flush();
    }
  };
}

// src/client/turns.ts
var NO_TURNS = { visible: [], speaking: false };
function liveTurns(state, now = Date.now()) {
  const voice = state.open.voice && !state.open.voice.hidden ? [state.open.voice] : [];
  return { visible: [...state.held, ...voice], speaking: isSpeaking(state, now) };
}
function hasBubble(turn) {
  return !turn.relay && !!turnText(turn);
}
function turnsChange(before, after) {
  const same = before.length === after.length && before.every((turn, i) => {
    const now = after[i];
    return turn === now || turn.id === now.id && !!turn.anchored === !!now.anchored && hasBubble(turn) === hasBubble(now);
  });
  if (!same) return "turns";
  return before.some((turn, i) => turn.text !== after[i].text && hasBubble(turn)) ? "words" : "none";
}
function threadTurns(turns) {
  return turns.filter(hasBubble).map((turn) => ({
    id: turn.id,
    speaker: turn.speaker,
    text: turnText(turn),
    ...turn.anchored ? { anchored: true } : {}
  }));
}
var BUBBLE_TURNS = 6;
function bubbleTurns(before, state) {
  const { user, voice } = state.open;
  const now = /* @__PURE__ */ new Map();
  for (const turn of [...state.held, ...state.aside, ...user ? [user] : [], ...voice ? [voice] : []]) {
    const text = turnText(turn);
    if (text) now.set(turn.id, { id: turn.id, speaker: turn.speaker === "user" ? "person" : "voice", text, open: turn === user || turn === voice });
  }
  const kept = before.map((turn) => {
    const next = now.get(turn.id) ?? { ...turn, open: false };
    now.delete(turn.id);
    return next.text === turn.text && next.open === turn.open ? turn : next;
  });
  const all = [...kept, ...now.values()].slice(-BUBBLE_TURNS);
  return all.length === before.length && all.every((turn, i) => turn === before[i]) ? before : all;
}

// src/client/session.ts
var IDLE_TICK_MS = 300;
var HISTORY_MS = 3e3;
var REASON_MS = 1500;
var BRIEF = [
  "You are the voice of a conversation between a person and an agent that works for them in writing.",
  "You listen and you speak. The agent does the work: pass on every request as the person said it, and never claim to have done something yourself.",
  "Until its answer reaches you, say only that it is on it. When it does, say it faithfully and briefly: the person has it in writing.",
  "Answer yourself only small talk, or a question about what was just said.",
  "You may also be given the news of a job that has just finished, stopped or waits for the person: say it in one short sentence, once.",
  "Asked what is finished or where the work stands, pass the question on: only the agent knows. Asked to stop telling such news, just agree: it is taken care of."
].join("\n");
var newTurnId = () => `v_${crypto.randomUUID().replace(/-/g, "")}`;
function createSession(engine, start, host, realtime) {
  const { pluginId, engineId, label } = engine;
  let state = "connecting";
  let transcript = emptyTranscript();
  let hear = createHearing(newTurnId);
  let onScreen = NO_TURNS;
  let bubble = [];
  let frame = null;
  let lease = null;
  let session = null;
  let callId = null;
  let startedAt = null;
  let account = null;
  let problem = null;
  let requestProblem = null;
  let notices = 0;
  let person = null;
  let voice = null;
  let heardAt = 0;
  const seen = /* @__PURE__ */ new Set();
  const pending = /* @__PURE__ */ new Map();
  let early = [];
  const watching = new AbortController();
  const timers = /* @__PURE__ */ new Set();
  const over = () => state === null;
  const thread = createThread(start, label, () => {
    host.turnsChanged();
  });
  const activity = () => {
    if (person ?? Date.now() - heardAt <= TURN_GAP_MS) return "hearing";
    if (voice ?? onScreen.speaking) return "speaking";
    return pending.size > 0 ? "working" : "listening";
  };
  let painted = null;
  const paint = () => {
    const { agent, label: name, missionId, draftKey } = thread.who();
    bubble = bubbleTurns(bubble, transcript);
    const next = {
      phase: state ?? "ended",
      activity: activity(),
      muted: false,
      startedAt,
      interlocutor: { agent, label: name, missionId },
      engine: { id: engineId, label, account },
      turns: bubble,
      pendingRequests: pending.size,
      problem: problem ?? requestProblem?.problem ?? null
    };
    const same = painted && painted.phase === next.phase && painted.activity === next.activity && painted.startedAt === startedAt && painted.interlocutor.missionId === missionId && painted.interlocutor.label === name && painted.turns === next.turns && painted.engine.account === account && painted.pendingRequests === next.pendingRequests && painted.problem === next.problem;
    if (same || !lease) return;
    painted = next;
    lease.publish(next, commands, draftKey);
  };
  const show = (next) => {
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    const change = turnsChange(onScreen.visible, next.visible);
    onScreen = next;
    if (change !== "none") host.turnsChanged();
    paint();
  };
  const flushScreen = () => {
    if (frame !== null) show(liveTurns(transcript));
  };
  const apply2 = (step) => {
    const next = liveTurns(step.state);
    const change = turnsChange(onScreen.visible, next.visible);
    if (change === "turns") flushScreen();
    transcript = step.state;
    if (step.journal.length > 0) thread.write(step.journal);
    if (change === "turns" || next.speaking !== onScreen.speaking) show(next);
    else frame ??= requestAnimationFrame(() => show(liveTurns(transcript)));
  };
  const say = (utterance) => {
    if (over()) return;
    if (!session) {
      early.push(utterance);
      return;
    }
    news.speaking();
    void session.say(utterance).catch(() => {
      console.warn("[call] the engine could not say what it was given");
    });
  };
  const notice = (text) => {
    say({ id: `notice-${notices += 1}`, kind: "notice", text });
  };
  const news = createCallNews({
    busy: () => state !== "live" || !session || ["hearing", "speaking"].includes(activity()),
    answering: () => pending.size > 0,
    take: async () => callId ? takeNews(callId, t("news.again")) : [],
    mute: () => {
      if (callId) muteNews(callId);
    },
    say(text) {
      apply2(endRelay(transcript));
      say({ id: `news-${notices += 1}`, kind: "note", text });
    },
    muted: () => host.told(t("news.muted"))
  });
  const requests = createRequests(thread, {
    delegated: (ids) => host.event({ type: "delegated", ids }),
    changed: () => host.turnsChanged(),
    sent(asked, missionId, sentAt) {
      const fallback = pending.get(asked.id);
      if (callId && !over() && fallback !== void 0) {
        const registration = { requestId: asked.id, missionId, text: asked.text, fallback };
        const waiting = () => !over() && pending.has(asked.id);
        void expectAnswer(callId, registration, sentAt, waiting).catch(() => null).then((kind) => {
          if (kind === "answer" || over() || !pending.delete(asked.id)) return;
          if (kind === "note") {
            paint();
            return;
          }
          const message = t("answerUnconfirmed");
          requestProblem = { id: asked.id, problem: { code: "network", message } };
          paint();
          host.failed(message);
        });
      }
      host.viewChanged();
      host.event({ type: "sent", missionId, draftKey: thread.who().draftKey });
      if (over()) return;
      apply2(journalAnchored(transcript));
      paint();
    },
    failed(asked, why) {
      pending.delete(asked.id);
      thread.write(asked.consumed.length ? asked.consumed : [{
        id: newTurnId(),
        speaker: "user",
        text: asked.text,
        lastAt: Date.now(),
        startMs: null,
        endMs: null
      }]);
      host.turnsChanged();
      host.failed(why);
      if (over()) return;
      apply2(journalAnchored(transcript));
      notice(why);
      paint();
    }
  });
  const ask = (id, announced) => {
    if (seen.has(id)) return;
    seen.add(id);
    const { state: next, request: request2, context, consumed, over: said } = takeDelegation(transcript, announced ?? "");
    const settled = !!request2 && news.settles(request2);
    if (request2 && !settled) {
      requestProblem = null;
      pending.set(id, t("noWrittenAnswer"));
    }
    apply2({ state: next, journal: [] });
    flushScreen();
    if (!request2) {
      notice(t("didNotCatch"));
      return;
    }
    if (!settled && requests.add({ id, text: request2, context, consumed, over: said })) return;
    pending.delete(id);
    thread.write(consumed);
    apply2(journalAnchored(transcript));
    host.turnsChanged();
    notice(t(settled ? "news.muted" : "tooMany"));
    paint();
  };
  const answered = (utterance, said) => {
    const written = utterance.text !== pending.get(utterance.id);
    pending.delete(utterance.id);
    if (requestProblem?.id === utterance.id) requestProblem = null;
    if (written) apply2(startRelay(transcript));
    news.speaking();
    if (!said) say(utterance);
    paint();
  };
  const registered = () => callEngines2("voice").find((one) => one.pluginId === pluginId && one.engineId === engineId);
  const detail = async (code) => {
    if (code === "needs-setup") return (await registered()?.availability())?.reason ?? null;
    if (code !== "quota") return null;
    const at = firstReopening(await registered()?.accounts() ?? null);
    return at === null ? null : t("quotaUntil", { when: whenText(at) });
  };
  const fail = (code, message = t(`problem.${code}`)) => {
    const said = { code, message };
    problem = said;
    paint();
    void detail(code).then((more) => {
      if (!more || problem !== said) return;
      problem = { code, message: more };
      paint();
    });
  };
  const onEvent = (event) => {
    if (over()) return;
    switch (event.type) {
      case "heard":
        heardAt = Date.now();
        news.heard(event.turnId, event.text);
        apply2(hear(transcript, event));
        return;
      case "spoken":
        apply2(hear(transcript, event));
        return;
      case "request":
        ask(event.requestId, event.text);
        return;
      case "person-speaking":
        person = event.active;
        paint();
        return;
      case "voice-speaking":
        voice = event.active;
        paint();
        return;
      case "interrupted":
        voice = voice === null ? null : false;
        paint();
        return;
      case "reconnecting":
        setState("reconnecting");
        return;
      case "connected":
        problem = null;
        setState("live");
        return;
      case "error":
        console.warn(`[call] ${engineId}: ${event.message}`);
        fail(event.code);
        if (event.fatal) after(REASON_MS, () => lease?.release());
        return;
      case "ended":
        if (event.reason === "limit") fail("unavailable", t("endedLimit"));
        else if (!problem) fail("network", t("dropped"));
        lease?.release();
    }
  };
  const setState = (next) => {
    if (over() || state === next) return;
    state = next;
    if (next === "live") startedAt ??= Date.now();
    paint();
    host.viewChanged();
  };
  const after = (ms, run2) => {
    const timer = setTimeout(() => {
      timers.delete(timer);
      run2();
    }, ms);
    timers.add(timer);
  };
  const daemonEnded = (reason) => {
    if (reason === "hung-up") {
      lease?.release();
      return;
    }
    after(reason === "stopped" ? REASON_MS : 0, () => {
      if (!problem) fail("network", t(reason === "replaced" ? "replaced" : "dropped"));
      lease?.release();
    });
  };
  const onVisibility = () => {
    const hidden = document.visibilityState === "hidden";
    if (callId) tellHidden(callId, hidden);
    session?.setHidden?.(hidden);
  };
  const tick = () => {
    const now = Date.now();
    const step = closeIdle(transcript, now);
    if (step.state !== transcript) apply2(step);
    else if (liveTurns(transcript, now).speaking !== onScreen.speaking) show(liveTurns(transcript, now));
    else paint();
    news.tick();
  };
  const finish = () => {
    if (over()) return;
    flushScreen();
    if (callId) closeCall(callId);
    watching.abort();
    for (const timer of timers) clearTimeout(timer);
    timers.clear();
    document.removeEventListener("visibilitychange", onVisibility);
    const rest = flushAll(transcript);
    bubble = bubbleTurns(bubble, transcript);
    transcript = rest.state;
    onScreen = NO_TURNS;
    state = null;
    early = [];
    try {
      session?.stop();
    } catch {
      console.warn("[call] the engine did not stop cleanly");
    }
    session = null;
    thread.write(rest.journal);
    host.turnsChanged();
    paint();
    host.over();
  };
  const commands = {
    // The core hangs up, mutes and sizes the frame itself.
    hangUp() {
    },
    setMuted() {
    },
    requestSize() {
    },
    interrupt() {
      session?.interrupt();
    },
    restart() {
      host.restart(thread.who());
    },
    openConversation() {
      const { agent, missionId } = thread.who();
      requestNavigation(chatHref(agent, missionId));
    }
  };
  async function connect(attempts, open) {
    const connecting = () => state === "connecting";
    let limited = false;
    for (const [index, attempt] of attempts.entries()) {
      const left = index < attempts.length - 1;
      const kept = [];
      let starting = true;
      account = attempt.label;
      paint();
      try {
        const ready = await open(attempt.id, (event) => {
          const refusal = event.type === "error" && event.fatal && (event.code === "quota" || event.code === "account");
          if (refusal && event.code === "quota") limited = true;
          if (starting && left && connecting() && (refusal || kept.length > 0)) kept.push(event);
          else onEvent(event);
        });
        starting = false;
        for (const event of kept) onEvent(event);
        return ready;
      } catch {
        if (over()) return null;
        if (kept.length > 0) continue;
        if (limited && problem?.code === "account") fail("quota");
        else if (!problem) fail("crashed");
        return null;
      }
    }
    return null;
  }
  async function run(held) {
    lease = held;
    held.onEnd((reason) => {
      if (reason === "microphone-lost") fail("unavailable", t("microphoneLost"));
      finish();
    });
    held.onPlayback(tellPlayback);
    paint();
    const { missionId } = thread.who();
    const history = missionId ? Promise.race([readHistory(missionId), new Promise((resolve) => {
      after(HISTORY_MS, () => resolve([]));
    })]) : Promise.resolve([]);
    const user = currentAccount2();
    const planned = Promise.resolve(held.engine.accounts?.() ?? null).catch(() => null).then((listed) => planAccounts(listed, user ? chosenAccount(user, engine) : null));
    const opened = await openCall(engine, missionId);
    if (over()) {
      if (opened) closeCall(opened);
      return;
    }
    if (!opened) {
      fail("unavailable", t("notOpened"));
      held.release();
      return;
    }
    callId = opened;
    void watchCall(realtime, opened, {
      event: (event) => {
        if (event.type === "news") news.arrived();
        else answered(event.utterance, event.said);
      },
      ended: daemonEnded
    }, watching.signal);
    document.addEventListener("visibilitychange", onVisibility);
    if (document.visibilityState === "hidden") tellHidden(opened, true);
    const now = thread.who().missionId;
    if (now && now !== missionId) tellConversation(opened, now);
    const said = await history;
    if (over()) return;
    const { label: agent, backend, model } = thread.who();
    hear = createHearing(newTurnId);
    const plan = await planned;
    if (over()) return;
    if (plan.gone && user) {
      chooseAccount(user, engine, null);
      host.told(t("accountGone", { account: plan.gone.label }));
    }
    const ready = await connect(plan.attempts, (id, listener) => held.engine.start({
      callId: opened,
      account: id,
      language: getLocale(),
      microphone: held.microphone,
      output: held.output,
      brief: BRIEF,
      context: { history: said, facts: { agent, ...backend ? { backend } : {}, ...model ? { model } : {} } },
      signal: held.signal,
      onEvent: listener
    }));
    if (over()) {
      ready?.stop();
      return;
    }
    if (!ready) {
      held.release();
      return;
    }
    session = ready;
    const { expected } = plan;
    if (account && expected.label && account !== expected.label) host.told(t("accountSwitched", { from: expected.label, to: account }));
    const idle = setInterval(tick, IDLE_TICK_MS);
    held.signal.addEventListener("abort", () => clearInterval(idle), { once: true });
    setState("live");
    for (const utterance of early.splice(0)) say(utterance);
  }
  return {
    thread,
    state: () => state,
    turns: () => [...thread.waiting(), ...requests.waiting(), ...onScreen.visible],
    async open() {
      let held = null;
      try {
        held = await callHost.open({ engine: { pluginId, engineId } });
      } catch (error) {
        if (over()) return;
        const code = error instanceof CallOpenError ? error.code : "unavailable";
        const reason = code === "needs-setup" ? (await registered()?.availability())?.reason : void 0;
        host.failed(reason ?? t(`problem.${code}`));
      }
      if (!held || over()) {
        held?.release();
        finish();
        return;
      }
      await run(held);
    },
    cancel: finish,
    learn(who) {
      const given = thread.learn(who);
      const { missionId } = thread.who();
      if (given && callId && missionId) tellConversation(callId, missionId);
      if (over()) return;
      if (given) host.viewChanged();
      paint();
    }
  };
}

// src/client/control.ts
var NONE = [];
function createCallControl(realtime) {
  const listeners = /* @__PURE__ */ new Set();
  const eventListeners = /* @__PURE__ */ new Set();
  let current = null;
  let last = null;
  let view = { engine: null, call: null };
  let turns = NONE;
  const publish2 = () => {
    for (const listener of [...listeners]) listener();
  };
  const viewChanged = () => {
    const state = current?.state() ?? null;
    const who = current?.thread.who();
    view = {
      engine: engine.current()?.label ?? null,
      call: state && who ? { state, missionId: who.missionId, draftKey: who.draftKey } : null
    };
    publish2();
  };
  const turnsChanged = () => {
    turns = current ? threadTurns(current.turns()) : NONE;
    publish2();
  };
  const engine = followEngine(() => viewChanged());
  const start = (who) => {
    if (current?.thread.is(who)) return;
    const chosen = engine.current();
    if (!chosen) {
      toast.error(t("noEngine"));
      return;
    }
    const user = currentAccount3();
    if (user && consentRequest(user, "voice", chosen)?.decision === "refused") {
      toast.error(t("refused", { engine: chosen.label }), {
        action: { label: t("openSettings"), onClick: () => {
          openSettingsFromAnywhere({ category: "interface", tab: "voice" });
        } }
      });
      return;
    }
    const mine = createSession(chosen, who, {
      viewChanged: () => {
        if (current === mine) viewChanged();
      },
      turnsChanged: () => {
        if (current === mine) turnsChanged();
      },
      event: (event) => {
        for (const listener of [...eventListeners]) listener(event);
      },
      failed: (message) => {
        toast.error(message);
      },
      told: (message) => {
        toast.info(message);
      },
      restart: start,
      over() {
        if (current !== mine) return;
        last = mine.thread;
        current = null;
        turns = NONE;
        viewChanged();
      }
    }, realtime);
    const take = () => {
      if (mine.state()) {
        current = mine;
        turnsChanged();
        viewChanged();
      }
    };
    if (!current) take();
    void mine.open();
    if (current !== mine) waitForTurn(mine, take);
  };
  const waitForTurn = (mine, take) => {
    const off = subscribe(() => {
      if (!mine.state()) off();
      else if (!current) {
        off();
        take();
      }
    });
  };
  const subscribe = (listener) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };
  return {
    control: {
      view: () => view,
      turns: () => turns,
      subscribe,
      onEvent(listener) {
        eventListeners.add(listener);
        return () => {
          eventListeners.delete(listener);
        };
      },
      start,
      stop() {
        if (callHost2.current()) hangUpCall();
        else current?.cancel();
      },
      update(who) {
        if (current?.thread.is(who)) current.learn(who);
        else if (last?.is(who)) last.learn(who);
      }
    },
    choiceChanged: () => engine.reread(),
    dispose() {
      engine.dispose();
      if (callHost2.current()) hangUpCall();
      current?.cancel();
      listeners.clear();
      eventListeners.clear();
    }
  };
}

// src/client/settings.tsx
import { createElement as createElement4, useEffect, useRef, useState } from "react";
import {
  callEngines as callEngines3,
  chooseAccount as chooseAccount2,
  chooseEngine,
  chosenAccount as chosenAccount2,
  chosenEngine as chosenEngine2,
  consentRequest as consentRequest2,
  currentAccount as currentAccount4,
  onAccountChange as onAccountChange2,
  subscribeCallConsent,
  subscribeCallEngines as subscribeCallEngines2
} from "@timon/system";
import { Button as Button2, Select, SelectContent, SelectItem, SelectTrigger, SelectValue, SlotKeyed } from "@timon/ui";
var AUTO = "auto";
var PICKED = "account:";
var idOf = (ref) => `${ref.pluginId}/${ref.engineId}`;
function accountLine(choice, chosen) {
  if (!choice) return t("accountAutoHint");
  if (!chosen) return t("accountGone", { account: choice.label });
  if (chosen.usable) return t("accountChosenHint");
  return chosen.reopensAt ? t("accountUntil", { when: whenText(chosen.reopensAt) }) : t("accountUnavailable");
}
function AccountRow({ user, engine }) {
  const [accounts, setAccounts] = useState([]);
  const [, repaint] = useState(0);
  const latest = useRef(engine);
  latest.current = engine;
  const id = idOf(engine);
  useEffect(() => {
    let left = false;
    const read = () => {
      void latest.current.accounts().then((listed) => {
        if (!left) setAccounts(listed ?? []);
      });
    };
    read();
    window.addEventListener(CHANGED, read);
    return () => {
      left = true;
      window.removeEventListener(CHANGED, read);
    };
  }, [id]);
  if (accounts.length < 2) return null;
  const choice = chosenAccount2(user, engine);
  const chosen = accounts.find((account) => account.id === choice?.id);
  const choose = (value) => {
    const picked = accounts.find((account) => PICKED + account.id === value);
    if (value !== AUTO && !picked) return;
    chooseAccount2(user, engine, picked ? { id: picked.id, label: picked.label } : null);
    repaint((n) => n + 1);
  };
  return /* @__PURE__ */ createElement4("div", { className: "flex flex-wrap items-center justify-between gap-3" }, /* @__PURE__ */ createElement4("div", { className: "min-w-0 flex-1 basis-56" }, /* @__PURE__ */ createElement4("p", { className: "text-[13px] font-medium leading-snug" }, t("account")), /* @__PURE__ */ createElement4("p", { role: "status", className: "mt-0.5 text-[12px] leading-snug text-muted-foreground" }, accountLine(choice, chosen))), /* @__PURE__ */ createElement4(Select, { value: choice ? PICKED + choice.id : AUTO, onValueChange: choose }, /* @__PURE__ */ createElement4(SelectTrigger, { className: "h-7 w-56 max-w-full text-[12px]", "aria-label": t("account") }, /* @__PURE__ */ createElement4(SelectValue, null)), /* @__PURE__ */ createElement4(SelectContent, null, /* @__PURE__ */ createElement4(SelectItem, { value: AUTO }, t("engineAuto")), accounts.map((account) => /* @__PURE__ */ createElement4(SelectItem, { key: account.id, value: PICKED + account.id }, account.label)), choice && !chosen && /* @__PURE__ */ createElement4(SelectItem, { value: PICKED + choice.id, disabled: true }, choice.label))));
}
function settingsOf(choiceChanged) {
  return function CallSettings() {
    const [, repaint] = useState(0);
    useEffect(() => {
      const again = () => repaint((n) => n + 1);
      const offs = [subscribeCallEngines2(again), subscribeCallConsent(again), onAccountChange2(again)];
      return () => {
        for (const off of offs) off();
      };
    }, []);
    const user = currentAccount4();
    if (!user) return null;
    const engines = callEngines3("voice");
    const choice = chosenEngine2(user, "voice");
    const gone = choice && !engines.some((engine) => idOf(engine) === idOf(choice)) ? choice : null;
    const choose = (id) => {
      const engine = engines.find((one) => idOf(one) === id);
      if (id !== AUTO && !engine) return;
      chooseEngine(user, "voice", engine ? { pluginId: engine.pluginId, engineId: engine.engineId, label: engine.label } : null);
      repaint((n) => n + 1);
      choiceChanged();
    };
    return /* @__PURE__ */ createElement4("section", { className: "mt-8 max-w-2xl" }, /* @__PURE__ */ createElement4("h3", { className: "text-[13px] font-semibold tracking-[-0.01em]" }, t("settingsTitle")), /* @__PURE__ */ createElement4("div", { className: "mt-2 space-y-5 rounded-lg bg-card p-4 shadow-elev-1" }, engines.length === 0 && /* @__PURE__ */ createElement4("p", { role: "status", className: "text-[13px] leading-snug text-muted-foreground" }, t("noEngine")), (engines.length > 1 || choice) && /* @__PURE__ */ createElement4("div", { className: "flex flex-wrap items-center justify-between gap-3" }, /* @__PURE__ */ createElement4("p", { className: "text-[13px] font-medium leading-snug" }, t("engine")), /* @__PURE__ */ createElement4(Select, { value: choice ? idOf(choice) : AUTO, onValueChange: choose }, /* @__PURE__ */ createElement4(SelectTrigger, { className: "h-7 w-56 max-w-full text-[12px]", "aria-label": t("engine") }, /* @__PURE__ */ createElement4(SelectValue, null)), /* @__PURE__ */ createElement4(SelectContent, null, /* @__PURE__ */ createElement4(SelectItem, { value: AUTO }, t("engineAuto")), engines.map((engine) => /* @__PURE__ */ createElement4(SelectItem, { key: idOf(engine), value: idOf(engine) }, engine.label)), gone && /* @__PURE__ */ createElement4(SelectItem, { value: idOf(gone), disabled: true }, t("engineGone", { engine: gone.label }))))), engines.map((engine) => {
      const consent = consentRequest2(user, "voice", engine);
      return /* @__PURE__ */ createElement4("div", { key: idOf(engine), className: "space-y-4" }, engines.length > 1 && /* @__PURE__ */ createElement4("h4", { className: "text-[12px] font-medium text-muted-foreground" }, engine.label), /* @__PURE__ */ createElement4(SlotKeyed, { name: "voice.engine", entryKey: engine.engineId }), /* @__PURE__ */ createElement4(AccountRow, { key: user, user, engine }), consent && consent.decision !== "ask" && /* @__PURE__ */ createElement4("div", { className: "flex items-center justify-between gap-6" }, /* @__PURE__ */ createElement4("p", { role: "status", className: "min-w-0 text-[13px] leading-snug" }, t(consent.decision === "refused" ? "consentRefused" : "consentGranted", { engine: engine.label })), /* @__PURE__ */ createElement4(Button2, { type: "button", variant: "outline", size: "sm", className: "h-7 shrink-0 text-[12px]", onClick: () => {
        consent.decide(null);
      } }, t("consentAgain"))));
    })));
  };
}

// src/client.tsx
var PLUGIN = "call";
function apply(ctx) {
  ctx.effect(() => installPackageStyles(PLUGIN, styles_default));
  registerDefaultOccupant(ctx, "call.bubble", scopedToPackage(PLUGIN, CallBubble));
  ctx.effect(() => {
    const { control, choiceChanged, dispose } = createCallControl(ctx.realtime);
    const leave = registerCallControl(control);
    ctx.slots.register({ slot: "settings.voice", key: PLUGIN }, scopedToPackage(PLUGIN, settingsOf(choiceChanged)));
    return () => {
      leave();
      dispose();
    };
  });
}
export {
  apply
};
