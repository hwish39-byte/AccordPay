import pathlib,wave,numpy as np,json
root=pathlib.Path(__file__).resolve().parents[2];p=root/'work/demo-video/revision'
source=p/'narration-final.wav'
with wave.open(str(source)) as w:
 rate=w.getframerate();params=w.getparams();x=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').copy().astype(float)
def silence(a,b):
 i,j=round(a*rate),round(b*rate);fade=round(.012*rate)
 x[i:j]=0
 x[max(0,i-fade):i]*=np.linspace(1,0,min(fade,i))
 x[j:j+fade]*=np.linspace(0,1,min(fade,len(x)-j))
# Replace the misread acronym with the same speaker's correctly recognized token.
phrase=x[round(25.04*rate):round(25.76*rate)].copy()
silence(14.0,15.65)
f=round(.012*rate);phrase[:f]*=np.linspace(0,1,f);phrase[-f:]*=np.linspace(1,0,f)
i=round(14.16*rate);x[i:i+len(phrase)]=phrase
# Remove stray repetitions and an unclear optional closing clause.
for a,b in [(26.205,26.38),(79.59,79.86),(107.11,107.2),(121.76,122.99),(134.105,134.3),(242.145,242.55),(256.2,260.2)]:silence(a,b)
with wave.open(str(p/'narration-repaired.wav'),'wb') as w:w.setparams(params);w.writeframes(np.clip(x,-32768,32767).astype('<i2').tobytes())
t=json.loads((p/'timeline.json').read_text());t[-1][3][0]='Reproduce this flow with your own Testnet wallets and a new order.'
(p/'timeline.json').write_text(json.dumps(t,indent=2)+'\n')
(p/'repairs.json').write_text(json.dumps({'same_speaker_acronym_splice':{'from':[25.04,25.76],'to':14.16},'removed_intervals':[[26.205,26.38],[79.59,79.86],[107.11,107.2],[121.76,122.99],[134.105,134.3],[242.145,242.55],[256.2,260.2]],'duration_preserved':270},indent=2)+'\n')
