// Small fixtures shared by the tests: fake Claude Code events, a fake claude.ai
// export, and a minimal ZIP writer so the reader can be tested without binaries.
import zlib from 'node:zlib';

export const at = (month, day, hour, min = 0) => new Date(2026, month - 1, day, hour, min).toISOString();

export function codeSession({ id = 's1', cwd = '/home/me/code/rocket-game', month = 3, day = 4, hour = 23, prompts = ['please add a jump button', 'thanks! now fix the collision bug'] } = {}) {
  const out = [{ type: 'ai-title', sessionId: id, aiTitle: 'Add jump to the player controller' }];
  let n = 0;
  prompts.forEach((text, i) => {
    out.push({ type: 'user', uuid: `${id}-u${i}`, sessionId: id, cwd, timestamp: at(month, day, hour, n++), message: { role: 'user', content: text } });
    // Claude Code writes one line per content block; the lines share message.id and usage.
    const base = { id: `${id}-m${i}`, model: 'claude-sonnet-5-5', usage: { input_tokens: 10, output_tokens: 100, cache_read_input_tokens: 1000, cache_creation_input_tokens: 50 } };
    const blocks = [
      { type: 'text', text: "You're absolutely right — let me fix that." },
      { type: 'tool_use', name: 'Edit', input: { file_path: 'src/player.ts', old_string: 'a', new_string: 'a\nb\nc' } },
    ];
    blocks.forEach((block, k) => out.push({ type: 'assistant', uuid: `${id}-a${i}-${k}`, sessionId: id, cwd, timestamp: at(month, day, hour, n++), message: { ...base, content: [block] } }));
  });
  return out;
}

export function chatExport() {
  return [
    {
      uuid: 'c1', name: 'Plan a weekend in Lisbon', created_at: at(5, 10, 10),
      chat_messages: [
        { uuid: 'h1', sender: 'human', text: 'Plan a weekend in Lisbon please', created_at: at(5, 10, 10) },
        { uuid: 'r1', sender: 'assistant', text: 'Great question! Day one: Alfama.', created_at: at(5, 10, 10, 1) },
        { uuid: 'h2', sender: 'human', text: 'thank you!!', created_at: at(5, 10, 10, 5) },
      ],
    },
  ];
}

const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = (buf) => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };

/** Builds a ZIP (deflate) from { name: string|Buffer } entries. */
export function makeZip(files) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const [name, content] of Object.entries(files)) {
    const data = Buffer.from(content);
    const comp = zlib.deflateRawSync(data);
    const nameBuf = Buffer.from(name);
    const crc = crc32(data);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(crc, 14); local.writeUInt32LE(comp.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(nameBuf.length, 26);
    const cd = Buffer.alloc(46);
    cd.writeUInt32LE(0x02014b50, 0); cd.writeUInt16LE(20, 4); cd.writeUInt16LE(20, 6); cd.writeUInt16LE(8, 10);
    cd.writeUInt32LE(crc, 16); cd.writeUInt32LE(comp.length, 20); cd.writeUInt32LE(data.length, 24); cd.writeUInt16LE(nameBuf.length, 28); cd.writeUInt32LE(offset, 42);
    parts.push(local, nameBuf, comp);
    central.push(cd, nameBuf);
    offset += 30 + nameBuf.length + comp.length;
  }
  const cdBuf = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(Object.keys(files).length, 8); end.writeUInt16LE(Object.keys(files).length, 10);
  end.writeUInt32LE(cdBuf.length, 12); end.writeUInt32LE(offset, 16);
  return Buffer.concat([...parts, cdBuf, end]);
}

export const bufferSource = (buf) => ({ size: buf.length, read: async (s, e) => new Uint8Array(buf.subarray(s, e)) });

export async function* arrayLines(arr) {
  for (const o of arr) yield JSON.stringify(o);
}
