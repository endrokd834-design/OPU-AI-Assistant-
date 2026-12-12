export type PrimaryBoneName =
  | 'root'
  | 'pelvis'
  | 'spine'
  | 'chest'
  | 'neck'
  | 'head'
  | 'jaw'
  | 'clavicle_L'
  | 'clavicle_R'
  | 'upper_arm_L'
  | 'upper_arm_R'
  | 'lower_arm_L'
  | 'lower_arm_R'
  | 'hand_L'
  | 'hand_R'
  | 'thigh_L'
  | 'thigh_R'
  | 'calf_L'
  | 'calf_R'
  | 'foot_L'
  | 'foot_R'
  | 'toe_L'
  | 'toe_R';

export type FingerBoneName =
  | 'thumb_L_1'
  | 'thumb_L_2'
  | 'index_L_1'
  | 'index_L_2'
  | 'index_L_3'
  | 'middle_L_1'
  | 'middle_L_2'
  | 'middle_L_3'
  | 'ring_L_1'
  | 'ring_L_2'
  | 'ring_L_3'
  | 'little_L_1'
  | 'little_L_2'
  | 'little_L_3'
  | 'thumb_R_1'
  | 'thumb_R_2'
  | 'index_R_1'
  | 'index_R_2'
  | 'index_R_3'
  | 'middle_R_1'
  | 'middle_R_2'
  | 'middle_R_3'
  | 'ring_R_1'
  | 'ring_R_2'
  | 'ring_R_3'
  | 'little_R_1'
  | 'little_R_2'
  | 'little_R_3';

export type SecondaryBoneName =
  | 'bust_shade'
  | 'chest_core'
  | 'wrist_band'
  | 'headset_mic'
  | 'hair_back_1'
  | 'hair_back_2'
  | 'hair_back_3'
  | 'hair_front_1'
  | 'hair_front_2'
  | 'hair_front_3'
  | 'hair_side_L_1'
  | 'hair_side_L_2'
  | 'hair_side_L_3'
  | 'hair_side_R_1'
  | 'hair_side_R_2'
  | 'hair_side_R_3'
  | 'gown_front_L_1'
  | 'gown_front_L_2'
  | 'gown_front_L_3'
  | 'gown_front_R_1'
  | 'gown_front_R_2'
  | 'gown_front_R_3'
  | 'gown_side_L_1'
  | 'gown_side_L_2'
  | 'gown_side_R_1'
  | 'gown_side_R_2'
  | 'gown_back_L_1'
  | 'gown_back_L_2'
  | 'gown_back_L_3'
  | 'gown_back_C_1'
  | 'gown_back_C_2'
  | 'gown_back_C_3'
  | 'gown_back_R_1'
  | 'gown_back_R_2'
  | 'gown_back_R_3';

export type BoneName = PrimaryBoneName | FingerBoneName | SecondaryBoneName;

export type GestureName =
  | 'wave'
  | 'wave_big'
  | 'point_left'
  | 'point_right'
  | 'point_up'
  | 'nod_yes'
  | 'shake_no'
  | 'tilt_head_curious'
  | 'shrug'
  | 'thumbs_up'
  | 'ok_sign'
  | 'hand_on_chest'
  | 'clap'
  | 'think_chin'
  | 'facepalm_soft'
  | 'cross_arms'
  | 'hands_on_hips'
  | 'open_arms_welcome'
  | 'bow'
  | 'count_fingers'
  | 'stretch'
  | 'spin_slow'
  | 'sit_gesture_pose'
  | 'lean_in'
  | 'lean_back_laugh'
  | 'hair_tuck'
  | 'shy_hands'
  | 'excited_bounce'
  | 'pleading_hands'
  | 'listen_nod'
  | 'glance_away_thinking'
  | 'explain_open_palm'
  | 'give_item'
  | 'hello_nod';

export type EasingName =
  | 'linear'
  | 'easeInOutCubic'
  | 'easeOutBack'
  | 'easeOutElastic'
  | 'easeInOutSine'
  | 'cubicBezier';

export type EasingSpec =
  | EasingName
  | { type: 'cubicBezier'; p1x: number; p1y: number; p2x: number; p2y: number };

export type PoseLayerId =
  | 'base'
  | 'idle'
  | 'gesture'
  | 'talking'
  | 'lookAt'
  | 'ik'
  | 'physics';

export type ZOrderPreset = 'arm_default' | 'arm_front' | 'arm_back';

export type HandPoseName =
  | 'relaxed'
  | 'fist'
  | 'point'
  | 'open'
  | 'ok'
  | 'thumbsUp'
  | 'peace';

export type Pose = Partial<Record<BoneName, number>>;

export interface MoveOpts {
  duration?: number;
  ease?: EasingSpec;
  layer?: 'base' | 'gesture' | 'talking';
  mirror?: boolean;
  mask?: BoneName[];
  signal?: AbortSignal;
}

export interface ReachOpts {
  elbowHint?: 'out' | 'in' | 'up';
  duration?: number;
  ease?: EasingSpec;
  signal?: AbortSignal;
}

export interface LookOpts {
  speed?: number;
  eyesOnly?: boolean;
  headWeight?: number;
}

export interface GestureOpts {
  speed?: number;
  intensity?: number;
  mirror?: boolean;
  loop?: boolean;
  blendIn?: number;
  blendOut?: number;
  onEvent?: (eventName: string) => void;
}

