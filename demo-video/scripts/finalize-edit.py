import pathlib,subprocess,json,concurrent.futures
root=pathlib.Path(__file__).resolve().parents[2];tmp=root/'work/demo-video/edit';out=root/'deliverables/demo-video'
def normalize(i):
 sources=list((tmp/f'voice-{i:02}').glob('*.wav'))
 if len(sources)!=1:raise RuntimeError(f'Missing original narration {i}')
 result=tmp/f'narration-{i:02}.wav'
 subprocess.run(['ffmpeg','-v','error','-y','-i',str(sources[0]),'-af','apad,atrim=duration=18,loudnorm=I=-16:TP=-1.5:LRA=9,afade=t=in:d=0.01,afade=t=out:st=17.95:d=0.05','-ac','1','-ar','48000',str(result)],check=True)
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:list(pool.map(normalize,range(15)))
concat=tmp/'audio-concat.txt';concat.write_text('\n'.join(f"file '{tmp/f'narration-{i:02}.wav'}'" for i in range(15)))
subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(concat),'-c:a','pcm_s16le',str(out/'accordpay-narration-en.wav')],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(out/'accordpay-narration-en.wav'),'-c:a','libmp3lame','-q:a','2',str(out/'accordpay-narration-en.mp3')],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-i',str(tmp/'picture-master.mp4'),'-i',str(out/'accordpay-narration-en.wav'),'-i',str(out/'accordpay-demo-en.srt'),'-map','0:v','-map','1:a','-map','2:s','-c:v','copy','-c:a','aac','-b:a','192k','-c:s','mov_text','-metadata:s:a:0','language=eng','-metadata:s:s:0','language=eng','-metadata','title=AccordPay | Real Testnet milestone payment walkthrough','-t','270','-movflags','+faststart',str(out/'accordpay-demo-en.mp4')],check=True)
subprocess.run(['ffmpeg','-v','error','-y','-ss','2','-i',str(out/'accordpay-demo-en.mp4'),'-frames:v','1',str(out/'poster.jpg')],check=True)
print('Final video saved',flush=True)
