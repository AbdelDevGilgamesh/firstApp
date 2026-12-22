import { RecordingPresets, useAudioRecorder } from 'expo-audio';

const options = {...RecordingPresets.HIGH_QUALITY, isMeteringEnabled:true};

export function useMealRecorder() {
  return useAudioRecorder(options);
}
