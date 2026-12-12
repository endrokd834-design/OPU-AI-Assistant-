import {
  ANCHOR,
  H,
  aoFilter,
  f,
  glowFilter,
  registerLayer,
  rimFilter,
  sparkleStar,
  specFilter,
} from './shared';

/**
 * Face (softer, rounder Pixar/Disney-style friendly heroine, big emerald eyes with
 * upper-lid shadow + 2 catchlights + fine lower lashes, closed-lip warm smile + hidden
 * open-mouth lip-sync layers, NO glasses), Slim Mandarin Collar, Voluminous Wavy
 * Golden-Blonde Hair with Glowing Magenta-Pink Tips (hair_back, hair_side_L/R_1..3,
 * hair_front_bangs_1..3, hair_tip_glow), and Sleek Smaller Headset + Cyan Ear Crystal.
 */
export function buildHeadAndFaceLayers(): void {
  const crownY = ANCHOR.CROWN_Y;         // -3300
  const chinY = ANCHOR.CHIN_Y;           // -2860
  const neckTopY = chinY - 0.06 * H;     // -2886.4
  const collarTopY = ANCHOR.NECK_BASE_Y; // -2736.8
  const neckBaseY = collarTopY + 0.06 * H;
  const headPivotY = chinY - 0.01 * H;   // -2864.4
  const eyeY = crownY + 0.56 * H;        // -3053.6

  // -------------------------------------------------------------------------
  // 1. VOLUMINOUS WAVY GOLDEN BLONDE HAIR BACK (8+ layered curls + pink tips)
  // -------------------------------------------------------------------------
  registerLayer({
    name: 'hair_back',
    x: 0,
    y: crownY + 0.35 * H,
    zIndex: 20,
    parent: 'head_base',
    region: 'hair',
    comment: 'Joint pivot: voluminous wavy golden-blonde back hair behind shoulders',
    bounds: { minX: -480, minY: crownY - 75, maxX: 480, maxY: ANCHOR.HIP_Y + 95 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_base" x1="0" y1="${f(crownY - 10)}" x2="0" y2="${f(ANCHOR.HIP_Y + 55)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFE3A0"/>
        <stop offset="32%" stop-color="#F3C77A"/>
        <stop offset="62%" stop-color="#E3A55A"/>
        <stop offset="84%" stop-color="#FF6AD5"/>
        <stop offset="100%" stop-color="#FF3EC0"/>
      </linearGradient>
      <linearGradient id="${uid}_sh" x1="0" y1="${f(crownY)}" x2="0" y2="${f(ANCHOR.HIP_Y + 55)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#C98F4A"/>
        <stop offset="55%" stop-color="#A6673A"/>
        <stop offset="85%" stop-color="#B83B92"/>
        <stop offset="100%" stop-color="#8B1D74"/>
      </linearGradient>
      ${specFilter(`${uid}_sp`, 2.5)}
    </defs>
    <!-- Deep under-curls shadow silhouette -->
    <path d="M -188 ${f(crownY + 35)} C -335 ${f(crownY + 115)} -392 ${f(crownY + 335)} -352 ${f(ANCHOR.CHEST_CORE_Y - 40)} C -428 ${f(ANCHOR.BUST_Y + 160)} -388 ${f(ANCHOR.WAIST_Y - 120)} -422 ${f(ANCHOR.WAIST_Y + 65)} C -365 ${f(ANCHOR.HIP_Y + 10)} -325 ${f(ANCHOR.HIP_Y + 75)} -285 ${f(ANCHOR.HIP_Y + 10)} C -250 ${f(ANCHOR.HIP_Y + 65)} -215 ${f(ANCHOR.WAIST_Y + 45)} -185 ${f(ANCHOR.WAIST_Y - 55)} C -155 ${f(ANCHOR.WAIST_Y + 65)} -110 ${f(ANCHOR.HIP_Y + 35)} -58 ${f(ANCHOR.HIP_Y + 62)} C -22 ${f(ANCHOR.HIP_Y - 15)} -8 ${f(ANCHOR.WAIST_Y + 45)} 0 ${f(ANCHOR.WAIST_Y - 25)} C 8 ${f(ANCHOR.WAIST_Y + 45)} 22 ${f(ANCHOR.HIP_Y - 15)} 58 ${f(ANCHOR.HIP_Y + 62)} C 110 ${f(ANCHOR.HIP_Y + 35)} 155 ${f(ANCHOR.WAIST_Y + 65)} 185 ${f(ANCHOR.WAIST_Y - 55)} C 215 ${f(ANCHOR.WAIST_Y + 45)} 250 ${f(ANCHOR.HIP_Y + 65)} 285 ${f(ANCHOR.HIP_Y + 10)} C 325 ${f(ANCHOR.HIP_Y + 75)} 365 ${f(ANCHOR.HIP_Y + 10)} 422 ${f(ANCHOR.WAIST_Y + 65)} C 388 ${f(ANCHOR.WAIST_Y - 120)} 428 ${f(ANCHOR.BUST_Y + 160)} 352 ${f(ANCHOR.CHEST_CORE_Y - 40)} C 392 ${f(crownY + 335)} 335 ${f(crownY + 115)} 188 ${f(crownY + 35)} Z" fill="url(#${uid}_sh)" stroke="#9A6329" stroke-width="1.6"/>
    <!-- Voluminous overlapping S-wave golden locks transitioning to glowing pink tips -->
    <path d="M -180 ${f(crownY + 18)} C -315 ${f(crownY + 105)} -368 ${f(crownY + 310)} -325 ${f(ANCHOR.CHEST_CORE_Y - 20)} C -395 ${f(ANCHOR.BUST_Y + 140)} -345 ${f(ANCHOR.WAIST_Y - 135)} -388 ${f(ANCHOR.WAIST_Y + 45)} C -332 ${f(ANCHOR.HIP_Y - 18)} -288 ${f(ANCHOR.HIP_Y + 45)} -252 ${f(ANCHOR.WAIST_Y + 85)} C -232 ${f(ANCHOR.WAIST_Y + 165)} -198 ${f(ANCHOR.WAIST_Y + 25)} -178 ${f(ANCHOR.WAIST_Y - 75)} C -152 ${f(ANCHOR.WAIST_Y + 42)} -112 ${f(ANCHOR.HIP_Y - 10)} -68 ${f(ANCHOR.HIP_Y + 28)} C -44 ${f(ANCHOR.WAIST_Y + 135)} -28 ${f(ANCHOR.WAIST_Y + 10)} 0 ${f(ANCHOR.WAIST_Y - 45)} C 28 ${f(ANCHOR.WAIST_Y + 10)} 44 ${f(ANCHOR.WAIST_Y + 135)} 68 ${f(ANCHOR.HIP_Y + 28)} C 112 ${f(ANCHOR.HIP_Y - 10)} 152 ${f(ANCHOR.WAIST_Y + 42)} 178 ${f(ANCHOR.WAIST_Y - 75)} C 198 ${f(ANCHOR.WAIST_Y + 25)} 232 ${f(ANCHOR.WAIST_Y + 165)} 252 ${f(ANCHOR.WAIST_Y + 85)} C 288 ${f(ANCHOR.HIP_Y + 45)} 332 ${f(ANCHOR.HIP_Y - 18)} 388 ${f(ANCHOR.WAIST_Y + 45)} C 345 ${f(ANCHOR.WAIST_Y - 135)} 395 ${f(ANCHOR.BUST_Y + 140)} 325 ${f(ANCHOR.CHEST_CORE_Y - 20)} C 368 ${f(crownY + 310)} 315 ${f(crownY + 105)} 180 ${f(crownY + 18)} C 102 ${f(crownY - 26)} -102 ${f(crownY - 26)} -180 ${f(crownY + 18)} Z" fill="url(#${uid}_base)" stroke="#9A6329" stroke-width="1.6"/>
    <!-- S-curve lock ribs & silky glossy golden highlight waves -->
    <path d="M -275 ${f(crownY + 165)} C -348 ${f(ANCHOR.SHOULDER_Y - 25)} -268 ${f(ANCHOR.CHEST_CORE_Y + 45)} -342 ${f(ANCHOR.WAIST_Y - 120)} C -382 ${f(ANCHOR.WAIST_Y - 15)} -310 ${f(ANCHOR.WAIST_Y + 95)} -325 ${f(ANCHOR.HIP_Y + 15)}" stroke="#FFE3A0" stroke-width="10" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_sp)"/>
    <path d="M 275 ${f(crownY + 165)} C 348 ${f(ANCHOR.SHOULDER_Y - 25)} 268 ${f(ANCHOR.CHEST_CORE_Y + 45)} 342 ${f(ANCHOR.WAIST_Y - 120)} C 382 ${f(ANCHOR.WAIST_Y - 15)} 310 ${f(ANCHOR.WAIST_Y + 95)} 325 ${f(ANCHOR.HIP_Y + 15)}" stroke="#FFE3A0" stroke-width="10" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_sp)"/>
    <path d="M -225 ${f(ANCHOR.SHOULDER_Y + 60)} C -265 ${f(ANCHOR.BUST_Y + 95)} -205 ${f(ANCHOR.WAIST_Y - 95)} -242 ${f(ANCHOR.WAIST_Y + 65)} M 225 ${f(ANCHOR.SHOULDER_Y + 60)} C 265 ${f(ANCHOR.BUST_Y + 95)} 205 ${f(ANCHOR.WAIST_Y - 95)} 242 ${f(ANCHOR.WAIST_Y + 65)}" stroke="#C98F4A" stroke-width="4" stroke-linecap="round" opacity="0.62"/>`,
  });

  registerLayer({
    name: 'hair_back_glow',
    x: 0,
    y: crownY + 0.35 * H,
    zIndex: 152,
    parent: 'hair_back',
    region: 'glow',
    glow: true,
    bounds: { minX: -490, minY: crownY - 80, maxX: 490, maxY: ANCHOR.HIP_Y + 115 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 14)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -385 ${f(ANCHOR.WAIST_Y + 35)} C -332 ${f(ANCHOR.HIP_Y - 18)} -288 ${f(ANCHOR.HIP_Y + 45)} -252 ${f(ANCHOR.WAIST_Y + 85)} M 385 ${f(ANCHOR.WAIST_Y + 35)} C 332 ${f(ANCHOR.HIP_Y - 18)} 288 ${f(ANCHOR.HIP_Y + 45)} 252 ${f(ANCHOR.WAIST_Y + 85)}" stroke="#FF6AD5" stroke-width="10" stroke-linecap="round" opacity="0.72"/>
      <path d="M -140 ${f(ANCHOR.WAIST_Y + 40)} C -115 ${f(ANCHOR.HIP_Y + 10)} -88 ${f(ANCHOR.HIP_Y + 35)} -68 ${f(ANCHOR.HIP_Y + 28)} M 140 ${f(ANCHOR.WAIST_Y + 40)} C 115 ${f(ANCHOR.HIP_Y + 10)} 88 ${f(ANCHOR.HIP_Y + 35)} 68 ${f(ANCHOR.HIP_Y + 28)}" stroke="#FF6AD5" stroke-width="8" stroke-linecap="round" opacity="0.68"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 2. NECK (0.28H) & SLIM MANDARIN STAND-UP COLLAR (cyan neon + lavender lining)
  // -------------------------------------------------------------------------
  const neckTopHalf = 0.175 * H;
  const neckBaseHalf = 0.24 * H;
  const collarH = 0.12 * H;
  const collarTop = collarTopY;
  const collarBot = collarTop + collarH;

  registerLayer({
    name: 'neck',
    x: 0,
    y: neckBaseY,
    zIndex: 104,
    parent: 'torso',
    region: 'head',
    comment: 'Joint pivot: neck base joint overlapping torso top by 0.06H and head bottom by 0.06H',
    bounds: { minX: -255, minY: neckTopY - 25, maxX: 255, maxY: ANCHOR.SHOULDER_Y + 35 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_sk" x1="0" y1="${f(neckTopY)}" x2="0" y2="${f(ANCHOR.SHOULDER_Y)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#E8A286"/>
        <stop offset="38%" stop-color="#FFDCC2"/>
        <stop offset="100%" stop-color="#F5B896"/>
      </linearGradient>
      <radialGradient id="${uid}_jsh" cx="0" cy="${f(chinY + 8)}" r="88" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#BD7358" stop-opacity="0.72"/>
        <stop offset="68%" stop-color="#E59B82" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#FFDCC2" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <path d="M ${f(-neckTopHalf)} ${f(neckTopY)} C ${f(-neckTopHalf + 4)} ${f(chinY + 25)} ${f(-neckBaseHalf * 0.88)} ${f(collarTop - 30)} ${f(-neckBaseHalf)} ${f(collarTop)} L ${f(-0.52 * H)} ${f(ANCHOR.SHOULDER_Y + 6)} L ${f(0.52 * H)} ${f(ANCHOR.SHOULDER_Y + 6)} L ${f(neckBaseHalf)} ${f(collarTop)} C ${f(neckBaseHalf * 0.88)} ${f(collarTop - 30)} ${f(neckTopHalf - 4)} ${f(chinY + 25)} ${f(neckTopHalf)} ${f(neckTopY)} Z" fill="url(#${uid}_sk)" stroke="#C97E63" stroke-width="1.5" stroke-linejoin="round"/>
    <ellipse cx="0" cy="${f(chinY + 10)}" rx="74" ry="38" fill="url(#${uid}_jsh)"/>`,
  });

  // Slim, elegant Mandarin stand-up collar with inner lavender lining & cyan neon top edge
  const collarRingTop = collarTop - 0.04 * H;
  registerLayer({
    name: 'collar',
    x: 0,
    y: collarTop,
    zIndex: 106,
    parent: 'torso',
    region: 'torso',
    comment: 'Joint pivot: slim mandarin stand-up collar with lavender lining & cyan neon edge',
    bounds: { minX: -145, minY: collarRingTop - 22, maxX: 145, maxY: collarBot + 36 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_cl" x1="-110" y1="${f(collarTop)}" x2="110" y2="${f(collarBot)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0E1F7A"/>
        <stop offset="50%" stop-color="#2D6BFF"/>
        <stop offset="100%" stop-color="#0E1F7A"/>
      </linearGradient>
      ${specFilter(`${uid}_sp`, 1.6)}
    </defs>
    <!-- Inner lavender lining visible at stand-up mandarin rim -->
    <path d="M ${f(-neckBaseHalf + 2)} ${f(collarRingTop - 6)} Q 0 ${f(collarRingTop + 18)} ${f(neckBaseHalf - 2)} ${f(collarRingTop - 6)} L ${f(neckBaseHalf)} ${f(collarRingTop + 14)} Q 0 ${f(collarRingTop + 36)} ${f(-neckBaseHalf)} ${f(collarRingTop + 14)} Z" fill="#D8CCFF" stroke="#00F0FF" stroke-width="1.4"/>
    <!-- Slim contoured mandarin collar exterior with neat front notch -->
    <path d="M ${f(-neckBaseHalf - 4)} ${f(collarRingTop)} C -64 ${f(collarRingTop + 26)} -20 ${f(collarRingTop + 30)} -6 ${f(collarRingTop + 34)} L 0 ${f(collarBot + 16)} L 6 ${f(collarRingTop + 34)} C 20 ${f(collarRingTop + 30)} 64 ${f(collarRingTop + 26)} ${f(neckBaseHalf + 4)} ${f(collarRingTop)} L ${f(neckBaseHalf + 14)} ${f(collarBot)} C 56 ${f(collarBot + 24)} 20 ${f(collarBot + 26)} 0 ${f(collarBot + 28)} C -20 ${f(collarBot + 26)} -56 ${f(collarBot + 24)} ${f(-neckBaseHalf - 14)} ${f(collarBot)} Z" fill="url(#${uid}_cl)" stroke="#00F0FF" stroke-width="2" stroke-linejoin="round"/>
    <path d="M -52 ${f(collarRingTop + 16)} L -12 ${f(collarBot + 4)}" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" opacity="0.5" filter="url(#${uid}_sp)"/>`,
  });

  registerLayer({
    name: 'collar_glow',
    x: 0,
    y: collarTop,
    zIndex: 154,
    parent: 'collar',
    region: 'glow',
    glow: true,
    bounds: { minX: -155, minY: collarRingTop - 28, maxX: 155, maxY: collarBot + 42 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 8)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M ${f(-neckBaseHalf - 4)} ${f(collarRingTop)} C -64 ${f(collarRingTop + 26)} -20 ${f(collarRingTop + 30)} -6 ${f(collarRingTop + 34)} L 0 ${f(collarBot + 16)} L 6 ${f(collarRingTop + 34)} C 20 ${f(collarRingTop + 30)} 64 ${f(collarRingTop + 26)} ${f(neckBaseHalf + 4)} ${f(collarRingTop)}" stroke="#00F0FF" stroke-width="4.8" stroke-linecap="round" opacity="0.88"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 3. EARS, SOFTER ROUNDER PIXAR-STYLE HEAD BASE, JAW (NO GLASSES)
  // -------------------------------------------------------------------------
  for (const side of [1, -1] as const) {
    const suffix = side === 1 ? 'L' : 'R';
    registerLayer({
      name: `ear_${suffix}`,
      x: 152 * side,
      y: eyeY + 12,
      zIndex: 108,
      parent: 'head_base',
      region: 'head',
      bounds: side === 1
        ? { minX: 128, minY: eyeY - 45, maxX: 194, maxY: eyeY + 68 }
        : { minX: -194, minY: eyeY - 45, maxX: -128, maxY: eyeY + 68 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_sk" x1="${f(142 * side)}" y1="${f(eyeY - 25)}" x2="${f(178 * side)}" y2="${f(eyeY + 45)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFDCC2"/>
          <stop offset="100%" stop-color="#F5B896"/>
        </linearGradient>
      </defs>
      <path d="M ${f(144 * side)} ${f(eyeY - 22)} C ${f(176 * side)} ${f(eyeY - 30)} ${f(184 * side)} ${f(eyeY + 8)} ${f(174 * side)} ${f(eyeY + 40)} C ${f(166 * side)} ${f(eyeY + 60)} ${f(150 * side)} ${f(eyeY + 60)} ${f(142 * side)} ${f(eyeY + 44)} Z" fill="url(#${uid}_sk)" stroke="#C97E63" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="M ${f(154 * side)} ${f(eyeY - 6)} C ${f(168 * side)} ${f(eyeY - 2)} ${f(166 * side)} ${f(eyeY + 22)} ${f(156 * side)} ${f(eyeY + 30)}" stroke="#C97E63" stroke-width="1.5" stroke-linecap="round"/>`,
    });
  }

  registerLayer({
    name: 'head_base',
    x: 0,
    y: headPivotY,
    zIndex: 110,
    parent: 'neck',
    region: 'head',
    comment: 'Joint pivot: base of skull where softer rounded head meets neck',
    bounds: { minX: -182, minY: crownY - 25, maxX: 182, maxY: chinY - 20 },
    render: (uid) => `
    <defs>
      <radialGradient id="${uid}_face" cx="-16" cy="${f(eyeY - 14)}" r="215" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFF3E8"/>
        <stop offset="56%" stop-color="#FFDCC2"/>
        <stop offset="100%" stop-color="#F5B896"/>
      </radialGradient>
      ${specFilter(`${uid}_sp`, 3)}
    </defs>
    <!-- Softer, slightly fuller cheeks & rounded Disney/Pixar facial contour -->
    <path d="M -158 ${f(eyeY - 36)} C -160 ${f(crownY + 64)} -90 ${f(crownY)} 0 ${f(crownY)} C 90 ${f(crownY)} 160 ${f(crownY + 64)} 158 ${f(eyeY - 36)} C 158 ${f(eyeY + 42)} 150 ${f(chinY - 76)} 136 ${f(chinY - 46)} C 78 ${f(chinY - 18)} -78 ${f(chinY - 18)} -136 ${f(chinY - 46)} C -150 ${f(chinY - 76)} -158 ${f(eyeY + 42)} -158 ${f(eyeY - 36)} Z" fill="url(#${uid}_face)" stroke="#C97E63" stroke-width="1.5" stroke-linejoin="round"/>
    <!-- Subtle warm forehead & cheekbone highlights -->
    <ellipse cx="-24" cy="${f(eyeY - 82)}" rx="46" ry="20" fill="#FFFFFF" opacity="0.34" filter="url(#${uid}_sp)"/>`,
  });

  registerLayer({
    name: 'jaw',
    x: 0,
    y: chinY - 68,
    zIndex: 111,
    parent: 'head_base',
    region: 'head',
    bounds: { minX: -165, minY: chinY - 98, maxX: 165, maxY: chinY + 18 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_jaw" x1="0" y1="${f(chinY - 82)}" x2="0" y2="${f(chinY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFDCC2" stop-opacity="0"/>
        <stop offset="28%" stop-color="#FFDCC2"/>
        <stop offset="100%" stop-color="#F5B896"/>
      </linearGradient>
    </defs>
    <path d="M -142 ${f(chinY - 72)} C -95 ${f(chinY - 34)} 95 ${f(chinY - 34)} 142 ${f(chinY - 72)} L 136 ${f(chinY - 46)} C 110 ${f(chinY - 10)} 56 ${f(chinY + 2)} 0 ${f(chinY + 2)} C -56 ${f(chinY + 2)} -110 ${f(chinY - 10)} -136 ${f(chinY - 46)} Z" fill="url(#${uid}_jaw)"/>
    <path d="M -137 ${f(chinY - 48)} C -110 ${f(chinY - 10)} -56 ${f(chinY + 2)} 0 ${f(chinY + 2)} C 56 ${f(chinY + 2)} 110 ${f(chinY - 10)} 137 ${f(chinY - 48)}" stroke="#C97E63" stroke-width="1.6" stroke-linecap="round"/>`,
  });

  registerLayer({
    name: 'head_rim_glow',
    x: 0,
    y: headPivotY,
    zIndex: 156,
    parent: 'head_base',
    region: 'glow',
    glow: true,
    bounds: { minX: -182, minY: eyeY - 60, maxX: 182, maxY: chinY + 25 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 7)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -146 ${f(eyeY + 12)} C -146 ${f(chinY - 70)} -102 ${f(chinY - 8)} 0 ${f(chinY + 2)} C 102 ${f(chinY - 8)} 146 ${f(chinY - 70)} 146 ${f(eyeY + 12)}" stroke="#00F0FF" stroke-width="3" stroke-linecap="round" opacity="0.48"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 4. FRIENDLY PIXAR-STYLE FACE FEATURES (Big Emerald Eyes, 2 Highlights,
  //    Upper-lid Shadow, Fine Lower Lashes, Warm Closed Smile + Hidden Lip-Sync)
  // -------------------------------------------------------------------------
  for (const side of [1, -1] as const) {
    const suffix = side === 1 ? 'L' : 'R';
    const ex = 72 * side;
    const ey = eyeY;

    registerLayer({
      name: `blush_${suffix}`,
      x: 94 * side,
      y: ey + 56,
      zIndex: 114,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 40, minY: ey + 18, maxX: 150, maxY: ey + 96 }
        : { minX: -150, minY: ey + 18, maxX: -40, maxY: ey + 96 },
      render: (uid) => `
      <defs>
        <radialGradient id="${uid}_bl" cx="${f(94 * side)}" cy="${f(ey + 56)}" r="44" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FF7896" stop-opacity="0.52"/>
          <stop offset="100%" stop-color="#FF7896" stop-opacity="0"/>
        </radialGradient>
      </defs>
      <ellipse cx="${f(94 * side)}" cy="${f(ey + 56)}" rx="42" ry="20" fill="url(#${uid}_bl)"/>`,
    });

    registerLayer({
      name: `eye_white_${suffix}`,
      x: ex,
      y: ey,
      zIndex: 116,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 16, minY: ey - 42, maxX: 132, maxY: ey + 40 }
        : { minX: -132, minY: ey - 42, maxX: -16, maxY: ey + 40 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_sc" x1="0" y1="${f(ey - 30)}" x2="0" y2="${f(ey + 24)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#CBD5E1"/>
          <stop offset="32%" stop-color="#F8FAFC"/>
          <stop offset="100%" stop-color="#FFFFFF"/>
        </linearGradient>
      </defs>
      <path d="M ${f(22 * side)} ${f(ey + 4)} C ${f(40 * side)} ${f(ey - 36)} ${f(100 * side)} ${f(ey - 36)} ${f(123 * side)} ${f(ey - 2)} C ${f(106 * side)} ${f(ey + 30)} ${f(44 * side)} ${f(ey + 32)} ${f(22 * side)} ${f(ey + 4)} Z" fill="url(#${uid}_sc)"/>`,
    });

    registerLayer({
      name: `iris_${suffix}`,
      x: ex,
      y: ey,
      zIndex: 118,
      parent: `eye_white_${suffix}`,
      region: 'face',
      bounds: side === 1
        ? { minX: 36, minY: ey - 38, maxX: 110, maxY: ey + 36 }
        : { minX: -110, minY: ey - 38, maxX: -36, maxY: ey + 36 },
      render: (uid) => `
      <defs>
        <radialGradient id="${uid}_ir" cx="${f(ex)}" cy="${f(ey + 5)}" r="29" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#34F59A"/>
          <stop offset="56%" stop-color="#0FA06A"/>
          <stop offset="100%" stop-color="#065F46"/>
        </radialGradient>
      </defs>
      <circle cx="${f(ex)}" cy="${f(ey)}" r="27" fill="url(#${uid}_ir)" stroke="#00F0FF" stroke-width="2.8"/>`,
    });

    registerLayer({
      name: `iris_${suffix}_glow`,
      x: ex,
      y: ey,
      zIndex: 158,
      parent: `iris_${suffix}`,
      region: 'glow',
      glow: true,
      bounds: side === 1
        ? { minX: 28, minY: ey - 46, maxX: 118, maxY: ey + 44 }
        : { minX: -118, minY: ey - 46, maxX: -28, maxY: ey + 44 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 6)}</defs>
      <g filter="url(#${uid}_f)">
        <circle cx="${f(ex)}" cy="${f(ey)}" r="27" fill="none" stroke="#00F0FF" stroke-width="3.6" opacity="0.72"/>
      </g>`,
    });

    registerLayer({
      name: `pupil_${suffix}`,
      x: ex,
      y: ey,
      zIndex: 120,
      parent: `iris_${suffix}`,
      region: 'face',
      bounds: side === 1
        ? { minX: 50, minY: ey - 24, maxX: 96, maxY: ey + 22 }
        : { minX: -96, minY: ey - 24, maxX: -50, maxY: ey + 22 },
      render: () => `<circle cx="${f(ex)}" cy="${f(ey)}" r="12" fill="#041F24"/>`,
    });

    // Two highlights per eye (bright 4-point star + round catchlight dot)
    registerLayer({
      name: `highlight_${suffix}`,
      x: ex,
      y: ey,
      zIndex: 122,
      parent: `iris_${suffix}`,
      region: 'face',
      bounds: side === 1
        ? { minX: 42, minY: ey - 34, maxX: 104, maxY: ey + 30 }
        : { minX: -104, minY: ey - 34, maxX: -42, maxY: ey + 30 },
      render: () => `
      ${sparkleStar(ex - 9.5, ey - 10.5, 10, '#FFFFFF', 0.98)}
      <circle cx="${f(ex + 10.5)}" cy="${f(ey + 9.5)}" r="4.2" fill="#FFFFFF" opacity="0.94"/>`,
    });

    // Lower lid + fine lower lashes
    registerLayer({
      name: `lower_lid_${suffix}`,
      x: ex,
      y: ey + 24,
      zIndex: 124,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 18, minY: ey + 4, maxX: 128, maxY: ey + 42 }
        : { minX: -128, minY: ey + 4, maxX: -18, maxY: ey + 42 },
      render: () => `
      <path d="M ${f(26 * side)} ${f(ey + 8)} C ${f(52 * side)} ${f(ey + 28)} ${f(98 * side)} ${f(ey + 27)} ${f(120 * side)} ${f(ey + 5)}" stroke="#7D4942" stroke-width="1.8" stroke-linecap="round"/>
      <!-- Fine lower lashes -->
      <path d="M ${f(56 * side)} ${f(ey + 25)} L ${f(54 * side)} ${f(ey + 31)} M ${f(74 * side)} ${f(ey + 26)} L ${f(75 * side)} ${f(ey + 32)} M ${f(92 * side)} ${f(ey + 24)} L ${f(96 * side)} ${f(ey + 30)} M ${f(108 * side)} ${f(ey + 18)} L ${f(114 * side)} ${f(ey + 23)}" stroke="#3E2428" stroke-width="1.2" stroke-linecap="round" opacity="0.78"/>`,
    });

    // Soft cast shadow under upper lid onto sclera/iris
    registerLayer({
      name: `upper_lid_${suffix}`,
      x: ex,
      y: ey - 22,
      zIndex: 125,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 18, minY: ey - 45, maxX: 128, maxY: ey + 12 }
        : { minX: -128, minY: ey - 45, maxX: -18, maxY: ey + 12 },
      render: (uid) => `
      <defs>${aoFilter(`${uid}_ao`, 3)}</defs>
      <path d="M ${f(24 * side)} ${f(ey - 2)} C ${f(46 * side)} ${f(ey - 36)} ${f(98 * side)} ${f(ey - 35)} ${f(122 * side)} ${f(ey - 4)} C ${f(98 * side)} ${f(ey - 16)} ${f(48 * side)} ${f(ey - 16)} ${f(24 * side)} ${f(ey - 2)} Z" fill="#1E1B4B" opacity="0.26" filter="url(#${uid}_ao)"/>`,
    });

    registerLayer({
      name: `crease_${suffix}`,
      x: ex,
      y: ey - 36,
      zIndex: 126,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 20, minY: ey - 56, maxX: 124, maxY: ey - 16 }
        : { minX: -124, minY: ey - 56, maxX: -20, maxY: ey - 16 },
      render: () => `
      <path d="M ${f(28 * side)} ${f(ey - 22)} C ${f(48 * side)} ${f(ey - 45)} ${f(94 * side)} ${f(ey - 44)} ${f(116 * side)} ${f(ey - 22)}" stroke="#C97E63" stroke-width="1.6" stroke-linecap="round" opacity="0.88"/>`,
    });

    // Long curved upper lashes with soft outer flare
    registerLayer({
      name: `lashes_${suffix}`,
      x: ex,
      y: ey - 14,
      zIndex: 127,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 14, minY: ey - 50, maxX: 142, maxY: ey + 14 }
        : { minX: -142, minY: ey - 50, maxX: -14, maxY: ey + 14 },
      render: () => `
      <path d="M ${f(22 * side)} ${f(ey + 4)} C ${f(38 * side)} ${f(ey - 34)} ${f(100 * side)} ${f(ey - 36)} ${f(125 * side)} ${f(ey - 4)}" stroke="#1B1836" stroke-width="4.4" stroke-linecap="round"/>
      <path d="M ${f(122 * side)} ${f(ey - 5)} Q ${f(132 * side)} ${f(ey - 10)} ${f(137 * side)} ${f(ey - 16)} M ${f(110 * side)} ${f(ey - 18)} Q ${f(120 * side)} ${f(ey - 24)} ${f(126 * side)} ${f(ey - 32)} M ${f(94 * side)} ${f(ey - 26)} Q ${f(102 * side)} ${f(ey - 34)} ${f(106 * side)} ${f(ey - 40)} M ${f(74 * side)} ${f(ey - 30)} Q ${f(78 * side)} ${f(ey - 38)} ${f(80 * side)} ${f(ey - 43)}" stroke="#1B1836" stroke-width="2.1" stroke-linecap="round"/>`,
    });

    // Softly arched golden-brown eyebrows
    registerLayer({
      name: `eyebrow_${suffix}`,
      x: ex,
      y: ey - 52,
      zIndex: 128,
      parent: 'head_base',
      region: 'face',
      bounds: side === 1
        ? { minX: 20, minY: ey - 76, maxX: 128, maxY: ey - 32 }
        : { minX: -128, minY: ey - 76, maxX: -20, maxY: ey - 32 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_br" x1="${f(26 * side)}" y1="${f(ey - 52)}" x2="${f(118 * side)}" y2="${f(ey - 48)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#E09A42"/>
          <stop offset="60%" stop-color="#B8712A"/>
          <stop offset="100%" stop-color="#8C4F19"/>
        </linearGradient>
      </defs>
      <path d="M ${f(28 * side)} ${f(ey - 46)} C ${f(52 * side)} ${f(ey - 65)} ${f(94 * side)} ${f(ey - 65)} ${f(118 * side)} ${f(ey - 46)} C ${f(92 * side)} ${f(ey - 57)} ${f(54 * side)} ${f(ey - 55)} ${f(28 * side)} ${f(ey - 46)} Z" fill="url(#${uid}_br)" stroke="#8C4F19" stroke-width="1"/>`,
    });
  }

  // Small elegant nose with soft shading
  const noseY = chinY - 0.25 * H;
  registerLayer({
    name: 'nose',
    x: 0,
    y: noseY,
    zIndex: 129,
    parent: 'head_base',
    region: 'face',
    bounds: { minX: -28, minY: eyeY - 4, maxX: 28, maxY: noseY + 28 },
    render: (uid) => `
    <defs>
      <radialGradient id="${uid}_nt" cx="0" cy="${f(noseY + 4)}" r="16" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#E89D82" stop-opacity="0.52"/>
        <stop offset="100%" stop-color="#FFDCC2" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="0" cy="${f(noseY + 4)}" rx="14" ry="8" fill="url(#${uid}_nt)"/>
    <path d="M 1 ${f(eyeY + 20)} L 2 ${f(noseY + 1)}" stroke="#FFF6F0" stroke-width="2.4" stroke-linecap="round" opacity="0.82"/>
    <path d="M -9 ${f(noseY + 7)} Q 0 ${f(noseY + 12)} 9 ${f(noseY + 7)}" stroke="#BA725C" stroke-width="1.7" stroke-linecap="round"/>`,
  });

  // Friendly closed-lip smile (visible by default!) + hidden open-mouth lip-sync layers
  const mouthY = chinY - 0.13 * H;
  registerLayer({
    name: 'mouth_closed',
    x: 0,
    y: mouthY,
    zIndex: 130,
    parent: 'jaw',
    region: 'face',
    comment: 'Default friendly closed-lip warm smile with upturned corners (lip-sync keeps open mouth separate)',
    bounds: { minX: -54, minY: mouthY - 26, maxX: 54, maxY: mouthY + 28 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_up" x1="0" y1="${f(mouthY - 12)}" x2="0" y2="${f(mouthY + 4)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FF8396"/>
        <stop offset="100%" stop-color="#E25274"/>
      </linearGradient>
      <linearGradient id="${uid}_lw" x1="0" y1="${f(mouthY)}" x2="0" y2="${f(mouthY + 18)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FF96A6"/>
        <stop offset="100%" stop-color="#DF5475"/>
      </linearGradient>
      ${specFilter(`${uid}_sp`, 1)}
    </defs>
    <!-- Upper & lower soft sculpted lips -->
    <path d="M -38 ${f(mouthY - 4)} C -18 ${f(mouthY - 12)} -6 ${f(mouthY - 8)} 0 ${f(mouthY - 5)} C 6 ${f(mouthY - 8)} 18 ${f(mouthY - 12)} 38 ${f(mouthY - 4)} C 18 ${f(mouthY + 3)} -18 ${f(mouthY + 3)} -38 ${f(mouthY - 4)} Z" fill="url(#${uid}_up)"/>
    <path d="M -34 ${f(mouthY - 2)} C -16 ${f(mouthY + 4)} 16 ${f(mouthY + 4)} 34 ${f(mouthY - 2)} C 24 ${f(mouthY + 15)} 12 ${f(mouthY + 18)} 0 ${f(mouthY + 18)} C -12 ${f(mouthY + 18)} -24 ${f(mouthY + 15)} -34 ${f(mouthY - 2)} Z" fill="url(#${uid}_lw)"/>
    <!-- Gentle upturned smile crease -->
    <path d="M -40 ${f(mouthY - 6)} Q -35 ${f(mouthY - 2)} -30 ${f(mouthY)} C -12 ${f(mouthY + 4)} 12 ${f(mouthY + 4)} 30 ${f(mouthY)} Q 35 ${f(mouthY - 2)} 40 ${f(mouthY - 6)}" stroke="#9E3954" stroke-width="1.8" stroke-linecap="round"/>
    <!-- Glossy lower-lip highlight -->
    <ellipse cx="0" cy="${f(mouthY + 10)}" rx="12" ry="3.2" fill="#FFFFFF" opacity="0.65" filter="url(#${uid}_sp)"/>`,
  });

  registerLayer({
    name: 'mouth_base',
    x: 0,
    y: mouthY,
    zIndex: 130.5,
    parent: 'jaw',
    region: 'face',
    hidden: true,
    comment: 'Open-mouth base for lip-sync (hidden in neutral closed-smile pose)',
    bounds: { minX: -54, minY: mouthY - 30, maxX: 54, maxY: mouthY + 30 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_lp" x1="0" y1="${f(mouthY - 14)}" x2="0" y2="${f(mouthY + 18)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FF7A8E"/>
        <stop offset="100%" stop-color="#DB446C"/>
      </linearGradient>
    </defs>
    <path d="M -38 ${f(mouthY - 4)} C -18 ${f(mouthY - 14)} -6 ${f(mouthY - 9)} 0 ${f(mouthY - 6)} C 6 ${f(mouthY - 9)} 18 ${f(mouthY - 14)} 38 ${f(mouthY - 4)} C 28 ${f(mouthY + 17)} 14 ${f(mouthY + 22)} 0 ${f(mouthY + 22)} C -14 ${f(mouthY + 22)} -28 ${f(mouthY + 17)} -38 ${f(mouthY - 4)} Z" fill="url(#${uid}_lp)" stroke="#A83856" stroke-width="1.5"/>
    <path d="M -31 ${f(mouthY - 3)} C -14 ${f(mouthY - 5)} 14 ${f(mouthY - 5)} 31 ${f(mouthY - 3)} C 23 ${f(mouthY + 13)} 11 ${f(mouthY + 15)} 0 ${f(mouthY + 15)} C -11 ${f(mouthY + 15)} -23 ${f(mouthY + 13)} -31 ${f(mouthY - 3)} Z" fill="#6D1935"/>`,
  });

  registerLayer({
    name: 'tongue',
    x: 0,
    y: mouthY + 9,
    zIndex: 131,
    parent: 'mouth_base',
    region: 'face',
    hidden: true,
    bounds: { minX: -24, minY: mouthY - 2, maxX: 24, maxY: mouthY + 20 },
    render: () => `<path d="M -17 ${f(mouthY + 11)} C -8 ${f(mouthY + 2)} 8 ${f(mouthY + 2)} 17 ${f(mouthY + 11)} C 9 ${f(mouthY + 15)} -9 ${f(mouthY + 15)} -17 ${f(mouthY + 11)} Z" fill="#FF7C9C"/>`,
  });

  registerLayer({
    name: 'teeth_upper',
    x: 0,
    y: mouthY - 2,
    zIndex: 132,
    parent: 'mouth_base',
    region: 'face',
    hidden: true,
    bounds: { minX: -30, minY: mouthY - 12, maxX: 30, maxY: mouthY + 10 },
    render: () => `<path d="M -25 ${f(mouthY - 3)} C -11 ${f(mouthY - 4)} 11 ${f(mouthY - 4)} 25 ${f(mouthY - 3)} C 19 ${f(mouthY + 5)} 9 ${f(mouthY + 6)} 0 ${f(mouthY + 6)} C -9 ${f(mouthY + 6)} -19 ${f(mouthY + 5)} -25 ${f(mouthY - 3)} Z" fill="#FFFDF9"/>`,
  });

  registerLayer({
    name: 'teeth_lower',
    x: 0,
    y: mouthY + 11,
    zIndex: 133,
    parent: 'mouth_base',
    region: 'face',
    hidden: true,
    bounds: { minX: -22, minY: mouthY + 4, maxX: 22, maxY: mouthY + 18 },
    render: () => `<path d="M -16 ${f(mouthY + 13)} Q 0 ${f(mouthY + 11)} 16 ${f(mouthY + 13)} Q 8 ${f(mouthY + 15)} 0 ${f(mouthY + 15)} Q -8 ${f(mouthY + 15)} -16 ${f(mouthY + 13)} Z" fill="#F8FAFC" opacity="0.88"/>`,
  });

  // -------------------------------------------------------------------------
  // 5. VOLUMINOUS LAYERED SIDE HAIR (3 LOCKS PER SIDE) & SIDE-SWEPT BANGS (3 LOCKS)
  //    PLUS GLOWING MAGENTA-PINK TIPS (`hair_tip_glow`) & SLEEK SMALLER HEADSET
  // -------------------------------------------------------------------------
  for (const side of [1, -1] as const) {
    const s = side;
    const suf = s === 1 ? 'L' : 'R';

    const sideLocks: Array<{
      idx: 1 | 2 | 3;
      px: number;
      py: number;
      z: number;
      path: string;
      hlPath: string;
      bounds: { minX: number; minY: number; maxX: number; maxY: number };
    }> = [
      {
        idx: 1,
        px: 152 * s,
        py: crownY + 0.25 * H,
        z: 134,
        path: `M ${f(132 * s)} ${f(crownY + 75)} C ${f(205 * s)} ${f(crownY + 125)} ${f(234 * s)} ${f(eyeY + 30)} ${f(212 * s)} ${f(chinY + 5)} C ${f(248 * s)} ${f(ANCHOR.SHOULDER_Y + 20)} ${f(268 * s)} ${f(ANCHOR.CHEST_CORE_Y - 15)} ${f(224 * s)} ${f(ANCHOR.BUST_Y + 145)} C ${f(192 * s)} ${f(ANCHOR.BUST_Y + 60)} ${f(184 * s)} ${f(ANCHOR.SHOULDER_Y + 55)} ${f(162 * s)} ${f(chinY + 15)} C ${f(152 * s)} ${f(eyeY + 55)} ${f(152 * s)} ${f(crownY + 145)} ${f(132 * s)} ${f(crownY + 75)} Z`,
        hlPath: `M ${f(178 * s)} ${f(crownY + 155)} C ${f(216 * s)} ${f(eyeY + 45)} ${f(196 * s)} ${f(ANCHOR.SHOULDER_Y + 25)} ${f(226 * s)} ${f(ANCHOR.CHEST_CORE_Y + 40)}`,
        bounds: s === 1
          ? { minX: 110, minY: crownY + 50, maxX: 290, maxY: ANCHOR.BUST_Y + 175 }
          : { minX: -290, minY: crownY + 50, maxX: -110, maxY: ANCHOR.BUST_Y + 175 },
      },
      {
        idx: 2,
        px: 164 * s,
        py: crownY + 0.34 * H,
        z: 135,
        path: `M ${f(148 * s)} ${f(crownY + 135)} C ${f(218 * s)} ${f(eyeY - 15)} ${f(248 * s)} ${f(chinY - 25)} ${f(224 * s)} ${f(ANCHOR.SHOULDER_Y + 15)} C ${f(264 * s)} ${f(ANCHOR.SHOULDER_Y + 115)} ${f(282 * s)} ${f(ANCHOR.BUST_Y + 65)} ${f(248 * s)} ${f(ANCHOR.BUST_Y + 210)} C ${f(218 * s)} ${f(ANCHOR.BUST_Y + 125)} ${f(214 * s)} ${f(ANCHOR.CHEST_CORE_Y - 10)} ${f(188 * s)} ${f(ANCHOR.SHOULDER_Y + 18)} C ${f(186 * s)} ${f(chinY + 20)} ${f(166 * s)} ${f(eyeY + 45)} ${f(148 * s)} ${f(crownY + 135)} Z`,
        hlPath: `M ${f(198 * s)} ${f(eyeY + 10)} C ${f(228 * s)} ${f(ANCHOR.SHOULDER_Y + 20)} ${f(248 * s)} ${f(ANCHOR.CHEST_CORE_Y + 15)} ${f(242 * s)} ${f(ANCHOR.BUST_Y + 155)}`,
        bounds: s === 1
          ? { minX: 130, minY: crownY + 110, maxX: 305, maxY: ANCHOR.BUST_Y + 235 }
          : { minX: -305, minY: crownY + 110, maxX: -130, maxY: ANCHOR.BUST_Y + 235 },
      },
      {
        idx: 3,
        px: 144 * s,
        py: eyeY,
        z: 136,
        path: `M ${f(142 * s)} ${f(eyeY - 18)} C ${f(182 * s)} ${f(eyeY + 35)} ${f(196 * s)} ${f(chinY + 5)} ${f(178 * s)} ${f(ANCHOR.SHOULDER_Y + 42)} C ${f(194 * s)} ${f(ANCHOR.SHOULDER_Y + 105)} ${f(176 * s)} ${f(ANCHOR.CHEST_CORE_Y + 35)} ${f(152 * s)} ${f(ANCHOR.BUST_Y + 95)} C ${f(146 * s)} ${f(ANCHOR.CHEST_CORE_Y - 30)} ${f(154 * s)} ${f(chinY + 25)} ${f(136 * s)} ${f(eyeY + 45)} Z`,
        hlPath: `M ${f(164 * s)} ${f(eyeY + 35)} C ${f(178 * s)} ${f(chinY + 25)} ${f(168 * s)} ${f(ANCHOR.SHOULDER_Y + 75)} ${f(158 * s)} ${f(ANCHOR.CHEST_CORE_Y + 45)}`,
        bounds: s === 1
          ? { minX: 120, minY: eyeY - 35, maxX: 220, maxY: ANCHOR.BUST_Y + 125 }
          : { minX: -220, minY: eyeY - 35, maxX: -120, maxY: ANCHOR.BUST_Y + 125 },
      },
    ];

    for (const lk of sideLocks) {
      registerLayer({
        name: `hair_side_${suf}_${lk.idx}`,
        x: lk.px,
        y: lk.py,
        zIndex: lk.z,
        parent: 'head_base',
        region: 'hair',
        bounds: lk.bounds,
        render: (uid) => `
        <defs>
          <linearGradient id="${uid}_hs" x1="0" y1="${f(crownY + 75)}" x2="0" y2="${f(ANCHOR.BUST_Y + 205)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFE3A0"/>
            <stop offset="42%" stop-color="#F3C77A"/>
            <stop offset="72%" stop-color="#E3A55A"/>
            <stop offset="92%" stop-color="#FF6AD5"/>
            <stop offset="100%" stop-color="#FF3EC0"/>
          </linearGradient>
          ${specFilter(`${uid}_sp`, 2)}
        </defs>
        <path d="${lk.path}" fill="url(#${uid}_hs)" stroke="#9A6329" stroke-width="1.5" stroke-linejoin="round"/>
        <path d="${lk.hlPath}" stroke="#FFE3A0" stroke-width="6.5" stroke-linecap="round" opacity="0.72" filter="url(#${uid}_sp)"/>`,
      });
    }

    registerLayer({
      name: `hair_side_${suf}_glow`,
      x: 164 * s,
      y: crownY + 0.34 * H,
      zIndex: 160,
      parent: `hair_side_${suf}_2`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 120, minY: crownY + 65, maxX: 305, maxY: ANCHOR.BUST_Y + 240 }
        : { minX: -305, minY: crownY + 65, maxX: -120, maxY: ANCHOR.BUST_Y + 240 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 9)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(226 * s)} ${f(ANCHOR.CHEST_CORE_Y + 10)} C ${f(256 * s)} ${f(ANCHOR.BUST_Y + 95)} ${f(248 * s)} ${f(ANCHOR.BUST_Y + 165)} ${f(248 * s)} ${f(ANCHOR.BUST_Y + 205)}" stroke="#FF6AD5" stroke-width="8" stroke-linecap="round" opacity="0.82"/>
      </g>`,
    });
  }

  // Side-swept parting + 3 layered front bang locks framing face softly
  const bangLocks: Array<{
    idx: 1 | 2 | 3;
    px: number;
    py: number;
    z: number;
    path: string;
    hl: string;
    bounds: { minX: number; minY: number; maxX: number; maxY: number };
  }> = [
    {
      idx: 1,
      px: -24,
      py: crownY + 0.08 * H,
      z: 138,
      path: `M -166 ${f(eyeY - 42)} C -182 ${f(crownY + 55)} -108 ${f(crownY - 22)} -16 ${f(crownY - 20)} C 42 ${f(crownY - 18)} 82 ${f(crownY + 8)} 104 ${f(crownY + 42)} C 56 ${f(crownY + 26)} -28 ${f(crownY + 34)} -72 ${f(eyeY - 58)} C -112 ${f(eyeY - 38)} -138 ${f(eyeY - 18)} -166 ${f(eyeY - 42)} Z`,
      hl: `M -102 ${f(crownY + 18)} C -58 ${f(crownY + 8)} -12 ${f(crownY + 14)} 48 ${f(crownY + 24)}`,
      bounds: { minX: -195, minY: crownY - 36, maxX: 120, maxY: eyeY - 5 },
    },
    {
      idx: 2,
      px: 26,
      py: crownY + 0.08 * H,
      z: 139,
      path: `M -16 ${f(crownY - 20)} C 78 ${f(crownY - 24)} 178 ${f(crownY + 45)} 170 ${f(eyeY - 32)} C 142 ${f(eyeY - 14)} 112 ${f(eyeY - 48)} 76 ${f(eyeY - 68)} C 42 ${f(crownY + 42)} 2 ${f(crownY + 26)} -16 ${f(crownY - 20)} Z`,
      hl: `M 28 ${f(crownY + 12)} C 82 ${f(crownY + 18)} 124 ${f(crownY + 52)} 148 ${f(eyeY - 58)}`,
      bounds: { minX: -32, minY: crownY - 36, maxX: 195, maxY: eyeY - 5 },
    },
    {
      idx: 3,
      px: 0,
      py: crownY + 0.22 * H,
      z: 139.5,
      path: `M -154 ${f(eyeY - 24)} C -166 ${f(eyeY + 16)} -152 ${f(eyeY + 64)} -134 ${f(eyeY + 82)} C -144 ${f(eyeY + 44)} -144 ${f(eyeY + 4)} -136 ${f(eyeY - 38)} Z M 154 ${f(eyeY - 24)} C 166 ${f(eyeY + 16)} 152 ${f(eyeY + 64)} 134 ${f(eyeY + 82)} C 144 ${f(eyeY + 44)} 144 ${f(eyeY + 4)} 136 ${f(eyeY - 38)} Z`,
      hl: `M -148 ${f(eyeY + 2)} L -144 ${f(eyeY + 52)} M 148 ${f(eyeY + 2)} L 144 ${f(eyeY + 52)}`,
      bounds: { minX: -185, minY: eyeY - 52, maxX: 185, maxY: eyeY + 95 },
    },
  ];

  for (const bl of bangLocks) {
    registerLayer({
      name: `hair_front_bangs_${bl.idx}`,
      x: bl.px,
      y: bl.py,
      zIndex: bl.z,
      parent: 'head_base',
      region: 'hair',
      bounds: bl.bounds,
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_hb" x1="0" y1="${f(crownY - 20)}" x2="0" y2="${f(eyeY + 80)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFE3A0"/>
          <stop offset="56%" stop-color="#F3C77A"/>
          <stop offset="100%" stop-color="#C98F4A"/>
        </linearGradient>
        ${specFilter(`${uid}_sp`, 2)}
      </defs>
      <path d="${bl.path}" fill="url(#${uid}_hb)" stroke="#9A6329" stroke-width="1.5" stroke-linejoin="round"/>
      <path d="${bl.hl}" stroke="#FFFBEB" stroke-width="6" stroke-linecap="round" opacity="0.72" filter="url(#${uid}_sp)"/>`,
    });
  }

  registerLayer({
    name: 'hair_front_bangs_glow',
    x: 0,
    y: crownY + 0.14 * H,
    zIndex: 162,
    parent: 'hair_front_bangs_1',
    region: 'glow',
    glow: true,
    bounds: { minX: -195, minY: crownY - 36, maxX: 195, maxY: eyeY + 35 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 7)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -134 ${f(crownY + 85)} C -118 ${f(eyeY - 102)} -98 ${f(eyeY - 76)} -80 ${f(eyeY - 58)} M 134 ${f(crownY + 85)} C 118 ${f(eyeY - 102)} 98 ${f(eyeY - 76)} 80 ${f(eyeY - 58)}" stroke="#26F3FF" stroke-width="4" stroke-linecap="round" opacity="0.75"/>
    </g>`,
  });

  // New Layer: `hair_tip_glow` (glowing pink wavy tips + cyan headset-adjacent glints)
  registerLayer({
    name: 'hair_tip_glow',
    x: 0,
    y: ANCHOR.WAIST_Y - 120,
    zIndex: 163,
    parent: 'hair_back',
    region: 'glow',
    glow: true,
    comment: 'Glowing magenta-pink wavy hair tips + subtle cyan glints near headset',
    bounds: { minX: -460, minY: crownY + 40, maxX: 460, maxY: ANCHOR.HIP_Y + 95 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 14)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -395 ${f(ANCHOR.WAIST_Y + 35)} C -355 ${f(ANCHOR.HIP_Y + 12)} -305 ${f(ANCHOR.HIP_Y + 45)} -265 ${f(ANCHOR.HIP_Y - 12)} C -235 ${f(ANCHOR.HIP_Y + 48)} -205 ${f(ANCHOR.WAIST_Y + 35)} -180 ${f(ANCHOR.WAIST_Y - 10)}" stroke="#FF6AD5" stroke-width="14" stroke-linecap="round" opacity="0.76"/>
      <path d="M 395 ${f(ANCHOR.WAIST_Y + 35)} C 355 ${f(ANCHOR.HIP_Y + 12)} 305 ${f(ANCHOR.HIP_Y + 45)} 265 ${f(ANCHOR.HIP_Y - 12)} C 235 ${f(ANCHOR.HIP_Y + 48)} 205 ${f(ANCHOR.WAIST_Y + 35)} 180 ${f(ANCHOR.WAIST_Y - 10)}" stroke="#FF6AD5" stroke-width="14" stroke-linecap="round" opacity="0.76"/>
      ${sparkleStar(-185, eyeY - 45, 9, '#26F3FF', 0.9)}
      ${sparkleStar(185, eyeY - 45, 9, '#26F3FF', 0.9)}
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 6. SLEEK SMALLER HEADSET + CYAN EAR CRYSTAL ORNAMENTS + SLIM MIC
  // -------------------------------------------------------------------------
  registerLayer({
    name: 'headset_band',
    x: 0,
    y: crownY + 0.16 * H,
    zIndex: 140,
    parent: 'head_base',
    region: 'headset',
    bounds: { minX: -198, minY: crownY - 42, maxX: 198, maxY: eyeY + 15 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_hb" x1="-170" y1="${f(crownY + 55)}" x2="170" y2="${f(crownY + 55)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#1B3FB8"/>
        <stop offset="38%" stop-color="#F8FAFC"/>
        <stop offset="50%" stop-color="#FFFFFF"/>
        <stop offset="62%" stop-color="#F8FAFC"/>
        <stop offset="100%" stop-color="#1B3FB8"/>
      </linearGradient>
    </defs>
    <!-- Sleek, slim ergonomic arch resting lightly over voluminous crown -->
    <path d="M -172 ${f(eyeY - 18)} C -172 ${f(crownY + 62)} -98 ${f(crownY - 26)} 0 ${f(crownY - 26)} C 98 ${f(crownY - 26)} 172 ${f(crownY + 62)} 172 ${f(eyeY - 18)} L 158 ${f(eyeY - 18)} C 158 ${f(crownY + 72)} 92 ${f(crownY - 8)} 0 ${f(crownY - 8)} C -92 ${f(crownY - 8)} -158 ${f(crownY + 72)} -158 ${f(eyeY - 18)} Z" fill="url(#${uid}_hb)" stroke="#101B5C" stroke-width="1.6"/>
    <path d="M -165 ${f(eyeY - 28)} C -165 ${f(crownY + 66)} -94 ${f(crownY - 18)} 0 ${f(crownY - 18)} C 94 ${f(crownY - 18)} 165 ${f(crownY + 66)} 165 ${f(eyeY - 28)}" stroke="#00F0FF" stroke-width="2.6" stroke-linecap="round"/>`,
  });

  registerLayer({
    name: 'headset_band_glow',
    x: 0,
    y: crownY + 0.16 * H,
    zIndex: 164,
    parent: 'headset_band',
    region: 'glow',
    glow: true,
    bounds: { minX: -198, minY: crownY - 42, maxX: 198, maxY: eyeY + 15 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 8)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -165 ${f(eyeY - 28)} C -165 ${f(crownY + 66)} -94 ${f(crownY - 18)} 0 ${f(crownY - 18)} C 94 ${f(crownY - 18)} 165 ${f(crownY + 66)} 165 ${f(eyeY - 28)}" stroke="#00F0FF" stroke-width="5" stroke-linecap="round" opacity="0.85"/>
    </g>`,
  });

  for (const side of [1, -1] as const) {
    const s = side;
    const suf = s === 1 ? 'L' : 'R';
    const cx = 170 * s;
    const cy = eyeY - 4;

    registerLayer({
      name: `headset_cup_${suf}`,
      x: cx,
      y: cy,
      zIndex: 142,
      parent: 'head_base',
      region: 'headset',
      bounds: s === 1
        ? { minX: 136, minY: cy - 54, maxX: 218, maxY: cy + 78 }
        : { minX: -218, minY: cy - 54, maxX: -136, maxY: cy + 78 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_cup" x1="0" y1="${f(cy - 38)}" x2="0" y2="${f(cy + 38)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFFFFF"/>
          <stop offset="48%" stop-color="#2D6BFF"/>
          <stop offset="100%" stop-color="#0E1F7A"/>
        </linearGradient>
      </defs>
      <!-- Smaller sleek ear ring + glowing cyan crystal ear ornament clip -->
      <ellipse cx="${f(cx)}" cy="${f(cy)}" rx="21" ry="38" fill="url(#${uid}_cup)" stroke="#FFD23F" stroke-width="1.8"/>
      <ellipse cx="${f(cx + 4 * s)}" cy="${f(cy)}" rx="12" ry="26" fill="#0B1238" stroke="#00F0FF" stroke-width="2.4"/>
      <ellipse cx="${f(cx + 6 * s)}" cy="${f(cy)}" rx="5.5" ry="11" fill="#FF3EC0" stroke="#FFFFFF" stroke-width="1.2"/>
      <!-- Glowing cyan crystal ear ornament clip at lower lobe -->
      <path d="M ${f(cx - 2 * s)} ${f(cy + 40)} L ${f(cx + 8 * s)} ${f(cy + 52)} L ${f(cx - 2 * s)} ${f(cy + 64)} L ${f(cx - 10 * s)} ${f(cy + 52)} Z" fill="#26F3FF" stroke="#FFFFFF" stroke-width="1.4"/>`,
    });

    registerLayer({
      name: `headset_cup_${suf}_glow`,
      x: cx,
      y: cy,
      zIndex: 166,
      parent: `headset_cup_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 128, minY: cy - 64, maxX: 226, maxY: cy + 86 }
        : { minX: -226, minY: cy - 64, maxX: -128, maxY: cy + 86 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <ellipse cx="${f(cx + 4 * s)}" cy="${f(cy)}" rx="14" ry="28" fill="none" stroke="#00F0FF" stroke-width="5" opacity="0.9"/>
        <circle cx="${f(cx - 1 * s)}" cy="${f(cy + 52)}" r="9" fill="#26F3FF" opacity="0.82"/>
      </g>`,
    });
  }

  registerLayer({
    name: 'mic',
    x: 170,
    y: eyeY + 26,
    zIndex: 144,
    parent: 'headset_cup_L',
    region: 'headset',
    bounds: { minX: 46, minY: eyeY + 4, maxX: 198, maxY: mouthY + 24 },
    render: () => `
    <path d="M 170 ${f(eyeY + 26)} C 164 ${f(mouthY - 26)} 124 ${f(mouthY - 4)} 74 ${f(mouthY)}" stroke="#E2E8F0" stroke-width="3.6" stroke-linecap="round"/>
    <path d="M 170 ${f(eyeY + 26)} C 164 ${f(mouthY - 26)} 124 ${f(mouthY - 4)} 74 ${f(mouthY)}" stroke="#00F0FF" stroke-width="1.6" stroke-linecap="round"/>
    <ellipse cx="68" cy="${f(mouthY)}" rx="8.5" ry="5" transform="rotate(-10 68 ${f(mouthY)})" fill="#26F3FF" stroke="#FFFFFF" stroke-width="1.4"/>`,
  });

  registerLayer({
    name: 'mic_glow',
    x: 170,
    y: eyeY + 26,
    zIndex: 168,
    parent: 'mic',
    region: 'glow',
    glow: true,
    bounds: { minX: 38, minY: eyeY + 4, maxX: 198, maxY: mouthY + 24 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 7)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M 170 ${f(eyeY + 26)} C 164 ${f(mouthY - 26)} 124 ${f(mouthY - 4)} 74 ${f(mouthY)}" stroke="#00F0FF" stroke-width="3.5" stroke-linecap="round" opacity="0.72"/>
      <circle cx="68" cy="${f(mouthY)}" r="8" fill="#26F3FF" opacity="0.9"/>
    </g>`,
  });
}
