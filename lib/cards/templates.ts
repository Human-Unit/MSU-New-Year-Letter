type Pen = CanvasRenderingContext2D;
const blue = "#132FC1",
  lightBlue = "#3A53D1",
  white = "#FFFFFF",
  ink = "#101010";

function plane(c: Pen, color: string, ...points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = color;
  c.fill();
}

function star(c: Pen, x: number, y: number, r: number, color: string) {
  c.save();
  c.translate(x, y);
  c.beginPath();
  c.moveTo(0, -r);
  for (let i = 0; i < 4; i++) {
    c.quadraticCurveTo(r * 0.09, -r * 0.09, r, 0);
    c.rotate(Math.PI / 2);
  }
  c.fillStyle = color;
  c.fill();
  c.restore();
}

function snow(c: Pen, x: number, y: number, r: number, color: string, angle = 0) {
  c.save();
  c.translate(x, y);
  c.scale(r / 100, r / 100);
  c.rotate(angle);
  c.fillStyle = color;
  for (let arm = 0; arm < 6; arm++) {
    c.rotate(Math.PI / 3);
    plane(
      c,
      color,
      -5,
      0,
      -5,
      -37,
      -27,
      -59,
      -20,
      -66,
      -5,
      -51,
      -5,
      -70,
      -19,
      -84,
      -12,
      -91,
      -5,
      -84,
      -5,
      -97,
      0,
      -102,
      5,
      -97,
      5,
      -84,
      12,
      -91,
      19,
      -84,
      5,
      -70,
      5,
      -51,
      20,
      -66,
      27,
      -59,
      5,
      -37,
      5,
      0,
    );
    plane(c, color, 0, -42, 20, -34.64, 36.4, -21, 25, -14.43, 14, -24.25, 0, -29);
  }
  c.restore();
}

// Fixed seed so decorative marks have the same positions in every image.
function dots(c: Pen, from: number, to: number, n: number, color: string) {
  let seed = 2027;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  c.fillStyle = color;
  for (let i = 0; i < n; i++) {
    c.beginPath();
    c.arc(rand() * 1080, from + rand() * (to - from), 1 + rand() * 5, 0, Math.PI * 2);
    c.fill();
  }
}

function title(
  c: Pen,
  family: string,
  value: string,
  y: number,
  max: number,
  color: string,
  width = 912,
  x = 540,
) {
  c.save();
  c.textAlign = "center";
  c.fillStyle = color;
  let size = max;
  do {
    c.font = `700 ${size}px ${family}`;
    c.letterSpacing = -size * 0.038 + "px";
    size -= 2;
  } while (c.measureText(value).width > width && size > 24);
  const m = c.measureText(value);
  c.fillText(
    value,
    x + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2,
    y + m.actualBoundingBoxAscent,
  );
  c.restore();
}

const red = "#C11316",
  scarlet = "#D13A3D",
  paper = "#EEEEEE",
  silver = "#A6A4A4";

function circle(c: Pen, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.fillStyle = color;
  c.fill();
}

function shape(c: Pen, color: string, path: string) {
  c.fillStyle = color;
  c.fill(new Path2D(path));
}

function line(c: Pen, color: string, width: number, path: string) {
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke(new Path2D(path));
}

function heart(c: Pen, x: number, y: number, size: number, color: string) {
  c.save();
  c.translate(x, y);
  c.scale(size / 100, size / 100);
  shape(
    c,
    color,
    "M0 46 C-12 35 -50 9 -50 -16 C-50 -50 -12 -54 0 -30 C12 -54 50 -50 50 -16 C50 9 12 35 0 46Z",
  );
  c.restore();
}

// Slightly different tiers give the tree lines a cut-paper silhouette.
function fir(c: Pen, x: number, y: number, h: number, color: string) {
  c.save();
  c.translate(x, y - h);
  c.scale(h / 100, h / 100);
  shape(
    c,
    color,
    "M0 0 L9 24 5 23 14 40 9 38 18 57 12 55 22 72 16 70 27 91 3 87 3 100 -3 100 -3 87 -26 91 -16 70 -22 72 -12 55 -18 57 -9 38 -14 40 -5 23 -9 24Z",
  );
  c.restore();
}

function grove(c: Pen, start: number, end: number, base: number, h: number, color: string) {
  for (let x = start; x < end; x += h * 0.22) {
    fir(c, x, base + Math.sin(x * 0.014) * h * 0.09, h * (0.55 + 0.39 * Math.cos(x * 1.3) ** 2), color);
  }
}

