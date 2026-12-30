/* A voice through filters, a compressor, an echo and a room, built the same way for the preview and for the file.
   speakThrough: Tone and evenness come before the clip's own volume, so fades stay fades. Echo and room come
   after it and ring out past the end of the clip.
   roomOf: The room is made once per sample rate. */
import { roomSound, shapeOf, type Voice } from '@/lib/voice';

const rooms = new Map<number, AudioBuffer>();

function roomOf(rate: number): AudioBuffer {
  let room = rooms.get(rate);
  if (!room) {
    const sides = roomSound(rate);
    room = new AudioBuffer({ length: sides[0].length, numberOfChannels: 2, sampleRate: rate });
    sides.forEach((side, i) => room!.copyToChannel(side as Float32Array<ArrayBuffer>, i));
    rooms.set(rate, room);
  }
  return room;
}

export function speakThrough(context: BaseAudioContext, voice: Voice, source: AudioNode, volume: GainNode, out: AudioNode) {
  const shape = shapeOf(voice);
  const filter = (type: BiquadFilterType, frequency: number, gain = 0, Q = 0.8) => {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = Math.min(frequency, context.sampleRate / 2 - 200);
    node.gain.value = gain;
    node.Q.value = Q;
    return node;
  };
  const chain: AudioNode[] = [filter('highpass', shape.bottom)];
  if (voice.band !== 'full') chain.push(filter('highpass', shape.bottom), filter('lowpass', shape.top), filter('lowpass', shape.top));
  if (voice.low) chain.push(filter('lowshelf', 180, voice.low));
  if (voice.mid) chain.push(filter('peaking', 2800, voice.mid, 0.9));
  if (voice.high) chain.push(filter('highshelf', 7000, voice.high));
  if (voice.soft) chain.push(filter('peaking', 6600, shape.ess, 1.5));
  if (voice.press) {
    const press = context.createDynamicsCompressor();
    press.threshold.value = shape.threshold;
    press.ratio.value = shape.ratio;
    press.knee.value = 12;
    press.attack.value = 0.005;
    press.release.value = 0.2;
    chain.push(press);
  }
  chain.reduce((from, to) => from.connect(to), source).connect(volume);
  volume.connect(out);
  const send = (amount: number) => {
    const gain = context.createGain();
    gain.gain.value = amount;
    return gain;
  };
  if (voice.echo) {
    const delay = context.createDelay(1);
    delay.delayTime.value = shape.echoTime;
    volume.connect(send(voice.echo * 0.6)).connect(delay);
    delay.connect(filter('lowpass', 3800)).connect(send(shape.feedback)).connect(delay);
    delay.connect(out);
  }
  if (voice.room) {
    const room = context.createConvolver();
    room.buffer = roomOf(context.sampleRate);
    volume.connect(send(voice.room * 0.9)).connect(room).connect(out);
  }
}
