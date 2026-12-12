import { qrcode } from 'qrcode-generator';

// SVG paths for runs of black cells; the four-module white border is part of
// the symbol and must not get cropped by a container or dark theme.
export function makeQR(data) {
  const qr=qrcode(0,'M');
  qr.addData(data,'Byte');qr.make();
  const n=qr.getModuleCount();
  const runs=[];
  for(let y=0;y<n;y++) {
    for(let x=0;x<n;) {
      if (!qr.isDark(y,x)) {x++;continue;}
      const start=x++;
      while(x<n&&qr.isDark(y,x)) x++;
      runs.push(`M${start+4} ${y+4}h${x-start}v1H${start+4}z`);
    }
  }
  return {size:n+8,path:runs.join('')};
}
