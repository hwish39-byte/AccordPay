import pathlib,json,subprocess,concurrent.futures,math
from PIL import Image,ImageDraw,ImageFont
root=pathlib.Path(__file__).resolve().parents[2];tmp=root/'work/demo-video/revision';out=root/'deliverables/demo-video/final'
rows=json.loads((tmp/'aligned.json').read_text());parts=[];cursor=0
for row in rows:
 start=max(cursor,round(row['start']*30));end=max(start+1,round(row['end']*30))
 if start>cursor:parts.append({'frames':start-cursor,'text':''})
 parts.append({'frames':end-start,'text':row['text']});cursor=end
if cursor<8100:parts.append({'frames':8100-cursor,'text':''})
assert sum(p['frames'] for p in parts)==8100
font=ImageFont.truetype('/System/Library/Fonts/Supplemental/Arial.ttf',37)
def render(task):
 i,p=task;im=Image.new('RGB',(1920,146),'#153e32');d=ImageDraw.Draw(im);lines=[];s=''
 for w in p['text'].split():
  n=(s+' '+w).strip()
  if d.textlength(n,font=font)>1800 and s:lines.append(s);s=w
  else:s=n
 if s:lines.append(s)
 assert len(lines)<=2,(i,lines)
 for j,line in enumerate(lines):d.text((60,19+j*49),line,font=font,fill='white')
 png=tmp/f'caption-{i:02}.png';mp4=tmp/f'caption-{i:02}.mp4';im.save(png)
 subprocess.run(['ffmpeg','-v','error','-y','-loop','1','-framerate','30','-i',str(png),'-frames:v',str(p['frames']),'-c:v','libx264','-threads','1','-preset','veryfast','-crf','18','-pix_fmt','yuv420p',str(mp4)],check=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(render,enumerate(parts)))
playlist=tmp/'caption-concat.txt';playlist.write_text('\n'.join(f"file '{tmp/f'caption-{i:02}.mp4'}'" for i in range(len(parts))))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(playlist),'-c','copy',str(tmp/'captions.mp4')],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(tmp/'picture-master.mp4'),'-i',str(tmp/'captions.mp4'),'-i',str(tmp/'narration-repaired.wav'),'-i',str(out/'accordpay-demo-en-final.srt'),'-filter_complex','[0:v][1:v]overlay=0:934:shortest=1[v]','-map','[v]','-map','2:a','-map','3:s','-c:v','libx264','-threads','4','-preset','veryfast','-crf','19','-c:a','aac','-b:a','192k','-c:s','mov_text','-metadata:s:a:0','language=eng','-metadata:s:s:0','language=eng','-t','270','-movflags','+faststart',str(out/'accordpay-demo-en-final.mp4')],check=True)
print('Exported final synchronized video')
