import fs from 'node:fs';
import { deflateSync } from 'node:zlib';

// Generate a self-contained, antialiased app icon without external image tools.
const size = 256;
const sample = 3;
const pixels = Buffer.alloc((size * 4 + 1) * size);
type Point = [number, number];
const paths: Point[][] = [
  [[126,68],[113,58],[92,59],[77,74],[75,91],[59,103],[53,125],[60,145],[72,153],[73,172],[88,191],[111,193],[127,180],[127,68]],
  [[130,68],[143,58],[164,59],[179,74],[181,91],[197,103],[203,125],[196,145],[184,153],[183,172],[168,191],[145,193],[129,180]],
  [[77,94],[99,109],[87,137],[107,158]], [[178,94],[156,109],[168,137],[148,158]],
  [[127,126],[111,135]], [[130,126],[146,135]],
];
function distance(x: number, y: number, a: Point, b: Point): number {
  const [ax, ay] = a, [bx, by] = b;
  const t = Math.max(0, Math.min(1, ((x-ax)*(bx-ax)+(y-ay)*(by-ay))/((bx-ax)**2+(by-ay)**2)));
  return Math.hypot(x-ax-t*(bx-ax),y-ay-t*(by-ay));
}
for (let y = 0; y < size; y++) {
  for (let x = 0; x < size; x++) {
    const color = [0, 0, 0, 0];
    for (let sy = 0; sy < sample; sy++) for (let sx = 0; sx < sample; sx++) {
      const px = x + (sx+.5)/sample, py = y + (sy+.5)/sample;
      const qx = Math.max(46-px, 0, px-210), qy = Math.max(46-py, 0, py-210);
      if (Math.hypot(qx,qy) > 43) continue;
      let white = false;
      for (const path of paths) for (let i=1;i<path.length;i++) if (distance(px,py,path[i-1],path[i])<6) white=true;
      const mint = Math.hypot(px-168,py-137)<9;
      const rgb = mint ? [211,232,157] : white ? [238,246,227] : [33,102,83];
      for (let c=0;c<3;c++) color[c]+=rgb[c];
      color[3]+=255;
    }
    const offset = y*(size*4+1)+1+x*4;
    const coverage = color[3]/255;
    if (coverage) for (let c=0;c<3;c++) pixels[offset+c]=Math.round(color[c]/coverage);
    pixels[offset+3]=Math.round(color[3]/(sample*sample));
  }
}
function crc32(buffer: Buffer): number {
  let crc=0xffffffff;
  for (const byte of buffer) { crc^=byte; for(let i=0;i<8;i++) crc=(crc>>>1)^((crc&1)?0xedb88320:0); }
  return (crc^0xffffffff)>>>0;
}
function chunk(type: string, data: Buffer): Buffer {
  const name=Buffer.from(type), length=Buffer.alloc(4), checksum=Buffer.alloc(4);
  length.writeUInt32BE(data.length); checksum.writeUInt32BE(crc32(Buffer.concat([name,data])));
  return Buffer.concat([length,name,data,checksum]);
}
const header=Buffer.alloc(13); header.writeUInt32BE(size,0);header.writeUInt32BE(size,4);header[8]=8;header[9]=6;
const png=Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',header),chunk('IDAT',deflateSync(pixels)),chunk('IEND',Buffer.alloc(0))]);
fs.mkdirSync('assets',{recursive:true});
fs.writeFileSync('assets/icon.png',png);
const icoHeader=Buffer.alloc(22);icoHeader.writeUInt16LE(1,2);icoHeader.writeUInt16LE(1,4);icoHeader.writeUInt16LE(1,10);icoHeader.writeUInt16LE(32,12);icoHeader.writeUInt32LE(png.length,14);icoHeader.writeUInt32LE(22,18);
fs.writeFileSync('assets/icon.ico',Buffer.concat([icoHeader,png]));
console.log('Created assets/icon.png and assets/icon.ico');

