// Standard MIDI file reader. Musical positions are retained in ticks.
export function parseMidi(buffer) {
  const view = new DataView(buffer); let p = 0;
  const str = n => { if (p + n > view.byteLength) throw Error('檔案不完整'); let s = ''; while (n--) s += String.fromCharCode(view.getUint8(p++)); return s; };
  const u8 = () => { if (p >= view.byteLength) throw Error('檔案不完整'); return view.getUint8(p++); };
  const u16 = () => (u8() << 8) | u8();
  const u32 = () => (u8() * 0x1000000 + (u8() << 16) + (u8() << 8) + u8()) >>> 0;
  const variable = () => { let n = 0, b, count = 0; do { b = u8(); n = n * 128 + (b & 127); if (++count > 4) throw Error('無效的 MIDI 時間資料'); } while (b & 128); return n; };
  if (str(4) !== 'MThd') throw Error('不是有效的 MIDI 檔案');
  const headerLength = u32(); if (headerLength < 6) throw Error('無效的 MIDI 標頭');
  const format = u16(), trackCount = u16(), ppq = u16(); p += headerLength - 6;
  if (format > 1 || ppq & 0x8000 || !ppq) throw Error('目前支援 MIDI format 0/1 與拍點時間格式');
  const notes = [], tempos = [], signatures = [], programs = [], banks = [], controls = [], bends = []; let maxTick = 0;
  for (let track = 0; track < trackCount; track++) {
    if (str(4) !== 'MTrk') throw Error('找不到 MIDI 音軌');
    const length = u32(), end = p + length; if (end > view.byteLength) throw Error('MIDI 音軌不完整');
    let tick = 0, running = 0; const active = new Map();
    while (p < end) {
      tick += variable(); maxTick = Math.max(maxTick, tick);
      let status = u8(), first = null;
      if (status < 128) { if (!running) throw Error('無效的 MIDI 事件'); first = status; status = running; }
      else if (status < 0xf0) running = status;
      if (status === 0xff) {
        const type = u8(), len = variable(), start = p; if (start + len > end) throw Error('MIDI 事件不完整');
        if (type === 0x51 && len === 3) tempos.push({ tick, us: view.getUint8(p) * 65536 + view.getUint8(p + 1) * 256 + view.getUint8(p + 2) });
        if (type === 0x58 && len >= 2) signatures.push({ tick, numerator: view.getUint8(p), denominator: 2 ** view.getUint8(p + 1) });
        p = start + len; running = 0; continue;
      }
      if (status === 0xf0 || status === 0xf7) { const len = variable(); p += len; if (p > end) throw Error('MIDI 系統事件不完整'); running = 0; continue; }
      if (status >= 0xf0) throw Error('不支援的 MIDI 系統事件');
      const kind = status & 0xf0, channel = status & 15, a = first ?? u8(), b = (kind === 0xc0 || kind === 0xd0) ? 0 : u8();
      if (kind === 0xc0) programs.push({ tick, channel, program: a });
      if (kind === 0xb0) {
        if (a === 0 || a === 32) banks.push({ tick, channel, controller: a, value: b });
        else controls.push({ tick, channel, controller: a, value: b });
      }
      if (kind === 0xe0) bends.push({ tick, channel, value: a | (b << 7) });
      const key = `${channel}:${a}`;
      if (kind === 0x90 && b > 0) { if (!active.has(key)) active.set(key, []); active.get(key).push({ tick, velocity: b }); }
      else if (kind === 0x80 || (kind === 0x90 && b === 0)) { const start = active.get(key)?.shift(); if (start && tick > start.tick) notes.push({ pitch:a, start:start.tick, end:tick, velocity:start.velocity, track, channel }); }
    }
    p = end;
  }
  if (!notes.length) throw Error('這份 MIDI 沒有可播放的音符');
  const dedupe = (items, fallback) => { items.sort((a,b) => a.tick-b.tick); const result = []; for (const x of [fallback, ...items]) { if (result.at(-1)?.tick === x.tick) result[result.length-1] = x; else result.push(x); } return result; };
  programs.sort((a,b) => a.tick-b.tick);
  const midi = { ppq, notes, programs, banks, controls, bends, tempos:dedupe(tempos,{tick:0,us:500000}), signatures:dedupe(signatures,{tick:0,numerator:4,denominator:4}), maxTick, trackCount };
  midi.bars = makeBars(midi); return midi;
}

