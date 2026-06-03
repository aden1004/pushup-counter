// 한국어 음성으로 숫자·안내를 읽어주는 모듈 (Web Speech API)
export function speak(text) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(text);
  u.lang = 'ko-KR';
  window.speechSynthesis.speak(u);
}

const KO = ['', '하나', '둘', '셋', '넷', '다섯', '여섯', '일곱', '여덟', '아홉', '열'];

export function speakCount(n) {
  speak(n >= 1 && n <= 10 ? KO[n] : String(n));
}

export function announceGoal(goal) {
  speak(`오늘 목표는 ${goal}개입니다`);
}
