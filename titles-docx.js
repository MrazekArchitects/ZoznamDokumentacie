/* Project + A/B/C cover pages, then the original D object/profession covers. Based on the supplied Word masters.
   No information is stored or mutated in the project: the export is generated from a JSON snapshot. */
(function(){
'use strict';
const W='http://schemas.openxmlformats.org/wordprocessingml/2006/main';
const R='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const P='http://schemas.openxmlformats.org/package/2006/relationships';
const C='http://schemas.openxmlformats.org/package/2006/content-types';
const MIME='application/vnd.openxmlformats-officedocument.wordprocessingml.document';
const esc=x=>String(x??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
const str=x=>String(x??'').trim();
const digits=(x,len)=>{const a=str(x);return /^\d+$/.test(a)?a.padStart(len,'0'):a;};
function documentCode(object,profession,doc){
 const obj=digits(object.cislo_objektu,2);
 const pro=str(profession.kod_profesie||profession.kod||'XXX').toUpperCase();
 const num=digits(doc.cislo_dokumentu,3);
 const type=str(doc.typ_dokumentu||'TXT').toUpperCase();
 const rev=str(doc.revizia).replace(/^R/i,'');
 return 'D'+obj+'.'+pro+'.'+num+'.'+type+(rev&&!/^0+$/.test(rev)?'-R'+digits(rev,2):'');
}
function groups(data){
 const d=(data.dokumentacia||[]).find(x=>str(x.sekcia_kod).toUpperCase()==='D');
 const output=[];
 for(const set of d?.stavebne_subory||[]){
  for(const object of set.stavebne_objekty||[]){
   const professions=[];const rows=[];
   for(const profession of object.profesie||[]){
    const proRows=(profession.dokumenty||[]).map(doc=>({doc,profession,code:documentCode(object,profession,doc),name:str(doc.nazov_dokumentu),person:str(doc.zodpovedny_projektant)}));
    const counts=new Map();for(const row of proRows)if(row.person)counts.set(row.person,(counts.get(row.person)||0)+1);
    const lead=[...counts.entries()].sort((a,b)=>b[1]-a[1])[0]?.[0]||'';
    professions.push({profession,rows:proRows,lead,first:proRows[0]||null});rows.push(...proRows);
   }
   if(professions.length)output.push({set,object,professions,rows});
  }
 }
 return output;
}
function paragraph(value,opt={}){
 const size=opt.fontSize||12,weight=opt.semibold?'Segoe UI Semibold':opt.regular?'Segoe UI':'Segoe UI Light';
 // The Semibold typeface supplies the weight: never add explicit w:b (Word Bold).
 const rPr='<w:rPr><w:rFonts w:ascii="'+weight+'" w:hAnsi="'+weight+'" w:cs="'+weight+'"/>'+(opt.color?'<w:color w:val="'+opt.color+'"/>':'')+'<w:sz w:val="'+Math.round(size*2)+'"/></w:rPr>';
 const spacing='<w:spacing w:before="0" w:after="'+(opt.after||0)+'" w:line="'+(opt.line||240)+'" w:lineRule="auto"/>';
 const keep=opt.keepNext?'<w:keepNext/>':'';
 let content='',tabs='',align=opt.align||'center';
 const style=opt.style?'<w:pStyle w:val="'+opt.style+'"/>':'';
 if(opt.indentedList){
  tabs='<w:tabs><w:tab w:val="left" w:pos="3685"/><w:tab w:val="left" w:pos="4252"/></w:tabs>'; // A–C reference: 6.5 / 7.5 cm.
  content='<w:r><w:tab/></w:r><w:r>'+rPr+'<w:t>'+esc(value)+'</w:t></w:r>';
  align='left';
 }else if(opt.profRow){
  // Profession list: code 4.5 cm, name 6.0 cm from the text margin.
  tabs='<w:tabs><w:tab w:val="left" w:pos="2551"/><w:tab w:val="left" w:pos="3402"/></w:tabs>';
  const [code,name]=value;
  content=((opt.codeTab??4.5)<=0?'':'<w:r><w:tab/></w:r>')+'<w:r>'+rPr+'<w:t>'+esc(code)+'</w:t></w:r><w:r><w:tab/></w:r><w:r>'+rPr+'<w:t xml:space="preserve">'+esc(name)+'</w:t></w:r>';
  align='left';
 }else if(opt.doc){
  tabs='<w:tabs><w:tab w:val="left" w:pos="'+Math.round((opt.codeTab??4.5)*567)+'"/><w:tab w:val="left" w:pos="'+Math.round((opt.nameTab??8.5)*567)+'"/></w:tabs><w:ind w:left="0" w:firstLine="'+((opt.codeTab??4.5)<=1.25?0:709)+'"/>';
  const [code,name]=value;
  content=((opt.codeTab??4.5)<=0?'':'<w:r><w:tab/></w:r>')+'<w:r>'+rPr+'<w:t>'+esc(code)+'</w:t></w:r><w:r><w:tab/></w:r><w:r>'+rPr+'<w:t xml:space="preserve">'+esc(name)+'</w:t></w:r>';
  align='left';
 }else content='<w:r>'+rPr+'<w:t xml:space="preserve">'+esc(value)+'</w:t></w:r>';
 const indent=(tabs.match(/<w:ind\b[^>]*\/>/)||[''])[0];
 const stops=tabs.replace(/<w:ind\b[^>]*\/>/,'');
 return '<w:p><w:pPr>'+style+keep+stops+spacing+indent+'<w:jc w:val="'+align+'"/></w:pPr>'+content+'</w:p>';
}
function blankLines(count){
 // Genuine Word paragraphs (Enter), 12pt, single line spacing. No fixed before-offset.
 // An invisible word-joiner forces Word to measure a genuine 12 pt glyph run
 // even before the user types. It has zero advance and does not print, and
 // lineRule=auto renders in Word as Single instead of Exactly 12 pt.
 const one='<w:p><w:pPr><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Segoe UI Light" w:hAnsi="Segoe UI Light" w:cs="Segoe UI Light"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr><w:t>⁠</w:t></w:r></w:p>';
 return one.repeat(Math.max(0,count));
}
// This drawing is cloned from the Word-authored Document A (same white PNG).
// It avoids the hand-built, incomplete DrawingML markup which Word could repair
// into a large "linked image cannot be displayed" placeholder on page one.
const STAMP_WORD_DRAWING = "<w:drawing><wp:anchor distT=\"0\" distB=\"0\" distL=\"114300\" distR=\"114300\" simplePos=\"0\" relativeHeight=\"251656704\" behindDoc=\"1\" locked=\"0\" layoutInCell=\"1\" allowOverlap=\"1\" wp14:anchorId=\"3D048471\" wp14:editId=\"46A3D6FB\"><wp:simplePos x=\"0\" y=\"0\"/><wp:positionH relativeFrom=\"page\"><wp:posOffset>5580000</wp:posOffset></wp:positionH><wp:positionV relativeFrom=\"paragraph\"><wp:posOffset>222324</wp:posOffset></wp:positionV><wp:extent cx=\"1440000\" cy=\"1800000\"/><wp:effectExtent l=\"0\" t=\"0\" r=\"0\" b=\"0\"/><wp:wrapNone/><wp:docPr id=\"1106530353\" name=\"Picture 2\"/><wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\" noChangeAspect=\"1\"/></wp:cNvGraphicFramePr><a:graphic xmlns:a=\"http://schemas.openxmlformats.org/drawingml/2006/main\"><a:graphicData uri=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:pic xmlns:pic=\"http://schemas.openxmlformats.org/drawingml/2006/picture\"><pic:nvPicPr><pic:cNvPr id=\"0\" name=\"Picture 3\"/><pic:cNvPicPr><a:picLocks noChangeAspect=\"1\" noChangeArrowheads=\"1\"/></pic:cNvPicPr></pic:nvPicPr><pic:blipFill><a:blip r:embed=\"rId8\"><a:extLst><a:ext uri=\"{28A0092B-C50C-407E-A947-70E740481C1C}\"><a14:useLocalDpi xmlns:a14=\"http://schemas.microsoft.com/office/drawing/2010/main\" val=\"0\"/></a:ext></a:extLst></a:blip><a:srcRect/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr bwMode=\"auto\"><a:xfrm><a:off x=\"0\" y=\"0\"/><a:ext cx=\"1440000\" cy=\"1800000\"/></a:xfrm><a:prstGeom prst=\"rect\"><a:avLst/></a:prstGeom><a:noFill/><a:ln><a:noFill/></a:ln></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:anchor></w:drawing>";
function stampAnchor(id){
 // The image must remain 4 x 5 cm, behind the text, and attached to the
 // signer paragraph. Public cover headers contain no architectural logo.
 const xml=STAMP_WORD_DRAWING
  .replace('r:embed="rId8"','r:embed="rId20"')
  .replace('<wp:posOffset>5580000</wp:posOffset>','<wp:posOffset>5760000</wp:posOffset>')
  .replace('<wp:posOffset>222324</wp:posOffset>','<wp:posOffset>-1800000</wp:posOffset>')
  .replace(/<wp:docPr id="[^"]+"/,'<wp:docPr id="'+(500+id)+'"')
  .replace(/<pic:cNvPr id="[^"]+"/,'<pic:cNvPr id="'+(900+id)+'"')
  .replace(/ wp14:anchorId="[^"]+"/,'')
  .replace(/ wp14:editId="[^"]+"/,'');
 return '<w:r>'+xml+'</w:r>';
}

function signerLine(signer,id){
 // Ordinary body paragraph with right-aligned tab, NOT a footer or floating text box.
 // Both label and value remain editable as ordinary document text.
 const font='<w:rPr><w:rFonts w:ascii="Segoe UI Light" w:hAnsi="Segoe UI Light" w:cs="Segoe UI Light"/><w:sz w:val="24"/></w:rPr>';
 return '<w:p><w:pPr><w:tabs><w:tab w:val="right" w:pos="10206"/></w:tabs><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/><w:jc w:val="left"/></w:pPr>'+ 
 '<w:r>'+font+'<w:t>Spracovateľ:</w:t></w:r><w:r><w:tab/></w:r><w:r>'+font+'<w:t xml:space="preserve">'+esc(signer)+'</w:t></w:r>'+stampAnchor(id)+'</w:p>';
}
function widthCm(value,size=12,font='Segoe UI Light'){
 // Use the browser's real font advances; fall back to a safe estimate offline.
 try{const ctx=document.createElement('canvas').getContext('2d');ctx.font=`${size}pt \"${font}\"`;return ctx.measureText(String(value||'')).width*2.54/96}
 catch(_){return String(value||'').length*0.21}
}
function titlePageTabs(rows){
 // One common pair of stops per profession cover: shift both left in 0.5 cm
 // increments only when the widest name does not fit on a single line.
 const widest=Math.max(0,...rows.map(r=>widthCm(r.name,12)));
 const missing=Math.max(0,widest-(18-8.5-0.15));
 const requestedShift=Math.min(4.5,Math.ceil(missing*2)/2);
 // Extreme covers may shift both stops all the way left by 4.5 cm.
 const shift=requestedShift;
 return {codeTab:4.5-shift,nameTab:8.5-shift,remainingOverflow:Math.max(0,requestedShift-shift)};
}
// Slovak personal name: prefix + given name + surname, then COMMA + space + post-nominal title.
// This helper applies to the two new general-designer cover signatures only.
function fullPersonName(person={}){
 const p=person&&typeof person==='object'?person:{};
 const base=[p.akademicky_titul_pred_menom,p.meno,p.priezvisko].map(str).filter(Boolean).join(' ');
 const suffix=str(p.akademicky_titul_za_menom).replace(/^[,\s]+/,'');
 return suffix?(base?base+', '+suffix:suffix):base;
}
// General designer is read from the same osoby.json already managed by the app.
// A company name and an authorised contact are DIFFERENT values.
function generalDesigner(personsIndex={}){
 const persons=Array.isArray(personsIndex)?personsIndex:Array.isArray(personsIndex?.osoby)?personsIndex.osoby:[];
 const norm=x=>str(x).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const gp=persons.find(p=>['generalny_projektant','generalny projektant'].includes(norm(p?.typ_osoby||p?.kategoria_kod||p?.kategoria_nazov)));
 if(!gp)return {name:'',contact:''};
 const io=gp.udaje_osoby||gp.udaje_osoba||{};
 const company=str(gp.udaje_subjektu?.obchodne_meno||gp.udaje_subjekt?.obchodne_meno||gp.obchodne_meno);
 const personal=fullPersonName(io);
 const linked=gp.kontaktna_osoba||gp.zodpovedna_osoba||gp.kontaktna_osoba_generálneho_projektanta||{};
 const linkedName=typeof linked==='string'?str(linked):fullPersonName(linked);
 return {name:company||personal,contact:company?(linkedName||personal):linkedName};
}
function generalSignature(general,id,stamp=false){
 // The right stop is 18.0 cm relative to the 2 cm left text margin (1 cm right margin).
 const font='<w:rPr><w:rFonts w:ascii="Segoe UI Light" w:hAnsi="Segoe UI Light" w:cs="Segoe UI Light"/><w:sz w:val="24"/></w:rPr>';
 const tabs='<w:tabs><w:tab w:val="right" w:pos="10206"/></w:tabs>';
 const sp='<w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/>';
 let content='<w:r>'+font+'<w:t>Generálny projektant:</w:t></w:r><w:r><w:tab/></w:r><w:r>'+font+'<w:t>'+esc(general.name)+'</w:t></w:r>';
 if(stamp)content+=stampAnchor(id);
 let result='<w:p><w:pPr>'+tabs+sp+'<w:jc w:val="left"/></w:pPr>'+content+'</w:p>';
 // A separate ordinary, editable right-aligned name paragraph.
 if(general.contact)result+='<w:p><w:pPr>'+tabs+sp+'<w:jc w:val="left"/></w:pPr><w:r><w:tab/></w:r><w:r>'+font+'<w:t>'+esc(general.contact)+'</w:t></w:r></w:p>';
 return result;
}
function coverBody(meta,identity,general,page,id){
 // Fixed, editable Enter paragraphs. Do not modify the layout logic of D covers.
 const abc=page.kind==='abc';
 let out=blankLines(1);
 out+=paragraph(identity.name||str(meta.stavebnik_meno),{semibold:true,fontSize:14});
 out+=paragraph(identity.address||str(meta.stavebnik_adresa),{fontSize:12});
 out+=blankLines(abc?17:19);
 out+=paragraph(str(meta.nazov_projektu),{semibold:true,fontSize:24,keepNext:true});
 out+=paragraph(str(meta.stupen_dokumentacie_nazov||meta.stupen_dokumentacie_kod).toLocaleUpperCase('sk-SK'),{fontSize:14,regular:true,keepNext:true});
 if(abc){
  out+=blankLines(1);
  for(const name of ['A. Zoznam dokumentácie','B. Súhrnná správa','C. Situačné výkresy'])out+=paragraph(name,{fontSize:13,regular:true,align:'left',after:65,indentedList:true});
 }
 out+=blankLines(abc?16:19);
 out+=generalSignature(general,id,true);
 return out;
}
function pageBody(meta,identity,page,id){
 if(page.kind==='project'||page.kind==='abc')return coverBody(meta,identity,page.general,page,id);
 const sheet=page.sheet,professionPage=page.kind!=='object', rows=page.kind==='first'?(page.profession.first?[page.profession.first]:[]):page.kind==='profession'?page.profession.rows:[];
 const tabStops=titlePageTabs(rows);
 const nameRoom=18-tabStops.nameTab-0.15;
 const rowLines=page.kind==='object'?sheet.professions.length:rows.length;
 // Only the complete profession list (not the first-document cover) may
 // reclaim the two fixed blanks, and only at exactly 35 or 36 documents.
 // 35: remove the blank above the investor; retain the blank after the stage.
 // 36: remove both. 37+: retain both; Word may continue on another page.
 const compactProfession=page.kind==='profession' && (rowLines===35 || rowLines===36);
 const topLines=compactProfession?0:1;
 const stageBlank=page.kind==='profession' ? rowLines!==36 : true; // Object cover always preserves the fixed blank before D.
 // All document and empty paragraphs stay 12 pt / Single (240, auto).
 // Balance editable vertical reserves; upper must never be smaller than lower.
 const visualLines=rows.reduce((sum,r)=>sum+Math.max(1,Math.ceil(widthCm(r.name,12)/(nameRoom-0.1))),0);
 const fullSheetBudget=34;
 const available=professionPage?Math.max(0,fullSheetBudget-visualLines):0;
 // Object-only cover: start from 19 editable blanks with one profession.
 // Remove one upper blank for each completed pair of professions:
 // 1 -> 19, 2/3 -> 18, 4/5 -> 17, ... ; never go below one blank.
 // Additional professions then flow naturally onto a following page.
 let middleLines=professionPage?Math.ceil(available/2):Math.max(1,19-Math.floor(rowLines/2));
 let afterDocuments=professionPage?available-middleLines:0;
 // At 35+ lines there are no removable upper/lower reserve paragraphs left.
 // A longer list flows naturally; never tighten its line spacing.
 let out=blankLines(topLines);
 out+=paragraph(identity.name||str(meta.stavebnik_meno),{semibold:true,fontSize:14});
 out+=paragraph(identity.address||str(meta.stavebnik_adresa),{fontSize:12});
 out+=blankLines(middleLines);
 out+=paragraph(str(meta.nazov_projektu),{semibold:true,fontSize:24,keepNext:true});
 out+=paragraph(str(meta.stupen_dokumentacie_nazov||meta.stupen_dokumentacie_kod).toLocaleUpperCase('sk-SK'),{fontSize:14,regular:true,after:0,keepNext:true});
 if(stageBlank)out+=blankLines(1); // do not remove this fixed blank except for exactly 36 profession documents
 out+=paragraph('D. Dokumentácia stavebných objektov',{semibold:true,fontSize:14,after:65,keepNext:true});
 const typ=str(sheet.object.typ_objektu).toUpperCase()==='PS'?'PS':'SO';
 out+=paragraph(typ+'-'+digits(sheet.object.cislo_objektu,2)+' '+str(sheet.object.nazov_objektu),{semibold:true,fontSize:13,color:'76923C',after:professionPage?60:180,keepNext:true,style:'ZDGreen'});
 if(!professionPage){
  for(const prof of sheet.professions)out+=paragraph([str(prof.profession.kod_profesie||prof.profession.kod),str(prof.profession.nazov_profesie||prof.profession.kod_profesie)],{profRow:true,semibold:true,color:'0070C0',fontSize:13,style:'ZDBlue'});
 }else{
  out+=paragraph(str(page.profession.profession.nazov_profesie||page.profession.profession.kod_profesie),{semibold:true,color:'0070C0',fontSize:13,after:115,keepNext:true,style:'ZDBlue'});
  for(const row of rows)out+=paragraph([row.code,row.name],{doc:true,fontSize:12,line:240,...tabStops});
  // Editable, uniformly 12 pt Enter paragraphs. Signature stays in the body.
  out+=blankLines(afterDocuments);
  out+=signerLine(page.signer,id);
 }
 return out;
}
function sectionXml(source){
 const d=new DOMParser().parseFromString(source,'application/xml');const root=d.documentElement;
 for(const n of [...root.getElementsByTagNameNS(W,'footerReference')])n.parentNode.removeChild(n);
 for(const n of [...root.getElementsByTagNameNS(W,'titlePg')])n.parentNode.removeChild(n);
 const kind=root.getElementsByTagNameNS(W,'type')[0];if(kind)kind.setAttributeNS(W,'w:val','nextPage');
 return new XMLSerializer().serializeToString(root).replace(/ xmlns=""/g,'');
}
async function create(data={},identity={},personsIndex={}){
 if(typeof JSZip==='undefined')throw new Error('JSZip nie je dostupný.');
 const master=window.ZOZNAM_TITLES_TEMPLATE_BASE64;if(!master)throw new Error('Šablóna Titulky nie je dostupná.');
 const sheets=groups(data);
 const z=await JSZip.loadAsync(master,{base64:true});
 const xml=await z.file('word/document.xml').async('string');
 const parsed=new DOMParser().parseFromString(xml,'application/xml');
 const sec=parsed.getElementsByTagNameNS(W,'sectPr');if(sec.length!==1)throw new Error('Neplatná štruktúra šablóny titulných strán.');
 const originalSec=new XMLSerializer().serializeToString(sec[0]);
 const general=generalDesigner(personsIndex);
 const pages=[{kind:'project',general},{kind:'abc',general}];
 for(const sheet of sheets){
  // Only an object containing multiple professions gets the additional overview.
  if(sheet.professions.length>1)pages.push({sheet,kind:'object',signer:'',overview:true});
  for(const profession of sheet.professions){
   pages.push({sheet,profession,kind:'profession',signer:profession.lead});
   // Without a first document there is no first-document cover to create.
   if(profession.first)pages.push({sheet,profession,kind:'first',signer:profession.first.person||profession.lead});
  }
 }
 let body='';let i=0;
 const footRelPath='word/_rels/document.xml.rels';const relXml=await z.file(footRelPath).async('string');
 const relDoc=new DOMParser().parseFromString(relXml,'application/xml');
 const blank=await z.file('word/media/image2.png')?.async('uint8array');
 if(!blank)throw new Error('Vo vzore chýba biely obrázok 40 × 50 mm.');
 z.file('word/media/title_placeholder_40x50.png',blank);
 const stampRel=relDoc.createElementNS(P,'Relationship');stampRel.setAttribute('Id','rId20');stampRel.setAttribute('Type',R+'/image');stampRel.setAttribute('Target','media/title_placeholder_40x50.png');relDoc.documentElement.appendChild(stampRel);
 for(const page of pages){
  i++;body+=pageBody(data.udaje_projektu||{},identity,page,i);
  const section=sectionXml(originalSec);
  if(i<pages.length)body+='<w:p><w:pPr>'+section+'</w:pPr></w:p>';
  else body+=section;
 }
 // Replace only the original body. Keep document-level template styles, numbering and header/footer assets.
 const bStart=xml.indexOf('<w:body>'),bEnd=xml.lastIndexOf('</w:body>');
 if(bStart<0||bEnd<0)throw new Error('DOCX Titulky: vzor nemá telo dokumentu.');
 z.file('word/document.xml',xml.slice(0,bStart)+'<w:body>'+body+'</w:body>'+xml.slice(bEnd+'</w:body>'.length));
 z.file(footRelPath,new XMLSerializer().serializeToString(relDoc));
 for(const hname of ['word/header1.xml','word/header2.xml'])if(z.file(hname)){
  const txt=await z.file(hname).async('string'),meta=data.udaje_projektu||{};
  const header=new DOMParser().parseFromString(txt,'application/xml');
  for(const image of [...header.getElementsByTagNameNS(W,'drawing')])image.parentNode.removeChild(image);
  for(const image of [...header.getElementsByTagNameNS(W,'pict')])image.parentNode.removeChild(image);
  z.file(hname,new XMLSerializer().serializeToString(header).replaceAll('{{STAGE}}',esc(str(meta.stupen_dokumentacie_nazov||meta.stupen_dokumentacie_kod))).replaceAll('{{PROJECT}}',esc(str(meta.nazov_projektu))));
 }
 await window.ZDNormalizeNoBold(z); return z.generateAsync({type:'blob',mimeType:MIME,compression:'DEFLATE',compressionOptions:{level:6}});
}
window.ZoznamTitlesDocx={create,_test:{groups,documentCode,pageBody,titlePageTabs,widthCm,generalDesigner,coverBody,fullPersonName}};
})();
