/* =====================================================================
   CRYSTAL CITY — CINEMATIC HOMEPAGE CONFIG
   ---------------------------------------------------------------------
   This one file controls the scroll-driven opening on the homepage.
   Edit the numbers/text below, save, and reload. Nothing else needs
   to change.

   Units
   • "scroll" values are in SCREEN HEIGHTS of scrolling (1 = one full
     screen, 0.5 = half a screen). Bigger number = that part lasts longer.
   • Frame numbers refer to the source films (25 fps):
       logo film  = frames 0–100 (gold emblem → dark opening)
       city film  = frames 0–105 (skyline → gold-lit avenue), then the two
                    extra scenes continue it as frames 106–345 and 346–585
   • Billboard corners ("quads") are pixel positions measured on the
     1920×1080 city film, tracked frame by frame. You normally only need
     to touch title / desc / frames / scroll.
   ===================================================================== */
window.CINE_CONFIG = {

  /* PACE: one knob for the whole length. 1 = as set below. 0.8 = about 20% shorter
     scroll (faster flight), 1.25 = 25% longer. Applies to the billboard
     sections only (not the opening or the exit).                           */
  pace: 1,

  /* ---------- 1) OPENING: the gold emblem film -------------------------
     scroll       how long the emblem flight lasts (screen heights).
     copyOutBy    the headline + buttons are fully faded out by this
                  fraction of the opening (0–1).                        */
  opening: {
    scroll: 1.25,
    copyOutBy: 0.42
  },

  /* ---------- 2) HANDOFF: the city appears inside the emblem ----------
     revealFrom   logo frame where the skyline starts showing through
                  the dark opening (desktop / phone).
     holdFrame    last logo frame used; the emblem stops here and the
                  camera pushes through the opening.
     scroll       how long the push-through lasts (screen heights).
     origin       centre of the dark opening on that frame (source px);
                  the gold edges scale away from this point.             */
  handoff: {
    desktop: { revealFrom: 92, holdFrame: 100, origin: [1110, 561] },
    phone:   { revealFrom: 87, holdFrame: 94,  origin: [1225, 585] },
    scroll: 0.6,
    pushScale: 3.4
  },

  /* ---------- 3) BILLBOARDS: the five services, in site order ----------
     title / desc   the text on the sign and in the caption.
     frames.in      city frame where the sign starts lighting up
     frames.read    [start, end] frames where it is fully readable
     frames.out     frame where it has fully faded as it passes
     scroll.approach  screen heights to travel up to the sign
     scroll.read      screen heights spent on the readable stretch
                      (kept longer than the approach on purpose)
     surface        "panel"    = composited matte-black sign, gold edge
                    "existing" = the gold-trimmed panel already in the
                                 film (we only add the type)
     descOnSign     true  = the description is printed on the sign
                    false = the face is too small/oblique, so the
                            description shows in the caption instead   */
  services: [
    {
      id: "captureedit", n: "01", title: "Capture + Edit",
      desc: "We film it and we finish it.",
      surface: "panel", descOnSign: false,
      frames: { in: 4, read: [12, 22], out: 27 },
      scroll: { approach: 0.35, read: 0.75 },
      quads: {
        2: [[490,674],[577,659],[584,736],[497,755]],
        4: [[468,664],[567,654],[572,731],[474,746]],
        6: [[446,654],[555,648],[561,727],[451,737]],
        8: [[422,642],[544,642],[548,722],[427,727]],
        10: [[405,634],[534,637],[537,717],[409,719]],
        12: [[390,627],[524,631],[526,713],[393,713]],
        14: [[374,620],[511,623],[513,708],[377,708]],
        16: [[360,615],[500,616],[501,703],[362,702]],
        18: [[351,611],[492,611],[489,698],[348,698]],
        20: [[344,609],[487,609],[480,694],[335,693]],
        22: [[332,604],[482,607],[472,691],[320,688]],
        24: [[319,599],[476,604],[464,688],[305,683]],
        26: [[305,592],[471,600],[456,684],[289,678]],
        28: [[287,584],[464,597],[446,680],[267,671]],
        30: [[268,575],[457,593],[435,675],[244,663]]
      }
    },
    {
      id: "reels", n: "02", title: "Reels",
      desc: "Short-form edits built to stop the scroll.",
      surface: "panel", descOnSign: false,
      frames: { in: 22, read: [28, 37], out: 44 },
      scroll: { approach: 0.4, read: 0.75 },
      quads: {
        20: [[1491,817],[1664,822],[1663,898],[1490,891]],
        22: [[1497,814],[1676,818],[1675,895],[1496,889]],
        24: [[1502,811],[1687,815],[1686,892],[1502,888]],
        26: [[1508,808],[1699,811],[1698,889],[1508,886]],
        28: [[1516,804],[1714,806],[1714,886],[1515,884]],
        30: [[1524,800],[1730,801],[1730,882],[1524,881]],
        32: [[1532,796],[1747,795],[1747,878],[1532,879]],
        34: [[1541,791],[1766,789],[1766,874],[1541,876]],
        36: [[1551,786],[1785,783],[1785,869],[1551,872]],
        38: [[1561,781],[1805,776],[1805,864],[1561,869]],
        40: [[1571,776],[1827,769],[1827,858],[1571,866]],
        42: [[1582,771],[1851,761],[1850,851],[1582,861]],
        44: [[1594,765],[1876,752],[1875,843],[1594,857]],
        46: [[1606,759],[1902,742],[1899,833],[1608,851]]
      }
    },
    {
      id: "marketing", n: "03", title: "Marketing",
      desc: "Social management, targeted ads and monthly reporting.",
      surface: "existing", descOnSign: true,
      frames: { in: 73, read: [78, 89], out: 94 },
      scroll: { approach: 0.6, read: 0.8 },
      quads: {
        70: [[1292,901],[1636,899],[1632,996],[1287,995]],
        72: [[1295,897],[1651,897],[1648,997],[1293,995]],
        74: [[1299,894],[1665,895],[1664,997],[1299,996]],
        76: [[1303,891],[1681,892],[1683,997],[1305,996]],
        78: [[1309,888],[1700,890],[1707,998],[1314,997]],
        80: [[1314,884],[1718,888],[1733,999],[1323,998]],
        82: [[1321,881],[1739,887],[1762,1000],[1333,999]],
        84: [[1328,877],[1763,885],[1793,1001],[1344,1000]],
        86: [[1338,874],[1791,885],[1827,1003],[1356,1002]],
        88: [[1348,871],[1815,890],[1856,1007],[1370,1004]],
        90: [[1360,868],[1844,895],[1890,1011],[1386,1006]],
        92: [[1372,865],[1868,898],[1928,1015],[1404,1009]],
        94: [[1385,861],[1932,896],[2013,1023],[1425,1012]],
        95: [[1392,859],[1971,897],[2062,1027],[1436,1013]]
      }
    }
  ],

  /* ---------- 3b) the last two signs ride on extra scene 1 (city frames 106–300) */
  stops: [
    {
      id: "results", n: "04", title: "Client Results",
      desc: "Real growth on real accounts.",
      surface: "existing", descOnSign: true,
      frames: { in: 155, read: [163, 185], out: 197 },
      scroll: { approach: 0.7, read: 0.75 },
      quads: {
        155: [[805,689],[1175,689],[1175,812],[805,812]],
        157: [[800,686],[1181,686],[1181,813],[800,813]],
        159: [[792,682],[1185,682],[1185,813],[792,813]],
        161: [[781,679],[1187,679],[1187,814],[781,814]],
        163: [[770,675],[1187,675],[1187,815],[770,815]],
        165: [[758,671],[1188,671],[1188,815],[758,815]],
        167: [[745,667],[1189,667],[1189,816],[745,816]],
        169: [[730,662],[1190,662],[1190,817],[730,817]],
        171: [[715,657],[1192,657],[1192,818],[715,818]],
        173: [[698,651],[1193,651],[1193,818],[698,818]],
        175: [[681,646],[1195,646],[1195,820],[681,820]],
        177: [[661,640],[1196,640],[1196,821],[661,821]],
        179: [[640,634],[1198,633],[1198,822],[640,822]],
        181: [[616,626],[1200,626],[1200,823],[616,823]],
        183: [[593,618],[1203,619],[1203,825],[592,824]],
        185: [[556,609],[1197,610],[1196,826],[556,825]],
        187: [[501,599],[1176,598],[1176,825],[502,826]],
        189: [[434,593],[1140,589],[1141,821],[435,826]],
        191: [[366,587],[1095,585],[1096,823],[367,825]],
        193: [[283,575],[1025,576],[1024,829],[282,827]],
        195: [[197,560],[939,561],[938,832],[197,830]],
        197: [[107,541],[834,540],[834,833],[107,834]]
      }
    },
    {
      id: "quote", n: "05", title: "Get a Quote",
      desc: "Start your project.",
      surface: "existing", descOnSign: true,
      frames: { in: 234, read: [255, 287], out: 298 },
      scroll: { approach: 0.6, read: 0.75 },
      quads: {
        234: [[838,578],[1089,578],[1089,654],[838,655]],
        236: [[857,573],[1114,572],[1114,652],[857,653]],
        238: [[876,566],[1140,566],[1140,650],[876,651]],
        240: [[896,558],[1168,559],[1168,647],[896,647]],
        242: [[914,553],[1192,553],[1192,646],[914,646]],
        244: [[932,548],[1218,548],[1218,644],[932,644]],
        246: [[947,543],[1241,543],[1241,643],[947,643]],
        248: [[962,538],[1265,538],[1265,640],[962,640]],
        250: [[974,532],[1288,532],[1288,637],[974,637]],
        252: [[986,525],[1310,525],[1310,633],[986,633]],
        254: [[995,520],[1329,520],[1329,630],[995,630]],
        256: [[1001,513],[1347,513],[1347,626],[1001,626]],
        258: [[1005,507],[1364,507],[1364,623],[1005,623]],
        260: [[1006,498],[1381,498],[1381,619],[1006,619]],
        262: [[1004,491],[1390,491],[1390,615],[1004,615]],
        264: [[999,481],[1398,481],[1398,609],[999,609]],
        266: [[994,473],[1405,473],[1405,605],[994,605]],
        268: [[989,462],[1414,462],[1414,599],[989,599]],
        270: [[984,451],[1423,451],[1424,594],[984,594]],
        272: [[978,439],[1434,439],[1434,587],[978,587]],
        274: [[972,427],[1445,427],[1445,580],[972,580]],
        276: [[964,413],[1458,412],[1458,572],[965,573]],
        278: [[957,400],[1471,398],[1471,563],[958,565]],
        280: [[949,383],[1486,381],[1487,553],[949,556]],
        282: [[940,366],[1502,363],[1503,543],[941,546]],
        284: [[930,346],[1521,342],[1522,531],[931,535]],
        286: [[919,326],[1540,321],[1541,519],[921,523]],
        288: [[906,300],[1563,295],[1565,503],[908,508]],
        290: [[892,275],[1587,269],[1589,488],[894,493]],
        292: [[876,242],[1617,236],[1619,469],[878,476]],
        294: [[858,209],[1647,202],[1650,450],[861,457]],
        296: [[836,168],[1685,159],[1688,425],[839,434]],
        298: [[810,118],[1729,108],[1732,397],[813,407]]
      }
    }
  ],

  /* ---------- 3c) INTERACTIVE SIGNS: video on the billboards + click-through
     Keyed by sign id (capture, edit, captureedit, manage, market, work,
     results, quote). Every field is optional.
       aspect   shape (width / height) of the big sign when you reach it; default 16/9
                (phoneAspect for phones, default 1 = square)
       video    { src, loop, poster, start }  loop = short muted file for the
                sign itself (src plays with sound in the pop-up)  a muted loop plays ON the sign while
                it is on screen; the same file plays with sound in the pop-up.
                (MP4 inside this repo, ~2–8 MB each, 5–8 s loops are ideal.)
       images   [paths]  a slow slideshow on the sign instead of a video
       kicker   small label in the pop-up
       body     one or two sentences in the pop-up
       bullets  short list in the pop-up
       cta      [{ label, href }]  buttons in the pop-up; href is a page
                section (#work, #services, #quote…) or any link.
     Clicking or tapping a sign opens its pop-up.                          */
  signs: {
    captureedit: {
      phoneAspect: 16 / 9,
      video: { loopM: "assets/video/captureedit-loop-m.mp4", src: "assets/video/phreeart.mp4", loop: "assets/video/captureedit-loop.mp4", poster: "assets/video/captureedit-loop-poster.jpg", start: 0 },
      kicker: "Video production",
      body: "One team from the shoot through the final cut. We come to you, film it cinematically, then cut, color and caption it ready to post.",
      bullets: ["Commercials, real estate, events and community media", "DFW, Miami, Chicago, New York, Los Angeles and worldwide", "Drone footage available"],
      cta: [{ label: "See packages", href: "#services" }, { label: "Get a quote", href: "#quote" }]
    },
    reels: {
      aspect: 9 / 16, phoneAspect: 4 / 5,
      video: { loopM: "assets/video/reels-loop-m.mp4", src: "assets/video/vk-reel.mp4", loop: "assets/video/reels-loop.mp4", poster: "assets/video/reels-loop-poster.jpg", start: 0 },
      kicker: "Short-form",
      body: "Vertical reels for Instagram, TikTok and YouTube Shorts, cut to hold attention from the first second.",
      bullets: ["Hooks, pacing, captions and sound", "Cutdowns from your long-form footage", "Monthly reel packages"],
      cta: [{ label: "Watch the work", href: "#work" }, { label: "Get a quote", href: "#quote" }]
    },
    marketing: {
      phoneAspect: 16 / 9,
      video: { loopM: "assets/video/marketing-chart-m.mp4", src: "assets/video/marketing-chart.mp4", poster: "assets/video/marketing-chart-poster.jpg", start: 0 },
      kicker: "Social media + ads",
      body: "We plan the content, keep your pages posting and run targeted ads around your best videos.",
      bullets: ["Strategy call and content calendar every month", "Captions written and posts scheduled", "Targeted social ads with a monthly report"],
      cta: [{ label: "See packages", href: "#services" }, { label: "Get a quote", href: "#quote" }]
    },
    results: {
      phoneAspect: 16 / 9,
      video: { loopM: "assets/video/results-m.mp4?v=3", src: "assets/video/results.mp4?v=3", poster: "assets/video/results-poster.jpg?v=3", start: 0 },
      kicker: "Client results",
      body: "Accounts we have grown and managed, from faceless pages to faith communities and service businesses.",
      bullets: ["@thelovechange: 1.1M followers", "@imamofthepeople: 103K followers", "@timeismoneytv: 32.6K followers, 206.6K likes"],
      cta: [{ label: "See all results", href: "#results" }]
    },
    quote: {
      images: ["assets/cine/quote-sign.jpg"],
      kicker: "Start your project",
      body: "Tell us what you need and get a price range in about a minute.",
      cta: [{ label: "Get a quote", href: "#quote" }, { label: "Book a 30-min call", href: "https://calendly.com/crystalcityprod/30min" }]
    }
  },


  /* ---------- 4) RELEASE: the city gives way to Selected Work ---------
     scroll       screen heights from the last billboard to the end of
                  the avenue (frame 105). After this the scene unpins
                  and the portfolio scrolls up over it.
     fadeFrom     city frame where the picture begins dimming into the
                  page background so the hand-off to the portfolio
                  is seamless.                                          */
  release: {
    scroll: 0.9,
    fadeFrom: 290
  },

  /* ---------- Media (frame sequences made from the master films) ------ */
  media: {
    base: "assets/cine/",
    logoLast: 100,
    cityLast: 301,          // city film ends just after the last sign (rest trimmed)
    keyedFrom: 86,          // logo frames 86–100 also exist as alpha-keyed "k###.webp"
    /* which city frames exist on disk. base = frame offset, n = source
       frames in that piece, d / m = step on desktop / phone.            */
    parts: [
      { base: 0,   n: 105, d: 1, m: 2 },   // original city film
      { base: 105, n: 196, d: 1, m: 2 }    // extra scene 1, trimmed to frames 106–301
    ]
  }
};
