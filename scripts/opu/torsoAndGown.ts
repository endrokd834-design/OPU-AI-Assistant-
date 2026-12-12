import {
  ANCHOR,
  H,
  aoFilter,
  blurFilter,
  f,
  galaxyStarPattern,
  glowFilter,
  nanoMeshPattern,
  registerLayer,
  rimFilter,
  sparkleStar,
  specFilter,
} from './shared';

/**
 * Background Glow, Bright Glossy Suit (nano-mesh, AO, specular, rim, lavender-silver plates,
 * curved cyan+magenta piping), Larger Diamond Core, Belt-Sash + Peplum Flaps, suit_sheen,
 * and Sheer Hi-Low Galaxy Gown (gown_front 3 segs, gown_side 2 segs, gown_back 3 segs,
 * starfield + nebula + lace hem + gown_shimmer).
 */
export function buildTorsoAndGownLayers(): void {
  const collarTopY = ANCHOR.NECK_BASE_Y; // -2736.8
  const shoulderY = ANCHOR.SHOULDER_Y;   // -2662
  const coreY = ANCHOR.CHEST_CORE_Y;     // -2464
  const bustY = ANCHOR.BUST_Y;           // -2442
  const waistY = ANCHOR.WAIST_Y;         // -1980
  const hipY = ANCHOR.HIP_Y;             // -1672
  const crotchY = ANCHOR.CROTCH_Y;       // -1584
  const gownFrontOuterHemY = ANCHOR.GOWN_FRONT_Y; // -902 (mid-thigh, clear of knee -836)
  const gownFrontInnerHemY = -1158;               // diagonal scalloped hi-low rise toward center
  const gownBackHemY = ANCHOR.ANKLE_Y;            // -132 (7.2H)

  const shoulderHalf = 0.65 * H; // 286
  const bustHalf = 0.525 * H;    // 231
  const waistHalf = 0.36 * H;    // 158.4
  const hipHalf = 0.55 * H;      // 242

  // -------------------------------------------------------------------------
  // 1. BACKGROUND HOLOGRAM GLOW (z: 2)
  // -------------------------------------------------------------------------
  registerLayer({
    name: 'background_glow',
    x: 0,
    y: waistY,
    zIndex: 2,
    parent: 'root',
    region: 'glow',
    glow: true,
    bounds: { minX: -720, minY: ANCHOR.CROWN_Y - 140, maxX: 720, maxY: ANCHOR.SOLE_Y + 90 },
    render: (uid) => `
    <defs>
      <radialGradient id="${uid}_bg" cx="0" cy="${f(waistY + 120)}" r="1600" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#2D6BFF" stop-opacity="0.22"/>
        <stop offset="46%" stop-color="#A56BFF" stop-opacity="0.14"/>
        <stop offset="78%" stop-color="#26F3FF" stop-opacity="0.06"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <ellipse cx="0" cy="${f(waistY + 120)}" rx="680" ry="1560" fill="url(#${uid}_bg)"/>`,
  });

  // -------------------------------------------------------------------------
  // 2. HI-LOW GALAXY GOWN HELPER (Nebula Clouds + Dense Stars + Lace Hem)
  // -------------------------------------------------------------------------
  type GownPanelCfg = {
    name: string;
    parent: string;
    z: number;
    glowZ: number;
    px: number;
    py: number;
    topL: number;
    topR: number;
    botL: number;
    botR: number;
    botYL: number;
    botYR: number;
    scallop?: boolean;
    nebulaColor: string;
    comment: string;
  };

  function emitGalaxyGownPanel(gp: GownPanelCfg, gradTopY: number, gradBotY: number): void {
    const botMaxY = Math.max(gp.botYL, gp.botYR);
    const minX = Math.min(gp.topL, gp.botL) - 38;
    const maxX = Math.max(gp.topR, gp.botR) + 38;
    const minY = gp.py - 32;
    const maxY = botMaxY + 54;
    const midX = (gp.topL + gp.topR + gp.botL + gp.botR) * 0.25;
    const midY = (gp.py + (gp.botYL + gp.botYR) * 0.5) * 0.5;

    // Gentle curved lace-scallop hem path (4 arches along bottom hem when scallop = true)
    let hemPath = `L ${f(gp.botL)} ${f(gp.botYL)}`;
    let lacePath = '';
    if (gp.scallop) {
      const steps = 4;
      const pts: string[] = [];
      const laceDots: string[] = [];
      for (let i = 1; i <= steps; i++) {
        const t0 = (i - 1) / steps;
        const t1 = i / steps;
        const tm = (t0 + t1) * 0.5;
        const x1 = gp.botR + (gp.botL - gp.botR) * t1;
        const y1 = gp.botYR + (gp.botYL - gp.botYR) * t1;
        const xm = gp.botR + (gp.botL - gp.botR) * tm;
        const ym = gp.botYR + (gp.botYL - gp.botYR) * tm + 18;
        pts.push(`Q ${f(xm)} ${f(ym)} ${f(x1)} ${f(y1)}`);
        laceDots.push(`<circle cx="${f(xm)}" cy="${f(ym - 10)}" r="2.2" fill="#FFFFFF" opacity="0.88"/>`);
      }
      hemPath = pts.join(' ');
      lacePath = `
        <path d="M ${f(gp.botR)} ${f(gp.botYR)} ${hemPath}" stroke="#26F3FF" stroke-width="2.2" fill="none" opacity="0.92"/>
        <path d="M ${f(gp.botR)} ${f(gp.botYR - 10)} L ${f(gp.botL)} ${f(gp.botYL - 10)}" stroke="#FFE6F7" stroke-width="1.4" stroke-dasharray="5 6" opacity="0.68"/>
        ${laceDots.join('')}`;
    }

    const shapePath = `M ${f(gp.topL)} ${f(gp.py)} L ${f(gp.topR)} ${f(gp.py)} Q ${f((gp.topR + gp.botR) * 0.5 + 14)} ${f(midY)} ${f(gp.botR)} ${f(gp.botYR)} ${hemPath} Q ${f((gp.topL + gp.botL) * 0.5 - 14)} ${f(midY)} ${f(gp.topL)} ${f(gp.py)} Z`;

    registerLayer({
      name: gp.name,
      x: gp.px,
      y: gp.py,
      zIndex: gp.z,
      parent: gp.parent,
      region: 'gown',
      comment: gp.comment,
      bounds: { minX, minY, maxX, maxY },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_g" x1="0" y1="${f(gradTopY)}" x2="0" y2="${f(gradBotY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#A56BFF" stop-opacity="0.82"/>
          <stop offset="38%" stop-color="#FF3EC0" stop-opacity="0.72"/>
          <stop offset="72%" stop-color="#3D7BFF" stop-opacity="0.68"/>
          <stop offset="100%" stop-color="#26F3FF" stop-opacity="0.66"/>
        </linearGradient>
        <linearGradient id="${uid}_fd" x1="${f(minX)}" y1="0" x2="${f(maxX)}" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFE6F7" stop-opacity="0.28"/>
          <stop offset="50%" stop-color="#A56BFF" stop-opacity="0.06"/>
          <stop offset="100%" stop-color="#FFE6F7" stop-opacity="0.28"/>
        </linearGradient>
        ${galaxyStarPattern(`${uid}_st`)}
        ${blurFilter(`${uid}_nb`, 14)}
        <clipPath id="${uid}_cp"><path d="${shapePath}"/></clipPath>
      </defs>
      <path d="${shapePath}" fill="url(#${uid}_g)" stroke="#26F3FF" stroke-width="1.8" stroke-linejoin="round"/>
      <g clip-path="url(#${uid}_cp)">
        <!-- Soft nebula clouds -->
        <ellipse cx="${f(midX - 28)}" cy="${f(midY - 35)}" rx="95" ry="125" fill="${gp.nebulaColor}" opacity="0.34" filter="url(#${uid}_nb)"/>
        <ellipse cx="${f(midX + 34)}" cy="${f(midY + 45)}" rx="85" ry="110" fill="#26F3FF" opacity="0.26" filter="url(#${uid}_nb)"/>
        <!-- Lighter pink-white fold lining & soft curved folds -->
        <path d="${shapePath}" fill="url(#${uid}_fd)"/>
        <path d="M ${f(gp.topL * 0.68 + gp.topR * 0.32)} ${f(gp.py + 8)} Q ${f(midX - 24)} ${f(midY)} ${f(gp.botL * 0.68 + gp.botR * 0.32)} ${f((gp.botYL + gp.botYR) * 0.5 - 8)} M ${f(gp.topL * 0.32 + gp.topR * 0.68)} ${f(gp.py + 8)} Q ${f(midX + 24)} ${f(midY)} ${f(gp.botL * 0.32 + gp.botR * 0.68)} ${f((gp.botYL + gp.botYR) * 0.5 - 8)}" stroke="#FFE6F7" stroke-width="2" stroke-linecap="round" opacity="0.44"/>
        <!-- Dense galaxy starfield -->
        <rect x="${f(minX)}" y="${f(minY)}" width="${f(maxX - minX)}" height="${f(maxY - minY)}" fill="url(#${uid}_st)"/>
        ${sparkleStar(midX - 22, midY - 40, 9.5, '#FFFFFF', 0.94)}
        ${sparkleStar(midX + 28, midY + 48, 7.5, '#26F3FF', 0.9)}
        ${lacePath}
      </g>`,
    });

    registerLayer({
      name: `${gp.name}_glow`,
      x: gp.px,
      y: gp.py,
      zIndex: gp.glowZ,
      parent: gp.name,
      region: 'glow',
      glow: true,
      bounds: { minX: minX - 20, minY: minY - 20, maxX: maxX + 20, maxY: maxY + 20 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(gp.topL)} ${f(gp.py)} Q ${f((gp.topL + gp.botL) * 0.5 - 14)} ${f(midY)} ${f(gp.botL)} ${f(gp.botYL)}" stroke="#26F3FF" stroke-width="3.2" stroke-linecap="round" opacity="0.72"/>
        <path d="M ${f(gp.topR)} ${f(gp.py)} Q ${f((gp.topR + gp.botR) * 0.5 + 14)} ${f(midY)} ${f(gp.botR)} ${f(gp.botYR)}" stroke="#FF3EC0" stroke-width="3" stroke-linecap="round" opacity="0.68"/>
        ${gp.scallop ? `<path d="M ${f(gp.botR)} ${f(gp.botYR)} ${hemPath}" stroke="#26F3FF" stroke-width="4" stroke-linecap="round" opacity="0.82"/>` : ''}
        ${sparkleStar(midX - 22, midY - 40, 11, '#FFFFFF', 0.88)}
      </g>`,
    });
  }

  // 2a. GOWN BACK TRAIN (3 segments x L/C/R, z: 6..11, behind legs)
  const backTopY = waistY + 12;
  const backSeg1Bot = -1320;
  const backSeg2Top = backSeg1Bot - 0.08 * H;
  const backSeg2Bot = -700;
  const backSeg3Top = backSeg2Bot - 0.08 * H;
  const backSeg3Bot = gownBackHemY;

  const backPanels: GownPanelCfg[] = [
    {
      name: 'gown_back_C_1', parent: 'pelvis', z: 6, glowZ: 150,
      px: 0, py: backTopY, topL: -145, topR: 145, botL: -175, botR: 175, botYL: backSeg1Bot, botYR: backSeg1Bot,
      nebulaColor: '#FF3EC0',
      comment: 'pivot_gown_back_C_1: top-edge center train pivot behind belt',
    },
    {
      name: 'gown_back_C_2', parent: 'gown_back_C_1', z: 7, glowZ: 151,
      px: 0, py: backSeg2Top, topL: -172, topR: 172, botL: -210, botR: 210, botYL: backSeg2Bot, botYR: backSeg2Bot,
      nebulaColor: '#A56BFF',
      comment: 'pivot_gown_back_C_2: mid center train overlap 0.08H',
    },
    {
      name: 'gown_back_C_3', parent: 'gown_back_C_2', z: 8, glowZ: 151,
      px: 0, py: backSeg3Top, topL: -206, topR: 206, botL: -245, botR: 245, botYL: backSeg3Bot, botYR: backSeg3Bot,
      scallop: true, nebulaColor: '#FF3EC0',
      comment: 'pivot_gown_back_C_3: scalloped lace hem at 7.2H',
    },
  ];

  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';
    const ord = (a: number, b: number) => (s === 1 ? [a, b] : [-b, -a]);
    const [t1L, t1R] = ord(75, 225);
    const [b1L, b1R] = ord(115, 320);
    const [t2L, t2R] = ord(112, 315);
    const [b2L, b2R] = ord(148, 415);
    const [t3L, t3R] = ord(145, 410);
    const [b3L, b3R] = ord(170, 484);

    backPanels.push(
      {
        name: `gown_back_${suf}_1`, parent: 'pelvis', z: 9, glowZ: 150,
        px: 155 * s, py: backTopY, topL: t1L, topR: t1R, botL: b1L, botR: b1R, botYL: backSeg1Bot, botYR: backSeg1Bot,
        nebulaColor: '#A56BFF',
        comment: `pivot_gown_back_${suf}_1: upper back train top-edge pivot`,
      },
      {
        name: `gown_back_${suf}_2`, parent: `gown_back_${suf}_1`, z: 10, glowZ: 151,
        px: 215 * s, py: backSeg2Top, topL: t2L, topR: t2R, botL: b2L, botR: b2R, botYL: backSeg2Bot, botYR: backSeg2Bot,
        nebulaColor: '#FF3EC0',
        comment: `pivot_gown_back_${suf}_2: mid back train overlap 0.08H`,
      },
      {
        name: `gown_back_${suf}_3`, parent: `gown_back_${suf}_2`, z: 11, glowZ: 151,
        px: 275 * s, py: backSeg3Top, topL: t3L, topR: t3R, botL: b3L, botR: b3R, botYL: backSeg3Bot, botYR: backSeg3Bot,
        scallop: true, nebulaColor: '#A56BFF',
        comment: `pivot_gown_back_${suf}_3: scalloped lace back train reaching 7.2H`,
      }
    );
  }

  for (const gp of backPanels) {
    emitGalaxyGownPanel(gp, backTopY, gownBackHemY);
  }

  // 2b. GOWN SIDE FLOW (2 segments per side: gown_side_L/R_1 & _2)
  const sideSeg1Bot = -1140;
  const sideSeg2Top = sideSeg1Bot - 0.08 * H;
  const sideSeg2Bot = -360;
  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';
    const ord = (a: number, b: number) => (s === 1 ? [a, b] : [-b, -a]);
    const [st1L, st1R] = ord(152, 232);
    const [sb1L, sb1R] = ord(238, 372);
    const [st2L, st2R] = ord(234, 368);
    const [sb2L, sb2R] = ord(305, 456);

    emitGalaxyGownPanel(
      {
        name: `gown_side_${suf}_1`, parent: 'pelvis', z: 14, glowZ: 152,
        px: 192 * s, py: backTopY, topL: st1L, topR: st1R, botL: sb1L, botR: sb1R, botYL: sideSeg1Bot, botYR: sideSeg1Bot,
        nebulaColor: '#FF3EC0',
        comment: `pivot_gown_side_${suf}_1: upper hi-low side drape top-edge pivot`,
      },
      backTopY,
      sideSeg2Bot
    );
    emitGalaxyGownPanel(
      {
        name: `gown_side_${suf}_2`, parent: `gown_side_${suf}_1`, z: 15, glowZ: 153,
        px: 302 * s, py: sideSeg2Top, topL: st2L, topR: st2R, botL: sb2L, botR: sb2R,
        botYL: s === 1 ? sideSeg2Bot - 65 : sideSeg2Bot,
        botYR: s === 1 ? sideSeg2Bot : sideSeg2Bot - 65,
        scallop: true, nebulaColor: '#A56BFF',
        comment: `pivot_gown_side_${suf}_2: lower hi-low side drape sweeping toward ankle`,
      },
      backTopY,
      sideSeg2Bot
    );
  }

  // -------------------------------------------------------------------------
  // 3. PELVIS (1.10H = 484px) & HIP PLATES (Lavender-Silver + Cyan Piping)
  // -------------------------------------------------------------------------
  const pelvisPath = `M ${f(-waistHalf)} ${f(waistY + 25)}
    C ${f(-waistHalf - 46)} ${f(waistY + 135)} ${f(-hipHalf)} ${f(hipY - 48)} ${f(-hipHalf)} ${f(hipY + 12)}
    C ${f(-hipHalf)} ${f(crotchY - 12)} ${f(-0.36 * H)} ${f(crotchY + 14)} ${f(-0.14 * H)} ${f(crotchY + 8)}
    L 0 ${f(crotchY + 4)} L ${f(0.14 * H)} ${f(crotchY + 8)}
    C ${f(0.36 * H)} ${f(crotchY + 14)} ${f(hipHalf)} ${f(crotchY - 12)} ${f(hipHalf)} ${f(hipY + 12)}
    C ${f(hipHalf)} ${f(hipY - 48)} ${f(waistHalf + 46)} ${f(waistY + 135)} ${f(waistHalf)} ${f(waistY + 25)} Z`;

  registerLayer({
    name: 'pelvis',
    x: 0,
    y: hipY,
    zIndex: 46,
    parent: 'root',
    region: 'torso',
    comment: 'Joint pivot: center pelvis/root hip frame (width 1.10H)',
    bounds: { minX: -275, minY: waistY - 15, maxX: 275, maxY: crotchY + 45 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_pl" x1="-242" y1="${f(hipY)}" x2="242" y2="${f(hipY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0E1F7A"/>
        <stop offset="28%" stop-color="#1B3FB8"/>
        <stop offset="50%" stop-color="#2D6BFF"/>
        <stop offset="72%" stop-color="#1B3FB8"/>
        <stop offset="100%" stop-color="#0E1F7A"/>
      </linearGradient>
      ${nanoMeshPattern(`${uid}_nm`, 0.22)}
      ${aoFilter(`${uid}_ao`, 5)}
      ${specFilter(`${uid}_sp`, 2)}
      <clipPath id="${uid}_cp"><path d="${pelvisPath}"/></clipPath>
    </defs>
    <path d="${pelvisPath}" fill="url(#${uid}_pl)" stroke="#101B5C" stroke-width="1.6"/>
    <g clip-path="url(#${uid}_cp)">
      <path d="${pelvisPath}" fill="url(#${uid}_nm)"/>
      <path d="M -230 ${f(hipY)} L 230 ${f(hipY)}" stroke="#080D36" stroke-width="26" opacity="0.22" filter="url(#${uid}_ao)"/>
      <path d="M -110 ${f(waistY + 80)} L -40 ${f(crotchY - 40)}" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" opacity="0.34" filter="url(#${uid}_sp)"/>
      <path d="M ${f(-waistHalf + 18)} ${f(waistY + 75)} C -122 ${f(hipY - 18)} -64 ${f(hipY + 45)} 0 ${f(crotchY - 6)} C 64 ${f(hipY + 45)} 122 ${f(hipY - 18)} ${f(waistHalf - 18)} ${f(waistY + 75)}" stroke="#00F0FF" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M ${f(-waistHalf + 26)} ${f(waistY + 95)} C -112 ${f(hipY - 12)} -56 ${f(hipY + 52)} 0 ${f(crotchY + 4)} C 56 ${f(hipY + 52)} 112 ${f(hipY - 12)} ${f(waistHalf - 26)} ${f(waistY + 95)}" stroke="#FF3EC0" stroke-width="1.8" stroke-linecap="round" opacity="0.82"/>
    </g>`,
  });

  registerLayer({
    name: 'pelvis_glow',
    x: 0,
    y: hipY,
    zIndex: 170,
    parent: 'pelvis',
    region: 'glow',
    glow: true,
    bounds: { minX: -275, minY: waistY - 15, maxX: 275, maxY: crotchY + 45 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 8)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M ${f(-waistHalf + 18)} ${f(waistY + 75)} C -122 ${f(hipY - 18)} -64 ${f(hipY + 45)} 0 ${f(crotchY - 6)} C 64 ${f(hipY + 45)} 122 ${f(hipY - 18)} ${f(waistHalf - 18)} ${f(waistY + 75)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
    </g>`,
  });

  const hipPivotX = 128;
  const hipPivotY = crotchY + 48;
  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';
    registerLayer({
      name: `hip_plate_${suf}`,
      x: hipPivotX * s,
      y: hipPivotY,
      zIndex: 48,
      parent: 'pelvis',
      region: 'torso',
      comment: `Joint pivot: hip_plate_${suf} overlapping thigh ball by 0.12H`,
      bounds: s === 1
        ? { minX: 70, minY: hipY - 95, maxX: 292, maxY: crotchY + 135 }
        : { minX: -292, minY: hipY - 95, maxX: -70, maxY: crotchY + 135 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_hp" x1="${f(110 * s)}" y1="${f(hipY - 65)}" x2="${f(255 * s)}" y2="${f(crotchY + 95)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#E6DDFF"/>
          <stop offset="42%" stop-color="#A56BFF"/>
          <stop offset="100%" stop-color="#2D6BFF"/>
        </linearGradient>
        ${specFilter(`${uid}_sp`, 2)}
      </defs>
      <path d="M ${f(134 * s)} ${f(hipY - 72)} C ${f(214 * s)} ${f(hipY - 45)} ${f(256 * s)} ${f(hipY + 15)} ${f(262 * s)} ${f(crotchY + 86)} C ${f(216 * s)} ${f(crotchY + 108)} ${f(152 * s)} ${f(crotchY + 62)} ${f(98 * s)} ${f(crotchY - 2)} C ${f(112 * s)} ${f(hipY - 12)} ${f(124 * s)} ${f(hipY - 45)} ${f(134 * s)} ${f(hipY - 72)} Z" fill="url(#${uid}_hp)" stroke="#00F0FF" stroke-width="2" stroke-linejoin="round"/>
      <path d="M ${f(142 * s)} ${f(hipY - 38)} C ${f(195 * s)} ${f(hipY + 6)} ${f(226 * s)} ${f(crotchY + 30)} ${f(238 * s)} ${f(crotchY + 72)}" stroke="#FFD23F" stroke-width="2" stroke-linecap="round"/>
      <path d="M ${f(152 * s)} ${f(hipY - 42)} L ${f(228 * s)} ${f(crotchY + 25)}" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_sp)"/>`,
    });

    registerLayer({
      name: `hip_plate_${suf}_glow`,
      x: hipPivotX * s,
      y: hipPivotY,
      zIndex: 171,
      parent: `hip_plate_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 70, minY: hipY - 95, maxX: 292, maxY: crotchY + 135 }
        : { minX: -292, minY: hipY - 95, maxX: -70, maxY: crotchY + 135 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 7)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(262 * s)} ${f(crotchY + 86)} C ${f(216 * s)} ${f(crotchY + 108)} ${f(152 * s)} ${f(crotchY + 62)} ${f(98 * s)} ${f(crotchY - 2)}" stroke="#00F0FF" stroke-width="5" stroke-linecap="round" opacity="0.82"/>
      </g>`,
    });
  }

  // -------------------------------------------------------------------------
  // 4. HI-LOW GOWN FRONT PANELS (z: 54..58, IN FRONT OF LEGS, SHORT OPEN HI-LOW)
  //    Ends mid-thigh to upper knee (-902 outer, rising diagonally to -1158 center)
  // -------------------------------------------------------------------------
  const frontTopY = waistY + 10;
  const frontSeg1Bot = -1610;
  const frontSeg2Top = frontSeg1Bot - 0.08 * H;
  const frontSeg2Bot = -1260;
  const frontSeg3Top = frontSeg2Bot - 0.08 * H;

  const frontPanels: GownPanelCfg[] = [];
  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';
    const ord = (a: number, b: number) => (s === 1 ? [a, b] : [-b, -a]);
    const [t1L, t1R] = ord(36, 178);
    const [b1L, b1R] = ord(112, 276);
    const [t2L, t2R] = ord(108, 272);
    const [b2L, b2R] = ord(185, 355);
    const [t3L, t3R] = ord(180, 350);
    const [b3L, b3R] = ord(226, 412);

    // Inner side is higher (-1158), outer side is lower (-902) for crisp hi-low diagonal hem!
    const botYL = s === 1 ? gownFrontInnerHemY : gownFrontOuterHemY;
    const botYR = s === 1 ? gownFrontOuterHemY : gownFrontInnerHemY;

    frontPanels.push(
      {
        name: `gown_front_${suf}_1`, parent: 'pelvis', z: 54, glowZ: 172,
        px: 108 * s, py: frontTopY, topL: t1L, topR: t1R, botL: b1L, botR: b1R, botYL: frontSeg1Bot, botYR: frontSeg1Bot,
        nebulaColor: '#FF3EC0',
        comment: `pivot_gown_front_${suf}_1: hi-low front peplum-skirt top-edge pivot`,
      },
      {
        name: `gown_front_${suf}_2`, parent: `gown_front_${suf}_1`, z: 56, glowZ: 173,
        px: 192 * s, py: frontSeg2Top, topL: t2L, topR: t2R, botL: b2L, botR: b2R, botYL: frontSeg2Bot, botYR: frontSeg2Bot,
        nebulaColor: '#A56BFF',
        comment: `pivot_gown_front_${suf}_2: mid hi-low front panel overlap 0.08H`,
      },
      {
        name: `gown_front_${suf}_3`, parent: `gown_front_${suf}_2`, z: 58, glowZ: 174,
        px: 265 * s, py: frontSeg3Top, topL: t3L, topR: t3R, botL: b3L, botR: b3R, botYL, botYR,
        scallop: true, nebulaColor: '#FF3EC0',
        comment: `pivot_gown_front_${suf}_3: diagonal scalloped hi-low hem clear of knee guards`,
      }
    );
  }

  for (const gp of frontPanels) {
    emitGalaxyGownPanel(gp, frontTopY, gownFrontOuterHemY);
  }

  // New Layer: `gown_shimmer` (diagonal iridescent shimmer band across hi-low gown)
  registerLayer({
    name: 'gown_shimmer',
    x: 0,
    y: hipY,
    zIndex: 60,
    parent: 'pelvis',
    region: 'gown',
    comment: 'Iridescent shimmer sweep across hi-low galaxy gown for subtle idle animation',
    bounds: { minX: -430, minY: waistY, maxX: 430, maxY: gownFrontOuterHemY + 25 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_sh" x1="-380" y1="${f(waistY + 120)}" x2="360" y2="${f(gownFrontOuterHemY - 80)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#26F3FF" stop-opacity="0"/>
        <stop offset="38%" stop-color="#26F3FF" stop-opacity="0.22"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="0.32"/>
        <stop offset="62%" stop-color="#FF3EC0" stop-opacity="0.22"/>
        <stop offset="100%" stop-color="#A56BFF" stop-opacity="0"/>
      </linearGradient>
      ${specFilter(`${uid}_bl`, 10)}
    </defs>
    <g filter="url(#${uid}_bl)">
      <path d="M -385 ${f(gownFrontOuterHemY - 120)} L -195 ${f(gownFrontOuterHemY - 185)} L 365 ${f(waistY + 180)} L 210 ${f(waistY + 120)} Z" fill="url(#${uid}_sh)" opacity="0.65"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 5. WAIST CORSET (height 0.35H = 154px, overlapping chest & pelvis by 0.10H)
  // -------------------------------------------------------------------------
  const corsetHalfH = 0.175 * H;
  const corsetTopY = waistY - corsetHalfH;
  const corsetBotY = waistY + corsetHalfH;
  const corsetPath = `M ${f(-waistHalf - 16)} ${f(corsetTopY)} C ${f(-waistHalf + 4)} ${f(waistY)} ${f(-waistHalf - 18)} ${f(corsetBotY)} ${f(-waistHalf - 18)} ${f(corsetBotY)} Q 0 ${f(corsetBotY + 18)} ${f(waistHalf + 18)} ${f(corsetBotY)} C ${f(waistHalf + 18)} ${f(corsetBotY)} ${f(waistHalf - 4)} ${f(waistY)} ${f(waistHalf + 16)} ${f(corsetTopY)} Q 0 ${f(corsetTopY + 14)} ${f(-waistHalf - 16)} ${f(corsetTopY)} Z`;

  registerLayer({
    name: 'waist_corset',
    x: 0,
    y: waistY,
    zIndex: 64,
    parent: 'pelvis',
    region: 'torso',
    comment: 'Joint pivot: spine/waist corset center at 3.0H overlapping chest and pelvis by 0.10H',
    bounds: { minX: -205, minY: corsetTopY - 18, maxX: 205, maxY: corsetBotY + 18 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_wc" x1="${f(-waistHalf)}" y1="${f(waistY)}" x2="${f(waistHalf)}" y2="${f(waistY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0E1F7A"/>
        <stop offset="28%" stop-color="#1B3FB8"/>
        <stop offset="50%" stop-color="#2D6BFF"/>
        <stop offset="72%" stop-color="#1B3FB8"/>
        <stop offset="100%" stop-color="#0E1F7A"/>
      </linearGradient>
      ${specFilter(`${uid}_sp`, 2)}
      <clipPath id="${uid}_cp"><path d="${corsetPath}"/></clipPath>
    </defs>
    <path d="${corsetPath}" fill="url(#${uid}_wc)" stroke="#101B5C" stroke-width="1.6"/>
    <g clip-path="url(#${uid}_cp)">
      <!-- Lavender-silver side corset trim -->
      <path d="M ${f(-waistHalf - 12)} ${f(corsetTopY)} L ${f(-waistHalf + 34)} ${f(corsetTopY + 10)} L ${f(-waistHalf + 30)} ${f(corsetBotY + 4)} L ${f(-waistHalf - 16)} ${f(corsetBotY)}" fill="#C7B8FF" opacity="0.38"/>
      <path d="M ${f(waistHalf + 12)} ${f(corsetTopY)} L ${f(waistHalf - 34)} ${f(corsetTopY + 10)} L ${f(waistHalf - 30)} ${f(corsetBotY + 4)} L ${f(waistHalf + 16)} ${f(corsetBotY)}" fill="#C7B8FF" opacity="0.38"/>
      <path d="M ${f(-waistHalf + 12)} ${f(waistY - 38)} Q 0 ${f(waistY - 22)} ${f(waistHalf - 12)} ${f(waistY - 38)} M ${f(-waistHalf + 14)} ${f(waistY - 8)} Q 0 ${f(waistY + 8)} ${f(waistHalf - 14)} ${f(waistY - 8)} M ${f(-waistHalf + 10)} ${f(waistY + 22)} Q 0 ${f(waistY + 38)} ${f(waistHalf - 10)} ${f(waistY + 22)}" stroke="#00F0FF" stroke-width="2" opacity="0.82"/>
      <path d="M -32 ${f(corsetTopY + 18)} L -22 ${f(corsetBotY - 12)}" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_sp)"/>
    </g>`,
  });

  registerLayer({
    name: 'waist_corset_glow',
    x: 0,
    y: waistY,
    zIndex: 175,
    parent: 'waist_corset',
    region: 'glow',
    glow: true,
    bounds: { minX: -205, minY: corsetTopY - 18, maxX: 205, maxY: corsetBotY + 18 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 6)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M ${f(-waistHalf + 10)} ${f(waistY - 22)} Q 0 ${f(waistY - 8)} ${f(waistHalf - 10)} ${f(waistY - 22)}" stroke="#00F0FF" stroke-width="4.5" stroke-linecap="round" opacity="0.78"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 6. TORSO (Bright Glossy Cobalt + Nano-Mesh + Lavender Trim + Curved Piping)
  // -------------------------------------------------------------------------
  const torsoBotY = waistY + 0.04 * H;
  const torsoPath = `M -98 ${f(collarTopY + 16)}
    C -156 ${f(collarTopY + 22)} ${f(-shoulderHalf + 22)} ${f(shoulderY - 12)} ${f(-shoulderHalf)} ${f(shoulderY + 22)}
    C ${f(-shoulderHalf + 18)} ${f(shoulderY + 108)} ${f(-bustHalf)} ${f(bustY - 35)} ${f(-bustHalf)} ${f(bustY + 18)}
    C ${f(-bustHalf + 18)} ${f(bustY + 135)} ${f(-waistHalf - 8)} ${f(waistY - 140)} ${f(-waistHalf)} ${f(torsoBotY)}
    Q 0 ${f(torsoBotY + 22)} ${f(waistHalf)} ${f(torsoBotY)}
    C ${f(waistHalf + 8)} ${f(waistY - 140)} ${f(bustHalf - 18)} ${f(bustY + 135)} ${f(bustHalf)} ${f(bustY + 18)}
    C ${f(bustHalf)} ${f(bustY - 35)} ${f(shoulderHalf - 18)} ${f(shoulderY + 108)} ${f(shoulderHalf)} ${f(shoulderY + 22)}
    C ${f(shoulderHalf - 22)} ${f(shoulderY - 12)} 156 ${f(collarTopY + 22)} 98 ${f(collarTopY + 16)}
    Q 0 ${f(collarTopY + 48)} -98 ${f(collarTopY + 16)} Z`;

  registerLayer({
    name: 'torso',
    x: 0,
    y: waistY - 0.1 * H,
    zIndex: 66,
    parent: 'waist_corset',
    region: 'torso',
    comment: 'Joint pivot: upper torso pivot overlapping waist_corset by 0.10H',
    bounds: { minX: -315, minY: collarTopY - 20, maxX: 315, maxY: torsoBotY + 25 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_bd" x1="${f(-bustHalf)}" y1="${f(shoulderY)}" x2="${f(bustHalf)}" y2="${f(waistY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#0E1F7A"/>
        <stop offset="28%" stop-color="#1B3FB8"/>
        <stop offset="50%" stop-color="#2D6BFF"/>
        <stop offset="74%" stop-color="#1B3FB8"/>
        <stop offset="100%" stop-color="#0E1F7A"/>
      </linearGradient>
      <linearGradient id="${uid}_lav" x1="0" y1="${f(shoulderY)}" x2="0" y2="${f(waistY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#ECE6FF"/>
        <stop offset="50%" stop-color="#B8A6FF"/>
        <stop offset="100%" stop-color="#5E4BB8"/>
      </linearGradient>
      ${nanoMeshPattern(`${uid}_nm`, 0.24)}
      ${aoFilter(`${uid}_ao`, 5)}
      ${specFilter(`${uid}_sp`, 2)}
      ${rimFilter(`${uid}_rm`, 3)}
      <clipPath id="${uid}_cp"><path d="${torsoPath}"/></clipPath>
    </defs>
    <path d="${torsoPath}" fill="url(#${uid}_bd)" stroke="#101B5C" stroke-width="1.6" stroke-linejoin="round"/>
    <g clip-path="url(#${uid}_cp)">
      <path d="${torsoPath}" fill="url(#${uid}_nm)"/>
      <!-- Neat V-shaped opening line below mandarin collar -->
      <path d="M -52 ${f(collarTopY + 22)} L 0 ${f(coreY - 48)} L 52 ${f(collarTopY + 22)}" stroke="#00F0FF" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>
      <!-- Lavender-silver chest side trim plates (like reference) -->
      <path d="M -218 ${f(shoulderY + 34)} C -168 ${f(bustY - 38)} -152 ${f(bustY + 108)} -108 ${f(waistY - 32)} L -142 ${f(waistY - 12)} C -186 ${f(bustY + 115)} -210 ${f(bustY - 15)} -246 ${f(shoulderY + 55)} Z" fill="url(#${uid}_lav)" opacity="0.72" stroke="#00F0FF" stroke-width="1.4"/>
      <path d="M 218 ${f(shoulderY + 34)} C 168 ${f(bustY - 38)} 152 ${f(bustY + 108)} 108 ${f(waistY - 32)} L 142 ${f(waistY - 12)} C 186 ${f(bustY + 115)} 210 ${f(bustY - 15)} 246 ${f(shoulderY + 55)} Z" fill="url(#${uid}_lav)" opacity="0.72" stroke="#00F0FF" stroke-width="1.4"/>
      <!-- Soft AO shadow in rib & under-bust crevices -->
      <path d="M -165 ${f(bustY + 95)} C -105 ${f(bustY + 150)} -45 ${f(bustY + 165)} 0 ${f(bustY + 152)} C 45 ${f(bustY + 165)} 105 ${f(bustY + 150)} 165 ${f(bustY + 95)}" stroke="#080D36" stroke-width="18" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_ao)"/>
      <!-- Glossy upper-left specular highlight streaks -->
      <path d="M -150 ${f(shoulderY + 35)} Q -82 ${f(shoulderY + 75)} -45 ${f(coreY - 45)}" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity="0.48" filter="url(#${uid}_sp)"/>
      <path d="M -98 ${f(bustY + 145)} L -78 ${f(waistY - 28)}" stroke="#FFFFFF" stroke-width="9" stroke-linecap="round" opacity="0.38" filter="url(#${uid}_sp)"/>
      <!-- Curved panel piping (cyan primary + thin magenta secondary + branching circuits) -->
      <path d="M -184 ${f(shoulderY + 62)} C -148 ${f(bustY - 62)} -92 ${f(bustY - 60)} -52 ${f(coreY - 6)} M 184 ${f(shoulderY + 62)} C 148 ${f(bustY - 62)} 92 ${f(bustY - 60)} 52 ${f(coreY - 6)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>
      <path d="M -178 ${f(shoulderY + 74)} C -142 ${f(bustY - 48)} -88 ${f(bustY - 48)} -56 ${f(coreY + 4)} M 178 ${f(shoulderY + 74)} C 142 ${f(bustY - 48)} 88 ${f(bustY - 48)} 56 ${f(coreY + 4)}" stroke="#FF3EC0" stroke-width="1.6" stroke-linecap="round" opacity="0.88"/>
      <path d="M -188 ${f(bustY + 55)} C -144 ${f(bustY + 132)} -78 ${f(bustY + 162)} -16 ${f(bustY + 184)} L -110 ${f(waistY - 12)} M 188 ${f(bustY + 55)} C 144 ${f(bustY + 132)} 78 ${f(bustY + 162)} 16 ${f(bustY + 184)} L 110 ${f(waistY - 12)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Tiny branching circuit traces -->
      <path d="M -78 ${f(bustY + 166)} L -44 ${f(waistY - 120)} L -44 ${f(waistY - 45)} M 78 ${f(bustY + 166)} L 44 ${f(waistY - 120)} L 44 ${f(waistY - 45)}" stroke="#26F3FF" stroke-width="1.8" stroke-linecap="round" opacity="0.8"/>
      <circle cx="-44" cy="${f(waistY - 45)}" r="3.2" fill="#FF3EC0"/>
      <circle cx="44" cy="${f(waistY - 45)}" r="3.2" fill="#FF3EC0"/>
      <!-- Thin cyan rim-light along right shadow edge -->
      <path d="M ${f(bustHalf - 4)} ${f(bustY - 10)} C ${f(bustHalf - 16)} ${f(bustY + 125)} ${f(waistHalf + 4)} ${f(waistY - 135)} ${f(waistHalf - 2)} ${f(torsoBotY)}" stroke="#00F0FF" stroke-width="2.2" stroke-linecap="round" opacity="0.72" filter="url(#${uid}_rm)"/>
    </g>`,
  });

  registerLayer({
    name: 'torso_glow',
    x: 0,
    y: waistY - 0.1 * H,
    zIndex: 176,
    parent: 'torso',
    region: 'glow',
    glow: true,
    bounds: { minX: -315, minY: collarTopY - 20, maxX: 315, maxY: torsoBotY + 25 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 8)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M -184 ${f(shoulderY + 62)} C -148 ${f(bustY - 62)} -92 ${f(bustY - 60)} -52 ${f(coreY - 6)} M 184 ${f(shoulderY + 62)} C 148 ${f(bustY - 62)} 92 ${f(bustY - 60)} 52 ${f(coreY - 6)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
      <path d="M -188 ${f(bustY + 55)} C -144 ${f(bustY + 132)} -78 ${f(bustY + 162)} -16 ${f(bustY + 184)} L -110 ${f(waistY - 12)} M 188 ${f(bustY + 55)} C 144 ${f(bustY + 132)} 78 ${f(bustY + 162)} 16 ${f(bustY + 184)} L 110 ${f(waistY - 12)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
    </g>`,
  });

  // New Layer: `suit_sheen` (diagonal holographic iridescent sheen sweeping across chest & thighs)
  registerLayer({
    name: 'suit_sheen',
    x: 0,
    y: waistY,
    zIndex: 71,
    parent: 'pelvis',
    region: 'torso',
    comment: 'Holographic iridescent sheen sweeping diagonally across chest and thighs',
    bounds: { minX: -275, minY: shoulderY, maxX: 275, maxY: ANCHOR.KNEE_Y + 30 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_ir" x1="-220" y1="${f(shoulderY + 80)}" x2="220" y2="${f(ANCHOR.KNEE_Y - 100)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#26F3FF" stop-opacity="0"/>
        <stop offset="28%" stop-color="#26F3FF" stop-opacity="0.22"/>
        <stop offset="46%" stop-color="#A56BFF" stop-opacity="0.24"/>
        <stop offset="62%" stop-color="#FF3EC0" stop-opacity="0.2"/>
        <stop offset="100%" stop-color="#26F3FF" stop-opacity="0"/>
      </linearGradient>
      ${specFilter(`${uid}_bl`, 8)}
      <clipPath id="${uid}_cp">
        <path d="${torsoPath}"/>
        <path d="${pelvisPath}"/>
      </clipPath>
    </defs>
    <g clip-path="url(#${uid}_cp)" filter="url(#${uid}_bl)">
      <path d="M -260 ${f(waistY + 140)} L -120 ${f(waistY + 260)} L 250 ${f(shoulderY + 80)} L 120 ${f(shoulderY - 20)} Z" fill="url(#${uid}_ir)" opacity="0.85"/>
    </g>`,
  });

  // Clavicle structural bridge
  registerLayer({
    name: 'clavicle',
    x: 0,
    y: shoulderY,
    zIndex: 68,
    parent: 'torso',
    region: 'torso',
    comment: 'Joint pivot: clavicle structural bridge connecting shoulders to mandarin collar',
    bounds: { minX: -285, minY: collarTopY + 15, maxX: 285, maxY: shoulderY + 75 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_cv" x1="-260" y1="${f(shoulderY)}" x2="260" y2="${f(shoulderY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#2D6BFF"/>
        <stop offset="50%" stop-color="#C7B8FF"/>
        <stop offset="100%" stop-color="#2D6BFF"/>
      </linearGradient>
    </defs>
    <path d="M -258 ${f(shoulderY + 8)} C -175 ${f(collarTopY + 34)} -98 ${f(collarTopY + 38)} -48 ${f(collarTopY + 52)} L 48 ${f(collarTopY + 52)} C 98 ${f(collarTopY + 38)} 175 ${f(collarTopY + 34)} 258 ${f(shoulderY + 8)} L 245 ${f(shoulderY + 42)} C 168 ${f(shoulderY + 12)} 92 ${f(shoulderY - 6)} 0 ${f(shoulderY - 6)} C -92 ${f(shoulderY - 6)} -168 ${f(shoulderY + 12)} -245 ${f(shoulderY + 42)} Z" fill="url(#${uid}_cv)" opacity="0.62" stroke="#00F0FF" stroke-width="1.8"/>`,
  });

  // Bust Shade Overlay (soft 3D Pixar-like volumetric highlights + under-bust AO)
  const bustSpan = 0.17 * H;
  registerLayer({
    name: 'bust_shade',
    x: 0,
    y: bustY,
    zIndex: 70,
    parent: 'torso',
    region: 'torso',
    comment: 'Joint pivot: bust contour shading overlay for subtle breathing motion',
    bounds: { minX: -225, minY: bustY - 120, maxX: 225, maxY: bustY + 135 },
    render: (uid) => `
    <defs>
      <radialGradient id="${uid}_hiL" cx="${f(bustSpan + 6)}" cy="${f(bustY - 22)}" r="92" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.58"/>
        <stop offset="44%" stop-color="#26F3FF" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#2D6BFF" stop-opacity="0"/>
      </radialGradient>
      <radialGradient id="${uid}_hiR" cx="${f(-bustSpan - 6)}" cy="${f(bustY - 22)}" r="92" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0.58"/>
        <stop offset="44%" stop-color="#26F3FF" stop-opacity="0.24"/>
        <stop offset="100%" stop-color="#2D6BFF" stop-opacity="0"/>
      </radialGradient>
      ${aoFilter(`${uid}_ao`, 6)}
    </defs>
    <ellipse cx="${f(-bustSpan - 12)}" cy="${f(bustY - 14)}" rx="84" ry="66" fill="url(#${uid}_hiR)"/>
    <ellipse cx="${f(bustSpan + 12)}" cy="${f(bustY - 14)}" rx="84" ry="66" fill="url(#${uid}_hiL)"/>
    <path d="M ${f(-bustSpan - 82)} ${f(bustY + 26)} C ${f(-bustSpan - 42)} ${f(bustY + 86)} ${f(-bustSpan + 38)} ${f(bustY + 82)} ${f(-26)} ${f(bustY + 46)}" stroke="#080D36" stroke-width="12" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_ao)"/>
    <path d="M ${f(bustSpan + 82)} ${f(bustY + 26)} C ${f(bustSpan + 42)} ${f(bustY + 86)} ${f(bustSpan - 38)} ${f(bustY + 82)} ${f(26)} ${f(bustY + 46)}" stroke="#080D36" stroke-width="12" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_ao)"/>`,
  });

  registerLayer({
    name: 'bust_shade_glow',
    x: 0,
    y: bustY,
    zIndex: 177,
    parent: 'bust_shade',
    region: 'glow',
    glow: true,
    bounds: { minX: -225, minY: bustY - 120, maxX: 225, maxY: bustY + 135 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 10)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M ${f(-bustSpan - 62)} ${f(bustY - 46)} Q ${f(-bustSpan - 8)} ${f(bustY - 68)} ${f(-32)} ${f(bustY - 34)}" stroke="#00F0FF" stroke-width="4.5" stroke-linecap="round" opacity="0.7"/>
      <path d="M ${f(bustSpan + 62)} ${f(bustY - 46)} Q ${f(bustSpan + 8)} ${f(bustY - 68)} ${f(32)} ${f(bustY - 34)}" stroke="#00F0FF" stroke-width="4.5" stroke-linecap="round" opacity="0.7"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 7. LARGER GLOWING DIAMOND CHEST CORE (Inner Star + Outer Ring + Soft Halo)
  // -------------------------------------------------------------------------
  registerLayer({
    name: 'chest_core',
    x: 0,
    y: coreY,
    zIndex: 72,
    parent: 'torso',
    region: 'torso',
    bounds: { minX: -95, minY: coreY - 95, maxX: 95, maxY: coreY + 95 },
    render: (uid) => `
    <defs>
      <radialGradient id="${uid}_cr" cx="0" cy="${f(coreY)}" r="52" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#FFFFFF"/>
        <stop offset="40%" stop-color="#26F3FF"/>
        <stop offset="85%" stop-color="#2D6BFF"/>
        <stop offset="100%" stop-color="#0E1F7A"/>
      </radialGradient>
    </defs>
    <!-- Outer pulsing cyan ring -->
    <circle cx="0" cy="${f(coreY)}" r="66" fill="none" stroke="#00F0FF" stroke-width="2" stroke-dasharray="14 8" opacity="0.75"/>
    <!-- Lavender-silver & gold bezel -->
    <path d="M 0 ${f(coreY - 64)} L 56 ${f(coreY)} L 0 ${f(coreY + 64)} L -56 ${f(coreY)} Z" fill="#101B5C" stroke="#FFD23F" stroke-width="2.8" stroke-linejoin="round"/>
    <path d="M 0 ${f(coreY - 56)} L 49 ${f(coreY)} L 0 ${f(coreY + 56)} L -49 ${f(coreY)} Z" fill="none" stroke="#D8CCFF" stroke-width="1.8"/>
    <!-- Larger glowing cyan-white crystal -->
    <path d="M 0 ${f(coreY - 46)} L 40 ${f(coreY)} L 0 ${f(coreY + 46)} L -40 ${f(coreY)} Z" fill="url(#${uid}_cr)" stroke="#FFFFFF" stroke-width="1.8"/>
    ${sparkleStar(0, coreY, 22, '#FFFFFF', 0.98)}`,
  });

  registerLayer({
    name: 'chest_core_glow',
    x: 0,
    y: coreY,
    zIndex: 178,
    parent: 'chest_core',
    region: 'glow',
    glow: true,
    bounds: { minX: -120, minY: coreY - 120, maxX: 120, maxY: coreY + 120 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 16)}</defs>
    <g filter="url(#${uid}_f)">
      <circle cx="0" cy="${f(coreY)}" r="72" fill="#00F0FF" opacity="0.22"/>
      <path d="M 0 ${f(coreY - 52)} L 46 ${f(coreY)} L 0 ${f(coreY + 52)} L -46 ${f(coreY)} Z" fill="#26F3FF" opacity="0.88"/>
      <circle cx="0" cy="${f(coreY)}" r="22" fill="#FFFFFF" opacity="0.75"/>
    </g>`,
  });

  // -------------------------------------------------------------------------
  // 8. BELT-SASH + SHORT PEPLUM OVERSKIRT FLAPS (Front-L / Front-R)
  // -------------------------------------------------------------------------
  registerLayer({
    name: 'belt',
    x: 0,
    y: waistY,
    zIndex: 74,
    parent: 'waist_corset',
    region: 'torso',
    bounds: { minX: -235, minY: waistY - 70, maxX: 235, maxY: waistY + 195 },
    render: (uid) => `
    <defs>
      <linearGradient id="${uid}_bt" x1="-180" y1="${f(waistY)}" x2="180" y2="${f(waistY)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#A56BFF"/>
        <stop offset="50%" stop-color="#FF3EC0"/>
        <stop offset="100%" stop-color="#A56BFF"/>
      </linearGradient>
      <linearGradient id="${uid}_pp" x1="0" y1="${f(waistY + 15)}" x2="0" y2="${f(waistY + 175)}" gradientUnits="userSpaceOnUse">
        <stop offset="0%" stop-color="#A56BFF" stop-opacity="0.9"/>
        <stop offset="60%" stop-color="#2D6BFF" stop-opacity="0.82"/>
        <stop offset="100%" stop-color="#26F3FF" stop-opacity="0.76"/>
      </linearGradient>
    </defs>
    <!-- Short split peplum overskirt flaps (front-left / front-right) with sheer glowing edge -->
    <path d="M ${f(-waistHalf - 16)} ${f(waistY + 18)} C ${f(-waistHalf - 46)} ${f(waistY + 88)} ${f(-waistHalf - 62)} ${f(waistY + 148)} ${f(-waistHalf - 48)} ${f(waistY + 178)} C -135 ${f(waistY + 155)} -62 ${f(waistY + 115)} -18 ${f(waistY + 62)} Z" fill="url(#${uid}_pp)" stroke="#D8CCFF" stroke-width="2" stroke-linejoin="round"/>
    <path d="M ${f(waistHalf + 16)} ${f(waistY + 18)} C ${f(waistHalf + 46)} ${f(waistY + 88)} ${f(waistHalf + 62)} ${f(waistY + 148)} ${f(waistHalf + 48)} ${f(waistY + 178)} C 135 ${f(waistY + 155)} 62 ${f(waistY + 115)} 18 ${f(waistY + 62)} Z" fill="url(#${uid}_pp)" stroke="#D8CCFF" stroke-width="2" stroke-linejoin="round"/>
    <!-- Layered magenta-violet belt-sash with gold trim -->
    <path d="M ${f(-waistHalf - 12)} ${f(waistY - 34)} C -82 ${f(waistY - 2)} -32 ${f(waistY + 10)} 0 ${f(waistY + 10)} C 32 ${f(waistY + 10)} 82 ${f(waistY - 2)} ${f(waistHalf + 12)} ${f(waistY - 34)} L ${f(waistHalf + 26)} ${f(waistY + 28)} C 94 ${f(waistY + 64)} 40 ${f(waistY + 78)} 0 ${f(waistY + 78)} C -40 ${f(waistY + 78)} -94 ${f(waistY + 64)} ${f(-waistHalf - 26)} ${f(waistY + 28)} Z" fill="url(#${uid}_bt)" stroke="#FFD23F" stroke-width="2.6"/>
    <!-- Central diamond gem buckle -->
    <path d="M 0 ${f(waistY + 2)} L 36 ${f(waistY + 38)} L 0 ${f(waistY + 86)} L -36 ${f(waistY + 38)} Z" fill="#101B5C" stroke="#FFD23F" stroke-width="2.6"/>
    <path d="M 0 ${f(waistY + 14)} L 24 ${f(waistY + 38)} L 0 ${f(waistY + 72)} L -24 ${f(waistY + 38)} Z" fill="#26F3FF" stroke="#FFFFFF" stroke-width="1.6"/>`,
  });

  registerLayer({
    name: 'belt_glow',
    x: 0,
    y: waistY,
    zIndex: 179,
    parent: 'belt',
    region: 'glow',
    glow: true,
    bounds: { minX: -235, minY: waistY - 70, maxX: 235, maxY: waistY + 195 },
    render: (uid) => `
    <defs>${glowFilter(`${uid}_f`, 9)}</defs>
    <g filter="url(#${uid}_f)">
      <path d="M 0 ${f(waistY + 12)} L 28 ${f(waistY + 38)} L 0 ${f(waistY + 74)} L -28 ${f(waistY + 38)} Z" fill="#26F3FF" opacity="0.88"/>
      <path d="M ${f(-waistHalf)} ${f(waistY - 4)} Q 0 ${f(waistY + 42)} ${f(waistHalf)} ${f(waistY - 4)}" stroke="#FF3EC0" stroke-width="4.5" stroke-linecap="round" opacity="0.72"/>
      <path d="M ${f(-waistHalf - 48)} ${f(waistY + 178)} C -135 ${f(waistY + 155)} -62 ${f(waistY + 115)} -18 ${f(waistY + 62)} M ${f(waistHalf + 48)} ${f(waistY + 178)} C 135 ${f(waistY + 155)} 62 ${f(waistY + 115)} 18 ${f(waistY + 62)}" stroke="#26F3FF" stroke-width="3.5" stroke-linecap="round" opacity="0.78"/>
    </g>`,
  });
}