function cobalt(c: Pen, family: string) {
  // A folded message takes off above the blue drifts.
  star(c, 665, 167, 59, blue);
  star(c, 755, 113, 25, red);
  star(c, 589, 105, 14, lightBlue);
  title(c, family, "С Новым годом!", 278, 120, ink);
  title(c, family, "2027", 415, 414, blue);
  plane(c, lightBlue, 0, 737, 1080, 1050, 1080, 1920, 0, 1920);
  plane(c, blue, 0, 1034, 1080, 689, 1080, 1920, 0, 1920);
  dots(c, 1020, 1100, 13, white);
  star(c, 310, 776, 36, blue);
  star(c, 367, 744, 12, red);
  star(c, 214, 890, 25, white);
  star(c, 542, 1030, 26, white);
  snow(c, 91, 876, 71, white, 0.19);
  star(c, 951, 917, 56, white);
  star(c, 864, 1002, 27, white);
  c.save();
  c.setLineDash([13, 14]);
  line(
    c,
    white,
    5,
    "M -15 1054 C 168 967 386 1152 379 1001 C 375 912 184 1018 351 1065 Q 438 1088 577 953",
  );
  c.restore();
  airplane(c);
  dots(c, 1724, 1920, 40, white);
  grove(c, -15, 1100, 1920, 209, lightBlue);
  for (const [x, h] of [
    [-4, 278],
    [75, 180],
    [152, 132],
    [889, 133],
    [979, 218],
    [1066, 262],
  ])
    fir(c, x, 1950, h, white);
  shape(c, white, "M0 1840 Q300 1910 593 1870 T1080 1842 V1920 H0Z");
  star(c, 664, 1783, 44, white);
  star(c, 582, 1815, 21, white);
}

// The tower, glazed stair core and ribbon windows follow the photograph
// on p. 37 of the MSU Dushanbe branch's 2024 conference proceedings (README).
function campus(c: Pen, family: string) {
  title(c, family, "С Новым годом!", 282, 108, blue);
  title(c, family, "2027", 402, 155, ink);
  star(c, 211, 467, 45, red);
  star(c, 856, 465, 45, red);
  building(c);
  title(c, family, "ФМГУ   /   ДУШАНБЕ", 1195, 35, blue);
  star(c, 540, 1890, 18, red);
}
function typography(c: Pen, family: string) {
  // The second digit is a hanging striped bauble.
  title(c, family, "2", 270, 532, blue, 320, 338);
  title(c, family, "27", 682, 523, blue, 699, 538);
  line(c, red, 5, "M727 0V322");
  c.fillStyle = red;
  c.fillRect(682, 261, 90, 66);
  circle(c, 727, 465, 185, red);
  c.save();
  c.clip();
  for (let i = -3; i <= 3; i++) {
    line(c, white, 18, `M727 269 C${727 + i * 129} 340 ${727 + i * 129} 590 727 662`);
  }
  c.restore();
  star(c, 112, 578, 34, ink);
  star(c, 891, 743, 37, red);
  star(c, 945, 683, 16, red);
  title(c, family, "С НОВЫМ ГОДОМ!", 1103, 96, ink);
  for (let i = 0; i < 13; i++) star(c, 40 + i * 84, 1877, 41, i === 6 ? red : blue);
}

function cabin(c: Pen, x: number, y: number, scale: number) {
  c.save();
  c.translate(x, y);
  c.scale(scale, scale);
  c.fillStyle = blue;
  c.fillRect(115, -136, 19, 63);
  c.fillStyle = white;
  c.fillRect(112, -139, 25, 7);
  plane(c, lightBlue, 0, 0, 0, -69, 65, -125, 122, -69, 122, 0);
  plane(c, blue, 122, -69, 184, -74, 184, 0, 122, 0);
  plane(c, ink, 61, -132, 134, -132, 202, -64, 122, -64);
  plane(c, white, -20, -61, 58, -141, 137, -141, 206, -74, 199, -64, 129, -64, 62, -126, -7, -54);
  for (const wx of [16, 79, 143]) {
    c.fillStyle = white;
    c.fillRect(wx, -51, 24, 28);
    c.fillStyle = blue;
    c.fillRect(wx + 11, -51, 2, 28);
    c.fillRect(wx, -39, 24, 2);
  }
  c.fillStyle = ink;
  c.fillRect(47, -51, 24, 51);
  circle(c, 61, -83, 13, white);
  line(c, white, 4, "M128 -150 C168 -183 86 -195 132 -221");
  c.restore();
}

