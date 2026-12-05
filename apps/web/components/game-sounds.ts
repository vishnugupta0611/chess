export type GameSound = "start" | "move" | "capture" | "check" | "castle" | "promotion" | "end" | "invalid" | "lowTime";

// Short local tones. Playback begins only after an explicit user interaction.
export function playGameSound(context: AudioContext, type: GameSound, volume: number) {
  if (context.state !== "running" || volume <= 0) return;
  const notes: Record<GameSound, Array<[number,number,number]>> = {
    start: [[180,0,.045],[240,.075,.045],[160,.15,.055],[220,.24,.045],[145,.32,.07]],
    move: [[180,0,.055]],
    capture: [[145,0,.08],[115,.055,.08]],
    check: [[520,0,.09],[660,.1,.13]],
    castle: [[380,0,.055],[480,.08,.075]],
    promotion: [[440,0,.09],[554,.1,.09],[660,.2,.14]],
    end: [[440,0,.12],[554,.14,.12],[660,.28,.2]],
    invalid: [[190,0,.11],[150,.1,.12]],
    lowTime: [[740,0,.08],[740,.16,.08]],
  };
  for (const [frequency, offset, duration] of notes[type]) {
    const oscillator=context.createOscillator();
    const gain=context.createGain();
    const start=context.currentTime+offset;
    oscillator.type="triangle";
    oscillator.frequency.setValueAtTime(frequency,start);
    gain.gain.setValueAtTime(.0001,start);
    const strength = type === "start" || type === "move" || type === "capture" ? .07 : .11;
    gain.gain.exponentialRampToValueAtTime(Math.max(.0002,strength*volume),start+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,start+duration);
    oscillator.connect(gain);gain.connect(context.destination);
    oscillator.start(start);oscillator.stop(start+duration+.01);
  }
  if ((type==="start" || type==="move" || type==="capture" || type==="castle") && typeof context.createBuffer === "function") {
    const duration=type==="capture"?.095:.055;
    const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++) samples[i]=(Math.random()*2-1)*Math.exp(-i/(context.sampleRate*.012));
    const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
    source.buffer=buffer;filter.type="lowpass";filter.frequency.value=type==="capture"?900:1300;
    gain.gain.value=.18*volume;source.connect(filter);filter.connect(gain);gain.connect(context.destination);source.start();
    if(type==="start") for(const offset of [.075,.15,.24,.32]) {const click=context.createBufferSource();click.buffer=buffer;click.connect(filter);click.start(context.currentTime+offset)}
  }
}
