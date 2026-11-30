/* A self-contained OOXML workbook. Excel formulas also carry their current result. */
(() => {
  const utf8 = new TextEncoder();
  const crcTable = Uint32Array.from({length:256}, (_, n) => {
    for (let bit=0;bit<8;bit++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  function zip(files) {
    const chunks=[], directory=[];
    let offset=0, size=0;
    function header(bytes, values) {
      const data=new Uint8Array(bytes), view=new DataView(data.buffer);
      for (const [pos,width,num] of values) view[width===2?'setUint16':'setUint32'](pos,num,true);
      return data;
    }
    for (const [path,xml] of Object.entries(files)) {
      const name=utf8.encode(path), body=utf8.encode(xml), len=body.length;
      let crc=0xffffffff;
      for (const byte of body) crc=crcTable[(crc ^ byte)&255] ^ (crc>>>8);
      crc=(crc ^ 0xffffffff)>>>0;
      const local=header(30,[[0,4,0x04034b50],[4,2,20],[12,2,33],[14,4,crc],[18,4,len],[22,4,len],[26,2,name.length]]);
      const central=header(46,[[0,4,0x02014b50],[4,2,20],[6,2,20],[14,2,33],[16,4,crc],[20,4,len],[24,4,len],[28,2,name.length],[42,4,offset]]);
      chunks.push(local,name,body);directory.push(central,name);
      offset+=30+name.length+len;size+=46+name.length;
    }
    const count=Object.keys(files).length;
    chunks.push(...directory,header(22,[[0,4,0x06054b50],[8,2,count],[10,2,count],[12,4,size],[16,4,offset]]));
    return new Blob(chunks,{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
  }
  const esc = value => String(value).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
  const col = index => {let s='';for(let n=index+1;n;n=Math.floor((n-1)/26))s=String.fromCharCode(65+(n-1)%26)+s;return s;};
  const cell=(address,value,style=0) => '<c r="'+address+'" s="'+style+'" t="inlineStr"><is><t xml:space="preserve">'+esc(value)+'</t></is></c>';
  const fx=(address,formula,value,style=0) => '<c r="'+address+'" s="'+style+'"><f>'+esc(formula)+'</f><v>'+value+'</v></c>';
  const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const rel='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const relations=items=>'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+items.map(([id,kind,target])=>'<Relationship Id="'+id+'" Type="'+rel+'/'+kind+'" Target="'+target+'"/>').join('')+'</Relationships>';
  const styles='<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF28634D"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1"/><xf numFmtId="2" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>';
  window.buildWorkbook = group => {
    const tasks=group.tasks, end=col(4+tasks.length);
    const labels=['Alumno','Tareas asignadas','Con deberes','Pendientes','Nota / 10',...tasks.map(t=>t.name)];
    const rows=['<row r="1" ht="24" customHeight="1">'+labels.map((v,i)=>cell(col(i)+'1',v,1)).join('')+'</row>'];
    group.students.forEach((student,i)=>{
      const r=i+2, answers=tasks.map(t=>t.answers[student.id]);
      const yes=answers.filter(a=>a==='yes').length, pending=answers.filter(a=>!a).length;
      const range='F'+r+':'+end+r;
      const base=[cell('A'+r,student.name),fx('B'+r,'COUNTA($F$1:$'+end+'$1)',tasks.length),fx('C'+r,'COUNTIF('+range+',"Sí")',yes),fx('D'+r,'B'+r+'-C'+r+'-COUNTIF('+range+',"No")',pending),fx('E'+r,'IFERROR(10*C'+r+'/B'+r+',0)',10*yes/tasks.length,2)];
      answers.forEach((a,j)=>{if(a)base.push(cell(col(j+5)+r,a==='yes'?'Sí':'No'));});
      rows.push('<row r="'+r+'">'+base.join('')+'</row>');
    });
    const type='application/vnd.openxmlformats-officedocument.spreadsheetml.';
    const name=(group.name.replace(/[\\/?*\[\]:]/g,' ').replace(/^'+|'+$/g,'').trim().slice(0,31).replace(/'+$/,'')||'Clase');
    return zip({
      '[Content_Types].xml':'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+[['workbook.xml','sheet.main'],['worksheets/sheet1.xml','worksheet'],['styles.xml','styles']].map(([p,t])=>'<Override PartName="/xl/'+p+'" ContentType="'+type+t+'+xml"/>').join('')+'</Types>',
      '_rels/.rels':relations([['rId1','officeDocument','xl/workbook.xml']]),
      'xl/workbook.xml':'<workbook xmlns="'+ns+'" xmlns:r="'+rel+'"><sheets><sheet name="'+esc(name)+'" sheetId="1" r:id="rId1"/></sheets><calcPr fullCalcOnLoad="1"/></workbook>',
      'xl/_rels/workbook.xml.rels':relations([['rId1','worksheet','worksheets/sheet1.xml'],['rId2','styles','styles.xml']]),
      'xl/styles.xml':styles,
      'xl/worksheets/sheet1.xml':'<worksheet xmlns="'+ns+'"><sheetViews><sheetView workbookViewId="0"><pane xSplit="1" ySplit="1" topLeftCell="B2" activePane="bottomRight" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="32" customWidth="1"/><col min="2" max="5" width="17" customWidth="1"/><col min="6" max="'+(5+tasks.length)+'" width="32" customWidth="1"/></cols><sheetData>'+rows.join('')+'</sheetData><autoFilter ref="A1:'+end+(group.students.length+1)+'"/></worksheet>'
    });
  };
})();