function winter(c: Pen, family: string) {
  c.fillStyle = ink;
  c.fillRect(0, 0, 1080, 1920);
  dots(c, 0, 279, 70, white);
  circle(c, 536, 344, 129, white);
  circle(c, 594, 304, 117, ink);
  star(c, 573, 319, 40, white);
  star(c, 666, 241, 22, white);
  star(c, 253, 381, 32, white);
  star(c, 840, 330, 30, white);
  title(c, family, "С Новым годом!", 519, 103, white);
  title(c, family, "2027", 660, 210, white);
  dots(c, 1456, 1906, 99, white);
  plane(c, blue, 0, 1656, 202, 1560, 479, 1710, 870, 1520, 1080, 1614, 1080, 1920, 0, 1920);
  plane(c, white, 118, 1600, 202, 1560, 298, 1612, 220, 1590, 208, 1603, 184, 1587);
  plane(c, white, 784, 1562, 870, 1520, 997, 1577, 910, 1558, 872, 1571, 858, 1547);
  grove(c, -5, 1099, 1809, 201, lightBlue);
  shape(c, white, "M0 1750 Q362 1705 595 1792 T1080 1770V1920H0Z");
  cabin(c, 279, 1760, 0.84);
  cabin(c, 570, 1825, 1.29);
  for (const [x, y, h] of [
    [4, 1860, 407],
    [118, 1818, 300],
    [214, 1795, 190],
    [502, 1846, 274],
    [952, 1890, 428],
    [1049, 1884, 322],
    [858, 1846, 213],
  ]) {
    fir(c, x, y - 19, h, white);
    fir(c, x, y, h, ink);
  }
  shape(c, blue, "M0 1827 Q279 1770 578 1853 T1080 1819V1920H0Z");
  shape(c, ink, "M0 1809 Q373 1936 748 1840 Q927 1805 1080 1861V1920H0Z");
  dots(c, 1844, 1920, 33, white);
}

function bauble(c: Pen, x: number, y: number, r: number, base: string, pattern: string) {
  const metal = base === silver;
  const dark = metal ? ink : base;
  const accent = metal ? paper : base === red ? scarlet : lightBlue;
  line(c, dark, 3, `M${x} ${x < 360 ? 188 : 0}V${y - r}`);
  c.save();
  c.translate(x, y);
  c.scale(r / 160, r / 160);
  line(c, dark, 5, "M-12 -181C-37 -223 37 -223 12 -181");
  c.fillStyle = dark;
  c.fillRect(-30, -183, 60, 41);
  c.fillStyle = accent;
  for (let i = -22; i < 24; i += 11) c.fillRect(i, -178, 5, 25);
  const glass = c.createRadialGradient(-64, -75, 4, 0, 0, 166);
  glass.addColorStop(0, white);
  glass.addColorStop(0.18, accent);
  glass.addColorStop(0.78, base);
  glass.addColorStop(1, dark);
  c.beginPath();
  c.arc(0, 0, 160, 0, Math.PI * 2);
  c.fillStyle = glass;
  c.fill();
  c.clip();
  c.strokeStyle = white;
  c.lineWidth = 6;
  c.beginPath();
  c.arc(0, 0, 144, 3.4, 4.43);
  c.stroke();
  if (pattern === "flake") {
    snow(c, 9, 14, 102, white, 0.17);
    for (let i = 0; i < 20; i++)
      circle(c, 127 * Math.cos((i * Math.PI) / 10), 127 * Math.sin((i * Math.PI) / 10), 3, white);
  } else {
    for (let i = -2; i < 3; i++) {
      const h = i * 76;
      line(c, white, 9, `M-180 ${h - 49}Q0 ${h + 52} 180 ${h - 49}`);
      for (let j = -2; j <= 2; j++) star(c, j * 60, h + 38 - j * j * 6, 16, white);
    }
  }
  c.restore();
}

function festive(c: Pen, family: string) {
  bauble(c, 430, 373, 98, silver, "stripe");
  bauble(c, 748, 547, 211, red, "flake");
  bauble(c, 205, 594, 122, blue, "stripe");
  star(c, 472, 634, 53, red);
  star(c, 387, 712, 22, red);
  star(c, 975, 322, 29, red);
  title(c, family, "С Новым годом!", 819, 116, red);
  plane(c, red, 0, 1689, 1080, 1558, 1080, 1920, 0, 1920);
  title(c, family, "2027", 1700, 230, white);
  star(c, 896, 1728, 51, white);
  star(c, 195, 1812, 37, white);
}

