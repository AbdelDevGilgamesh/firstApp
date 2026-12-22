import { useMemo } from 'react';

// Expo's web recorder has no metering. Record and sample the same microphone stream.
class WebMealRecorder {
  uri:string|null=null;
  private context?:AudioContext;
  private stream?:MediaStream;
  private recorder?:MediaRecorder;
  private analyser?:AnalyserNode;
  private samples=new Float32Array(2048);

  private close() {
    this.stream?.getTracks().forEach(track=>track.stop());
    this.stream=undefined;
    void this.context?.close().catch(()=>undefined);
    this.context=undefined;
    this.analyser=undefined;
    this.recorder=undefined;
  }

  async prepareToRecordAsync() {
    this.uri=null;
    try {
      this.stream=await navigator.mediaDevices.getUserMedia({audio:true});
      const context=this.context=new AudioContext();
      await context.resume();
      const analyser=this.analyser=context.createAnalyser();
      analyser.fftSize=this.samples.length;
      context.createMediaStreamSource(this.stream).connect(analyser);
      this.recorder=new MediaRecorder(this.stream);
    } catch(error) {
      this.close();
      throw error;
    }
  }

  record() {
    try { this.recorder!.start(); }
    catch(error) { this.close(); throw error; }
  }

  getStatus() {
    if(!this.analyser) return {};
    this.analyser.getFloatTimeDomainData(this.samples);
    const energy=this.samples.reduce((sum,n)=>sum+n*n,0)/this.samples.length;
    return {metering:10*Math.log10(Math.max(energy,1e-16))};
  }

  async stop() {
    const recorder=this.recorder;
    try {
      if(!recorder || recorder.state==='inactive') return;
      const audio=await new Promise<Blob>((resolve,reject)=>{
        recorder.ondataavailable=e=>resolve(e.data);
        recorder.onerror=()=>reject(Error('Recording failed'));
        recorder.stop();
      });
      if(audio.size) this.uri=URL.createObjectURL(audio);
    } finally { this.close(); }
  }
}

export function useMealRecorder() {
  return useMemo(()=>new WebMealRecorder(),[]);
}
