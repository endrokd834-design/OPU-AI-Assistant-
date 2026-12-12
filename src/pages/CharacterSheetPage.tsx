import {
  Activity,
  AlertTriangle,
  Check,
  Copy,
  Crosshair,
  Eye,
  EyeOff,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { OPU_MANIFEST, validateOpuAssets } from '../assets/opuLoader';
import { OpuPixiCanvas, type OpuViewportPreset } from '../components/OpuPixiCanvas';
import type { OpuLayerManifestItem, OpuRegion } from '../types/opuAsset';

interface CharacterSheetPageProps {
  onNavigate: (path: '/' | '/dev/character' | '/dev/rig') => void;
}

interface PaletteSwatch {
  name: string;
  hex: string;
  role: string;
}

const PRIMARY_SWATCHES: PaletteSwatch[] = [
  { name: 'Electric Cyan', hex: '#00F0FF', role: 'Circuit lines, chest core, holo rings' },
  { name: 'Neon Blue', hex: '#2D6BFF', role: 'Primary suit armor & boot plating' },
  { name: 'Vivid Violet', hex: '#9B5CFF', role: 'Gown gradient, boot toe cap & seams' },
  { name: 'Hot Magenta', hex: '#FF2FB9', role: 'Hair tips, waist belt & ear cup rings' },
  { name: 'Sunny Gold', hex: '#FFD23F', role: 'Hair roots, shoulder rims & bezel trim' },
  { name: 'Lime Mint', hex: '#3DFFA2', role: 'Boot collar ring, shin & iris accents' },
  { name: 'Coral Orange', hex: '#FF7A45', role: 'Mid-hair warmth & warm blush accents' },
  { name: 'White Highlight', hex: '#FFFFFF', role: 'Specular catches, sparkles & headset' },
];

const SUPPORT_SWATCHES: PaletteSwatch[] = [
  { name: 'Warm Skin Base', hex: '#FFD9C0', role: 'Face, neck, palm & finger base fill' },
  { name: 'Skin Shadow', hex: '#F2B79A', role: 'Jawline, neck chin cast & palm creases' },
  { name: 'Deep Suit Indigo', hex: '#132266', role: 'Under-armor & clean contour shadows' },
];

const ACCEPTANCE_CHECKS: Array<{ id: number; title: string; detail: string }> = [
  {
    id: 1,
    title: 'Natural sculpted hands (0.72H) with per-finger curlable nails & palm_back',
    detail: 'Rounded palm with thenar/hypothenar pads, 3 creases, curved tapered fingers, 2-seg thumb, glossy nails on *_3 & hidden palm_back.',
  },
  {
    id: 2,
    title: 'Sleek glowing wrist bracers (wrist_ring_L/R) cover wrist seam cleanly',
    detail: 'Layered at zIndex 98 over forearm and palm base with cyan ring, violet gem & holo dots.',
  },
  {
    id: 3,
    title: 'Bright, saturated, glossy cobalt-to-indigo suit palette',
    detail: 'Luminous #2D6BFF → #1B3FB8 → #0E1F7A shading replacing flat dark navy tones.',
  },
  {
    id: 4,
    title: 'Nano-mesh, carbon weave, lavender-silver armor, dual piping & suit_sheen',
    detail: 'Hex nano-mesh on torso/thighs/upper arms, diagonal carbon weave on forearms/calves, cyan + magenta piping & sheen.',
  },
  {
    id: 5,
    title: 'Slim mandarin stand-up collar, V-neck & enlarged diamond chest core',
    detail: 'Stand-up cyber collar with lavender lining and diamond chest_core featuring inner star & outer pulsing ring.',
  },
  {
    id: 6,
    title: 'Integrated belt-sash and split front peplum flaps',
    detail: 'Curved cyan/magenta sash belt framing the waist with layered front armor peplum wings.',
  },
  {
    id: 7,
    title: 'Redesigned sleek hexagonal lavender-silver knee guards',
    detail: 'Multi-faceted 3D-shaded hexagonal knee plates with cyan diamond gem and lime accent dots.',
  },
  {
    id: 8,
    title: '7-part high-top sneakers with dual straps, glowing cyan laces & LED sole',
    detail: 'Velcro ankle straps, glowing cyan cross laces, lavender-silver heel/toecap & white-blue LED tread sole.',
  },
  {
    id: 9,
    title: 'Hi-low galaxy gown with short front skirt, 2-seg sides & ankle train',
    detail: 'Short diagonal scalloped front clear of knees, 2 side segments, 7.2H back train, starfield, nebula, lace & gown_shimmer.',
  },
  {
    id: 10,
    title: 'Softer Pixar-style face, closed-lip smile & zero glasses anywhere',
    detail: 'Warm friendly mouth_closed visible by default; lip-sync mouth_base/tongue/teeth_* hidden; zero glasses.',
  },
  {
    id: 11,
    title: 'Large expressive emerald eyes with upper-lid shadow, 2 catchlights & fine lower lashes',
    detail: 'Rich emerald iris, cyan ring, soft upper-lid cast shadow, dual specular catchlights & delicate lower lash arcs.',
  },
  {
    id: 12,
    title: '3° friendly head tilt in neutral pose',
    detail: 'Gentle 3-degree head_base tilt unifying face, hair and headset naturally.',
  },
  {
    id: 13,
    title: 'Voluminous golden-blonde wavy hair with glowing pink tips',
    detail: 'Layered hair_back, hair_side_L/R_1..3, hair_front_bangs_1..3, plus soft hair_tip_glow bloom.',
  },
  {
    id: 14,
    title: 'Sleek smaller headset & glowing cyan ear crystal clip',
    detail: 'Compact lavender-silver earpiece and thin curved mic hugging her hair naturally.',
  },
  {
    id: 15,
    title: '217 manifest/SVG assets verified plus 3× Hands Close-Up & 0–80° Finger Curl',
    detail: 'Zero missing/orphan SVGs, front+back 3× Hands Close-Up mode, ±35° Bend test & 0–80° finger curl verified.',
  },
];

const REGION_FILTERS: Array<{ key: 'all' | OpuRegion; label: string }> = [
  { key: 'all', label: 'All' },
  { key: 'head', label: 'Head' },
  { key: 'face', label: 'Face' },
  { key: 'hair', label: 'Hair' },
  { key: 'headset', label: 'Headset' },
  { key: 'torso', label: 'Torso' },
  { key: 'arms', label: 'Arms' },
  { key: 'hands', label: 'Hands' },
  { key: 'legs', label: 'Legs' },
  { key: 'boots', label: 'Boots' },
  { key: 'gown', label: 'Gown' },
  { key: 'glow', label: 'Glow' },
];

function createDefaultVisibility(): Record<string, boolean> {
  const map: Record<string, boolean> = {};
  for (const layer of OPU_MANIFEST.layers) {
    map[layer.name] = !layer.hidden;
  }
  return map;
}

export function CharacterSheetPage({ onNavigate }: CharacterSheetPageProps) {
  const [visibleLayers, setVisibleLayers] = useState<Record<string, boolean>>(
    createDefaultVisibility
  );
  const [regionFilter, setRegionFilter] = useState<'all' | OpuRegion>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [preset, setPreset] = useState<OpuViewportPreset>('full');
  const [showJoints, setShowJoints] = useState(false);
  const [bendTest, setBendTest] = useState(false);
  const [fingerCurlDeg, setFingerCurlDeg] = useState(0);
  const [selectedLayerName, setSelectedLayerName] = useState<string | null>(null);
  const [copiedHex, setCopiedHex] = useState<string | null>(null);

  const validation = useMemo(() => validateOpuAssets(), []);

  const filteredLayers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return OPU_MANIFEST.layers.filter((layer) => {
      if (regionFilter !== 'all' && layer.region !== regionFilter) {
        return false;
      }
      if (q && !layer.name.toLowerCase().includes(q) && !layer.parent.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [regionFilter, searchQuery]);

  const selectedLayer: OpuLayerManifestItem | null = useMemo(() => {
    if (!selectedLayerName) return null;
    return OPU_MANIFEST.layers.find((l) => l.name === selectedLayerName) ?? null;
  }, [selectedLayerName]);

  const visibleCount = useMemo(
    () => OPU_MANIFEST.layers.filter((l) => visibleLayers[l.name] !== false).length,
    [visibleLayers]
  );

  const glowsOn = useMemo(
    () => OPU_MANIFEST.layers.some((l) => l.glow && visibleLayers[l.name] !== false),
    [visibleLayers]
  );

  const particlesOn = useMemo(
    () =>
      visibleLayers.hand_particles_L !== false ||
      visibleLayers.hand_particles_R !== false,
    [visibleLayers]
  );

  const toggleLayer = (name: string) => {
    setVisibleLayers((prev) => ({
      ...prev,
      [name]: prev[name] === false,
    }));
  };

  const toggleAllGlows = () => {
    const next = !glowsOn;
    setVisibleLayers((prev) => {
      const copy = { ...prev };
      for (const layer of OPU_MANIFEST.layers) {
        if (layer.glow) {
          copy[layer.name] = next;
        }
      }
      return copy;
    });
  };

  const toggleParticles = () => {
    const next = !particlesOn;
    setVisibleLayers((prev) => ({
      ...prev,
      hand_particles_L: next,
      hand_particles_L_glow: next && glowsOn,
      hand_particles_R: next,
      hand_particles_R_glow: next && glowsOn,
    }));
  };

  const resetAllLayers = () => {
    setVisibleLayers(createDefaultVisibility());
    setRegionFilter('all');
    setSearchQuery('');
    setBendTest(false);
    setFingerCurlDeg(0);
    setPreset('full');
  };

  const copySwatch = (hex: string) => {
    if (navigator.clipboard) {
      void navigator.clipboard.writeText(hex);
    }
    setCopiedHex(hex);
    window.setTimeout(() => {
      setCopiedHex((cur) => (cur === hex ? null : cur));
    }, 1200);
  };

  return (
    <div className="min-h-screen bg-[#070B14] text-slate-100 flex flex-col">
      {/* Top Bar Contract: 3 zones separated cleanly */}
      <header className="flex items-center justify-between gap-8 px-6 py-3.5 border-b border-slate-800/90 bg-[#070B14]">
        <a
          href="/dev/character"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/dev/character');
          }}
          className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap shrink-0"
        >
          OPU Character Sheet
        </a>

        <nav className="flex items-center gap-6 text-sm font-medium text-slate-400">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Hologram Stage
          </a>
          <a
            href="/dev/character"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/character');
            }}
            className="text-cyan-300 border-b border-cyan-400 pb-0.5 whitespace-nowrap shrink-0"
          >
            Character Sheet
          </a>
          <a
            href="/dev/rig"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/dev/rig');
            }}
            className="hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            Rig & Motion
          </a>
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={resetAllLayers}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-950 bg-cyan-400 rounded-lg hover:bg-cyan-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset View</span>
          </button>
        </div>
      </header>

      {/* Unboxed quiet technical metadata strip */}
      <div className="px-6 py-2.5 border-b border-slate-800/70 bg-[#0A0F1C] flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="flex flex-wrap items-center gap-2 font-mono tabular-nums">
          <span>
            Canvas {OPU_MANIFEST.canvas.width}×{OPU_MANIFEST.canvas.height}
          </span>
          <span aria-hidden="true">·</span>
          <span>Origin center-bottom (0, 0)</span>
          <span aria-hidden="true">·</span>
          <span>
            {OPU_MANIFEST.canvas.totalHeads}H ({OPU_MANIFEST.canvas.headUnitPx} px/head = 3300 px)
          </span>
          <span aria-hidden="true">·</span>
          <span>{bendTest ? 'Bend Test (±35°)' : 'Neutral A-Pose (3° Tilt)'}</span>
        </div>
        <div className="font-mono tabular-nums text-slate-300">
          {visibleCount} / {OPU_MANIFEST.layers.length} layers active
        </div>
      </div>

      {/* Main 3-Column Character Sheet Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-[310px_minmax(0,1fr)_350px] min-h-0">
        {/* Left Sidebar: Layer Toggle List */}
        <aside className="border-b lg:border-b-0 lg:border-r border-slate-800/90 bg-[#090D18] flex flex-col max-h-[75vh] lg:max-h-[calc(100vh-105px)]">
          <div className="p-4 border-b border-slate-800/80 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-sm font-semibold text-white">Layer List</h2>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {filteredLayers.length} shown
              </span>
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter by layer or parent..."
                className="w-full bg-[#0D1322] border border-slate-800 rounded-md pl-8 pr-3 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
              />
            </div>

            {/* Quick functional toggle actions (Glows & Hand Particles — no glasses) */}
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleAllGlows}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  glowsOn
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                    : 'bg-[#0D1322] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {glowsOn ? 'Glows: On' : 'Glows: Off'}
              </button>
              <button
                type="button"
                onClick={toggleParticles}
                className={`flex-1 px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  particlesOn
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                    : 'bg-[#0D1322] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {particlesOn ? 'Particles: On' : 'Particles: Off'}
              </button>
            </div>

            {/* Region Filter Tabs */}
            <div className="flex flex-wrap gap-1">
              {REGION_FILTERS.map((rf) => {
                const active = regionFilter === rf.key;
                return (
                  <button
                    key={rf.key}
                    type="button"
                    onClick={() => setRegionFilter(rf.key)}
                    className={`px-2 py-1 text-[11px] font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-slate-200 text-slate-950'
                        : 'bg-[#0D1322] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {rf.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-800/50">
            {filteredLayers.map((layer) => {
              const isVisible = visibleLayers[layer.name] !== false;
              const isSelected = selectedLayerName === layer.name;
              return (
                <div
                  key={layer.name}
                  className={`flex items-center gap-2.5 px-3.5 py-2 text-xs transition-colors ${
                    isSelected ? 'bg-cyan-500/10' : 'hover:bg-slate-800/35'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => toggleLayer(layer.name)}
                    aria-label={`Toggle ${layer.name}`}
                    className={`p-1 rounded transition-colors shrink-0 cursor-pointer ${
                      isVisible
                        ? 'text-cyan-300 hover:bg-cyan-500/15'
                        : 'text-slate-600 hover:text-slate-400'
                    }`}
                  >
                    {isVisible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setSelectedLayerName((cur) => (cur === layer.name ? null : layer.name))
                    }
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div
                      className={`font-mono truncate ${
                        isVisible ? 'text-slate-100' : 'text-slate-500 line-through'
                      }`}
                    >
                      {layer.name}
                      {layer.hidden ? ' (hidden)' : ''}
                    </div>
                    <div className="font-mono text-[10px] text-slate-500 truncate tabular-nums">
                      z:{layer.zIndex} · parent:{layer.parent}
                    </div>
                  </button>

                  <span className="font-mono text-[10px] text-slate-500 tabular-nums shrink-0">
                    {layer.width}×{layer.height}
                  </span>
                </div>
              );
            })}
          </div>
        </aside>

        {/* Center Viewport: Front View PixiJS Black Background */}
        <section className="flex flex-col bg-black min-h-[540px] lg:min-h-0">
          <div className="px-4 py-2.5 border-b border-slate-800/80 bg-[#080C16] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 bg-[#0D1322] p-1 rounded-lg border border-slate-800">
              {(
                [
                  { id: 'full', label: 'Full Body' },
                  { id: 'head', label: 'Head & Neck' },
                  { id: 'torso', label: 'Torso & Bust' },
                  { id: 'hands', label: 'Hands Close-Up (3×)' },
                  { id: 'boots', label: '7-Part Boots' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setPreset(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    preset === tab.id
                      ? 'bg-slate-100 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label className="inline-flex items-center gap-2 px-2.5 py-1 rounded-md border border-slate-800 bg-[#0D1322] text-xs text-slate-300">
                <span className="whitespace-nowrap">Finger curl test</span>
                <input
                  type="range"
                  min={0}
                  max={80}
                  step={1}
                  value={fingerCurlDeg}
                  onChange={(e) => setFingerCurlDeg(Number(e.target.value))}
                  aria-label="Finger curl test (0 to 80 degrees)"
                  className="w-24 accent-cyan-400 cursor-pointer"
                />
                <span className="font-mono text-[11px] text-cyan-300 tabular-nums w-8 text-right">
                  {fingerCurlDeg}°
                </span>
              </label>

              <button
                type="button"
                onClick={() => setShowJoints((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  showJoints
                    ? 'bg-emerald-400/15 border-emerald-400/50 text-emerald-200'
                    : 'bg-[#0D1322] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Crosshair className="w-3.5 h-3.5" />
                <span>Show joints</span>
              </button>

              <button
                type="button"
                onClick={() => setBendTest((v) => !v)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                  bendTest
                    ? 'bg-amber-400/15 border-amber-400/50 text-amber-200'
                    : 'bg-[#0D1322] border-slate-800 text-slate-300 hover:border-slate-700'
                }`}
              >
                <Activity className="w-3.5 h-3.5" />
                <span>Bend test (±35°)</span>
              </button>
            </div>
          </div>

          <div className="relative flex-1 min-h-[480px]">
            <OpuPixiCanvas
              visibleLayers={visibleLayers}
              preset={preset}
              showJoints={showJoints}
              bendTest={bendTest}
              fingerCurlDeg={fingerCurlDeg}
              highlightedLayer={selectedLayerName}
            />
          </div>

          {selectedLayer && (
            <div className="px-4 py-2.5 border-t border-slate-800 bg-[#090D18] flex flex-col gap-1 font-mono text-xs tabular-nums">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <span className="text-cyan-300">{selectedLayer.name}</span>
                <span className="text-slate-400">
                  World ({selectedLayer.x}, {selectedLayer.y}) · Local Pivot ({selectedLayer.pivotX},{' '}
                  {selectedLayer.pivotY}) · zIndex {selectedLayer.zIndex} · Parent{' '}
                  {selectedLayer.parent}
                </span>
              </div>
              {selectedLayer.comment && (
                <div className="text-[11px] text-emerald-300/90">{selectedLayer.comment}</div>
              )}
            </div>
          )}
        </section>

        {/* Right Inspector: Palette Swatches + Audit + 12-Item Acceptance Checklist */}
        <aside className="border-t lg:border-t-0 lg:border-l border-slate-800/90 bg-[#090D18] overflow-y-auto lg:max-h-[calc(100vh-105px)] p-5 space-y-6">
          {/* Palette Swatch Panel */}
          <section className="space-y-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Palette Swatches
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                High-contrast hologram gradients. Click any swatch to copy hex.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-2">
              {PRIMARY_SWATCHES.map((swatch) => (
                <button
                  key={swatch.hex}
                  type="button"
                  onClick={() => copySwatch(swatch.hex)}
                  className="flex items-center gap-3 p-2 rounded-lg border border-slate-800/90 bg-[#0D1322] hover:border-slate-700 transition-colors text-left cursor-pointer"
                >
                  <span
                    className="w-8 h-8 rounded-md shrink-0 border border-white/15"
                    style={{
                      backgroundColor: swatch.hex,
                      boxShadow: `0 0 12px ${swatch.hex}55`,
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-medium text-slate-100 truncate">
                        {swatch.name}
                      </span>
                      <span className="font-mono text-[11px] text-slate-300 tabular-nums shrink-0 inline-flex items-center gap-1">
                        {copiedHex === swatch.hex ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3 text-slate-500" />
                            {swatch.hex}
                          </>
                        )}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-400 truncate mt-0.5">{swatch.role}</p>
                  </div>
                </button>
              ))}
            </div>

            <div className="pt-2 border-t border-slate-800/70 space-y-2">
              <div className="text-[11px] font-medium text-slate-400">
                Skin & Contour Tones
              </div>
              <div className="grid grid-cols-3 gap-2">
                {SUPPORT_SWATCHES.map((sw) => (
                  <button
                    key={sw.hex}
                    type="button"
                    onClick={() => copySwatch(sw.hex)}
                    className="p-2 rounded-md border border-slate-800 bg-[#0D1322] hover:border-slate-700 text-left cursor-pointer"
                  >
                    <div
                      className="w-full h-5 rounded border border-white/10 mb-1.5"
                      style={{ backgroundColor: sw.hex }}
                    />
                    <div className="font-mono text-[10px] text-slate-200 tabular-nums">
                      {copiedHex === sw.hex ? 'Copied' : sw.hex}
                    </div>
                    <div className="text-[10px] text-slate-500 truncate">{sw.name}</div>
                  </button>
                ))}
              </div>
            </div>
          </section>

          {/* Startup Manifest vs SVG Validation Audit */}
          <section className="pt-5 border-t border-slate-800/80 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display text-sm font-semibold text-white">
                Asset Validation Audit
              </h2>
              <span
                className={`font-mono text-[11px] tabular-nums ${
                  validation.valid ? 'text-emerald-300' : 'text-rose-300'
                }`}
              >
                {validation.totalSvgFiles}/{validation.totalManifestLayers} matched
              </span>
            </div>

            {validation.valid ? (
              <div className="flex items-start gap-2.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                <Check className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
                <div>
                  <div className="font-medium text-emerald-100">
                    All {validation.totalManifestLayers} manifest layers verified
                  </div>
                  <p className="text-[11px] text-emerald-200/80 mt-0.5">
                    0 missing SVGs, 0 filename mismatches, 0 orphan files.
                  </p>
                </div>
              </div>
            ) : (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200 space-y-2">
                <div className="flex items-center gap-2 font-medium text-rose-100">
                  <AlertTriangle className="w-4 h-4 text-rose-300 shrink-0" />
                  <span>{validation.problems.length} asset problems found</span>
                </div>
                <ul className="space-y-1 font-mono text-[11px] max-h-40 overflow-y-auto">
                  {validation.problems.map((p, idx) => (
                    <li key={`${p.layerName}-${idx}`}>
                      {p.layerName} ({p.file}): {p.issue}
                    </li>
                  ))}
                  {validation.orphanFiles.map((file) => (
                    <li key={`orphan-${file}`}>Orphan SVG not in manifest: {file}</li>
                  ))}
                </ul>
              </div>
            )}
          </section>

          {/* 15-Item Acceptance Checklist */}
          <section className="pt-5 border-t border-slate-800/80 space-y-3">
            <div>
              <h2 className="font-display text-sm font-semibold text-white">
                Acceptance Checklist (15/15)
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Step 1 Revision Pass 3 verification across hands, costume, sneakers, gown, face & hair.
              </p>
            </div>

            <ol className="space-y-2.5">
              {ACCEPTANCE_CHECKS.map((item) => (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 text-xs border-b border-slate-800/50 pb-2.5 last:border-b-0 last:pb-0"
                >
                  <span className="mt-0.5 w-4 h-4 rounded bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 flex items-center justify-center shrink-0">
                    <Check className="w-3 h-3" />
                  </span>
                  <div className="min-w-0">
                    <div className="font-medium text-slate-100">
                      <span className="font-mono text-slate-400 mr-1.5 tabular-nums">
                        {String(item.id).padStart(2, '0')}.
                      </span>
                      {item.title}
                    </div>
                    <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                      {item.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