function twig(c: Pen, x: number, y: number, angle: number, color: string) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  line(c, color, 5, "M0 0 Q-32 -117 0 -249");
  for (let i = 0; i < 17; i++) {
    const y = -i * 13;
    const x = -15 * Math.sin(i * 0.13);
    const a = 1 - i / 35;
    line(c, color, 4, `M${x} ${y} q-33 -23 ${-60 * a} -73 M${x} ${y} q37 -28 ${61 * a} -70`);
  }
  c.restore();
}

function postcard(c: Pen, family: string) {
  // Airmail edge, perforated winter stamp and a wax seal.
  c.save();
  c.beginPath();
  c.rect(32, 33, 1016, 1854);
  c.clip();
  for (let i = -1920; i < 1080; i += 57) {
    plane(c, i % 2 === 0 ? blue : red, i, 0, i + 29, 0, i + 1949, 1920, i + 1920, 1920);
  }
  c.restore();
  c.fillStyle = white;
  c.fillRect(52, 53, 976, 1814);
  twig(c, 122, 286, 2.55, blue);
  twig(c, 122, 286, 2.09, lightBlue);
  for (const [x, y] of [
    [241, 393],
    [269, 425],
    [227, 438],
    [156, 470],
  ])
    circle(c, x, y, 15, red);
  postmark(c, family);
  title(c, family, "С Новым годом!", 630, 105, blue, 852);
  plane(c, paper, 52, 1450, 540, 1660, 1028, 1450, 1028, 1867, 52, 1867);
  plane(c, white, 52, 1867, 447, 1570, 624, 1569, 1028, 1867);
  line(c, blue, 3, "M52 1867L540 1519L1028 1867");
  plane(c, white, 52, 1425, 540, 1705, 1028, 1425);
  line(c, blue, 4, "M52 1425L540 1705L1028 1425");
  twig(c, 540, 1665, -1.86, blue);
  twig(c, 540, 1665, 1.83, lightBlue);
  circle(c, 540, 1665, 115, red);
  circle(c, 540, 1665, 99, scarlet);
  circle(c, 540, 1665, 91, red);
  heart(c, 540, 1667, 102, white);
}
function collage(c: Pen, family: string) {
  c.fillStyle = paper;
  c.fillRect(0, 0, 1080, 1920);
  plane(c, blue, 0, 502, 1080, 270, 1080, 920, 0, 1154);
  for (let i = 0; i < 14; i++)
    for (let j = 0; j < 11; j++) circle(c, 806 + 21 * i, 716 + j * 20, 8 - i * 0.42, white);
  c.save();
  c.translate(396, 423);
  c.rotate(-0.11);
  c.fillStyle = ink;
  c.fillRect(-309, -111, 617, 127);
  title(c, family, "С НОВЫМ", -88, 106, white, 550, 0);
  c.restore();
  c.save();
  c.translate(357, 530);
  c.rotate(0.038);
  c.fillStyle = white;
  c.fillRect(-253, -89, 506, 129);
  title(c, family, "ГОДОМ!", -68, 106, ink, 448, 0);
  c.restore();
  // Torn-out, mismatched number tiles.
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(156 + 141 * i, 779 + [0, 45, -21, 14][i]);
    c.rotate([-0.12, 0.12, -0.04, 0.09][i]);
    c.fillStyle = [white, red, paper, ink][i];
    c.fillRect(-72, -116, 144, 232);
    title(c, family, "2027"[i], -69, 192, [blue, white, ink, white][i], 119, 0);
    c.restore();
  }
  gift(c);
  star(c, 732, 323, 38, white);
  star(c, 934, 327, 27, white);
  c.fillStyle = white;
  c.fillRect(0, 1060, 1080, 860);
  for (let i = 0; i < 72; i++) {
    const x = 15 * i;
    plane(c, white, x - 1, 1063, x + 2, 1044 + 14 * Math.sin(i * 2), x + 17, 1063);
  }
  plane(c, ink, 0, 1770, 565, 1920, 0, 1920);
  plane(c, blue, 0, 1920, 1080, 1726, 1080, 1920);
  snow(c, 941, 1822, 79, white, 0.27);
  star(c, 240, 1814, 68, red);
}

