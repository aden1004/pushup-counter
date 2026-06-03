// MediaPipe Pose Landmarker를 로드하고 비디오 프레임에서 관절 좌표를 뽑는 모듈
import { PoseLandmarker, FilesetResolver } from 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/vision_bundle.mjs';

const IDX = {
  leftShoulder: 11, rightShoulder: 12,
  leftElbow: 13, rightElbow: 14,
  leftWrist: 15, rightWrist: 16,
  leftHip: 23, rightHip: 24,
};

let landmarker = null;

export async function initPose() {
  const fileset = await FilesetResolver.forVisionTasks(
    'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14/wasm'
  );
  landmarker = await PoseLandmarker.createFromOptions(fileset, {
    baseOptions: {
      modelAssetPath:
        'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task',
    },
    runningMode: 'VIDEO',
    numPoses: 1,
  });
}

// video와 단조 증가 타임스탬프(ms)를 받아 관절 8개를 정규화 좌표로 반환. 사람이 없으면 null.
export function detect(video, timestampMs) {
  if (!landmarker) return null;
  const res = landmarker.detectForVideo(video, timestampMs);
  if (!res.landmarks || res.landmarks.length === 0) return null;
  const lm = res.landmarks[0];
  const pose = {};
  for (const [key, i] of Object.entries(IDX)) {
    const p = lm[i];
    pose[key] = { x: p.x, y: p.y, visibility: p.visibility ?? 1 };
  }
  return pose;
}
