/* The fallback where WebCodecs is missing: record the canvas and the mixed sound in real time as WebM. */
export async function record(options: {
  canvas: HTMLCanvasElement;
  fps: number;
  bitrate: number;
  seconds: number;
  sound: Float32Array[];
  draw: (time: number) => void;
  signal?: AbortSignal;
  onProgress?: (share: number) => void;
}): Promise<Blob> {
  const { canvas, fps, bitrate, seconds, sound, draw, signal, onProgress } = options;
  const mimeType = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(
    (type) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(type),
  );
  if (!mimeType || !canvas.captureStream) throw new Error('unsupported');

  const context = new AudioContext({ sampleRate: 48000 });
  const destination = context.createMediaStreamDestination();
  const buffer = context.createBuffer(2, Math.max(1, sound[0].length), 48000);
  sound.forEach((channel, i) => buffer.getChannelData(i).set(channel));
  const source = context.createBufferSource();
  source.buffer = buffer;
  source.connect(destination);

  draw(0);
  const stream = canvas.captureStream(fps);
  for (const track of destination.stream.getAudioTracks()) stream.addTrack(track);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: bitrate });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => event.data.size && chunks.push(event.data);
  const stopped = new Promise<void>((resolve) => (recorder.onstop = () => resolve()));

  try {
    await context.resume();
    recorder.start(250);
    source.start();
    const began = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const time = (performance.now() - began) / 1000;
        if (signal?.aborted || time >= seconds) return resolve();
        draw(time);
        onProgress?.(time / seconds);
        requestAnimationFrame(tick);
      };
      tick();
    });
  } finally {
    if (recorder.state !== 'inactive') recorder.stop();
    await stopped;
    await context.close();
  }
  signal?.throwIfAborted();
  return new Blob(chunks, { type: mimeType.split(';')[0] });
}