export const templates = [
  {
    id: "cobalt",
    name: "Фирменный",
    draw: cobalt,
    top: 1112,
    bottom: 1722,
    color: white,
    centered: true,
  },
  {
    id: "campus",
    name: "Университет",
    draw: campus,
    top: 1255,
    bottom: 1865,
    color: ink,
    centered: true,
  },
  {
    id: "winter",
    name: "Зимняя ночь",
    draw: winter,
    top: 835,
    bottom: 1445,
    color: white,
    centered: true,
  },
  {
    id: "festive",
    name: "Праздничный красный",
    draw: festive,
    top: 939,
    bottom: 1549,
    color: ink,
    centered: true,
  },
  {
    id: "postcard",
    name: "Письмо",
    draw: postcard,
    top: 767,
    bottom: 1388,
    color: ink,
    centered: false,
  },
  {
    id: "typography",
    name: "Типографика",
    draw: typography,
    top: 1211,
    bottom: 1821,
    color: ink,
    centered: true,
  },
  {
    id: "collage",
    name: "Студенческий",
    draw: collage,
    top: 1090,
    bottom: 1700,
    color: ink,
    centered: false,
  },
];

function airplane(c: Pen) {
  plane(c, white, 432, 887, 950, 767, 717, 1018, 625, 936);
  plane(c, paper, 432, 887, 950, 767, 587, 930);
  plane(c, silver, 587, 930, 950, 767, 627, 958, 590, 1010);
  plane(c, paper, 590, 1010, 627, 938, 659, 960);
  c.save();
  c.translate(726, 923);
  c.rotate(-0.33);
  heart(c, 0, 0, 49, red);
  c.restore();
}

function building(c: Pen) {
  c.save();
  c.beginPath();
  c.rect(0, 550, 1080, 669);
  c.clip();
  circle(c, 519, 1040, 483, blue);
  dots(c, 587, 996, 103, white);
  star(c, 685, 684, 48, white);
  star(c, 774, 751, 25, white);
  plane(c, lightBlue, 510, 910, 788, 760, 940, 833, 1080, 730, 1080, 1060, 510, 1060);
  plane(c, white, 731, 816, 788, 760, 839, 785, 801, 783, 791, 801, 778, 789);
  grove(c, 0, 1100, 1049, 233, blue);
  // Tower seen from the entrance plaza. Each face uses its own perspective.
  const facade = (x: number, y: number, w: number, slope: number, shade: string) => {
    c.save();
    c.translate(x, y);
    c.transform(1, slope, 0, 1, 0, 0);
    c.fillStyle = shade;
    c.fillRect(0, 0, w, 475);
    for (const top of [120, 258, 385]) {
      c.fillStyle = blue;
      c.fillRect(0, top, w, 48);
      c.fillStyle = shade;
      for (let n = 0; n < w; n += 17) c.fillRect(n, top, 3, 48);
      c.fillRect(0, top + 13, w, 3);
      c.fillStyle = white;
      c.fillRect(-1, top + 47, w + 2, 5);
      c.fillStyle = lightBlue;
      c.fillRect(0, top - 5, w, 5);
    }
    c.fillStyle = white;
    c.fillRect(0, -4, w, 7);
    line(c, lightBlue, 3, `M0 475V0H${w}`);
    c.restore();
  };
  facade(150, 675, 219, -0.18, white);
  facade(369, 635, 175, 0.22, paper);
  // Recessed storeys and projecting vertical fins.
  for (const [x, y] of [
    [224, 641],
    [440, 625],
  ]) {
    c.fillStyle = blue;
    c.fillRect(x - 8, y + 17, 10, 450);
    plane(c, white, x, y, x + 23, y - 6, x + 23, 1125, x, 1125);
    plane(c, paper, x + 23, y - 6, x + 65, y + 3, x + 65, 1125, x + 23, 1125);
    line(c, lightBlue, 3, `M${x} ${y + 128} V${y} l23 -6 65 14 M${x + 23} ${y}v460`);
  }
  // Lower wing, stairwell, portico, entrance.
  c.fillStyle = white;
  c.fillRect(492, 854, 387, 253);
  plane(c, paper, 879, 854, 1080, 824, 1080, 1110, 879, 1107);
  for (const top of [869, 936, 1003]) {
    for (let x = 505; x < 868; x += 46) {
      c.fillStyle = blue;
      c.fillRect(x, top, 40, 37);
      c.fillStyle = white;
      c.fillRect(x, top + 9, 40, 2);
      c.fillRect(x + 19, top, 2, 37);
    }
    for (let x = 886; x < 1080; x += 34) {
      c.fillStyle = lightBlue;
      c.fillRect(x, top - (x - 879) * 0.15, 28, 35);
    }
    line(c, lightBlue, 4, `M492 ${top + 44} H879 l201 -30`);
  }
  c.fillStyle = white;
  c.fillRect(588, 790, 54, 317);
  c.fillRect(642, 825, 80, 32);
  c.fillStyle = lightBlue;
  c.fillRect(594, 802, 42, 266);
  c.fillStyle = paper;
  c.fillRect(614, 802, 3, 266);
  for (let y = 806; y < 1068; y += 32) c.fillRect(594, y, 42, 4);
  c.fillStyle = white;
  c.fillRect(394, 942, 110, 160);
  c.fillStyle = blue;
  c.fillRect(401, 965, 92, 121);
  c.fillStyle = white;
  c.fillRect(445, 966, 4, 114);
  c.fillRect(402, 999, 91, 4);
  c.fillRect(375, 936, 144, 15);
  for (let i = 0; i < 4; i++) {
    c.fillStyle = lightBlue;
    c.fillRect(394 - i * 10, 1070 + i * 11, 111 + i * 20, 6);
  }
  for (const [x, h] of [
    [77, 279],
    [155, 345],
    [236, 218],
    [325, 174],
    [858, 197],
    [942, 296],
    [1043, 381],
  ]) {
    fir(c, x, 1160, h + 14, white);
    fir(c, x, 1163, h, blue);
  }
  dots(c, 675, 1104, 120, white);
  shape(c, white, "M0 1073 Q305 1158 584 1103 T1080 1066V1220H0Z");
  shape(c, blue, "M0 1107 Q362 1175 690 1105 T1080 1109 Q851 1082 619 1144 T0 1107");
  c.restore();
  // Mask subpixel seams at the lower boundary of the clipped snow.
  c.fillStyle = white;
  c.fillRect(-1, 1208, 1082, 15);
}

