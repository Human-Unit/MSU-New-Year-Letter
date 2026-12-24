const paths = {
  video: "M5 4h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM10 8l6 4-6 4z",
  image: "M5 3h14q2 0 2 2v14q0 2-2 2H5q-2 0-2-2V5q0-2 2-2ZM3 17l5-5 4 4 4-5 5 6M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0",
  repeat: "M4 10V8q0-3 3-3h13l-3-3M20 5l-3 3M20 14v2q0 3-3 3H4l3 3M4 19l3-3",
  volume: "M3 9h4l5-4v14l-5-4H3zM16 9a4 4 0 0 1 0 6M19 5.5a9 9 0 0 1 0 13",
  muted: "M3 9h4l5-4v14l-5-4H3zM16 9.5l5 5m0-5-5 5",
  help: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0ZM9 9a3 3 0 1 1 4.4 2.65Q12 12.4 12 14M12 17h.01",
  star: "M12 2l3.09 6.26 6.91 1-5 4.88 1.18 6.86L12 17.76 5.82 21 7 14.14 2 9.26l6.91-1z",
  compose: "M14 6 18 10M4 20l5-1L21 7a2.83 2.83 0 0 0-4-4L5 15zM4 3v6M1 6h6M17 16v5M14.5 18.5h5",
  gallery: "M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z",
  type: "M4 7V4h16v3M12 4v16m-4 0h8",
  signature: "M3 18c6-3 12-16 8-15S3 23 11 15s-1 5 5 1q3-2 5-1M3 21h18",
  format: "M7 3H3v4m14-4h4v4M3 17v4h4m10 0h4v-4M8 6h8v12H8z",
  more: "M5 12h.1M12 12h.1M19 12h.1",
  expand: "M9 4H4v5M15 4h5v5M4 15v5h5m6 0h5v-5",
  close: "M5 5l14 14M19 5L5 19",
  link: "M10 13a4.5 4.5 0 0 0 6.7.25L20 10a4.5 4.5 0 1 0-6.4-6.4L11.8 5.5M14 11a4.5 4.5 0 0 0-6.7-.25L4 14a4.5 4.5 0 0 0 6.4 6.4l1.8-1.9",
  text: "M9 5H6a2 2 0 0 0-2 2v13h13v-3M8 3h12v13H8zM11 7h6m-6 4h4",
  Telegram: "M2 11 22 3l-4 18-7-6-3 3-1-5zM7 13l9-5-5 7",
  Instagram:
    "M8 3h8a5 5 0 0 1 5 5v8a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5V8a5 5 0 0 1 5-5M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M17.5 6.5v.5",
  Facebook: "M14 22v-9h3l.5-4H14V7c0-1.5.5-2 2-2h2V2h-3c-3 0-5 2-5 5v2H7v4h3v9",
  WhatsApp:
    "M3 21l1.3-4.3A9.3 9.3 0 1 1 8 20zM9 7l1.5 3-1 1q1 2.5 3.5 3.5l1.3-1.2L17 15q-.4 2-2.5 2C11 17 7 13 7 9q0-2 2-2",

  save: "M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4",
  share:
    "M9 11 16 7M9 13l7 4M9 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0m12-7a3 3 0 1 1-6 0 3 3 0 0 1 6 0m0 14a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  reset: "M4 4v6h6M4.3 10A8 8 0 1 1 5 16",
  left: "m15 6-6 6 6 6",
  right: "m9 6 6 6-6 6",
  down: "m6 9 6 6 6-6",
  shuffle: "M3 6h2c6 0 8 12 14 12h2m-3-3 3 3-3 3M3 18h2c2 0 3-1 5-3.5M14 9c2-2 3-3 5-3h2m-3-3 3 3-3 3",
  preview: "M2 12Q12 -4 22 12Q12 28 2 12ZM15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0",
  check: "m5 12 5 5 9-10",
};

export function Festoon() {
  return (
    <svg className="festoon" viewBox="0 0 174 105" aria-hidden="true">
      <g stroke="currentColor" strokeWidth="1.3">
        <path d="M35 0V48M97 0V28M153 0V43" />
      </g>
      <g fill="currentColor">
        <path d="M31 46h8v8h-8zM149 41h8v6h-8z" />
        <circle cx="35" cy="71" r="21" />
        <circle cx="153" cy="59" r="14" />
        <path d="M69 15Q69 27 80 27Q69 27 69 39Q69 27 58 27Q69 27 69 15M129 67Q129 79 141 79Q129 79 129 91Q129 79 117 79Q129 79 129 67" />
      </g>
      <g fill="#c11316">
        <path d="M92 24h10v8H92zM9 20Q9 29 18 29Q9 29 9 38Q9 29 0 29Q9 29 9 20M78 73Q78 80 85 80Q78 80 78 87Q78 80 71 80Q78 80 78 73" />
        <circle cx="97" cy="47" r="17" />
      </g>
      <g fill="none" stroke="white" strokeWidth="1.5">
        <path d="M35 50C12 59 12 83 35 92C58 83 58 59 35 50M35 50C27 59 27 83 35 92C43 83 43 59 35 50" />
        <path d="M97 35v24M86.6 41l20.8 12m0-12L86.6 53M93 38l4 4 4-4M93 56l4-4 4 4" />
        <path d="M140 54Q153 65 166 54M140 60Q153 71 166 60" />
      </g>
    </svg>
  );
}

export function Icon({ name }: { name: keyof typeof paths }) {
  return (
    <svg
      aria-hidden="true"
      width="21"
      height="21"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={paths[name]} />
    </svg>
  );
}

export function Flake() {
  return (
    <svg aria-hidden="true" viewBox="-50 -50 100 100" fill="none" stroke="currentColor" strokeWidth="6">
      {[0, 60, 120, 180, 240, 300].map((angle) => (
        <path
          key={angle}
          transform={`rotate(${angle})`}
          d="M0 0V-49M-10-40 0-30 10-40M-16-30 0-14 16-30M-18-10 0-18 18-10"
        />
      ))}
    </svg>
  );
}
