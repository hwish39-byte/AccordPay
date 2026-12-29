import sys,pathlib,json
root=pathlib.Path(__file__).resolve().parents[2]
sys.path.insert(0,str(root/'work/demo-video/qa-packages'))
from faster_whisper import WhisperModel
model=WhisperModel('base.en',device='cpu',compute_type='int8',cpu_threads=6,download_root=str(root/'work/demo-video/qa-models'))
source=sys.argv[1];out=sys.argv[2]
import numpy as np, subprocess
audio=np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",source,"-f","f32le","-ac","1","-ar","16000","pipe:1"]),dtype=np.float32)
segments,info=model.transcribe(audio,language='en',beam_size=5,word_timestamps=True,initial_prompt='AccordPay. Stellar Testnet. DemoUSD. Lumens. Escrow. Milestone.',condition_on_previous_text=False)
result={'source':source,'language':info.language,'words':[],'segments':[]}
for s in segments:
 result['segments'].append({'start':s.start,'end':s.end,'text':s.text})
 result['words'].extend({'start':w.start,'end':w.end,'word':w.word,'probability':w.probability} for w in (s.words or []))
 print(round(s.start,2),round(s.end,2),s.text,flush=True)
pathlib.Path(out).write_text(json.dumps(result,indent=2)+'\n')
