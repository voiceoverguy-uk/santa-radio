import { trackElfDownload } from './elfDownloadStatistics.js';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

// Vector artwork and embedded fonts keep the certificate crisp when printed.
export async function createElfCertificate(elfName, loadFont = async path => {
  const response = await fetch(path);
  if (!response.ok) throw new Error('Certificate lettering could not be loaded.');
  return response.arrayBuffer();
}) {
  if (typeof elfName !== 'string' || !elfName.trim() || elfName.length > 100 || !/^[A-Za-z ]+$/.test(elfName)) throw new Error('Please complete your elf name first.');
  const pdf = await PDFDocument.create();
  pdf.registerFontkit(fontkit);
  const scriptBytes = await loadFont('/certificates/nice-list/GreatVibes-Regular.ttf');
  const script = await pdf.embedFont(scriptBytes, { subset: true });
  const serif = await pdf.embedFont(StandardFonts.TimesRoman);
  const sans = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const page = pdf.addPage([841.89, 595.28]);
  const W = page.getWidth(), H = page.getHeight();
  const green = rgb(.055,.23,.17), gold = rgb(.68,.49,.20), paleGold = rgb(.91,.79,.52), cream = rgb(1,.985,.95), red = rgb(.62,.16,.22), ink = rgb(.17,.27,.21);
  const box = (x,y,width,height,color,borderColor,borderWidth=0) => page.drawRectangle({x,y,width,height,color,borderColor,borderWidth});
  const line = (x1,y1,x2,y2,color=gold,thickness=.8) => page.drawLine({start:{x:x1,y:y1},end:{x:x2,y:y2},color,thickness});
  const center = (text,y,size,font=serif,color=ink) => page.drawText(text,{x:(W-font.widthOfTextAtSize(text,size))/2,y,size,font,color});
  const star = (x,y,r,color=gold) => {
    for(let i=0;i<4;i++){const a=i*Math.PI/4;line(x-Math.cos(a)*r,y-Math.sin(a)*r,x+Math.cos(a)*r,y+Math.sin(a)*r,color,i%2 ? .7 : 1.3);}
  };
  box(0,0,W,H,cream);
  box(17,17,W-34,H-34,green);
  box(24,24,W-48,H-48,undefined,paleGold,1);
  box(35,35,W-70,H-70,cream);
  box(43,43,W-86,H-86,undefined,gold,.7);
  // Little gold stars around the forest-green frame.
  for(let x=58;x<W-40;x+=42){star(x,26,3,paleGold);star(x,H-26,3,paleGold);}
  // Mirrored holly sprays, each made from soft leaf shapes and red berries.
  for(const [cx,cy,sx,sy] of [[66,520,1,-1],[W-66,520,-1,-1],[66,75,1,1],[W-66,75,-1,1]]) {
    line(cx,cy,cx+sx*53,cy+sy*22,green,1.4);
    for(let i=0;i<3;i++){
      const x=cx+sx*(10+i*16),y=cy+sy*(5+i*6);
      page.drawEllipse({x,y:y+9,xScale:11,yScale:5,color:green});
      page.drawEllipse({x:x+sx*6,y:y-6,xScale:10,yScale:5,color:rgb(.25,.40,.25)});
    }
    for(const [dx,dy] of [[0,0],[8,0],[4,7]])page.drawCircle({x:cx+dx,y:cy+dy,size:4,color:red});
  }
  center('S A N T A  R A D I O',514,11,bold,green);
  center('NORTH POLE NAME DEPARTMENT',493,8,sans,gold);
  center('Certificate of Elfhood',439,43,script,green);
  line(226,421,390,421);line(452,421,616,421);star(W/2,421,7);
  center('LET IT BE KNOWN THROUGHOUT THE WORKSHOP',393,9,bold,gold);
  center('that the bearer of this certificate shall be known as',369,12,serif,ink);
  let nameSize=61;
  while(script.widthOfTextAtSize(elfName,nameSize)>W-160)nameSize-=.5;
  center(elfName,294,nameSize,script,green);
  line(145,274,W-145,274,gold,.6);
  center('An honorary member of Santa\'s wonderfully mischievous elf crew.',246,12,serif);
  center('Licensed to spread Christmas cheer, sneak a biscuit',223,11,sans);
  center('and make the occasional extremely silly noise.',205,11,sans);
  // Wax-style workshop seal and ribbon tails.
  box(W/2-24,81,17,44,red);box(W/2+7,81,17,44,red);
  page.drawCircle({x:W/2,y:137,size:40,color:gold});
  page.drawCircle({x:W/2,y:137,size:35,color:green,borderColor:paleGold,borderWidth:1});
  center('NORTH POLE',151,8,bold,paleGold);
  star(W/2,136,8,paleGold);
  center('ELF APPROVED',115,7,bold,paleGold);
  page.drawText('Santa Claus',{x:123,y:139,size:29,font:script,color:green});
  line(112,128,295,128);page.drawText('CHIEF CHRISTMAS CHEER OFFICER',{x:114,y:111,size:7,font:bold,color:gold});
  page.drawText('Head Elf',{x:574,y:139,size:29,font:script,color:green});
  line(548,128,731,128);page.drawText('DEPARTMENT OF FESTIVE MISCHIEF',{x:552,y:111,size:7,font:bold,color:gold});
  center('OFFICIAL ELF MOTTO:  BRING BISCUITS. BE KIND. STAY ELFISH.',72,8,bold,green);
  center('Find your elf name at santaradio.co.uk/my-elf-name  |  A little Christmas make-believe, made for smiles.',54,7,sans,gold);
  pdf.setTitle(`Elf Certificate - ${elfName}`);
  pdf.setAuthor('Santa Radio');
  pdf.setSubject('An honorary North Pole elf name certificate');
  return pdf.save();
}

export async function downloadElfCertificate(elfName) {
  const bytes = await createElfCertificate(elfName);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = `my-elf-name-${elfName.toLowerCase().replace(/ +/g, '-')}.pdf`;
  document.body.appendChild(link);
  link.click();
  trackElfDownload();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}
