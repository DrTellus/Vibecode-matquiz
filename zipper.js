
// Minimal ZIP builder (STORE method, no compression). Pure JS, no dependencies.
// Usage: createZip([{path:"index.html", data: "text or Uint8Array"}]).then(blob => saveAs(blob))
// Based on ZIP spec: local file headers + central directory + EOCD.
(function(){
  function toBytes(str){
    if (str instanceof Uint8Array) return str;
    return new TextEncoder().encode(str);
  }
  function uint16LE(n){ const b=new Uint8Array(2); new DataView(b.buffer).setUint16(0,n,true); return b; }
  function uint32LE(n){ const b=new Uint8Array(4); new DataView(b.buffer).setUint32(0,n,true); return b; }
  function crc32(buf){
    // Tiny CRC32 (IEEE 802.3) – tableless
    let crc = ~0 >>> 0;
    for (let i=0;i<buf.length;i++){
      crc ^= buf[i];
      for (let k=0;k<8;k++){
        const m = -(crc & 1);
        crc = (crc >>> 1) ^ (0xEDB88320 & m);
      }
    }
    return (~crc) >>> 0;
  }
  async function createZip(files){
    const parts = [];
    const central = [];
    let offset = 0;
    const now = new Date();
    const dosTime = ((now.getHours()<<11) | (now.getMinutes()<<5) | (now.getSeconds()>>1)) & 0xFFFF;
    const dosDate = (((now.getFullYear()-1980)<<9) | ((now.getMonth()+1)<<5) | now.getDate()) & 0xFFFF;

    for (const f of files){
      const name = f.path.replace(/^\/+/,''); // normalize
      const data = toBytes(f.data);
      const crc = crc32(data);
      const lfHeader = [
        0x04034b50, // local header sig
        20, // version needed
        0, // flags
        0, // method 0 = store
        dosTime,
        dosDate,
        crc, data.length, data.length,
        name.length,
        0 // extra length
      ];
      const lf = new Uint8Array(30);
      const dv = new DataView(lf.buffer);
      lfHeader.forEach((v,i)=> dv.setUint32(i*4, v, true));
      // fix shorts
      dv.setUint16(8, lfHeader[2], true);
      dv.setUint16(10, lfHeader[3], true);
      dv.setUint16(12, lfHeader[4], true);
      dv.setUint16(14, lfHeader[5], true);
      dv.setUint16(26, lfHeader[9], true);
      dv.setUint16(28, lfHeader[10], true);

      parts.push(lf);
      parts.push(new TextEncoder().encode(name));
      parts.push(data);
      const localSize = lf.length + name.length + data.length;

      const cfHeader = [
        0x02014b50, // central dir sig
        20, // version made by
        20, // version needed
        0,  // flags
        0,  // method
        dosTime, dosDate,
        crc, data.length, data.length,
        name.length, 0, // extra len
        0, // comment len
        0, // disk number start
        0, // internal attrs
        0, // external attrs
        offset
      ];
      const cf = new Uint8Array(46);
      const cdv = new DataView(cf.buffer);
      cfHeader.forEach((v,i)=> cdv.setUint32(i*4, v, true));
      // fix shorts
      cdv.setUint16(4,  cfHeader[1], true);
      cdv.setUint16(6,  cfHeader[2], true);
      cdv.setUint16(8,  cfHeader[3], true);
      cdv.setUint16(10, cfHeader[4], true);
      cdv.setUint16(28, cfHeader[10], true);
      cdv.setUint16(30, cfHeader[11], true);
      cdv.setUint16(32, cfHeader[12], true);
      cdv.setUint16(34, cfHeader[13], true);
      cdv.setUint16(36, cfHeader[14], true);
      cdv.setUint16(38, cfHeader[15], true);

      central.push(cf, new TextEncoder().encode(name));
      offset += localSize;
    }

    const centralLen = central.reduce((a,b)=>a+b.length,0);
    const centralOffset = offset;
    const eocd = new Uint8Array(22);
    const edv = new DataView(eocd.buffer);
    edv.setUint32(0, 0x06054b50, true);
    edv.setUint16(4, 0, true); // disk
    edv.setUint16(6, 0, true); // cd start disk
    edv.setUint16(8, files.length, true);
    edv.setUint16(10, files.length, true);
    edv.setUint32(12, centralLen, true);
    edv.setUint32(16, centralOffset, true);
    edv.setUint16(20, 0, true); // comment len

    const totalLen = offset + centralLen + eocd.length;
    const out = new Uint8Array(totalLen);
    let pos = 0;
    for (const p of parts){ out.set(p, pos); pos += p.length; }
    for (const p of central){ out.set(p, pos); pos += p.length; }
    out.set(eocd, pos);
    return new Blob([out], {type: "application/zip"});
  }

  window.SimpleZip = { createZip };
})();
