/* A self-contained, printable A4 guest list. All booking data stays in this browser. */
(() => {
  'use strict';
  const pageW = 842, pageH = 595, margin = 28;
  const columns = [169, 108, 155, 267, 87];
  const headers = ['ФИО','Телефон','Email','Места','Дата брони'];
  const bodySize = 9, lineHeight = 12, floor = 43;
  const encoder = new TextEncoder();
  const encoded = s => encoder.encode(s);
  const bytes = s => Uint8Array.from(atob(s),c => c.charCodeAt(0));
  const hex = n => n.toString(16).padStart(4,'0');
  const safe = (s,font) => [...String(s ?? '').normalize('NFC')]
    .map(c=>Object.hasOwn(font.chars,c)?c: /\s/.test(c)?' ':'\uFFFD').join('');
  const number = n => Number(n.toFixed(3));

  function build(cells) {
    const font = window.DaBroGuestPdfFontData;
    if (!font?.z || !Array.isArray(cells) || !cells.length) throw Error('PDF is not ready.');
    const cidByChar = new Map(), cids = [[0,0,'']];
    function cid(s) {
      return [...safe(s,font)].map(c=>{
        if (!cidByChar.has(c)) {
          const g=font.chars[c]||font.chars['?'];
          cidByChar.set(c,cids.length);cids.push([g[0],g[1],c]);
        }
        return hex(cidByChar.get(c));
      }).join('');
    }
    function width(s) {
      return [...s].reduce((v,c)=>v+(font.chars[c]?.[1]??600)*bodySize/1000,0);
    }
    function wrap(raw,w) {
      const phrase=safe(raw,font).replace(/\s+/gu,' ').trim()||'—', out=[];
      let line='';
      for(const token of phrase.split(' ')) {
        const joined=line?line+' '+token:token;
        if(width(joined)<=w) {line=joined;continue;}
        if(line) out.push(line);
        line='';
        if(width(token)<=w) {line=token;continue;}
        for(const letter of token) {
          if(line&&width(line+letter)>w){out.push(line);line='';}
          line+=letter;
        }
      }
      if(line)out.push(line);
      return out;
    }
    let stream='', y=0, rowCount=0;
    const pages=[];
    const color=(r,g,b)=>[r,g,b].join(' ');
    const ink=color(.13,.11,.09), quiet=color(.34,.28,.22), gold=color(.42,.27,.12);
    function word(value,x,y,size,fill=ink) {
      if(value) stream+=`BT /F1 ${size} Tf ${fill} rg 1 0 0 1 ${number(x)} ${number(y)} Tm <${cid(value)}> Tj ET\n`;
    }
    function rect(x,y,w,h,fill) { stream+=`${fill} rg ${x} ${y} ${w} ${h} re f\n`; }
    function line(x1,y1,x2,y2,stroke) {stream+=`${stroke} RG .45 w ${x1} ${y1} m ${x2} ${y2} l S\n`;}
    function begin() {
      stream='';
      word('ДаБро — список гостей',margin,pageH-40,20,gold);
      word('3 декабря 2026 · 19:00–20:30 · Москва, Тимирязевская улица, 17',margin,pageH-60,10,quiet);
      word(`Бронирований: ${cells.length}`,margin,pageH-77,9,quiet);
      y=pageH-91;
      rect(margin,y-22,pageW-margin*2,22,color(.89,.82,.71));
      let x=margin;
      headers.forEach((head,i)=>{word(head,x+7,y-14,10);x+=columns[i];});
      y-=22;
    }
    function finish() {pages.push(stream);}
    begin();
    for(const row of cells) {
      const parts=columns.map((w,i)=>wrap(row[i],w-14));
      const height=Math.max(...parts.map(p=>p.length));
      if(height*lineHeight+10>y-floor && y<pageH-115){finish();begin();}
      for(let start=0;start<height;) {
        const visible=Math.min(height-start,Math.floor((y-floor-10)/lineHeight));
        if(visible<1){finish();begin();continue;}
        const h=visible*lineHeight+10;
        if(rowCount%2===0)rect(margin,y-h,pageW-margin*2,h,color(.98,.96,.93));
        let x=margin;
        parts.forEach((lines,i)=>{
          const slice=lines.slice(start,start+visible);
          slice.forEach((s,j)=>word(s,x+7,y-13-j*lineHeight,bodySize));
          x+=columns[i];
        });
        y-=h;
        line(margin,y,pageW-margin,y,color(.84,.80,.74));
        start+=visible;
        if(start<height){finish();begin();}
      }
      rowCount++;
    }
    finish();
    const totalPages=pages.length;
    const bodyPages=pages.map((body,i)=>{
      stream='';
      line(margin,37,pageW-margin,37,color(.84,.80,.74));
      word('ДаБро · Архив организаторов',margin,23,8,quiet);
      word(`Стр. ${i+1} / ${totalPages}`,pageW-margin-68,23,8,quiet);
      return body+stream;
    });
    const map=new Uint8Array(cids.length*2);
    cids.forEach(([g],i)=>{map[2*i]=g>>8;map[2*i+1]=g&255;});
    const unicode=[];
    for(let i=1;i<cids.length;i+=75) {
      const end=Math.min(cids.length,i+75);unicode.push((end-i)+' beginbfchar');
      for(let j=i;j<end;j++)unicode.push('<'+hex(j)+'> <'+[...cids[j][2]].map(c=>hex(c.charCodeAt(0))).join('')+'>');
      unicode.push('endbfchar');
    }
    const cmap=encoded('/CIDInit /ProcSet findresource begin\n12 dict begin\nbegincmap\n/CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def\n/CMapName /DaBroToUnicode def\n/CMapType 2 def\n1 begincodespacerange\n<0000> <FFFF>\nendcodespacerange\n'+unicode.join('\n')+'\nendcmap\nCMapName currentdict /CMap defineresource pop\nend\nend\n');
    const pdf=[];
    const offsets=[0];
    let len=0, id=1;
    const add=(...parts)=>{for(const p of parts){const buf=typeof p==='string'?encoded(p):p;pdf.push(buf);len+=buf.byteLength;}};
    function object(...parts) {offsets.push(len);add(`${id++} 0 obj\n`,...parts,'\nendobj\n');}
    function pdfStream(payload,extra=''){object(`<< /Length ${payload.byteLength} ${extra} >>\nstream\n`,payload,'\nendstream');}
    add('%PDF-1.7\n',new Uint8Array([37,226,227,207,211,10]));
    object('<< /Type /Catalog /Pages 2 0 R >>');
    object(`<< /Type /Pages /Count ${totalPages} /Kids [${pages.map((_,i)=>(9+i*2)+' 0 R').join(' ')}] >>`);
    object('<< /Type /Font /Subtype /Type0 /BaseFont /DABROA+DejaVuSans /Encoding /Identity-H /DescendantFonts [4 0 R] /ToUnicode 8 0 R >>');
    object(`<< /Type /Font /Subtype /CIDFontType2 /BaseFont /DABROA+DejaVuSans /CIDSystemInfo << /Registry (Adobe) /Ordering (Identity) /Supplement 0 >> /FontDescriptor 5 0 R /DW 600 /W [1 [${cids.slice(1).map(c=>c[1]).join(' ')}]] /CIDToGIDMap 7 0 R >>`);
    object(`<< /Type /FontDescriptor /FontName /DABROA+DejaVuSans /Flags 32 /FontBBox [${font.box.join(' ')}] /ItalicAngle 0 /Ascent ${font.asc} /Descent ${font.desc} /CapHeight 730 /StemV 70 /FontFile2 6 0 R >>`);
    pdfStream(bytes(font.z),`/Filter /FlateDecode /Length1 ${font.raw}`);
    pdfStream(map);pdfStream(cmap);
    bodyPages.forEach((body,i)=>{
      object(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${10+i*2} 0 R >>`);
      pdfStream(encoded(body));
    });
    const xref=len;
    add(`xref\n0 ${id}\n0000000000 65535 f \n`);
    offsets.slice(1).forEach(n=>add(String(n).padStart(10,'0')+' 00000 n \n'));
    add(`trailer\n<< /Size ${id} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
    return new Blob(pdf,{type:'application/pdf'});
  }
  window.DaBroGuestPdf = Object.freeze({build});
})();