function gift(c: Pen) {
  c.save();
  c.translate(818, 650);
  c.rotate(0.23);
  c.fillStyle = white;
  c.fillRect(-158, -65, 316, 277);
  c.fillStyle = red;
  c.fillRect(-149, -53, 298, 257);
  c.fillStyle = white;
  c.fillRect(-33, -59, 66, 264);
  c.rotate(-0.09);
  shape(
    c,
    red,
    "M0 -113 C-203 -107 -212 -296 -118 -277 Q-48 -262 0 -113 M0 -113 C43 -293 180 -320 175 -234 Q165 -135 0 -113",
  );
  shape(
    c,
    blue,
    "M-36 -146 Q-171 -179 -134 -230 Q-94 -264 -36 -146 M35 -148 Q80 -275 131 -247 Q177 -184 35 -148",
  );
  c.fillStyle = white;
  c.fillRect(-181, -139, 362, 99);
  c.fillStyle = scarlet;
  c.fillRect(-173, -131, 346, 84);
  c.fillStyle = paper;
  c.fillRect(-32, -131, 64, 84);
  c.restore();
}

function postmark(c: Pen, family: string) {
  c.save();
  c.translate(812, 414);
  c.rotate(0.11);
  c.fillStyle = blue;
  c.fillRect(-116, -138, 232, 276);
  for (let i = -110; i < 115; i += 22) {
    circle(c, i, -138, 7, white);
    circle(c, i, 138, 7, white);
  }
  for (let i = -132; i < 135; i += 22) {
    circle(c, -116, i, 7, white);
    circle(c, 116, i, 7, white);
  }
  c.strokeStyle = white;
  c.lineWidth = 2;
  c.strokeRect(-99, -120, 198, 240);
  fir(c, 0, 69, 139, white);
  fir(c, -52, 70, 83, paper);
  fir(c, 58, 73, 91, paper);
  star(c, 0, -86, 17, white);
  title(c, family, "2027", 81, 39, white, 166, 0);
  c.restore();
  c.save();
  c.translate(552, 431);
  c.rotate(-0.12);
  for (let i = 0; i < 4; i++) line(c, ink, 3, `M0 ${i * 27}q38 -18 76 0t76 0t76 0`);
  c.beginPath();
  c.arc(-86, 43, 98, 0, Math.PI * 2);
  c.lineWidth = 4;
  c.stroke();
  title(c, family, "ДУШАНБЕ", 8, 31, ink, 161, -86);
  title(c, family, "01.01.2027", 53, 28, ink, 161, -86);
  c.restore();
}

