import json,pathlib,subprocess,textwrap,concurrent.futures
from PIL import Image,ImageDraw,ImageFont
ROOT=pathlib.Path(__file__).resolve().parents[2]
OUT=ROOT/'deliverables/demo-video/final'; TEMP=ROOT/'work/demo-video/revision'; OUT.mkdir(exist_ok=True,parents=True)
FONT='/System/Library/Fonts/Supplemental/Arial.ttf'; BOLD='/System/Library/Fonts/Supplemental/Arial Bold.ttf'
chapters=[
('AccordPay','Real milestone payments, on Testnet',None,["Meet AccordPay, a milestone payment workspace for independent developers and their overseas clients.","This walkthrough follows a real two stage order on Stellar Testnet, using Demo U S D test tokens."]),
('Before you start','Two participant wallets',None,["Prepare separate developer and client wallets. Select Testnet, add test Lumens, and enable the project's Demo U S D asset.","The client needs twenty test tokens. Wallet owners personally authorize login messages and every transaction."]),
('01  Define the agreement','Provider',[(1,0,25,18)],["The developer starts with a template, then defines the scope, exclusions, deliverables, and acceptance checklist.","This order has two sequential milestones, each worth ten Demo U S D, with a twenty four hour review window."]),
('02  Publish fixed terms','Provider',[(2,85,100,10),(2,145,153,8)],["Review the final terms before publishing. The participant addresses, asset, prices, and execution rules become fixed.","After the developer signs, a dedicated escrow contract is created. The application confirms the published agreement."]),
('03  Share with the client','Provider to Client',[(2,145,163,18)],["Share the client review link. It opens this specific order, while private materials still require a participant login.","Switch to the client wallet to continue. Sharing a link alone does not grant access to the private agreement."]),
('04  Review before funding','Client',[(2,350,368,18)],["The client reviews the fixed scope, milestone checklists, deadlines, and resolver authority before funding.","The verified badge confirms the document digest and execution parameters match. The client then explicitly accepts the rules."]),
('05  Escrow 20 DemoUSD','Client',[(2,405,414,9),(2,430,439,9)],["The client signs one transaction to escrow the full twenty Demo U S D. Chain confirmation starts the first milestone.","Funds are held by the contract. No milestone has been accepted yet, and the developer has not received payment."]),
('06  Submit milestone one','Provider',[(2,641,657,9),(2,665,684,9)],["The developer submits the first delivery with a description, an H T T P S evidence link, and a fixed document version.","This example delivers the public architecture guide. Successful submission starts the agreed review window for the client."]),
('07  Approve milestone one','Client',[(2,837,849,9),(2,868,880,9)],["The client checks the architecture document against the first acceptance checklist, then signs the milestone approval.","Ten Demo U S D becomes available for withdrawal. The second milestone starts immediately, while the wallet balance remains unchanged."]),
('08  Submit milestone two','Provider',[(2,1029,1042,9),(2,1058,1072,9)],["For milestone two, the developer delivers the versioned browser verification guide, including acceptance and withdrawal checks.","The first settlement remains recorded. The developer signs this second delivery and waits for the client's final review."]),
('09  Final acceptance','Client',[(2,1194,1206,9),(2,1238,1250,9)],["The client reviews the second delivery and signs the final approval. Both milestones are now settled, and the order is completed.","The full twenty Demo U S D is assigned to the developer. A separate withdrawal is still required to receive the tokens."]),
('10  Withdraw to the fixed wallet','Provider',[(2,1386,1398,9),(2,1438,1450,9)],["The developer reconnects, checks the twenty token withdrawal balance, and signs Withdraw to my fixed wallet.","The application confirms withdrawal on chain. The developer's observed token balance increases from sixty four to eighty four."]),
('11  Verify the final ledger','Live chain read',[(2,1458,1474,18)],["The final ledger records twenty deposited and twenty withdrawn by the developer. Unallocated escrow and both pending balances are zero.","An independent read only query also confirms zero tokens in this escrow contract, and eighty four in the developer wallet."]),
('12  Keep the transaction evidence','Seven successful receipts',[(2,1484,1488,9),(3,0,9,9)],["The activity timeline preserves all seven transaction hashes, covering publication, funding, two deliveries, two approvals, and withdrawal.","Each receipt was independently queried and returned success. Full hashes and ledger numbers are included in the accompanying evidence report."]),
('Agree. Deliver. Get paid.','AccordPay',None,["To reproduce the flow, use your own Testnet wallets and a new order, following the included step by step guide.","AccordPay currently supports Testnet only. Demo U S D has no real dollar value. An unresponsive resolver can leave disputed funds locked."])
]
chapters=[list(c) for c in chapters]
chapters[0][3]=["AccordPay helps developers and overseas clients agree on scope and get paid by milestone.","This is a real two-stage order on Stellar Testnet, using Demo U S D test tokens."]
chapters[-1][3]=["Reproduce this flow with your own Testnet wallets and a new order, following the included guide.","Demo U S D has no real dollar value. An unresponsive resolver can leave disputed funds locked."]
chapters[7][3][0]=chapters[7][3][0].replace("an H T T P S evidence link","a secure evidence link")
(TEMP/'timeline.json').write_text(json.dumps(chapters,indent=2))
(OUT/'narration-en.txt').write_text('\n\n'.join(' '.join(x[3]) for x in chapters)+'\n')
SRT=[]
def stamp(t):
 ms=round(t*1000);return f'{ms//3600000:02}:{ms//60000%60:02}:{ms//1000%60:02},{ms%1000:03}'