export interface GestureHandle {
  id: string;
  name: GestureName;
  stop: () => void;
  cancel: () => void;
  finished: Promise<void>;
}

export interface GestureKey {
  t: number;
  angle: number;
  ease?: EasingSpec;
}

export interface GestureTrack {
  bone: BoneName;
  keys: GestureKey[];
}

export interface GestureZPresetEvent {
  t: number;
  bone: 'upper_arm_L' | 'upper_arm_R' | 'lower_arm_L' | 'lower_arm_R' | 'hand_L' | 'hand_R';
  preset: ZOrderPreset;
}

export interface GestureTriggerEvent {
  t: number;
  name: string;
}

export interface GestureDefinition {
  name: GestureName;
  duration: number;
  layer: 'gesture';
  priority: number;
  blendIn: number;
  blendOut: number;
  canOverlapWith: GestureName[];
  bones: BoneName[];
  loop: boolean;
  phases: {
    anticipation: number;
    action: number;
    overshoot: number;
    settle: number;
  };
  tracks: GestureTrack[];
  zPresets?: GestureZPresetEvent[];
  events?: GestureTriggerEvent[];
  special?: {
    spin360?: boolean;
    fingerCountSequence?: number[];
    handRollL?: number;
    handRollR?: number;
    eyesWiden?: number;
    lookTarget?: { x: number; y: number };
  };
}

export interface HeadTurnParams {
  yaw: number; // -1..1
  pitch: number; // -1..1
}

export interface SpringParams {
  stiffness: number;
  dampingRatio: number;
}

export interface BoneDefinition {
  name: BoneName;
  parent: BoneName | null;
  worldX: number;
  worldY: number;
  restAngle: number;
  min: number;
  max: number;
  defaultEase: EasingName;
  spring: SpringParams;
  screenSign: 1 | -1;
  mirrorPair?: BoneName;
  group:
    | 'body'
    | 'head'
    | 'leftArm'
    | 'rightArm'
    | 'leftHand'
    | 'rightHand'
    | 'leftLeg'
    | 'rightLeg'
    | 'hair'
    | 'gown'
    | 'accessory';
  layers: string[];
  /** True when slider/user edits are unrestricted up to physics limit */
  physicsDriven?: boolean;
}

export interface BendGapIssue {
  bone: BoneName;
  angleDeg: number;
  parentLayer: string;
  childLayer: string;
  gapPx: number;
}

export interface BendGapReport {
  passed: boolean;
  testedBones: number;
  testedFrames: number;
  maxGapPx: number;
  issues: BendGapIssue[];
}

export interface RigStats {
  fps: number;
  frameTimeMs: number;
  drawCalls: number;
  activeGestures: number;
  physicsNodes: number;
  memoryMb: number | null;
}

export interface RigEventLogEntry {
  id: number;
  timeSec: number;
  type: BodyEvent;
  message: string;
}

export type BodyEvent =
  | 'gestureStart'
  | 'gestureEnd'
  | 'gestureEvent'
  | 'poseChange'
  | 'ikReach'
  | 'physicsWarning'
  | 'bendTestComplete'
  | 'idleLifeEvent'
  | 'blinkHook';

export interface BodyState {
  angles: Record<BoneName, number>;
  targets: Record<BoneName, number>;
  headTurn: HeadTurnParams;
  handRollL: number;
  handRollR: number;
  hoverOffset: { x: number; y: number };
  hipShiftX: number;
  idleEnabled: boolean;
  physicsEnabled: boolean;
  ikEnabled: boolean;
  talkingIntensity: number;
  windStrength: number;
  windDirection: number;
  activeGestures: Array<{ id: string; name: GestureName; time: number; duration: number }>;
  zPresets: { L: ZOrderPreset; R: ZOrderPreset };
  savedPoses: string[];
}

export interface OpuBody {
  setBone(name: BoneName, angle: number, opts?: MoveOpts): Promise<void>;
  setPose(pose: Partial<Record<BoneName, number>>, opts?: MoveOpts): Promise<void>;
  blendPose(a: Pose, b: Pose, t: number, mask?: BoneName[]): void;
  savePose(name: string): void;
  loadPose(name: string, opts?: MoveOpts): Promise<void>;
  playGesture(name: GestureName, opts?: GestureOpts): GestureHandle;
  queueGesture(name: GestureName, opts?: GestureOpts): GestureHandle;
  stopGesture(id?: string): void;
  lookAt(x: number, y: number, opts?: LookOpts): void;
  releaseLook(): void;
  setHeadTurn(yaw: number, pitch: number): void;
  reachTo(hand: 'L' | 'R', x: number, y: number, opts?: ReachOpts): Promise<void>;
  setIdle(on: boolean): void;
  setPhysics(on: boolean): void;
  setWind(s: number, dir?: number): void;
  setTalking(intensity: number): void;
  onEmphasis(strength: number): void;
  setHandPose(
    hand: 'L' | 'R',
    pose: HandPoseName | number,
    opts?: MoveOpts
  ): void;
  returnToNeutral(opts?: MoveOpts): Promise<void>;
  getState(): BodyState;
  on(event: BodyEvent, cb: (e: unknown) => void): () => void;
  destroy(): void;
}
