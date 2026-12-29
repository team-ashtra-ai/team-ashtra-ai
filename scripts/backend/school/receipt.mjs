import {receiptText} from './delivery.mjs';
// A printable payment acknowledgement, separate from a fiscal invoice.
export function pdf(r){
  const safe=s=>s.replace(/[^\u0020-\u00ff]/g,'?').replace(/[()\\]/g,c=>'\\'+c);
  const lines=receiptText(r).split('\n');
  const stream='0.314 0.239 0.302 rg 0 710 595 132 re f\nBT /F 24 Tf 1 1 1 rg 48 766 Td ('+
    safe(lines.shift())+') Tj 0.090 0.078 0.110 rg /F 16 Tf 0 -90 Td '+
    lines.map(line=>'0 -34 Td ('+safe(line)+') Tj').join('\n')+' ET\n';
  const objects=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Count 1 /Kids [3 0 R] >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
    '<< /Length '+stream.length+' >>\nstream\n'+stream+'endstream'];
  let file='%PDF-1.4\n',xref='xref\n0 6\n0000000000 65535 f \n';
  objects.forEach((object,i)=>{
    xref+=String(file.length).padStart(10,'0')+' 00000 n \n';
    file+=(i+1)+' 0 obj\n'+object+'\nendobj\n';
  });
  return Buffer.from(file+xref+'trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n'+file.length+'\n%%EOF\n','latin1');
}