// Recompose the motifs for feed cards. Keep lettering, circles and the emblem undistorted.
export function drawFeed(c: Pen, family: string, id: string, h: number) {
  const tall = h === 1350;
  const extra = tall ? 160 : 0;
  const heading = "С Новым годом!";
  function place(x: number, y: number, scale: number, draw: () => void) {
    c.save();
    c.translate(x, y);
    c.scale(scale, scale);
    draw();
    c.restore();
  }
  switch (id) {
    case "cobalt": {
      const y = 420 + extra;
      title(c, family, heading, 155, tall ? 103 : 88, ink);
      title(c, family, "2027", tall ? 258 : 243, tall ? 268 : 176, blue);
      plane(c, lightBlue, 0, y - 66, 1080, y + 150, 1080, h, 0, h);
      plane(c, blue, 0, y + 88, 1080, y - 94, 1080, h, 0, h);
      snow(c, 119, y + 13, 48, white, 0.15);
      star(c, 267, y - 55, 29, red);
      c.save();
      c.setLineDash([9, 11]);
      line(c, white, 4, `M0 ${y + 85} q232 -38 356 4 t254 -22 l123 -48`);
      c.restore();
      place(
        763 - (tall ? 0.72 : 0.58) * 690,
        y + 9 - (tall ? 0.72 : 0.58) * 900,
        tall ? 0.72 : 0.58,
        () => airplane(c),
      );
      star(c, 968, y + 48, 27, white);
      grove(c, -10, 1100, h + 20, tall ? 135 : 89, lightBlue);
      for (const x of [12, 60, 1021, 1068]) fir(c, x, h + 12, x < 40 || x > 1040 ? 148 : 89, white);
      return { top: y + 123, bottom: h - (tall ? 106 : 58) };
    }
    case "campus": {
      const scale = tall ? 0.745 : 0.465;
      title(c, family, heading, 141, tall ? 91 : 72, blue, 880);
      title(c, family, "2027", tall ? 249 : 213, tall ? 132 : 94, ink);
      const top = tall ? 367 : 307;
      place(540 - 540 * scale, top - 550 * scale, scale, () => building(c));
      for (const sign of [-1, 1]) {
        star(c, 540 + sign * 295, top - 70, 29, red);
        const edge = 540 + sign * 540 * scale;
        for (let i = 0; i < 3; i++)
          fir(c, edge + sign * (15 + i * 52), top + 558 * scale, scale * (280 - i * 65), blue);
      }
      star(c, 540, h - 31, 19, red);
      return { top: top + 620 * scale, bottom: h - 47 };
    }
    case "winter": {
      c.fillStyle = ink;
      c.fillRect(0, 0, 1080, h);
      dots(c, 0, 174, 44, white);
      const y = tall ? 171 : 129;
      circle(c, 528, y, tall ? 95 : 75, white);
      circle(c, 565, y - 29, tall ? 86 : 67, ink);
      star(c, 560, y - 3, 26, white);
      star(c, 289, y + 47, 23, white);
      star(c, 777, y + 36, 29, white);
      title(c, family, heading, y + (tall ? 132 : 100), tall ? 98 : 84, white);
      title(c, family, "2027", y + (tall ? 231 : 179), tall ? 166 : 127, white);
      const base = h - (tall ? 265 : 190);
      dots(c, base, h, 53, white);
      plane(
        c,
        blue,
        0,
        h - 90,
        233,
        base + 26,
        513,
        h - 100,
        855,
        base + 36,
        1080,
        h - 120,
        1080,
        h,
        0,
        h,
      );
      grove(c, 0, 1100, h, tall ? 170 : 117, lightBlue);
      shape(c, white, `M0 ${h - 72}q321 -64 562 6t520 -31V${h}H0Z`);
      cabin(c, 284, h - 76, tall ? 0.79 : 0.5);
      cabin(c, 559, h - 36, tall ? 1 : 0.64);
      for (const x of [51, 157, 469, 868, 992]) {
        const size = (x === 51 || x === 992 ? 1 : 0.7) * (tall ? 245 : 182);
        fir(c, x, h - 34, size, white);
        fir(c, x, h - 22, size, ink);
      }
      return { top: tall ? 565 : 427, bottom: base - 8 };
    }
    case "festive": {
      const y = tall ? 456 : 328;
      bauble(c, 382, tall ? 210 : 145, tall ? 89 : 68, silver, "stripe");
      bauble(c, 675, tall ? 248 : 169, tall ? 171 : 119, red, "flake");
      bauble(c, 176, tall ? 329 : 237, tall ? 98 : 62, blue, "stripe");
      star(c, 420, y - 93, 34, red);
      star(c, 875, y - 70, 24, red);
      title(c, family, heading, y, tall ? 108 : 94, red);
      const b = h - (tall ? 205 : 158);
      plane(c, red, 0, b + 63, 1080, b, 1080, h, 0, h);
      title(c, family, "2027", b + 59, tall ? 154 : 104, white);
      star(c, 277, b + 112, 28, white);
      star(c, 808, b + 76, 36, white);
      return { top: y + 109, bottom: b - 5 };
    }
    case "postcard": {
      c.save();
      c.beginPath();
      c.rect(26, 26, 1028, h - 52);
      c.clip();
      for (let i = -1400; i < 1080; i += 54)
        plane(c, (i + 1400) % 108 ? red : blue, i, 0, i + 25, 0, i + h + 25, h, i + h, h);
      c.restore();
      c.fillStyle = white;
      c.fillRect(42, 42, 996, h - 84);
      const s = tall ? 0.85 : 0.66;
      place(535 - 696 * s, tall ? -30 : -55, s, () => postmark(c, family));
      place(26, tall ? 0 : 13, tall ? 0.75 : 0.51, () => {
        twig(c, 150, 271, 2.55, blue);
        twig(c, 150, 271, 2.08, lightBlue);
        circle(c, 268, 366, 19, red);
      });
      const y = tall ? 486 : 354;
      title(c, family, heading, y, tall ? 95 : 86, blue, 850);
      const b = h - (tall ? 224 : 145);
      plane(c, paper, 42, b, 540, h - 75, 1038, b, 1038, h - 42, 42, h - 42);
      line(c, blue, 3, `M42 ${b} L540 ${h - 75} L1038 ${b}`);
      const cy = h - (tall ? 127 : 89);
      circle(c, 540, cy, tall ? 77 : 42, red);
      heart(c, 540, cy, tall ? 82 : 45, white);
      return { top: y + 97, bottom: b - 4 };
    }
    case "typography": {
      const y = tall ? 204 : 165,
        r = tall ? 129 : 106;
      const w = tall ? 224 : 218;
      title(c, family, "2", y, tall ? 366 : 283, blue, w, 192);
      title(c, family, "27", y, tall ? 366 : 283, blue, 389, 783);
      const x = 434;
      line(c, red, 5, `M${x} 0V${y}`);
      c.fillStyle = red;
      c.fillRect(x - 32, y - 21, 64, 45);
      circle(c, x, y + r, r, red);
      c.save();
      c.clip();
      for (let i = -2; i <= 2; i++)
        line(
          c,
          white,
          12,
          `M${x} ${y}c${i * r * 0.61} ${r * 0.46} ${i * r * 0.61} ${r * 1.54} 0 ${r * 2}`,
        );
      c.restore();
      title(c, family, "С НОВЫМ ГОДОМ!", y + r * 2 + 38, 92, ink);
      for (let i = 0; i < 13; i++) star(c, 40 + 84 * i, h - 42, 39, i === 6 ? red : blue);
      return { top: y + r * 2 + 143, bottom: h - 96 };
    }
    default: {
      const b = 529 + extra;
      c.fillStyle = paper;
      c.fillRect(0, 0, 1080, b);
      plane(c, blue, 0, 267, 1080, 154, 1080, b - 38, 0, b);
      place(82, 220, 0.99, () => {
        c.rotate(-0.075);
        c.fillStyle = ink;
        c.fillRect(0, -41, 562, 94);
        title(c, family, "С НОВЫМ", -23, 80, white, 520, 281);
      });
      place(129, 289, 0.99, () => {
        c.rotate(0.04);
        c.fillStyle = white;
        c.fillRect(0, -34, 411, 82);
        title(c, family, "ГОДОМ!", -22, 76, ink, 368, 205);
      });
      title(c, family, "2027", tall ? 397 : 369, tall ? 251 : 144, white, 523, 347);
      const s = tall ? 0.875 : 0.61;
      place(817 - 818 * s, (tall ? 411 : 352) - 650 * s, s, () => gift(c));
      star(c, 599, 287, 23, white);
      for (let i = 0; i < 72; i++)
        plane(c, white, i * 15 - 1, b + 2, i * 15 + 4, b - 17 + 8 * Math.cos(i * 2), i * 15 + 16, b + 2);
      plane(c, ink, 0, h - 60, 541, h, 0, h);
      plane(c, blue, 0, h, 1080, h - 87, 1080, h);
      star(c, 233, h - 42, 31, red);
      return { top: b + 14, bottom: h - 94 };
    }
  }
}