def font(n,b=False):return ImageFont.truetype(BOLD if b else FONT,n)
def label(draw,xy,text,size=36,fill='#ffffff',bold=False):draw.text(xy,text,font=font(size,bold),fill=fill)
def wrapped(draw,xy,text,width,size,fill):
 words=text.split();lines=[];s=''
 for w in words:
  n=(s+' '+w).strip()
  if draw.textlength(n,font=font(size))>width and s:lines.append(s);s=w
  else:s=n
 if s:lines.append(s)
 for i,line in enumerate(lines):label(draw,(xy[0],xy[1]+i*(size+12)),line,size,fill)
 return len(lines)*(size+12)
for i,(title,role,shots,rows) in enumerate(chapters):
 for j,text in enumerate(rows):
  caption=text.replace('Demo U S D','DemoUSD').replace('H T T P S','HTTPS')
  SRT.append(f'{len(SRT)+1}\n{stamp(i*18+j*9)} --> {stamp(i*18+j*9+9)}\n'+textwrap.fill(caption,85)+'\n')
  im=Image.new('RGBA',(1920,1080),(0,0,0,0));dr=ImageDraw.Draw(im)
  dr.rectangle((0,0,1920,94),fill='#153e32');dr.rectangle((0,934,1920,1080),fill='#153e32')
  label(dr,(34,17),title,34,bold=True);label(dr,(34,59),role,22,fill='#c5d7ba')
  label(dr,(1300,22),'Stellar Testnet · Test asset',25)
  label(dr,(1300,60),'Real session · waits shortened',21,fill='#c5d7ba')
  # Captions are rendered separately at recognized sentence times.

  im.save(TEMP/f'overlay-{i:02}-{j}.png')
 if shots is None or i==13:
  im=Image.new('RGB',(1920,1080),'#f4f3eb');dr=ImageDraw.Draw(im)
  label(dr,(105,180),title,83,'#153e32',True)
  label(dr,(110,300),role,39,'#59725a')
  if i==0:
   for k,t in enumerate(['A fixed agreement','20 DemoUSD in escrow','Two milestone approvals','One verified withdrawal']):label(dr,(112,420+k*90),t,43,'#153e32')
  elif i==1:
   for k,t in enumerate(['Provider creates, delivers and withdraws','Client reviews, funds and approves','Both wallets use Stellar Testnet','Client holds at least 20 DemoUSD']):label(dr,(112,420+k*90),t,40,'#153e32')
  else:
   for k,t in enumerate(['7 / 7 transaction receipts confirmed SUCCESS','20 deposited  →  20 withdrawn','Escrow and pending balances  0','github.com/hwish39-byte/AccordPay']):label(dr,(112,420+k*90),t,40,'#153e32')
  if i==13:
   im=Image.new('RGB',(1920,1080),'#f4f3eb');dr=ImageDraw.Draw(im)
   label(dr,(110,155),'Independently verified Testnet receipts',50,'#153e32',True)
   label(dr,(110,225),'Action                 Ledger          Transaction hash',28,'#59725a')
   report=json.loads((ROOT/'docs/demo-video/recorded-evidence.json').read_text())
   for n,t in enumerate(report['transactions']):
    y=300+n*75
    label(dr,(110,y),t['action'],28,'#153e32',True)
    label(dr,(365,y),str(t['ledger']),27,'#153e32')
    label(dr,(545,y),t['hash'],23,'#153e32')
   label(dr,(110,854),'All seven receipts returned SUCCESS · Read-only RPC verification',30,'#153e32')
  im.save(TEMP/f'card-{i:02}.png')
