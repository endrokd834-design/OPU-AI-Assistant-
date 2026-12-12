import {
  ANCHOR,
  H,
  aoFilter,
  carbonWeavePattern,
  f,
  glowFilter,
  nanoMeshPattern,
  registerLayer,
  rimFilter,
  sparkleStar,
  specFilter,
} from './shared';

/**
 * Legs (nano-mesh thigh plates + carbon-weave shin guards + curved cyan/magenta piping),
 * Redesigned Hexagonal Lavender-Silver Knee Guards with Cyan Crystal & Side Lights,
 * Ankle Rings (0.18H wide), and 7-Part 3/4-Turned Futuristic High-Top Sneaker Boots
 * (glossy electric-blue upper, violet panels, lavender-silver heel & toe cap,
 *  two velcro straps with cyan light & gold clasps, glowing laces, thick sole + LEDs).
 */
export function buildLegsAndBootsLayers(): void {
  const crotchY = ANCHOR.CROTCH_Y; // -1584
  const kneeY = ANCHOR.KNEE_Y;     // -836
  const calfY = ANCHOR.CALF_Y;     // -616
  const ankleY = ANCHOR.ANKLE_Y;   // -132
  const soleY = ANCHOR.SOLE_Y;     // 0

  const kneeHalf = 0.17 * H;     // 74.8
  const thighTopHalf = 0.26 * H; // 114.4
  const calfMaxHalf = 0.16 * H;  // 70.4
  const ankleHalf = 0.09 * H;    // 39.6

  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';
    const hipX = 128 * s;
    const hipY = crotchY + 48;
    const kneeX = 104 * s;
    const ankleX = 112 * s;

    // -----------------------------------------------------------------------
    // 1. THIGH (Nano-mesh + Thigh Panel Plates + Glossy Specular + Curved Piping)
    // -----------------------------------------------------------------------
    const outerTop = hipX + thighTopHalf * s;
    const innerTop = hipX - thighTopHalf * s;
    const outerKnee = kneeX + kneeHalf * s;
    const innerKnee = kneeX - kneeHalf * s;
    const midY = (hipY + kneeY) * 0.5;
    const thighPath = `M ${f(innerTop)} ${f(hipY + 12)} C ${f(innerTop - 6 * s)} ${f(hipY - 110)} ${f(outerTop + 6 * s)} ${f(hipY - 110)} ${f(outerTop)} ${f(hipY + 18)} C ${f(outerTop + 6 * s)} ${f(midY - 80)} ${f(outerKnee + 14 * s)} ${f(midY + 90)} ${f(outerKnee)} ${f(kneeY)} Q ${f(kneeX)} ${f(kneeY + 0.08 * H)} ${f(innerKnee)} ${f(kneeY)} C ${f(innerKnee - 14 * s)} ${f(midY + 95)} ${f(innerTop - 16 * s)} ${f(midY - 60)} ${f(innerTop)} ${f(hipY + 12)} Z`;

    registerLayer({
      name: `thigh_${suf}`,
      x: hipX,
      y: hipY,
      zIndex: 30,
      parent: 'pelvis',
      region: 'legs',
      comment: `Joint pivot: hip ball center (radius 0.26H tucked under pelvis & hip_plate_${suf})`,
      bounds: s === 1
        ? { minX: -10, minY: hipY - 145, maxX: 270, maxY: kneeY + 60 }
        : { minX: -270, minY: hipY - 145, maxX: 10, maxY: kneeY + 60 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_th" x1="${f(innerTop)}" y1="${f(midY)}" x2="${f(outerTop)}" y2="${f(midY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0E1F7A"/>
          <stop offset="32%" stop-color="#1B3FB8"/>
          <stop offset="56%" stop-color="#2D6BFF"/>
          <stop offset="86%" stop-color="#1B3FB8"/>
          <stop offset="100%" stop-color="#0E1F7A"/>
        </linearGradient>
        ${nanoMeshPattern(`${uid}_nm`, 0.24)}
        ${aoFilter(`${uid}_ao`, 5)}
        ${specFilter(`${uid}_sp`, 2)}
        ${rimFilter(`${uid}_rm`, 3)}
        <clipPath id="${uid}_cp"><path d="${thighPath}"/></clipPath>
      </defs>
      <path d="${thighPath}" fill="url(#${uid}_th)" stroke="#101B5C" stroke-width="1.6"/>
      <g clip-path="url(#${uid}_cp)">
        <path d="${thighPath}" fill="url(#${uid}_nm)"/>
        <!-- Thigh armor panel plate -->
        <path d="M ${f(outerTop - 16 * s)} ${f(hipY + 115)} L ${f(hipX + 18 * s)} ${f(hipY + 145)} L ${f(kneeX + 14 * s)} ${f(kneeY - 95)} L ${f(outerKnee - 12 * s)} ${f(kneeY - 75)} Z" fill="#A56BFF" opacity="0.24" stroke="#00F0FF" stroke-width="1.4"/>
        <!-- Inner-thigh AO shadow -->
        <path d="M ${f(innerTop + 14 * s)} ${f(hipY + 30)} L ${f(innerKnee + 12 * s)} ${f(kneeY - 30)}" stroke="#080D36" stroke-width="26" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_ao)"/>
        <!-- Glossy specular highlight streak -->
        <path d="M ${f(hipX + 10 * s)} ${f(hipY + 85)} C ${f(hipX + 14 * s)} ${f(midY)} ${f(kneeX + 6 * s)} ${f(kneeY - 165)} ${f(kneeX + 2 * s)} ${f(kneeY - 55)}" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" opacity="0.44" filter="url(#${uid}_sp)"/>
        <!-- Curved cyan & magenta piping + branching trace -->
        <path d="M ${f(outerTop - 26 * s)} ${f(hipY + 35)} C ${f(outerTop - 14 * s)} ${f(midY - 40)} ${f(outerKnee - 10 * s)} ${f(midY + 115)} ${f(outerKnee - 22 * s)} ${f(kneeY - 26)}" stroke="#00F0FF" stroke-width="3.4" stroke-linecap="round"/>
        <path d="M ${f(outerTop - 38 * s)} ${f(hipY + 55)} C ${f(outerTop - 26 * s)} ${f(midY - 35)} ${f(outerKnee - 22 * s)} ${f(midY + 110)} ${f(outerKnee - 32 * s)} ${f(kneeY - 32)}" stroke="#FF3EC0" stroke-width="1.6" stroke-linecap="round" opacity="0.86"/>
        <path d="M ${f(innerTop + 36 * s)} ${f(hipY + 45)} C ${f(innerTop + 42 * s)} ${f(midY)} ${f(innerKnee + 24 * s)} ${f(kneeY - 150)} ${f(innerKnee + 28 * s)} ${f(kneeY - 38)}" stroke="#A56BFF" stroke-width="2.4" stroke-linecap="round" opacity="0.82"/>
        <!-- Thin cyan rim-light on outer thigh edge -->
        <path d="M ${f(outerTop - 2 * s)} ${f(hipY + 40)} C ${f(outerTop + 4 * s)} ${f(midY - 60)} ${f(outerKnee + 10 * s)} ${f(midY + 80)} ${f(outerKnee - 2 * s)} ${f(kneeY - 10)}" stroke="#00F0FF" stroke-width="2" stroke-linecap="round" opacity="0.68" filter="url(#${uid}_rm)"/>
      </g>`,
    });

    registerLayer({
      name: `thigh_${suf}_glow`,
      x: hipX,
      y: hipY,
      zIndex: 188,
      parent: `thigh_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: -10, minY: hipY - 145, maxX: 270, maxY: kneeY + 60 }
        : { minX: -270, minY: hipY - 145, maxX: 10, maxY: kneeY + 60 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(outerTop - 26 * s)} ${f(hipY + 35)} C ${f(outerTop - 14 * s)} ${f(midY - 40)} ${f(outerKnee - 10 * s)} ${f(midY + 115)} ${f(outerKnee - 22 * s)} ${f(kneeY - 26)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 2. CALF (Carbon-Weave + Shin Guard + Curved Cyan/Lime Piping + Specular)
    // -----------------------------------------------------------------------
    const outerKneeC = kneeX + kneeHalf * 0.92 * s;
    const innerKneeC = kneeX - kneeHalf * 0.92 * s;
    const outerCalf = ankleX + calfMaxHalf * 1.05 * s;
    const innerCalf = ankleX - calfMaxHalf * 0.95 * s;
    const outerAnk = ankleX + ankleHalf * s;
    const innerAnk = ankleX - ankleHalf * s;
    const calfPath = `M ${f(innerKneeC)} ${f(kneeY)} Q ${f(kneeX)} ${f(kneeY - 0.08 * H)} ${f(outerKneeC)} ${f(kneeY)} C ${f(outerKneeC + 12 * s)} ${f(kneeY + 95)} ${f(outerCalf)} ${f(calfY - 40)} ${f(outerCalf - 4 * s)} ${f(calfY + 25)} C ${f(outerCalf - 14 * s)} ${f(calfY + 185)} ${f(outerAnk + 4 * s)} ${f(ankleY - 85)} ${f(outerAnk)} ${f(ankleY)} Q ${f(ankleX)} ${f(ankleY + 0.05 * H)} ${f(innerAnk)} ${f(ankleY)} C ${f(innerAnk - 4 * s)} ${f(ankleY - 90)} ${f(innerCalf)} ${f(calfY + 145)} ${f(innerCalf + 4 * s)} ${f(calfY + 10)} C ${f(innerCalf)} ${f(calfY - 75)} ${f(innerKneeC - 6 * s)} ${f(kneeY + 85)} ${f(innerKneeC)} ${f(kneeY)} Z`;

    registerLayer({
      name: `calf_${suf}`,
      x: kneeX,
      y: kneeY,
      zIndex: 32,
      parent: `thigh_${suf}`,
      region: 'legs',
      comment: 'Joint pivot: knee joint center (rounded top & bottom overlapping knee & ankle)',
      bounds: s === 1
        ? { minX: 15, minY: kneeY - 60, maxX: 215, maxY: ankleY + 45 }
        : { minX: -215, minY: kneeY - 60, maxX: -15, maxY: ankleY + 45 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_cf" x1="${f(innerCalf)}" y1="${f(calfY)}" x2="${f(outerCalf)}" y2="${f(calfY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0E1F7A"/>
          <stop offset="35%" stop-color="#1B3FB8"/>
          <stop offset="58%" stop-color="#2D6BFF"/>
          <stop offset="100%" stop-color="#0E1F7A"/>
        </linearGradient>
        <linearGradient id="${uid}_sg" x1="0" y1="${f(kneeY + 60)}" x2="0" y2="${f(ankleY - 60)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#5C7BFF" stop-opacity="0.45"/>
          <stop offset="50%" stop-color="#A56BFF" stop-opacity="0.32"/>
          <stop offset="100%" stop-color="#1B3FB8" stop-opacity="0.45"/>
        </linearGradient>
        ${carbonWeavePattern(`${uid}_cw`, 0.24)}
        ${aoFilter(`${uid}_ao`, 5)}
        ${specFilter(`${uid}_sp`, 2)}
        ${rimFilter(`${uid}_rm`, 3)}
        <clipPath id="${uid}_cp"><path d="${calfPath}"/></clipPath>
      </defs>
      <path d="${calfPath}" fill="url(#${uid}_cf)" stroke="#101B5C" stroke-width="1.6"/>
      <g clip-path="url(#${uid}_cp)">
        <path d="${calfPath}" fill="url(#${uid}_cw)"/>
        <!-- Shin guard armor plate -->
        <path d="M ${f(kneeX - 18 * s)} ${f(kneeY + 75)} L ${f(kneeX + 26 * s)} ${f(kneeY + 75)} L ${f(ankleX + 22 * s)} ${f(ankleY - 75)} L ${f(ankleX - 16 * s)} ${f(ankleY - 75)} Z" fill="url(#${uid}_sg)" stroke="#00F0FF" stroke-width="1.4"/>
        <!-- Inner shadow + glossy highlight streak -->
        <path d="M ${f(innerKneeC + 10 * s)} ${f(kneeY + 55)} L ${f(innerAnk + 8 * s)} ${f(ankleY - 45)}" stroke="#080D36" stroke-width="20" stroke-linecap="round" opacity="0.42" filter="url(#${uid}_ao)"/>
        <path d="M ${f(kneeX - 6 * s)} ${f(kneeY + 95)} L ${f(ankleX - 4 * s)} ${f(ankleY - 120)}" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_sp)"/>
        <!-- Curved cyan + magenta + lime-mint piping -->
        <path d="M ${f(kneeX + 10 * s)} ${f(kneeY + 65)} C ${f(ankleX + 18 * s)} ${f(calfY)} ${f(ankleX + 12 * s)} ${f(ankleY - 125)} ${f(ankleX + 6 * s)} ${f(ankleY - 40)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>
        <path d="M ${f(outerCalf - 24 * s)} ${f(calfY - 55)} C ${f(outerCalf - 18 * s)} ${f(calfY + 65)} ${f(outerAnk - 10 * s)} ${f(ankleY - 95)} ${f(outerAnk - 14 * s)} ${f(ankleY - 30)}" stroke="#3DFFA2" stroke-width="2.8" stroke-linecap="round"/>
        <path d="M ${f(innerKneeC + 18 * s)} ${f(kneeY + 85)} Q ${f(innerCalf + 18 * s)} ${f(calfY)} ${f(innerAnk + 12 * s)} ${f(ankleY - 48)}" stroke="#FF3EC0" stroke-width="1.8" stroke-linecap="round" opacity="0.82"/>
        <path d="M ${f(outerCalf - 4 * s)} ${f(calfY - 15)} L ${f(outerAnk - 2 * s)} ${f(ankleY - 25)}" stroke="#00F0FF" stroke-width="2" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_rm)"/>
      </g>`,
    });

    registerLayer({
      name: `calf_${suf}_glow`,
      x: kneeX,
      y: kneeY,
      zIndex: 189,
      parent: `calf_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 15, minY: kneeY - 60, maxX: 215, maxY: ankleY + 45 }
        : { minX: -215, minY: kneeY - 60, maxX: -15, maxY: ankleY + 45 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(kneeX + 10 * s)} ${f(kneeY + 65)} C ${f(ankleX + 18 * s)} ${f(calfY)} ${f(ankleX + 12 * s)} ${f(ankleY - 125)} ${f(ankleX + 6 * s)} ${f(ankleY - 40)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
        <path d="M ${f(ankleX + 38 * s)} ${f(calfY - 55)} C ${f(ankleX + 44 * s)} ${f(calfY + 65)} ${f(ankleX + 28 * s)} ${f(ankleY - 95)} ${f(ankleX + 24 * s)} ${f(ankleY - 30)}" stroke="#3DFFA2" stroke-width="5.5" stroke-linecap="round" opacity="0.78"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 3. KNEE GUARD (Hexagonal Lavender-Silver Shield + Cyan Crystal + Side Lights)
    // -----------------------------------------------------------------------
    registerLayer({
      name: `knee_guard_${suf}`,
      x: kneeX,
      y: kneeY,
      zIndex: 34,
      parent: `calf_${suf}`,
      region: 'legs',
      comment: 'Joint pivot: redesigned hexagonal lavender-silver knee shield (0.08H overlap)',
      bounds: { minX: kneeX - 82, minY: kneeY - 82, maxX: kneeX + 82, maxY: kneeY + 82 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_kg" x1="${f(kneeX - 45)}" y1="${f(kneeY - 60)}" x2="${f(kneeX + 45)}" y2="${f(kneeY + 60)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#F6F2FF"/>
          <stop offset="40%" stop-color="#C7B8FF"/>
          <stop offset="75%" stop-color="#8B5CF6"/>
          <stop offset="100%" stop-color="#3B2378"/>
        </linearGradient>
        ${aoFilter(`${uid}_ao`, 4)}
        ${specFilter(`${uid}_sp`, 1.8)}
      </defs>
      <!-- Soft AO shadow behind shield -->
      <path d="M ${f(kneeX)} ${f(kneeY - 60)} L ${f(kneeX + 54)} ${f(kneeY - 22)} L ${f(kneeX + 48)} ${f(kneeY + 42)} L ${f(kneeX)} ${f(kneeY + 66)} L ${f(kneeX - 48)} ${f(kneeY + 42)} L ${f(kneeX - 54)} ${f(kneeY - 22)} Z" fill="#080D36" opacity="0.55" filter="url(#${uid}_ao)"/>
      <!-- Hexagonal lavender-silver shield -->
      <path d="M ${f(kneeX)} ${f(kneeY - 64)} L ${f(kneeX + 52)} ${f(kneeY - 26)} L ${f(kneeX + 46)} ${f(kneeY + 38)} L ${f(kneeX)} ${f(kneeY + 64)} L ${f(kneeX - 46)} ${f(kneeY + 38)} L ${f(kneeX - 52)} ${f(kneeY - 26)} Z" fill="url(#${uid}_kg)" stroke="#FFD23F" stroke-width="2.2" stroke-linejoin="round"/>
      <!-- Beveled inner facet + glossy highlight -->
      <path d="M ${f(kneeX - 36)} ${f(kneeY - 22)} L ${f(kneeX)} ${f(kneeY - 50)} L ${f(kneeX + 36)} ${f(kneeY - 22)}" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_sp)"/>
      <!-- Bright cyan diamond crystal + side lights -->
      <path d="M ${f(kneeX)} ${f(kneeY - 34)} L ${f(kneeX + 24)} ${f(kneeY - 6)} L ${f(kneeX)} ${f(kneeY + 34)} L ${f(kneeX - 24)} ${f(kneeY - 6)} Z" fill="#26F3FF" stroke="#FFFFFF" stroke-width="1.6"/>
      ${sparkleStar(kneeX, kneeY - 4, 10, '#FFFFFF', 0.92)}
      <circle cx="${f(kneeX - 36)}" cy="${f(kneeY + 6)}" r="4" fill="#3DFFA2" stroke="#FFFFFF" stroke-width="1"/>
      <circle cx="${f(kneeX + 36)}" cy="${f(kneeY + 6)}" r="4" fill="#3DFFA2" stroke="#FFFFFF" stroke-width="1"/>`,
    });

    registerLayer({
      name: `knee_guard_${suf}_glow`,
      x: kneeX,
      y: kneeY,
      zIndex: 190,
      parent: `knee_guard_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: kneeX - 90, minY: kneeY - 90, maxX: kneeX + 90, maxY: kneeY + 90 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 9)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(kneeX)} ${f(kneeY - 34)} L ${f(kneeX + 24)} ${f(kneeY - 6)} L ${f(kneeX)} ${f(kneeY + 34)} L ${f(kneeX - 24)} ${f(kneeY - 6)} Z" fill="#26F3FF" opacity="0.88"/>
        <circle cx="${f(kneeX - 36)}" cy="${f(kneeY + 6)}" r="5.5" fill="#3DFFA2" opacity="0.8"/>
        <circle cx="${f(kneeX + 36)}" cy="${f(kneeY + 6)}" r="5.5" fill="#3DFFA2" opacity="0.8"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 4. ANKLE RING (0.18H wide, overlapping calf & boot collar by 0.05H)
    // -----------------------------------------------------------------------
    registerLayer({
      name: `ankle_ring_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 42,
      parent: `calf_${suf}`,
      region: 'legs',
      comment: 'Joint pivot: ankle joint ring center (width 0.18H, overlap 0.05H)',
      bounds: { minX: ankleX - 66, minY: ankleY - 42, maxX: ankleX + 66, maxY: ankleY + 42 },
      render: () => `
      <path d="M ${f(ankleX - ankleHalf - 4)} ${f(ankleY - 18)} L ${f(ankleX + ankleHalf + 4)} ${f(ankleY - 18)} L ${f(ankleX + ankleHalf + 8)} ${f(ankleY + 18)} L ${f(ankleX - ankleHalf - 8)} ${f(ankleY + 18)} Z" fill="#0E1F7A" stroke="#00F0FF" stroke-width="2.2" stroke-linejoin="round"/>
      <line x1="${f(ankleX - ankleHalf)}" y1="${f(ankleY)}" x2="${f(ankleX + ankleHalf)}" y2="${f(ankleY)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>`,
    });

    registerLayer({
      name: `ankle_ring_${suf}_glow`,
      x: ankleX,
      y: ankleY,
      zIndex: 191,
      parent: `ankle_ring_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: ankleX - 72, minY: ankleY - 48, maxX: ankleX + 72, maxY: ankleY + 48 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 7)}</defs>
      <g filter="url(#${uid}_f)">
        <line x1="${f(ankleX - ankleHalf)}" y1="${f(ankleY)}" x2="${f(ankleX + ankleHalf)}" y2="${f(ankleY)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.88"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 5. HIGH-TOP FUTURISTIC SNEAKERS — 7 LAYERS PER FOOT (12 deg 3/4 turn)
    // -----------------------------------------------------------------------
    const heelHalf = 0.14 * H;
    const toeHalf = 0.21 * H;
    const toeShiftX = 34 * s;
    const bootCx = ankleX + toeShiftX * 0.45;
    const soleH = 0.12 * H;
    const heelH = 0.08 * H;
    const toeBendPivot = {
      x: Number((bootCx + 24 * s).toFixed(2)),
      y: Number((soleY - 22).toFixed(2)),
    };
    const bootBounds = s === 1
      ? { minX: ankleX - 115, minY: ankleY - 125, maxX: ankleX + 165, maxY: soleY + 45 }
      : { minX: ankleX - 165, minY: ankleY - 125, maxX: ankleX + 115, maxY: soleY + 45 };

    // 7a. boot_glow (soft floor reflection + sole/strap bloom)
    registerLayer({
      name: `boot_glow_${suf}`,
      x: ankleX,
      y: soleY,
      zIndex: 29,
      parent: `boot_sole_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: ankleX - 125, minY: -95, maxX: ankleX + 175, maxY: 60 }
        : { minX: ankleX - 175, minY: -95, maxX: ankleX + 125, maxY: 60 },
      render: (uid) => `
      <defs>
        <radialGradient id="${uid}_fl" cx="${f(bootCx + 10 * s)}" cy="${f(soleY)}" r="130" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#26F3FF" stop-opacity="0.54"/>
          <stop offset="65%" stop-color="#2D6BFF" stop-opacity="0.24"/>
          <stop offset="100%" stop-color="#00F0FF" stop-opacity="0"/>
        </radialGradient>
        ${glowFilter(`${uid}_f`, 8)}
      </defs>
      <ellipse cx="${f(bootCx + 10 * s)}" cy="${f(soleY + 2)}" rx="120" ry="28" fill="url(#${uid}_fl)"/>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(bootCx - 68)} ${f(soleY - 18)} Q ${f(bootCx)} ${f(soleY - 10)} ${f(bootCx + 68)} ${f(soleY - 18)}" stroke="#26F3FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
        <circle cx="${f(ankleX - 28 * s)}" cy="${f(soleY - 22)}" r="9" fill="#FF3EC0" opacity="0.72"/>
      </g>`,
    });

    // 7b. boot_heel (lavender-silver heel counter + dark heel block + magenta light)
    registerLayer({
      name: `boot_heel_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 35,
      parent: `calf_${suf}`,
      region: 'boots',
      comment: 'Joint pivot: ankle center (heel counter + 0.08H heel block)',
      bounds: bootBounds,
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_hl" x1="${f(ankleX - heelHalf)}" y1="${f(soleY - heelH - 42)}" x2="${f(ankleX + heelHalf)}" y2="${f(soleY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ECE6FF"/>
          <stop offset="55%" stop-color="#9B86FF"/>
          <stop offset="100%" stop-color="#1E293B"/>
        </linearGradient>
      </defs>
      <path d="M ${f(ankleX - heelHalf * 0.9)} ${f(soleY - heelH - 28)} L ${f(ankleX + heelHalf * 0.9)} ${f(soleY - heelH - 28)} L ${f(ankleX + heelHalf * 0.85)} ${f(soleY - 10)} C ${f(ankleX + 20)} ${f(soleY)} ${f(ankleX - 20)} ${f(soleY)} ${f(ankleX - heelHalf * 0.85)} ${f(soleY - 10)} Z" fill="url(#${uid}_hl)" stroke="#101B5C" stroke-width="1.8"/>`,
    });

    // 7c. boot_sole (0.12H thick white-blue sole + glowing cyan strip + magenta heel light + tread)
    registerLayer({
      name: `boot_sole_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 36,
      parent: `calf_${suf}`,
      region: 'boots',
      toeBendPivot,
      comment: `Joint pivot: ankle center; secondary toe_bend at (${toeBendPivot.x}, ${toeBendPivot.y})`,
      bounds: bootBounds,
      render: (uid) => {
        const sL = bootCx - toeHalf * 0.92 + (s === 1 ? -14 : 6);
        const sR = bootCx + toeHalf * 0.92 + (s === 1 ? -6 : 14);
        return `
        <defs>
          <linearGradient id="${uid}_sl" x1="0" y1="${f(soleY - soleH)}" x2="0" y2="${f(soleY)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFFFFF"/>
            <stop offset="48%" stop-color="#BAE6FD"/>
            <stop offset="100%" stop-color="#1E3A8A"/>
          </linearGradient>
        </defs>
        <path d="M ${f(sL)} ${f(soleY - soleH + 14)} C ${f(bootCx - 45)} ${f(soleY - soleH)} ${f(bootCx + 45)} ${f(soleY - soleH)} ${f(sR)} ${f(soleY - soleH + 14)} L ${f(sR + 4 * s)} ${f(soleY - 10)} C ${f(bootCx + 55)} ${f(soleY + 2)} ${f(bootCx - 55)} ${f(soleY + 2)} ${f(sL + 4 * s)} ${f(soleY - 10)} Z" fill="url(#${uid}_sl)" stroke="#101B5C" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M ${f(s === 1 ? bootCx - 16 : sL + 8)} ${f(soleY - 16)} Q ${f(bootCx + 26 * s)} ${f(soleY - 10)} ${f(s === 1 ? sR - 8 : bootCx + 16)} ${f(soleY - 18)}" stroke="#26F3FF" stroke-width="4.5" stroke-linecap="round"/>
        <ellipse cx="${f(ankleX - 28 * s)}" cy="${f(soleY - 22)}" rx="10" ry="5" fill="#FF3EC0" stroke="#FFFFFF" stroke-width="1"/>
        <path d="M ${f(bootCx - 48)} ${f(soleY - 4)} L ${f(bootCx - 38)} ${f(soleY - 4)} M ${f(bootCx - 16)} ${f(soleY - 3)} L ${f(bootCx - 4)} ${f(soleY - 3)} M ${f(bootCx + 18)} ${f(soleY - 3)} L ${f(bootCx + 30)} ${f(soleY - 3)} M ${f(bootCx + 48)} ${f(soleY - 4)} L ${f(bootCx + 58)} ${f(soleY - 4)}" stroke="#0F172A" stroke-width="2.4" stroke-linecap="round"/>`;
      },
    });

    // 7d. boot_upper (glossy electric-blue upper + violet panel + specular + star sparkles)
    registerLayer({
      name: `boot_upper_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 37,
      parent: `calf_${suf}`,
      region: 'boots',
      bounds: bootBounds,
      render: (uid) => {
        const uL = ankleX - heelHalf * 0.92;
        const uR = ankleX + heelHalf * 0.92;
        const fL = bootCx - toeHalf * 0.88;
        const fR = bootCx + toeHalf * 0.88;
        return `
        <defs>
          <linearGradient id="${uid}_up" x1="${f(uL)}" y1="${f(ankleY - 40)}" x2="${f(fR)}" y2="${f(soleY - 35)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#2D6BFF"/>
            <stop offset="56%" stop-color="#1B3FB8"/>
            <stop offset="100%" stop-color="#0E1F7A"/>
          </linearGradient>
          ${specFilter(`${uid}_sp`, 1.8)}
        </defs>
        <path d="M ${f(uL)} ${f(ankleY - 48)} L ${f(uR)} ${f(ankleY - 48)} L ${f(uR + 12 * s)} ${f(soleY - 82)} C ${f(fR + 14 * s)} ${f(soleY - 62)} ${f(fR + 12 * s)} ${f(soleY - 40)} ${f(fR)} ${f(soleY - soleH + 12)} Q ${f(bootCx)} ${f(soleY - soleH + 22)} ${f(fL)} ${f(soleY - soleH + 12)} C ${f(fL - 10 * s)} ${f(soleY - 40)} ${f(uL)} ${f(soleY - 65)} ${f(uL)} ${f(ankleY - 48)} Z" fill="url(#${uid}_up)" stroke="#101B5C" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M ${f(ankleX + 18 * s)} ${f(ankleY - 12)} C ${f(ankleX + 54 * s)} ${f(soleY - 96)} ${f(bootCx + 76 * s)} ${f(soleY - 68)} ${f(bootCx + 76 * s)} ${f(soleY - soleH + 14)} L ${f(bootCx + 28 * s)} ${f(soleY - soleH + 18)} C ${f(ankleX + 20 * s)} ${f(soleY - 68)} ${f(ankleX + 12 * s)} ${f(ankleY + 12)} ${f(ankleX + 18 * s)} ${f(ankleY - 12)} Z" fill="#A56BFF" opacity="0.78" stroke="#00F0FF" stroke-width="1.5"/>
        <path d="M ${f(ankleX - 8 * s)} ${f(ankleY + 4)} C ${f(bootCx + 4 * s)} ${f(soleY - 78)} ${f(bootCx + 28 * s)} ${f(soleY - 58)} ${f(bootCx + 44 * s)} ${f(soleY - 48)}" stroke="#FFFFFF" stroke-width="6.5" stroke-linecap="round" opacity="0.58" filter="url(#${uid}_sp)"/>
        ${sparkleStar(bootCx + 44 * s, soleY - 76, 6, '#FFFFFF', 0.92)}`;
      },
    });

    // 7e. boot_toecap (lavender-silver & violet rounded toe cap with gold trim)
    registerLayer({
      name: `boot_toecap_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 38,
      parent: `boot_upper_${suf}`,
      region: 'boots',
      bounds: bootBounds,
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_tc" x1="${f(bootCx - 45)}" y1="${f(soleY - 72)}" x2="${f(bootCx + 55)}" y2="${f(soleY - 34)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#ECE6FF"/>
          <stop offset="48%" stop-color="#A56BFF"/>
          <stop offset="100%" stop-color="#4C2F9E"/>
        </linearGradient>
        ${specFilter(`${uid}_sp`, 1.6)}
      </defs>
      <path d="M ${f(bootCx - 66 + 18 * s)} ${f(soleY - soleH + 12)} C ${f(bootCx - 58 + 18 * s)} ${f(soleY - 74)} ${f(bootCx + 58 + 18 * s)} ${f(soleY - 74)} ${f(bootCx + 72 + 18 * s)} ${f(soleY - soleH + 12)} Q ${f(bootCx + 18 * s)} ${f(soleY - soleH + 22)} ${f(bootCx - 66 + 18 * s)} ${f(soleY - soleH + 12)} Z" fill="url(#${uid}_tc)" stroke="#FFD23F" stroke-width="2" stroke-linejoin="round"/>
      <ellipse cx="${f(bootCx + 6 * s)}" cy="${f(soleY - 58)}" rx="24" ry="7" fill="#FFFFFF" opacity="0.5" filter="url(#${uid}_sp)"/>`,
    });

    // 7f. boot_collar (padded high-top collar + lavender-silver trim + lime-mint rim)
    registerLayer({
      name: `boot_collar_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 39,
      parent: `boot_upper_${suf}`,
      region: 'boots',
      bounds: bootBounds,
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_cl" x1="${f(ankleX - heelHalf)}" y1="${f(ankleY - 72)}" x2="${f(ankleX + heelHalf)}" y2="${f(ankleY - 22)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#1B3FB8"/>
          <stop offset="50%" stop-color="#D8CCFF"/>
          <stop offset="100%" stop-color="#0E1F7A"/>
        </linearGradient>
      </defs>
      <path d="M ${f(ankleX - heelHalf * 0.96)} ${f(ankleY - 76)} C ${f(ankleX - 28)} ${f(ankleY - 58)} ${f(ankleX + 28)} ${f(ankleY - 58)} ${f(ankleX + heelHalf * 0.96)} ${f(ankleY - 76)} L ${f(ankleX + heelHalf * 1.04)} ${f(ankleY - 30)} C ${f(ankleX + 28)} ${f(ankleY - 14)} ${f(ankleX - 28)} ${f(ankleY - 14)} ${f(ankleX - heelHalf * 1.04)} ${f(ankleY - 30)} Z" fill="url(#${uid}_cl)" stroke="#101B5C" stroke-width="1.8"/>
      <path d="M ${f(ankleX - heelHalf * 0.95)} ${f(ankleY - 74)} C ${f(ankleX - 28)} ${f(ankleY - 56)} ${f(ankleX + 28)} ${f(ankleY - 56)} ${f(ankleX + heelHalf * 0.95)} ${f(ankleY - 74)}" stroke="#3DFFA2" stroke-width="3.6" stroke-linecap="round"/>`,
    });

    // 7g. boot_lace_plate (2 velcro straps with cyan neon + gold clasps + glowing laces)
    registerLayer({
      name: `boot_lace_plate_${suf}`,
      x: ankleX,
      y: ankleY,
      zIndex: 40,
      parent: `boot_upper_${suf}`,
      region: 'boots',
      bounds: bootBounds,
      render: () => {
        const px = bootCx + 4 * s;
        return `
        <!-- Tongue & glowing cyan criss-cross laces -->
        <path d="M ${f(px - 30)} ${f(ankleY - 28)} L ${f(px + 30)} ${f(ankleY - 28)} L ${f(px + 38)} ${f(soleY - 68)} L ${f(px - 38)} ${f(soleY - 68)} Z" fill="#0E1F7A" stroke="#00F0FF" stroke-width="1.6" stroke-linejoin="round"/>
        <path d="M ${f(px - 22)} ${f(ankleY - 16)} L ${f(px + 22)} ${f(ankleY + 2)} M ${f(px + 22)} ${f(ankleY - 16)} L ${f(px - 22)} ${f(ankleY + 2)} M ${f(px - 24)} ${f(ankleY + 6)} L ${f(px + 24)} ${f(ankleY + 24)} M ${f(px + 24)} ${f(ankleY + 6)} L ${f(px - 24)} ${f(ankleY + 24)}" stroke="#26F3FF" stroke-width="2.4" stroke-linecap="round"/>
        <!-- Two futuristic velcro straps with cyan light strips & gold clasps -->
        <rect x="${f(px - 44)}" y="${f(ankleY - 26)}" width="88" height="14" rx="5" fill="#1B3FB8" stroke="#FFD23F" stroke-width="1.8"/>
        <line x1="${f(px - 32)}" y1="${f(ankleY - 19)}" x2="${f(px + 32)}" y2="${f(ankleY - 19)}" stroke="#00F0FF" stroke-width="3" stroke-linecap="round"/>
        <rect x="${f(px - 46)}" y="${f(ankleY + 14)}" width="92" height="14" rx="5" fill="#1B3FB8" stroke="#FFD23F" stroke-width="1.8"/>
        <line x1="${f(px - 34)}" y1="${f(ankleY + 21)}" x2="${f(px + 34)}" y2="${f(ankleY + 21)}" stroke="#00F0FF" stroke-width="3" stroke-linecap="round"/>
        <!-- Lime-mint & coral-orange indicator lights -->
        <circle cx="${f(px - 14)}" cy="${f(soleY - 76)}" r="3.4" fill="#3DFFA2"/>
        <circle cx="${f(px)}" cy="${f(soleY - 74)}" r="3.8" fill="#00F0FF"/>
        <circle cx="${f(px + 14)}" cy="${f(soleY - 76)}" r="3.4" fill="#FF7A45"/>`;
      },
    });
  }
}
