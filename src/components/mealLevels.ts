// One sample per 60 ms. Reject silence, isolated clicks and steady hum locally.
// The transcription service still needs to confirm intelligible speech.
export function hasVoiceActivity(levels:number[]) {
  const audible=levels.filter(db=>Number.isFinite(db) && db>-48);
  if (audible.length<4) return false;
  const peak=Math.max(...audible);
  return peak>-41 && peak-Math.min(...levels)>=6;
}

export function barHeight(db:number) {
  return 3 + Math.round(31*Math.max(0,Math.min(1,(db+55)/42)));
}