(OUT/'accordpay-demo-en.srt').write_text('\n'.join(SRT))
(OUT/'edit-timeline.json').write_text(json.dumps(chapters,indent=2))

if __name__=='__main__':
 def render(i):
  title,role,shots,rows=chapters[i];base=TEMP/f'scene-{i:02}.mp4'
  args=['ffmpeg','-hide_banner','-loglevel','error','-y'];filters=[]
  if shots is None:
   args+=['-loop','1','-i',str(TEMP/f'card-{i:02}.png')];filters.append('[0:v]fps=30,format=yuv420p[base]');count=1
  else:
   for k,(source,start,end,duration) in enumerate(shots):
    name='01-agreement-draft-indexed.webm' if source==1 else '02-wallet-walkthrough-indexed.webm'
    if source==3:args+=['-loop','1','-t',str(end-start),'-i',str(TEMP/f'card-{i:02}.png')]
    else:args+=['-ss',str(start),'-t',str(end-start),'-i',str(TEMP.parent/name)]
    crop=',crop=iw:ih-105:0:0' if source==1 or (source==2 and start<200) else ''
    filters.append(f'[{k}:v]setpts=(PTS-STARTPTS)*{duration/(end-start)}{crop},scale=1920:840:force_original_aspect_ratio=decrease,pad=1920:840:(ow-iw)/2:(oh-ih)/2:color=0xf4f3eb,setsar=1,fps=30,trim=duration={duration},setpts=PTS-STARTPTS[v{k}]')
   count=len(shots)
   filters.append(''.join(f'[v{k}]' for k in range(count))+f'concat=n={count}:v=1:a=0,pad=1920:1080:0:94:color=0xf4f3eb[base]')
  for j in [0,1]:args+=['-loop','1','-i',str(TEMP/f'overlay-{i:02}-{j}.png')]
  filters += [f'[base][{count}:v]overlay=0:0:enable=\'lt(t,9)\'[a]',f'[a][{count+1}:v]overlay=0:0:enable=\'gte(t,9)\'[out]']
  args+=['-filter_complex',';'.join(filters),'-map','[out]','-t','18','-an','-c:v','libx264','-preset','veryfast','-crf','19','-threads','2','-pix_fmt','yuv420p',str(base)]
  subprocess.run(args,check=True);print('Rendered',i,flush=True)
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool:list(pool.map(render,range(len(chapters))))
 files=TEMP/'concat.txt';files.write_text('\n'.join(f"file '{TEMP/f'scene-{i:02}.mp4'}'" for i in range(len(chapters))))
 subprocess.run(['ffmpeg','-v','error','-y','-f','concat','-safe','0','-i',str(files),'-c','copy','-movflags','+faststart',str(TEMP/'picture-master.mp4')],check=True)
