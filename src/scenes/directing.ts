import { Pose } from './Rigged';

// Key poses for the rigged man (radians, relative to his A-pose).
export const P_STAND: Pose = {
  upperarm_r: [0, 0.95, 0.08], upperarm_l: [0, 0.95, -0.08],
  lowerarm_r: [0, 0, 0.15], lowerarm_l: [0, 0, -0.15],
};
export const P_LOOKUP: Pose = {
  ...P_STAND,
  neck: [0, 0, 0.25], head: [0, 0, 0.45], spine_03: [0, 0, 0.06],
};
// Natural point: arm angled high toward the target, soft elbow, hand turned,
// index finger extended and the other fingers curled.
const CURL = 1.1;
export const P_POINT: Pose = {
  ...P_LOOKUP,
  upperarm_r: [0.5, -1.95, 0.25], lowerarm_r: [0.6, 0, 0.35], hand_r: [1.1, 0, 0.1],
  middle_01_r: [0, 0, CURL], middle_02_r: [0, 0, CURL], middle_03_r: [0, 0, CURL * 0.7],
  ring_01_r: [0, 0, CURL], ring_02_r: [0, 0, CURL], ring_03_r: [0, 0, CURL * 0.7],
  pinky_01_r: [0, 0, CURL], pinky_02_r: [0, 0, CURL], pinky_03_r: [0, 0, CURL * 0.7],
  thumb_02_r: [0, 0, 0.5],
  head: [0, 0, 0.55], spine_03: [0.05, 0, 0.08],
};
