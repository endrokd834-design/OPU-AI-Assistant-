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
 * Arms, Sculpted Lavender-Silver Shoulder Armor, Elbow Caps, Forearm Guards
 * (diagonal carbon weave + violet gem), Glowing Wrist Bracers (hiding arm-hand seam),
 * Left Holo Smart Band, and Completely Rebuilt Soft Volumetric Hands:
 *  - Palm 0.40H x 0.34H with thenar/hypothenar pads, central hollow & 3 creases
 *  - Natural curved relaxed fingers (middle 0.86 > ring 0.80 > index 0.78 > little 0.62)
 *    with per-finger natural bend (10, 14, 18, 22 deg/joint) & 15% cap overlap
 *  - 2-seg Thumb (0.62 * middle) flowing naturally out of the thenar pad
 *  - Per-finger glossy nail layers (curl smoothly 0-80 deg with distal phalanx)
 *  - Detailed back-of-hand (palm_back, hidden by default) with tendons & knuckle dimples
 */
export function buildArmsAndHandsLayers(): void {
  const shY = ANCHOR.SHOULDER_Y + 0.02 * H; // -2653.2

  for (const s of [1, -1] as const) {
    const suf = s === 1 ? 'L' : 'R';

    // Symmetric A-pose: ~12 deg arm flare, ~10 deg gentle elbow bend, ~0.27H gap from thighs
    const shX = 248 * s;
    const elX = 374 * s;
    const elY = ANCHOR.WAIST_Y - 0.18 * H; // -2059.2
    const wrX = 362 * s;
    const wrY = ANCHOR.HIP_Y; // -1672

    const uaTopR = 0.15 * H;  // 66
    const uaBotR = 0.12 * H;  // 52.8
    const faTopR = 0.12 * H;  // 52.8
    const faBotR = 0.085 * H; // 37.4

    const limbCapPath = (
      ax: number,
      ay: number,
      bx: number,
      by: number,
      rA: number,
      rMid: number,
      rB: number,
      extA: number,
      extB: number
    ) => {
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy * s;
      const ny = ux * s;
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const oA = [ax + nx * rA, ay + ny * rA];
      const oM = [mx + nx * rMid, my + ny * rMid];
      const oB = [bx + nx * rB, by + ny * rB];
      const iB = [bx - nx * rB, by - ny * rB];
      const iM = [mx - nx * rMid * 0.94, my - ny * rMid * 0.94];
      const iA = [ax - nx * rA, ay - ny * rA];
      const cA = [ax - ux * extA, ay - uy * extA];
      const cB = [bx + ux * extB, by + uy * extB];
      return `M ${f(oA[0])} ${f(oA[1])} Q ${f(oM[0])} ${f(oM[1])} ${f(oB[0])} ${f(oB[1])} Q ${f(cB[0])} ${f(cB[1])} ${f(iB[0])} ${f(iB[1])} Q ${f(iM[0])} ${f(iM[1])} ${f(iA[0])} ${f(iA[1])} Q ${f(cA[0])} ${f(cA[1])} ${f(oA[0])} ${f(oA[1])} Z`;
    };

    // -----------------------------------------------------------------------
    // 1. UPPER ARM (Hexagonal Nano-Mesh + AO + Specular + Rim + Sleeve Band)
    // -----------------------------------------------------------------------
    const uaPath = limbCapPath(shX, shY, elX, elY, uaTopR, 60, uaBotR, 0.14 * H, 0.08 * H);
    registerLayer({
      name: `upper_arm_${suf}`,
      x: shX,
      y: shY,
      zIndex: 76,
      parent: 'torso',
      region: 'arms',
      comment: 'Joint pivot: shoulder ball center (radius 0.17H)',
      bounds: s === 1
        ? { minX: 150, minY: shY - 96, maxX: 465, maxY: elY + 68 }
        : { minX: -465, minY: shY - 96, maxX: -150, maxY: elY + 68 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_ua" x1="${f(shX - 55 * s)}" y1="${f(shY)}" x2="${f(elX + 55 * s)}" y2="${f(elY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#2D6BFF"/>
          <stop offset="48%" stop-color="#1B3FB8"/>
          <stop offset="86%" stop-color="#0E1F7A"/>
          <stop offset="100%" stop-color="#0A1452"/>
        </linearGradient>
        ${nanoMeshPattern(`${uid}_nm`, 0.24)}
        ${aoFilter(`${uid}_ao`, 5)}
        ${specFilter(`${uid}_sp`, 2)}
        ${rimFilter(`${uid}_rm`, 3)}
        <clipPath id="${uid}_cp"><path d="${uaPath}"/></clipPath>
      </defs>
      <circle cx="${f(shX)}" cy="${f(shY)}" r="${f(0.17 * H)}" fill="#1B3FB8" stroke="#101B5C" stroke-width="1.6"/>
      <path d="${uaPath}" fill="url(#${uid}_ua)" stroke="#101B5C" stroke-width="1.6" stroke-linejoin="round"/>
      <g clip-path="url(#${uid}_cp)">
        <path d="${uaPath}" fill="url(#${uid}_nm)"/>
        <!-- Soft AO crevice shadow on inner arm -->
        <path d="M ${f(shX - 38 * s)} ${f(shY + 45)} L ${f(elX - 30 * s)} ${f(elY - 12)}" stroke="#080D36" stroke-width="26" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_ao)"/>
        <!-- Glossy specular highlight on upper-left light plane -->
        <path d="M ${f(shX + 18 * s)} ${f(shY + 42)} Q ${f((shX + elX) * 0.5 + 22 * s)} ${f((shY + elY) * 0.5)} ${f(elX + 12 * s)} ${f(elY - 22)}" stroke="#FFFFFF" stroke-width="12" stroke-linecap="round" opacity="0.48" filter="url(#${uid}_sp)"/>
        <!-- Sleeve band & branching circuit trace -->
        <path d="M ${f(shX + 68 * s - 95 * s)} ${f(shY + 235)} Q ${f((shX + elX) * 0.5)} ${f((shY + elY) * 0.5 - 35)} ${f(elX + 58 * s)} ${f((shY + elY) * 0.5 - 48)}" stroke="#FF3EC0" stroke-width="3" fill="none" opacity="0.88"/>
        <path d="M ${f(shX + 36 * s)} ${f(shY + 32)} C ${f(shX + 62 * s)} ${f((shY + elY) * 0.5)} ${f(elX + 28 * s)} ${f(elY - 40)} ${f(elX + 20 * s)} ${f(elY - 8)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>
        <!-- Thin neon cyan rim-light on edge -->
        <path d="M ${f(shX + 58 * s)} ${f(shY + 40)} L ${f(elX + 46 * s)} ${f(elY - 18)}" stroke="#00F0FF" stroke-width="2.2" stroke-linecap="round" opacity="0.72" filter="url(#${uid}_rm)"/>
      </g>`,
    });

    registerLayer({
      name: `upper_arm_${suf}_glow`,
      x: shX,
      y: shY,
      zIndex: 180,
      parent: `upper_arm_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 150, minY: shY - 96, maxX: 465, maxY: elY + 68 }
        : { minX: -465, minY: shY - 96, maxX: -150, maxY: elY + 68 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(shX + 36 * s)} ${f(shY + 32)} C ${f(shX + 62 * s)} ${f((shY + elY) * 0.5)} ${f(elX + 28 * s)} ${f(elY - 40)} ${f(elX + 20 * s)} ${f(elY - 8)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.82"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 2. LOWER ARM / FOREARM GUARD (Carbon Weave + Lavender Plate + Violet Gem)
    // -----------------------------------------------------------------------
    const faPath = limbCapPath(elX, elY, wrX, wrY, faTopR, 47, faBotR, 0.08 * H, 0.06 * H);
    registerLayer({
      name: `lower_arm_${suf}`,
      x: elX,
      y: elY,
      zIndex: 78,
      parent: `upper_arm_${suf}`,
      region: 'arms',
      comment: 'Joint pivot: elbow joint center (0.08H overlap)',
      bounds: s === 1
        ? { minX: 280, minY: elY - 68, maxX: 465, maxY: wrY + 46 }
        : { minX: -465, minY: elY - 68, maxX: -280, maxY: wrY + 46 },
      render: (uid) => {
        const mx = (elX + wrX) * 0.5 + 14 * s;
        const my = (elY + wrY) * 0.5;
        return `
        <defs>
          <linearGradient id="${uid}_fa" x1="${f(elX - 45 * s)}" y1="${f(elY)}" x2="${f(wrX + 45 * s)}" y2="${f(wrY)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#2D6BFF"/>
            <stop offset="52%" stop-color="#1B3FB8"/>
            <stop offset="100%" stop-color="#0E1F7A"/>
          </linearGradient>
          <linearGradient id="${uid}_gd" x1="${f(mx - 20)}" y1="${f(my - 80)}" x2="${f(mx + 20)}" y2="${f(my + 80)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#ECE6FF"/>
            <stop offset="48%" stop-color="#A56BFF"/>
            <stop offset="100%" stop-color="#4E349E"/>
          </linearGradient>
          ${carbonWeavePattern(`${uid}_cw`, 0.24)}
          ${aoFilter(`${uid}_ao`, 5)}
          ${specFilter(`${uid}_sp`, 2)}
          <clipPath id="${uid}_cp"><path d="${faPath}"/></clipPath>
        </defs>
        <path d="${faPath}" fill="url(#${uid}_fa)" stroke="#101B5C" stroke-width="1.6" stroke-linejoin="round"/>
        <g clip-path="url(#${uid}_cp)">
          <path d="${faPath}" fill="url(#${uid}_cw)"/>
          <path d="M ${f(elX - 30 * s)} ${f(elY + 25)} L ${f(wrX - 24 * s)} ${f(wrY - 18)}" stroke="#080D36" stroke-width="22" stroke-linecap="round" opacity="0.45" filter="url(#${uid}_ao)"/>
          <path d="M ${f(elX + 12 * s)} ${f(elY + 32)} L ${f(wrX + 10 * s)} ${f(wrY - 35)}" stroke="#FFFFFF" stroke-width="10" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_sp)"/>
          <!-- Sculpted forearm guard + violet gem -->
          <path d="M ${f(mx - 12 * s)} ${f(my - 78)} L ${f(mx + 22 * s)} ${f(my - 55)} L ${f(mx + 18 * s)} ${f(my + 68)} L ${f(mx - 14 * s)} ${f(my + 52)} Z" fill="url(#${uid}_gd)" stroke="#00F0FF" stroke-width="1.6" opacity="0.88"/>
          <path d="M ${f(mx + 4 * s)} ${f(my - 18)} L ${f(mx + 13 * s)} ${f(my)} L ${f(mx + 4 * s)} ${f(my + 18)} L ${f(mx - 5 * s)} ${f(my)} Z" fill="#A56BFF" stroke="#FFFFFF" stroke-width="1.2"/>
          <path d="M ${f(elX + 24 * s)} ${f(elY + 22)} C ${f(elX + 30 * s)} ${f((elY + wrY) * 0.5)} ${f(wrX + 22 * s)} ${f(wrY - 35)} ${f(wrX + 18 * s)} ${f(wrY - 12)}" stroke="#00F0FF" stroke-width="3" stroke-linecap="round"/>
        </g>`;
      },
    });

    registerLayer({
      name: `lower_arm_${suf}_glow`,
      x: elX,
      y: elY,
      zIndex: 181,
      parent: `lower_arm_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 280, minY: elY - 68, maxX: 465, maxY: wrY + 46 }
        : { minX: -465, minY: elY - 68, maxX: -280, maxY: wrY + 46 },
      render: (uid) => {
        const mx = (elX + wrX) * 0.5 + 14 * s;
        const my = (elY + wrY) * 0.5;
        return `
        <defs>${glowFilter(`${uid}_f`, 8)}</defs>
        <g filter="url(#${uid}_f)">
          <path d="M ${f(elX + 24 * s)} ${f(elY + 22)} C ${f(elX + 30 * s)} ${f((elY + wrY) * 0.5)} ${f(wrX + 22 * s)} ${f(wrY - 35)} ${f(wrX + 18 * s)} ${f(wrY - 12)}" stroke="#00F0FF" stroke-width="5.5" stroke-linecap="round" opacity="0.82"/>
          <circle cx="${f(mx + 4 * s)}" cy="${f(my)}" r="8" fill="#A56BFF" opacity="0.72"/>
        </g>`;
      },
    });

    // -----------------------------------------------------------------------
    // 3. ELBOW CAP (Lavender-Silver + Cyan Gem + AO + Specular)
    // -----------------------------------------------------------------------
    const elbowCapR = 0.13 * H; // 57.2
    registerLayer({
      name: `elbow_cap_${suf}`,
      x: elX,
      y: elY,
      zIndex: 80,
      parent: `lower_arm_${suf}`,
      region: 'arms',
      comment: 'Joint pivot: elbow cap circle center (radius 0.13H)',
      bounds: { minX: elX - 75, minY: elY - 75, maxX: elX + 75, maxY: elY + 75 },
      render: (uid) => `
      <defs>
        <radialGradient id="${uid}_ec" cx="${f(elX - 10)}" cy="${f(elY - 12)}" r="${f(elbowCapR)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#F2ECFF"/>
          <stop offset="48%" stop-color="#A56BFF"/>
          <stop offset="100%" stop-color="#3B2378"/>
        </radialGradient>
        ${specFilter(`${uid}_sp`, 2)}
      </defs>
      <circle cx="${f(elX)}" cy="${f(elY)}" r="${f(elbowCapR * 0.78)}" fill="url(#${uid}_ec)" stroke="#FFD23F" stroke-width="2"/>
      <circle cx="${f(elX)}" cy="${f(elY)}" r="${f(elbowCapR * 0.44)}" fill="#0E1F7A" stroke="#00F0FF" stroke-width="2.2"/>
      <circle cx="${f(elX)}" cy="${f(elY)}" r="${f(elbowCapR * 0.24)}" fill="#26F3FF"/>
      <ellipse cx="${f(elX - 10)}" cy="${f(elY - 16)}" rx="14" ry="7" fill="#FFFFFF" opacity="0.6" filter="url(#${uid}_sp)"/>`,
    });

    registerLayer({
      name: `elbow_cap_${suf}_glow`,
      x: elX,
      y: elY,
      zIndex: 182,
      parent: `elbow_cap_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: elX - 82, minY: elY - 82, maxX: elX + 82, maxY: elY + 82 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 7)}</defs>
      <g filter="url(#${uid}_f)">
        <circle cx="${f(elX)}" cy="${f(elY)}" r="${f(elbowCapR * 0.44)}" fill="none" stroke="#00F0FF" stroke-width="4.5" opacity="0.88"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 4. SHOULDER PAD (Sculpted Lavender-Silver + Gold Rim + Cyan Crystal)
    // -----------------------------------------------------------------------
    registerLayer({
      name: `shoulder_pad_${suf}`,
      x: shX,
      y: shY,
      zIndex: 82,
      parent: `upper_arm_${suf}`,
      region: 'arms',
      comment: 'Joint pivot: shoulder pad dome center overlapping arm top by 0.10H (outer edge 1.55H)',
      bounds: s === 1
        ? { minX: 155, minY: shY - 84, maxX: 368, maxY: shY + 98 }
        : { minX: -368, minY: shY - 84, maxX: -155, maxY: shY + 98 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_sp" x1="${f(180 * s)}" y1="${f(shY - 64)}" x2="${f(340 * s)}" y2="${f(shY + 68)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#F6F2FF"/>
          <stop offset="32%" stop-color="#C7B8FF"/>
          <stop offset="68%" stop-color="#8B5CF6"/>
          <stop offset="100%" stop-color="#3B2378"/>
        </linearGradient>
        ${aoFilter(`${uid}_ao`, 5)}
        ${specFilter(`${uid}_hl`, 2)}
      </defs>
      <!-- Soft AO shadow under shoulder pad -->
      <path d="M ${f(182 * s)} ${f(shY + 26)} C ${f(226 * s)} ${f(shY + 54)} ${f(296 * s)} ${f(shY + 68)} ${f(336 * s)} ${f(shY + 56)} L ${f(298 * s)} ${f(shY + 84)} C ${f(250 * s)} ${f(shY + 68)} ${f(205 * s)} ${f(shY + 52)} ${f(176 * s)} ${f(shY + 28)} Z" fill="#080D36" opacity="0.58" filter="url(#${uid}_ao)"/>
      <!-- Main sculpted lavender-silver dome -->
      <path d="M ${f(176 * s)} ${f(shY - 24)} C ${f(220 * s)} ${f(shY - 74)} ${f(298 * s)} ${f(shY - 68)} ${f(342 * s)} ${f(shY - 4)} C ${f(348 * s)} ${f(shY + 34)} ${f(334 * s)} ${f(shY + 66)} ${f(298 * s)} ${f(shY + 74)} C ${f(254 * s)} ${f(shY + 56)} ${f(214 * s)} ${f(shY + 42)} ${f(176 * s)} ${f(shY + 18)} Z" fill="url(#${uid}_sp)" stroke="#FFD23F" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Glossy upper highlight streak -->
      <path d="M ${f(204 * s)} ${f(shY - 34)} C ${f(248 * s)} ${f(shY - 56)} ${f(296 * s)} ${f(shY - 46)} ${f(322 * s)} ${f(shY - 12)}" stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity="0.62" filter="url(#${uid}_hl)"/>
      <!-- Cyan neon trim + cyan crystal gem -->
      <path d="M ${f(210 * s)} ${f(shY - 8)} C ${f(252 * s)} ${f(shY - 26)} ${f(296 * s)} ${f(shY - 12)} ${f(322 * s)} ${f(shY + 26)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round"/>
      <ellipse cx="${f(262 * s)}" cy="${f(shY + 8)}" rx="13" ry="9" transform="rotate(${f(14 * s)} ${f(262 * s)} ${f(shY + 8)})" fill="#26F3FF" stroke="#FFFFFF" stroke-width="1.6"/>`,
    });

    registerLayer({
      name: `shoulder_pad_${suf}_glow`,
      x: shX,
      y: shY,
      zIndex: 183,
      parent: `shoulder_pad_${suf}`,
      region: 'glow',
      glow: true,
      bounds: s === 1
        ? { minX: 155, minY: shY - 84, maxX: 368, maxY: shY + 98 }
        : { minX: -368, minY: shY - 84, maxX: -155, maxY: shY + 98 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 8)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(210 * s)} ${f(shY - 8)} C ${f(252 * s)} ${f(shY - 26)} ${f(296 * s)} ${f(shY - 12)} ${f(322 * s)} ${f(shY + 26)}" stroke="#00F0FF" stroke-width="6.5" stroke-linecap="round"/>
        <circle cx="${f(262 * s)}" cy="${f(shY + 8)}" r="12" fill="#00F0FF" opacity="0.82"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 5. SLEEK GLOWING WRIST BRACER / CUFF (`wrist_ring_L/R`)
    //    Wraps wrist & overlaps forearm + palm crease so seam is 100% hidden!
    // -----------------------------------------------------------------------
    registerLayer({
      name: `wrist_ring_${suf}`,
      x: wrX,
      y: wrY,
      zIndex: 98, // sits over palm base (z: 88) & forearm (z: 78) so seam is hidden!
      parent: `lower_arm_${suf}`,
      region: 'hands',
      comment: 'Joint pivot: sleek glowing wrist bracer fully covering forearm-to-hand seam',
      bounds: { minX: wrX - 66, minY: wrY - 58, maxX: wrX + 66, maxY: wrY + 42 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_br" x1="${f(wrX - 44)}" y1="${f(wrY - 20)}" x2="${f(wrX + 44)}" y2="${f(wrY + 10)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#0E1F7A"/>
          <stop offset="35%" stop-color="#2D6BFF"/>
          <stop offset="68%" stop-color="#1B3FB8"/>
          <stop offset="100%" stop-color="#0E1F7A"/>
        </linearGradient>
        ${specFilter(`${uid}_sp`, 1.8)}
      </defs>
      <!-- Sculpted tapered bracer cuff wrapping wrist -->
      <path d="M ${f(wrX - 42)} ${f(wrY - 40)} C ${f(wrX - 18)} ${f(wrY - 32)} ${f(wrX + 18)} ${f(wrY - 32)} ${f(wrX + 42)} ${f(wrY - 40)} L ${f(wrX + 44)} ${f(wrY + 14)} C ${f(wrX + 18)} ${f(wrY + 24)} ${f(wrX - 18)} ${f(wrY + 24)} ${f(wrX - 44)} ${f(wrY + 14)} Z" fill="url(#${uid}_br)" stroke="#FFD23F" stroke-width="1.8" stroke-linejoin="round"/>
      <!-- Glowing cyan neon ring around cuff -->
      <path d="M ${f(wrX - 43)} ${f(wrY - 12)} Q ${f(wrX)} ${f(wrY - 2)} ${f(wrX + 43)} ${f(wrY - 12)}" stroke="#00F0FF" stroke-width="3.6" stroke-linecap="round"/>
      <path d="M ${f(wrX - 41)} ${f(wrY + 10)} Q ${f(wrX)} ${f(wrY + 20)} ${f(wrX + 41)} ${f(wrY + 10)}" stroke="#9B5CFF" stroke-width="2.2" stroke-linecap="round"/>
      <!-- Glossy highlight streak on bracer -->
      <path d="M ${f(wrX - 24)} ${f(wrY - 30)} L ${f(wrX - 18)} ${f(wrY + 8)}" stroke="#FFFFFF" stroke-width="6" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_sp)"/>
      <!-- Violet crystal gem + coral-orange & lime-mint indicator dots -->
      <ellipse cx="${f(wrX)}" cy="${f(wrY - 10)}" rx="12" ry="9" fill="#A56BFF" stroke="#00F0FF" stroke-width="1.8"/>
      <circle cx="${f(wrX - 24 * s)}" cy="${f(wrY - 14)}" r="3.4" fill="#FF7A45" stroke="#FFFFFF" stroke-width="0.9"/>
      <circle cx="${f(wrX + 24 * s)}" cy="${f(wrY - 14)}" r="3.4" fill="#3DFFA2" stroke="#FFFFFF" stroke-width="0.9"/>`,
    });

    registerLayer({
      name: `wrist_ring_${suf}_glow`,
      x: wrX,
      y: wrY,
      zIndex: 184,
      parent: `wrist_ring_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: wrX - 74, minY: wrY - 64, maxX: wrX + 74, maxY: wrY + 48 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 7)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(wrX - 43)} ${f(wrY - 12)} Q ${f(wrX)} ${f(wrY - 2)} ${f(wrX + 43)} ${f(wrY - 12)}" stroke="#00F0FF" stroke-width="6" stroke-linecap="round" opacity="0.88"/>
        <circle cx="${f(wrX)}" cy="${f(wrY - 10)}" r="10" fill="#A56BFF" opacity="0.82"/>
      </g>`,
    });

    // Left Wrist Smart Band with tiny Holo-Screen (`wrist_band` on Left forearm)
    if (s === 1) {
      const wbY = wrY - 64;
      registerLayer({
        name: 'wrist_band',
        x: wrX,
        y: wbY,
        zIndex: 85,
        parent: 'lower_arm_L',
        region: 'arms',
        bounds: { minX: wrX - 58, minY: wbY - 62, maxX: wrX + 114, maxY: wbY + 56 },
        render: (uid) => `
        <defs>
          <linearGradient id="${uid}_scr" x1="${f(wrX + 30)}" y1="${f(wbY - 45)}" x2="${f(wrX + 95)}" y2="${f(wbY + 12)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#26F3FF" stop-opacity="0.88"/>
            <stop offset="100%" stop-color="#2D6BFF" stop-opacity="0.68"/>
          </linearGradient>
        </defs>
        <path d="M ${f(wrX - 38)} ${f(wbY - 14)} Q ${f(wrX)} ${f(wbY - 8)} ${f(wrX + 38)} ${f(wbY - 14)} L ${f(wrX + 38)} ${f(wbY + 14)} Q ${f(wrX)} ${f(wbY + 20)} ${f(wrX - 38)} ${f(wbY + 14)} Z" fill="#0E1F7A" stroke="#FFD23F" stroke-width="1.8"/>
        <rect x="${f(wrX - 9)}" y="${f(wbY - 7)}" width="22" height="15" rx="4" fill="#00F0FF" stroke="#FFFFFF" stroke-width="1.3"/>
        <path d="M ${f(wrX + 34)} ${f(wbY - 6)} L ${f(wrX + 92)} ${f(wbY - 40)} L ${f(wrX + 102)} ${f(wbY + 12)} L ${f(wrX + 42)} ${f(wbY + 32)} Z" fill="url(#${uid}_scr)" stroke="#00F0FF" stroke-width="1.8" stroke-linejoin="round"/>
        <path d="M ${f(wrX + 48)} ${f(wbY - 2)} L ${f(wrX + 84)} ${f(wbY - 22)} M ${f(wrX + 52)} ${f(wbY + 10)} L ${f(wrX + 80)} ${f(wbY - 4)}" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round"/>`,
      });

      registerLayer({
        name: 'wrist_band_glow',
        x: wrX,
        y: wbY,
        zIndex: 185,
        parent: 'wrist_band',
        region: 'glow',
        glow: true,
        bounds: { minX: wrX - 58, minY: wbY - 62, maxX: wrX + 114, maxY: wbY + 56 },
        render: (uid) => `
        <defs>${glowFilter(`${uid}_f`, 8)}</defs>
        <g filter="url(#${uid}_f)">
          <path d="M ${f(wrX + 34)} ${f(wbY - 6)} L ${f(wrX + 92)} ${f(wbY - 40)} L ${f(wrX + 102)} ${f(wbY + 12)} L ${f(wrX + 42)} ${f(wbY + 32)} Z" fill="#00F0FF" opacity="0.52"/>
          <circle cx="${f(wrX + 2)}" cy="${f(wbY)}" r="9" fill="#00F0FF" opacity="0.9"/>
        </g>`,
      });
    }

    // =======================================================================
    // 6. COMPLETELY REBUILT HANDS
    //    Palm: 0.40H (176px) long x 0.34H (149.6px) wide
    //    Soft thenar & hypothenar pads, palm hollow AO, 3 subtle brown creases,
    //    knuckle dimples/blush, graceful relaxed curved fingers + nails + thumb!
    // =======================================================================
    const palmL = 0.40 * H; // 176 px
    const palmW = 0.34 * H; // 149.6 px
    const palmBotY = wrY + palmL; // -1496

    // Soft rounded rectangle-like palm contour, narrower at wrist, curved knuckles
    const palmOutlinePath = `M ${f(wrX - 36 * s)} ${f(wrY - 6)}
      C ${f(wrX - 10 * s)} ${f(wrY - 12)} ${f(wrX + 24 * s)} ${f(wrY - 10)} ${f(wrX + 42 * s)} ${f(wrY + 14)}
      C ${f(wrX + 62 * s)} ${f(wrY + 46)} ${f(wrX + palmW * 0.5 * s)} ${f(wrY + 98)} ${f(wrX + palmW * 0.48 * s)} ${f(palmBotY - 22)}
      C ${f(wrX + palmW * 0.44 * s)} ${f(palmBotY + 8)} ${f(wrX + 26 * s)} ${f(palmBotY + 14)} ${f(wrX)} ${f(palmBotY + 14)}
      C ${f(wrX - 36 * s)} ${f(palmBotY + 14)} ${f(wrX - palmW * 0.46 * s)} ${f(palmBotY + 4)} ${f(wrX - palmW * 0.48 * s)} ${f(palmBotY - 28)}
      C ${f(wrX - palmW * 0.52 * s)} ${f(wrY + 104)} ${f(wrX - 58 * s)} ${f(wrY + 44)} ${f(wrX - 36 * s)} ${f(wrY - 6)} Z`;

    // 6a. BACK OF HAND (`palm_back_L/R`, hidden by default)
    registerLayer({
      name: `palm_back_${suf}`,
      x: wrX,
      y: wrY,
      zIndex: 86,
      parent: `lower_arm_${suf}`,
      region: 'hands',
      hidden: true,
      comment: 'Joint pivot: wrist center for back-of-hand rotation (tendons, knuckle dimples, cyan dot)',
      bounds: { minX: wrX - 102, minY: wrY - 28, maxX: wrX + 102, maxY: palmBotY + 30 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_pb" x1="${f(wrX - 48 * s)}" y1="${f(wrY)}" x2="${f(wrX + 54 * s)}" y2="${f(palmBotY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF3E8"/>
          <stop offset="55%" stop-color="#FFDCC2"/>
          <stop offset="100%" stop-color="#F5B896"/>
        </linearGradient>
        ${aoFilter(`${uid}_ao`, 5)}
        ${specFilter(`${uid}_sp`, 2)}
        ${rimFilter(`${uid}_rm`, 3)}
        <clipPath id="${uid}_cp"><path d="${palmOutlinePath}"/></clipPath>
      </defs>
      <path d="${palmOutlinePath}" fill="url(#${uid}_pb)" stroke="#C97E63" stroke-width="1.5" stroke-linejoin="round"/>
      <g clip-path="url(#${uid}_cp)">
        <!-- Soft metacarpal tendon highlight ridges & shadow grooves -->
        <path d="M ${f(wrX - 12 * s)} ${f(wrY + 18)} L ${f(wrX - 42 * s)} ${f(palmBotY - 12)} M ${f(wrX - 2 * s)} ${f(wrY + 16)} L ${f(wrX - 14 * s)} ${f(palmBotY - 8)} M ${f(wrX + 8 * s)} ${f(wrY + 18)} L ${f(wrX + 16 * s)} ${f(palmBotY - 10)} M ${f(wrX + 18 * s)} ${f(wrY + 22)} L ${f(wrX + 42 * s)} ${f(palmBotY - 16)}" stroke="#FFF3E8" stroke-width="5" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_sp)"/>
        <path d="M ${f(wrX - 6 * s)} ${f(wrY + 34)} L ${f(wrX - 28 * s)} ${f(palmBotY - 16)} M ${f(wrX + 4 * s)} ${f(wrY + 34)} L ${f(wrX + 2 * s)} ${f(palmBotY - 14)} M ${f(wrX + 14 * s)} ${f(wrY + 36)} L ${f(wrX + 29 * s)} ${f(palmBotY - 18)}" stroke="#D68C6E" stroke-width="3.2" stroke-linecap="round" opacity="0.34" filter="url(#${uid}_ao)"/>
        <!-- 4 soft knuckle dimples + blush -->
        <circle cx="${f(wrX - 42 * s)}" cy="${f(palmBotY - 10)}" r="7" fill="#FF9299" opacity="0.32" filter="url(#${uid}_ao)"/>
        <circle cx="${f(wrX - 14 * s)}" cy="${f(palmBotY - 4)}" r="7.5" fill="#FF9299" opacity="0.34" filter="url(#${uid}_ao)"/>
        <circle cx="${f(wrX + 16 * s)}" cy="${f(palmBotY - 7)}" r="7" fill="#FF9299" opacity="0.32" filter="url(#${uid}_ao)"/>
        <circle cx="${f(wrX + 42 * s)}" cy="${f(palmBotY - 14)}" r="6.5" fill="#FF9299" opacity="0.3" filter="url(#${uid}_ao)"/>
        <circle cx="${f(wrX - 42 * s)}" cy="${f(palmBotY - 10)}" r="3.4" fill="#FFF3E8" opacity="0.8"/>
        <circle cx="${f(wrX - 14 * s)}" cy="${f(palmBotY - 4)}" r="3.6" fill="#FFF3E8" opacity="0.85"/>
        <circle cx="${f(wrX + 16 * s)}" cy="${f(palmBotY - 7)}" r="3.4" fill="#FFF3E8" opacity="0.8"/>
        <circle cx="${f(wrX + 42 * s)}" cy="${f(palmBotY - 14)}" r="3" fill="#FFF3E8" opacity="0.78"/>
        <!-- Small cyan circuit dot & micro trace -->
        <path d="M ${f(wrX)} ${f(wrY + 20)} L ${f(wrX + 10 * s)} ${f(wrY + 86)}" stroke="#00F0FF" stroke-width="1.6" stroke-linecap="round" opacity="0.65"/>
        <circle cx="${f(wrX + 10 * s)}" cy="${f(wrY + 86)}" r="5" fill="#00F0FF" stroke="#FFFFFF" stroke-width="1.4"/>
        <!-- Outer cyan rim light -->
        <path d="M ${f(wrX + 42 * s)} ${f(wrY + 24)} C ${f(wrX + palmW * 0.5 * s)} ${f(wrY + 95)} ${f(wrX + palmW * 0.46 * s)} ${f(palmBotY - 22)} ${f(wrX + 36 * s)} ${f(palmBotY + 6)}" stroke="#00F0FF" stroke-width="2" stroke-linecap="round" opacity="0.65" filter="url(#${uid}_rm)"/>
      </g>`,
    });

    // 6b. MAIN PALM (`palm_L/R`)
    registerLayer({
      name: `palm_${suf}`,
      x: wrX,
      y: wrY,
      zIndex: 88,
      parent: `lower_arm_${suf}`,
      region: 'hands',
      comment: 'Joint pivot: wrist center (0.40H x 0.34H palm with thenar/hypothenar pads & 3 creases)',
      bounds: { minX: wrX - 102, minY: wrY - 28, maxX: wrX + 102, maxY: palmBotY + 30 },
      render: (uid) => `
      <defs>
        <linearGradient id="${uid}_pm" x1="${f(wrX - 45 * s)}" y1="${f(wrY)}" x2="${f(wrX + 55 * s)}" y2="${f(palmBotY)}" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF3E8"/>
          <stop offset="52%" stop-color="#FFDCC2"/>
          <stop offset="100%" stop-color="#F5B896"/>
        </linearGradient>
        <radialGradient id="${uid}_hol" cx="${f(wrX + 4 * s)}" cy="${f(wrY + 96)}" r="46" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#E39778" stop-opacity="0.34"/>
          <stop offset="100%" stop-color="#FFDCC2" stop-opacity="0"/>
        </radialGradient>
        <radialGradient id="${uid}_th" cx="${f(wrX - 36 * s)}" cy="${f(wrY + 62)}" r="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stop-color="#FFF3E8"/>
          <stop offset="62%" stop-color="#FFDCC2"/>
          <stop offset="100%" stop-color="#F0AC8B"/>
        </radialGradient>
        ${aoFilter(`${uid}_ao`, 4)}
        ${specFilter(`${uid}_sp`, 2)}
        ${rimFilter(`${uid}_rm`, 3)}
        <clipPath id="${uid}_cp"><path d="${palmOutlinePath}"/></clipPath>
      </defs>
      <path d="${palmOutlinePath}" fill="url(#${uid}_pm)" stroke="#C97E63" stroke-width="1.5" stroke-linejoin="round"/>
      <g clip-path="url(#${uid}_cp)">
        <!-- Gentle central palm hollow shading -->
        <ellipse cx="${f(wrX + 4 * s)}" cy="${f(wrY + 96)}" rx="40" ry="44" fill="url(#${uid}_hol)"/>
        <!-- Soft rounded thenar pad (thumb muscle bulge) -->
        <path d="M ${f(wrX - 38 * s)} ${f(wrY + 8)} C ${f(wrX - 6 * s)} ${f(wrY + 26)} ${f(wrX - 4 * s)} ${f(wrY + 114)} ${f(wrX - 48 * s)} ${f(wrY + 126)} C ${f(wrX - 74 * s)} ${f(wrY + 112)} ${f(wrX - 72 * s)} ${f(wrY + 42)} ${f(wrX - 38 * s)} ${f(wrY + 8)} Z" fill="url(#${uid}_th)" opacity="0.92"/>
        <ellipse cx="${f(wrX - 36 * s)}" cy="${f(wrY + 58)}" rx="14" ry="26" fill="#FFFFFF" opacity="0.45" filter="url(#${uid}_sp)"/>
        <!-- Soft hypothenar pad (pinky side cushion) -->
        <path d="M ${f(wrX + 42 * s)} ${f(wrY + 28)} C ${f(wrX + 68 * s)} ${f(wrY + 68)} ${f(wrX + 68 * s)} ${f(wrY + 132)} ${f(wrX + 46 * s)} ${f(palmBotY - 12)} C ${f(wrX + 26 * s)} ${f(wrY + 135)} ${f(wrX + 24 * s)} ${f(wrY + 72)} ${f(wrX + 42 * s)} ${f(wrY + 28)} Z" fill="#FFE8D6" opacity="0.65"/>
        <!-- 3 subtle palm crease lines (heart, head, life) in warm brown at 40% opacity -->
        <path d="M ${f(wrX - 24 * s)} ${f(wrY + 124)} Q ${f(wrX + 18 * s)} ${f(wrY + 130)} ${f(wrX + 54 * s)} ${f(wrY + 142)} M ${f(wrX - 28 * s)} ${f(wrY + 94)} Q ${f(wrX + 12 * s)} ${f(wrY + 104)} ${f(wrX + 46 * s)} ${f(wrY + 112)} M ${f(wrX - 26 * s)} ${f(wrY + 44)} Q ${f(wrX - 2 * s)} ${f(wrY + 78)} ${f(wrX - 10 * s)} ${f(wrY + 120)}" stroke="#9E5840" stroke-width="1.5" stroke-linecap="round" opacity="0.40"/>
        <!-- Soft knuckle blush & inter-finger web shadows -->
        <ellipse cx="${f(wrX)}" cy="${f(palmBotY - 4)}" rx="56" ry="12" fill="#FF8C94" opacity="0.22" filter="url(#${uid}_ao)"/>
        <circle cx="${f(wrX - 42 * s)}" cy="${f(palmBotY - 10)}" r="3.4" fill="#DF9678" opacity="0.65"/>
        <circle cx="${f(wrX - 14 * s)}" cy="${f(palmBotY - 6)}" r="3.4" fill="#DF9678" opacity="0.65"/>
        <circle cx="${f(wrX + 16 * s)}" cy="${f(palmBotY - 8)}" r="3.4" fill="#DF9678" opacity="0.65"/>
        <circle cx="${f(wrX + 42 * s)}" cy="${f(palmBotY - 14)}" r="3" fill="#DF9678" opacity="0.65"/>
        <!-- Thin outer cyan rim-light -->
        <path d="M ${f(wrX + 44 * s)} ${f(wrY + 32)} C ${f(wrX + palmW * 0.49 * s)} ${f(wrY + 96)} ${f(wrX + palmW * 0.46 * s)} ${f(palmBotY - 22)} ${f(wrX + 36 * s)} ${f(palmBotY + 6)}" stroke="#00F0FF" stroke-width="2" stroke-linecap="round" opacity="0.62" filter="url(#${uid}_rm)"/>
      </g>`,
    });

    // -----------------------------------------------------------------------
    // 6c. FINGERS (middle 0.86 > ring 0.80 > index 0.78 > little 0.62 of palmL)
    //     Relaxed natural curve: index 10 deg, middle 14, ring 18, little 22
    //     Slightly spread (4-6 deg), organic Bezier taper, knuckles, 15% overlap,
    //     and per-finger glossy nail layers parented to *_3!
    // -----------------------------------------------------------------------
    type FingerDef = {
      key: 'index' | 'middle' | 'ring' | 'little';
      lenRatio: number;
      baseX: number;
      baseY: number;
      spreadDeg: number;
      bendPerJointDeg: number;
      widthScale: number;
      zBase: number;
    };

    const fingerDefs: FingerDef[] = [
      { key: 'index',  lenRatio: 0.78, baseX: wrX - 44 * s, baseY: palmBotY - 4,  spreadDeg: -6.5, bendPerJointDeg: 10, widthScale: 1.00, zBase: 90 },
      { key: 'middle', lenRatio: 0.86, baseX: wrX - 15 * s, baseY: palmBotY + 2,  spreadDeg: -1.5, bendPerJointDeg: 14, widthScale: 1.03, zBase: 91 },
      { key: 'ring',   lenRatio: 0.80, baseX: wrX + 15 * s, baseY: palmBotY - 2,  spreadDeg: 3.5,  bendPerJointDeg: 18, widthScale: 0.98, zBase: 92 },
      { key: 'little', lenRatio: 0.62, baseX: wrX + 42 * s, baseY: palmBotY - 10, spreadDeg: 9.0,  bendPerJointDeg: 22, widthScale: 0.86, zBase: 93 },
    ];

    const segRatios = [0.44, 0.32, 0.24];

    for (const fg of fingerDefs) {
      const totalLen = fg.lenRatio * palmL;
      const baseW = 0.062 * H * fg.widthScale; // ~27.3 px base -> thicker & softer
      const tipW = 0.044 * H * fg.widthScale;  // ~19.4 px tip
      const r0 = baseW * 0.5;
      const r1 = baseW * 0.46;
      const r2 = (baseW + tipW) * 0.24;
      const r3 = tipW * 0.5;
      const radii = [r0, r1, r2, r3];

      let cx = fg.baseX;
      let cy = fg.baseY;
      let deg = fg.spreadDeg * s;

      for (let segIdx = 0; segIdx < 3; segIdx++) {
        // Progressive natural curl inward toward palm/body (10, 14, 18, 22 deg per joint)
        if (segIdx > 0) {
          deg -= fg.bendPerJointDeg * s;
        } else {
          deg -= fg.bendPerJointDeg * 0.45 * s;
        }

        const segLen = totalLen * segRatios[segIdx];
        const rad = (deg * Math.PI) / 180;
        const ax = cx;
        const ay = cy;
        const bx = ax + Math.sin(rad) * segLen;
        const by = ay + Math.cos(rad) * segLen;
        const rA = radii[segIdx];
        const rB = radii[segIdx + 1];

        const segNum = segIdx + 1;
        const segName = `hand_${suf}_${fg.key}_${segNum}`;
        const parentName =
          segNum === 1 ? `palm_${suf}` : `hand_${suf}_${fg.key}_${segNum - 1}`;

        const dx = bx - ax;
        const dy = by - ay;
        const len = Math.hypot(dx, dy);
        const ux = dx / len;
        const uy = dy / len;
        const nx = -uy;
        const ny = ux;
        const mx = (ax + bx) * 0.5;
        const my = (ay + by) * 0.5;

        // 15% of finger width cap overlap at every joint so 0-80 deg curl shows zero gaps
        const ovA = rA * 0.96 + baseW * 0.08;
        const ovB = segNum === 3 ? rB * 1.05 : rB * 0.96 + baseW * 0.08;
        const rMid = (rA + rB) * 0.47; // subtle organic waist curve between knuckles

        const p1x = ax + nx * rA;
        const p1y = ay + ny * rA;
        const m1x = mx + nx * rMid;
        const m1y = my + ny * rMid;
        const p2x = bx + nx * rB;
        const p2y = by + ny * rB;
        const p3x = bx - nx * rB;
        const p3y = by - ny * rB;
        const m2x = mx - nx * rMid;
        const m2y = my - ny * rMid;
        const p4x = ax - nx * rA;
        const p4y = ay - ny * rA;
        const cBx = bx + ux * ovB;
        const cBy = by + uy * ovB;
        const cAx = ax - ux * ovA;
        const cAy = ay - uy * ovA;

        const fingerPath = `M ${f(p1x)} ${f(p1y)} Q ${f(m1x)} ${f(m1y)} ${f(p2x)} ${f(p2y)} Q ${f(cBx)} ${f(cBy)} ${f(p3x)} ${f(p3y)} Q ${f(m2x)} ${f(m2y)} ${f(p4x)} ${f(p4y)} Q ${f(cAx)} ${f(cAy)} ${f(p1x)} ${f(p1y)} Z`;

        registerLayer({
          name: segName,
          x: ax,
          y: ay,
          zIndex: fg.zBase + segIdx * 0.1,
          parent: parentName,
          region: 'hands',
          comment: `Joint pivot: ${fg.key} joint ${segNum} center (15% width overlap, ${fg.bendPerJointDeg} deg relaxed bend)`,
          bounds: {
            minX: Math.min(ax, bx) - 26,
            minY: Math.min(ay, by) - 26,
            maxX: Math.max(ax, bx) + 26,
            maxY: Math.max(ay, by) + 26,
          },
          render: (uid) => `
          <defs>
            <linearGradient id="${uid}_fg" x1="${f(ax - nx * rA)}" y1="${f(ay - ny * rA)}" x2="${f(bx + nx * rB)}" y2="${f(by + ny * rB)}" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FFF3E8"/>
              <stop offset="50%" stop-color="#FFDCC2"/>
              <stop offset="100%" stop-color="#F5B896"/>
            </linearGradient>
            ${specFilter(`${uid}_sp`, 1.4)}
            <clipPath id="${uid}_cp"><path d="${fingerPath}"/></clipPath>
          </defs>
          <path d="${fingerPath}" fill="url(#${uid}_fg)" stroke="#C97E63" stroke-width="1.4" stroke-linejoin="round"/>
          <g clip-path="url(#${uid}_cp)">
            <!-- Soft inter-finger / shadow side shading -->
            <path d="M ${f(p4x)} ${f(p4y)} Q ${f(m2x)} ${f(m2y)} ${f(p3x)} ${f(p3y)}" stroke="#E69E7E" stroke-width="4" stroke-linecap="round" opacity="0.45"/>
            <!-- Glossy highlight on upper-left plane -->
            <path d="M ${f(ax + nx * rA * 0.35 + ux * 4)} ${f(ay + ny * rA * 0.35 + uy * 4)} L ${f(bx + nx * rB * 0.35 - ux * 4)} ${f(by + ny * rB * 0.35 - uy * 4)}" stroke="#FFFFFF" stroke-width="4.2" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_sp)"/>
            <!-- Soft pink blush at fingertip or knuckle + subtle joint fold line -->
            ${
              segNum < 3
                ? `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(rB * 1.06)}" fill="#FF9CA6" opacity="0.18"/>
                   <path d="M ${f(bx - nx * rB * 0.58)} ${f(by - ny * rB * 0.58)} Q ${f(bx + ux * 2)} ${f(by + uy * 2)} ${f(bx + nx * rB * 0.58)} ${f(by + ny * rB * 0.58)}" stroke="#B86B4E" stroke-width="1.2" stroke-linecap="round" opacity="0.52"/>`
                : `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(rB * 0.95)}" fill="#FF8C98" opacity="0.26"/>`
            }
          </g>`,
        });

        // Glossy Nail Layer parented directly to distal phalanx (*_3) so it curls 0-80 deg cleanly!
        if (segNum === 3) {
          const nailCx = bx - ux * (rB * 0.25);
          const nailCy = by - uy * (rB * 0.25);
          const nailAng = -deg;
          registerLayer({
            name: `hand_${suf}_${fg.key}_nail`,
            x: nailCx,
            y: nailCy,
            zIndex: 96,
            parent: segName,
            region: 'hands',
            bounds: {
              minX: nailCx - 16,
              minY: nailCy - 16,
              maxX: nailCx + 16,
              maxY: nailCy + 16,
            },
            render: (uid) => `
            <defs>
              <linearGradient id="${uid}_nl" x1="${f(nailCx)}" y1="${f(nailCy - rB * 0.65)}" x2="${f(nailCx)}" y2="${f(nailCy + rB * 0.65)}" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#FFF4F4"/>
                <stop offset="55%" stop-color="#FFD4DA"/>
                <stop offset="100%" stop-color="#F7A8B8"/>
              </linearGradient>
            </defs>
            <ellipse cx="${f(nailCx)}" cy="${f(nailCy)}" rx="${f(rB * 0.52)}" ry="${f(rB * 0.68)}" transform="rotate(${f(nailAng)} ${f(nailCx)} ${f(nailCy)})" fill="url(#${uid}_nl)" stroke="#DA8D96" stroke-width="1"/>
            <circle cx="${f(nailCx - 1.5)}" cy="${f(nailCy - rB * 0.25)}" r="2" fill="#FFFFFF" opacity="0.92"/>`,
          });
        }

        cx = bx;
        cy = by;
      }
    }

    // -----------------------------------------------------------------------
    // 6d. 2-SEGMENT THUMB (0.62 * middle ≈ 94 px, 36 deg from palm, seamless thenar origin)
    // -----------------------------------------------------------------------
    const thumbLen = 0.62 * (0.86 * palmL); // 93.9 px
    const thRatios = [0.54, 0.46];
    let thx = wrX - 42 * s;
    let thy = wrY + 74;
    let thDeg = -36 * s;

    for (let tIdx = 0; tIdx < 2; tIdx++) {
      const segLen = thumbLen * thRatios[tIdx];
      const rad = (thDeg * Math.PI) / 180;
      const ax = thx;
      const ay = thy;
      const bx = ax + Math.sin(rad) * segLen;
      const by = ay + Math.cos(rad) * segLen;
      const rA = tIdx === 0 ? 17.5 : 14.5;
      const rB = tIdx === 0 ? 14.5 : 11.5;
      const dx = bx - ax;
      const dy = by - ay;
      const len = Math.hypot(dx, dy);
      const ux = dx / len;
      const uy = dy / len;
      const nx = -uy;
      const ny = ux;
      const mx = (ax + bx) * 0.5;
      const my = (ay + by) * 0.5;
      const segNum = tIdx + 1;
      const segName = `hand_${suf}_thumb_${segNum}`;

      const thumbPath = `M ${f(ax + nx * rA)} ${f(ay + ny * rA)} Q ${f(mx + nx * ((rA + rB) * 0.49))} ${f(my + ny * ((rA + rB) * 0.49))} ${f(bx + nx * rB)} ${f(by + ny * rB)} Q ${f(bx + ux * rB * 1.05)} ${f(by + uy * rB * 1.05)} ${f(bx - nx * rB)} ${f(by - ny * rB)} Q ${f(mx - nx * ((rA + rB) * 0.47))} ${f(my - ny * ((rA + rB) * 0.47))} ${f(ax - nx * rA)} ${f(ay - ny * rA)} Q ${f(ax - ux * rA * 0.96)} ${f(ay - uy * rA * 0.96)} ${f(ax + nx * rA)} ${f(ay + ny * rA)} Z`;

      registerLayer({
        name: segName,
        x: ax,
        y: ay,
        zIndex: 94 + tIdx * 0.2,
        parent: segNum === 1 ? `palm_${suf}` : `hand_${suf}_thumb_1`,
        region: 'hands',
        comment: `Joint pivot: thumb joint ${segNum} center flowing seamlessly from thenar pad`,
        bounds: {
          minX: Math.min(ax, bx) - 28,
          minY: Math.min(ay, by) - 28,
          maxX: Math.max(ax, bx) + 28,
          maxY: Math.max(ay, by) + 28,
        },
        render: (uid) => `
        <defs>
          <linearGradient id="${uid}_th" x1="${f(ax - nx * rA)}" y1="${f(ay)}" x2="${f(bx + nx * rB)}" y2="${f(by)}" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stop-color="#FFF3E8"/>
            <stop offset="56%" stop-color="#FFDCC2"/>
            <stop offset="100%" stop-color="#F5B896"/>
          </linearGradient>
          ${specFilter(`${uid}_sp`, 1.4)}
          <clipPath id="${uid}_cp"><path d="${thumbPath}"/></clipPath>
        </defs>
        <path d="${thumbPath}" fill="url(#${uid}_th)" stroke="#C97E63" stroke-width="1.4" stroke-linejoin="round"/>
        <g clip-path="url(#${uid}_cp)">
          <path d="M ${f(ax + nx * rA * 0.3 + ux * 4)} ${f(ay + ny * rA * 0.3 + uy * 4)} L ${f(bx + nx * rB * 0.3 - ux * 4)} ${f(by + ny * rB * 0.3 - uy * 4)}" stroke="#FFFFFF" stroke-width="4.5" stroke-linecap="round" opacity="0.52" filter="url(#${uid}_sp)"/>
          ${
            segNum === 1
              ? `<path d="M ${f(bx - nx * rB * 0.55)} ${f(by - ny * rB * 0.55)} Q ${f(bx + ux * 2)} ${f(by + uy * 2)} ${f(bx + nx * rB * 0.55)} ${f(by + ny * rB * 0.55)}" stroke="#B86B4E" stroke-width="1.2" stroke-linecap="round" opacity="0.5"/>`
              : `<circle cx="${f(bx)}" cy="${f(by)}" r="${f(rB * 0.92)}" fill="#FF8C98" opacity="0.25"/>`
          }
        </g>`,
      });

      if (segNum === 2) {
        const nailCx = bx - ux * (rB * 0.25);
        const nailCy = by - uy * (rB * 0.25);
        registerLayer({
          name: `hand_${suf}_thumb_nail`,
          x: nailCx,
          y: nailCy,
          zIndex: 96,
          parent: segName,
          region: 'hands',
          bounds: {
            minX: nailCx - 16,
            minY: nailCy - 16,
            maxX: nailCx + 16,
            maxY: nailCy + 16,
          },
          render: (uid) => `
          <defs>
            <linearGradient id="${uid}_nl" x1="${f(nailCx)}" y1="${f(nailCy - rB * 0.65)}" x2="${f(nailCx)}" y2="${f(nailCy + rB * 0.65)}" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stop-color="#FFF4F4"/>
              <stop offset="55%" stop-color="#FFD4DA"/>
              <stop offset="100%" stop-color="#F7A8B8"/>
            </linearGradient>
          </defs>
          <ellipse cx="${f(nailCx)}" cy="${f(nailCy)}" rx="${f(rB * 0.52)}" ry="${f(rB * 0.66)}" transform="rotate(${f(-thDeg)} ${f(nailCx)} ${f(nailCy)})" fill="url(#${uid}_nl)" stroke="#DA8D96" stroke-width="1"/>
          <circle cx="${f(nailCx - 1.5)}" cy="${f(nailCy - rB * 0.22)}" r="2" fill="#FFFFFF" opacity="0.92"/>`,
        });
      }

      thx = bx;
      thy = by;
      thDeg += 16 * s; // soft inward curve at tip
    }

    // -----------------------------------------------------------------------
    // 6e. HAND GLOW & SUBTLE HAND PARTICLES (6 tiny sparkles per hand)
    // -----------------------------------------------------------------------
    registerLayer({
      name: `hand_${suf}_glow`,
      x: wrX,
      y: wrY + 80,
      zIndex: 186,
      parent: `palm_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: wrX - 115, minY: wrY - 20, maxX: wrX + 115, maxY: palmBotY + 35 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 6)}</defs>
      <g filter="url(#${uid}_f)">
        <path d="M ${f(wrX + 44 * s)} ${f(wrY + 32)} C ${f(wrX + palmW * 0.49 * s)} ${f(wrY + 96)} ${f(wrX + palmW * 0.46 * s)} ${f(palmBotY - 22)} ${f(wrX + 36 * s)} ${f(palmBotY + 6)}" stroke="#00F0FF" stroke-width="3.2" stroke-linecap="round" opacity="0.62"/>
      </g>`,
    });

    registerLayer({
      name: `hand_particles_${suf}`,
      x: wrX,
      y: wrY + 120,
      zIndex: 99,
      parent: `palm_${suf}`,
      region: 'hands',
      bounds: { minX: wrX - 135, minY: wrY - 10, maxX: wrX + 135, maxY: wrY + 0.72 * H + 40 },
      render: () => `
      ${sparkleStar(wrX + 86 * s, wrY + 75, 8.5, '#00F0FF', 0.92)}
      ${sparkleStar(wrX - 88 * s, wrY + 195, 7, '#FF3EC0', 0.88)}
      <circle cx="${f(wrX + 94 * s)}" cy="${f(wrY + 185)}" r="3.8" fill="#3DFFA2" opacity="0.9"/>
      <circle cx="${f(wrX + 58 * s)}" cy="${f(wrY + 295)}" r="3.2" fill="#FFD23F" opacity="0.88"/>
      <circle cx="${f(wrX - 74 * s)}" cy="${f(wrY + 265)}" r="3" fill="#FFFFFF" opacity="0.85"/>
      <circle cx="${f(wrX + 24 * s)}" cy="${f(wrY + 318)}" r="3.2" fill="#26F3FF" opacity="0.84"/>`,
    });

    registerLayer({
      name: `hand_particles_${suf}_glow`,
      x: wrX,
      y: wrY + 120,
      zIndex: 187,
      parent: `hand_particles_${suf}`,
      region: 'glow',
      glow: true,
      bounds: { minX: wrX - 145, minY: wrY - 20, maxX: wrX + 145, maxY: wrY + 0.72 * H + 50 },
      render: (uid) => `
      <defs>${glowFilter(`${uid}_f`, 6)}</defs>
      <g filter="url(#${uid}_f)">
        ${sparkleStar(wrX + 86 * s, wrY + 75, 10, '#00F0FF', 0.82)}
        ${sparkleStar(wrX - 88 * s, wrY + 195, 8.5, '#FF3EC0', 0.78)}
        <circle cx="${f(wrX + 94 * s)}" cy="${f(wrY + 185)}" r="4.8" fill="#3DFFA2" opacity="0.72"/>
      </g>`,
    });
  }
}