export function makeBars(midi) {
  const bars = []; let tick = 0, index = 0;
  while (tick < midi.maxTick && bars.length < 10000) {
    while (index + 1 < midi.signatures.length && midi.signatures[index+1].tick <= tick) index++;
    const sig = midi.signatures[index]; let end = tick + midi.ppq * sig.numerator * 4 / sig.denominator;
    const next = midi.signatures[index+1]; if (next && next.tick < end) end = next.tick;
    if (!(end > tick)) throw Error('無法解析拍號'); bars.push({start:tick,end}); tick = end;
  }
  if (!bars.length || bars.length === 10000) throw Error('MIDI 小節數超出支援範圍');
  return bars;
}

export function tickToSeconds(midi, tick) {
  let seconds = 0; const tempos = midi.tempos;
  for (let i=0; i<tempos.length; i++) { const t=tempos[i]; if (tick <= t.tick) break; seconds += (Math.min(tick, tempos[i+1]?.tick ?? tick)-t.tick)*t.us/(midi.ppq*1e6); }
  return seconds;
}
export function secondsToTick(midi, seconds) {
  let remaining = Math.max(0,seconds); const tempos=midi.tempos;
  for(let i=0;i<tempos.length;i++){const t=tempos[i], next=tempos[i+1]?.tick ?? Infinity, duration=(next-t.tick)*t.us/(midi.ppq*1e6); if(remaining<=duration) return t.tick+remaining*midi.ppq*1e6/t.us; remaining-=duration;}
  return midi.maxTick;
}
export function makeDemo() {
  const ppq=480, notes=[]; const melody=[60,64,67,72,71,67,64,62,65,69,72,74,72,69,65,64,60,64,67,72,76,74,71,67,69,65,62,65,67,64,62,60];
  melody.forEach((pitch,i)=>notes.push({pitch,start:i*480,end:i*480+400,velocity:95,track:0,channel:0}));
  for(let i=0;i<8;i++) for(const pitch of [[48,55,60],[53,57,60],[45,52,57],[43,50,55]][i%4]) notes.push({pitch,start:i*1920,end:i*1920+1750,velocity:60,track:1,channel:1});
  const m={ppq,notes,tempos:[{tick:0,us:500000}],signatures:[{tick:0,numerator:4,denominator:4}],maxTick:15360,trackCount:2};m.bars=makeBars(m);return m;
}
export function mockHum() { const m=makeDemo();m.notes=m.notes.filter(n=>n.track===0&&n.start<3840).map((n,i)=>({...n,pitch:[67,69,72,71,67,64,65,67][i]}));m.maxTick=3840;m.trackCount=1;m.bars=makeBars(m);return m; }
export function mockEdit(midi, range) { const start=midi.bars[range.start].start,end=midi.bars[range.end-1].end; return {...midi,notes:midi.notes.map(n=>n.start>=start&&n.start<end&&n.channel!==9?{...n,pitch:Math.min(127,n.pitch+2)}:{...n})}; }

// Export a valid format-0 MIDI with notes, tempo and meter events.
export function encodeMidi(midi) {
  const events=[]; const add=(tick,bytes,order=1)=>events.push({tick:Math.round(tick),bytes,order});
  for(const t of midi.tempos) add(t.tick,[255,81,3,(t.us>>16)&255,(t.us>>8)&255,t.us&255],0);
  for(const s of midi.signatures) add(s.tick,[255,88,4,s.numerator,Math.round(Math.log2(s.denominator)),24,8],0);
  for(const b of midi.banks ?? []) add(b.tick,[0xb0|(b.channel&15),b.controller,b.value],0);
  for(const c of midi.controls ?? []) add(c.tick,[0xb0|(c.channel&15),c.controller,c.value],0);
  for(const b of midi.bends ?? []) add(b.tick,[0xe0|(b.channel&15),b.value&127,(b.value>>7)&127],0);
  for(const p of midi.programs ?? []) add(p.tick,[0xc0|(p.channel&15),p.program],1);
  for(const n of midi.notes){add(n.start,[0x90|(n.channel&15),n.pitch,n.velocity],2);add(n.end,[0x80|(n.channel&15),n.pitch,0],1);}
  events.sort((a,b)=>a.tick-b.tick||a.order-b.order); const data=[]; let last=0;
  const vlq=n=>{const a=[n&127];while((n=Math.floor(n/128)))a.unshift((n&127)|128);return a;};
  for(const e of events){data.push(...vlq(e.tick-last),...e.bytes);last=e.tick;}data.push(0,255,47,0);
  const u32=n=>[(n>>>24)&255,(n>>>16)&255,(n>>>8)&255,n&255];
  return new Uint8Array([77,84,104,100,0,0,0,6,0,0,0,1,(midi.ppq>>8)&255,midi.ppq&255,77,84,114,107,...u32(data.length),...data]);
}
