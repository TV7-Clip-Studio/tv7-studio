import {outputFrames} from "./cutaways";
import {personalities,type Personality} from './personality';
import PlanEditor from './PlanEditor';
import type {ReactNode} from 'react';
import {useState} from 'react';
import {Player} from '@remotion/player';
import {RemixComposition} from './Composition';
import {treatments,type RemixProps,type Treatment} from './model';
import {defaultRemixSettings,effectPresets,type RemixSettings} from './settings';
import {artPacks} from './art';
export default function RemixStudio({input,create,change,prepare,busy,apply,direct,assetLibrary}:{input:RemixProps;create:(t:Treatment,s:RemixSettings)=>Promise<void>;change:(s:RemixSettings)=>void;prepare:()=>Promise<void>;busy:boolean;apply?:()=>Promise<void>;direct:()=>Promise<void>;assetLibrary?:ReactNode}) {
 const [open,setOpen]=useState(false);
 const [running,setRunning]=useState(false);
 const [status,setStatus]=useState('');
 const settings=input.settings??defaultRemixSettings(input.treatment);
 const selectedPreset=Object.entries(effectPresets).find(([,p])=>Object.entries({...defaultRemixSettings(p.patch.treatment),...p.patch}).filter(([key])=>!['artPack','artIntensity','stickerSize','stickerDensity','palette'].includes(key)).every(([key,value])=>(settings[key as keyof RemixSettings]??defaultRemixSettings()[key as keyof RemixSettings])===value))?.[0]??"custom";
 const locked=busy||running;
 const patch=(value:Partial<RemixSettings>)=>change({...settings,...value});
 async function run(list:Treatment[]) {if(locked)return;setRunning(true);try {for(const t of list){setStatus(`Creating ${treatments[t].name}…`);await create(t,{...settings,treatment:t});}setStatus('Remixes saved in this project.');}catch(error){setStatus(error instanceof Error?error.message:'Remix failed. Try again.');}finally{setRunning(false);}}
 function percent(key:'intensity'|'backgroundIntensity'|'soundVolume'|'dialogueVolume'|'artIntensity'|'stickerSize',label:string) {
  return <label className="remix-slider">{label}<output>{(settings[key]??50)}%</output><input aria-label={label} type="range" min="0" max="100" step="5" aria-valuetext={`${(settings[key]??50)}%`} value={settings[key]??50} onChange={e=>patch({[key]:Number(e.target.value)})}/></label>;
 }
 return <section className="render-review"><div className="render-review-heading"><div><span className="kicker">REMIX LAB</span><h3>AI remix director</h3></div><button className="secondary" disabled={locked} onClick={()=>setOpen(!open)} aria-expanded={open}>{open?'Close':'Remix'}</button></div>{open&&<>
 <p>AI chooses timed edits from the transcript, using full-frame meme clips, local sounds, reaction cards and visual tools. It does not inspect video frames. Transcript text is sent through TV7 cloud AI.</p> <fieldset disabled={locked}><legend>VJ personality</legend>
 <label>Personality<select value={settings.personality??""} onChange={e=>{
   const personality=(e.target.value||undefined) as Personality|undefined;
   patch(personality ? {personality,palette:personalities[personality].palette} : {personality});
 }}>
   <option value="">Custom</option>
   {Object.entries(personalities).map(([id,voice])=><option key={id} value={id}>{voice.label}</option>)}
 </select></label>
 {settings.personality&&<><p className="note">{personalities[settings.personality].direction}</p>
 <label>Director intensity <output>{settings.personalityIntensity??50}%</output>
 <input type="range" min="0" max="100" step="5" value={settings.personalityIntensity??50}
 onChange={e=>patch({personalityIntensity:Number(e.target.value)})}/></label></>}
 </fieldset>
<button className="primary" disabled={locked} onClick={async()=>{setRunning(true);setStatus('Directing this clip…');try{await direct();setStatus('AI edit plan ready. Preview, edit, then render changes.');}catch(e){setStatus(String(e));}finally{setRunning(false);}}}>{settings.plan?'Regenerate AI edit plan':'Generate AI edit plan'}</button>
 {assetLibrary}<p>Preview changes live. Shuffle fills these controls automatically. Change any setting, then render changes. The original stays available.</p>
 <div className="remix-layout"><Player component={RemixComposition} inputProps={{...input,treatment:settings.treatment,settings}} durationInFrames={outputFrames(input.duration,settings.plan)} fps={30} compositionWidth={1080} compositionHeight={1920} controls style={{width:270,maxWidth:'100%'}}/>
 <div className="remix-controls">{settings.plan&&<PlanEditor plan={settings.plan} assets={input.cutaways} duration={input.duration} disabled={locked} lockedCueIds={settings.lockedCueIds}
 toggleCueLock={id=>{
   const ids=settings.lockedCueIds??[];
   patch({lockedCueIds:ids.includes(id)?ids.filter(value=>value!==id):[...ids,id]});
 }} change={plan=>patch({plan,lockedCueIds:settings.lockedCueIds?.filter(id=>plan.events.some(cue=>cue.id===id))})}/>}{settings.plan&&<fieldset disabled={locked}><legend>Base appearance</legend><div className="remix-options"><label>Look<select value={settings.treatment} onChange={e=>patch({treatment:e.target.value as Treatment})}>{Object.entries(treatments).map(([id,t])=><option key={id} value={id}>{t.name}</option>)}</select></label><label>Accent<select value={settings.palette??'yellow'} onChange={e=>patch({palette:e.target.value as RemixSettings['palette']})}>{['yellow','cyan','pink','lime','orange'].map(p=><option key={p} value={p}>{p}</option>)}</select></label></div></fieldset>}{!settings.plan&&<details><summary>Base look and manual effects</summary><fieldset disabled={locked}><legend>Look and rhythm</legend>
 <label>Artistic pack<select value={settings.artPack??'none'} onChange={e=>patch({artPack:e.target.value as RemixSettings['artPack'],treatment:e.target.value==='collage'?'editorial':e.target.value==='neon'?'retro':'comedy'})}>{Object.entries(artPacks).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select></label>
 {percent('artIntensity','Graphic intensity')}{percent('stickerSize','Sticker size')}
 <label>Meaning-based stickers<select value={settings.stickerDensity??'sparse'} onChange={e=>patch({stickerDensity:e.target.value as RemixSettings['stickerDensity']})}><option value="off">Off</option><option value="sparse">Sparse · spoken keywords</option><option value="normal">Normal · phrase context</option></select></label>
 <label>Accent palette<select value={settings.palette??''} onChange={e=>patch({palette:e.target.value as RemixSettings['palette']})}><option value="">Original accent</option>{['yellow','cyan','pink','lime','orange'].map(p=><option key={p} value={p}>{p}</option>)}</select></label>
 <label>Quick preset<select aria-label="Remix quick preset" value={selectedPreset} onChange={e=>{const p=effectPresets[e.target.value as keyof typeof effectPresets];if(p)change({...defaultRemixSettings(p.patch.treatment),...p.patch,artPack:settings.artPack,artIntensity:settings.artIntensity,stickerSize:settings.stickerSize,stickerDensity:settings.stickerDensity,palette:settings.palette,personality:settings.personality,personalityIntensity:settings.personalityIntensity});}}><option value="custom">Custom settings</option>{Object.entries(effectPresets).map(([key,p])=><option key={key} value={key}>{p.label}</option>)}</select></label>
 <div className="remix-options"><label>Appearance<select value={settings.treatment} onChange={e=>patch({treatment:e.target.value as Treatment})}>{Object.entries(treatments).map(([t,p])=><option key={t} value={t}>{p.name}</option>)}</select></label>
 <label>Visual effect<select value={settings.effect} onChange={e=>patch({effect:e.target.value as RemixSettings['effect']})}><option value="none">None</option><option value="impact">Impact zoom</option><option value="glitch">RGB glitch</option><option value="shockwave">Shockwave</option><option value="freeze">Freeze-frame sting</option><option value="whip">Whip motion</option></select></label></div>
 {percent('intensity','Effect intensity')}
 <div className="remix-options"><label>Breathing room<select value={settings.breathingRoom??3} onChange={e=>patch({breathingRoom:Number(e.target.value)})}><option value="2">2 clean seconds</option><option value="3">3 clean seconds</option><option value="4">4 clean seconds</option></select></label><label>Effect frequency<select value={settings.frequency} onChange={e=>patch({frequency:e.target.value as RemixSettings['frequency']})}><option value="sparse">Sparse</option><option value="medium">Medium</option><option value="frequent">Frequent</option></select></label>
 <label>Effect length<select value={settings.durationMs} onChange={e=>patch({durationMs:Number(e.target.value)})}><option value={150}>150 ms · snap</option><option value={300}>300 ms · punch</option><option value={500}>500 ms · swell</option></select></label></div>
 <label>Background<select value={settings.background} onChange={e=>patch({background:e.target.value as RemixSettings['background']})}><option value="blur">Blurred footage</option><option value="tunnel">Audio-reactive tunnel</option><option value="kaleidoscope">Audio-reactive kaleidoscope</option></select></label>
 {percent('backgroundIntensity','Background intensity')}
 </fieldset><fieldset disabled={locked}><legend>Sound mix</legend><label>Sound accent<select value={settings.sound} onChange={e=>patch({sound:e.target.value as RemixSettings['sound']})}><option value="none">None</option><option value="impact">Impact hit</option><option value="digital">Digital zap</option><option value="sweep">Synth sweep</option></select></label>
 {percent('soundVolume','Sound effect volume')}{percent('dialogueVolume','Dialogue volume')}
 <p className="note">Short bursts follow phrase starts, with clean opening and closing moments. Breathing room pauses visual effects, backgrounds and sound accents; dialogue and captions continue. Dialogue has automatic mix headroom. Captions stay clear of visual effects.</p></fieldset></details>}
 <div className="copy-actions">{apply&&<button className="primary" disabled={locked||!input.words.length} onClick={async()=>{setRunning(true);try{await apply();setStatus('Changes rendered.');}catch(e){setStatus(String(e));}finally{setRunning(false);}}}>Render changes</button>}{!settings.plan&&<><button className="primary" disabled={locked||!input.words.length} onClick={()=>void run([settings.treatment])}>{locked?'Creating remix…':'Create configured remix'}</button><button className="secondary" disabled={locked||!input.words.length} onClick={()=>void run(Object.keys(treatments) as Treatment[])}>Create all 3 looks</button></>}</div><p role="status">{status}</p>{!input.words.length&&<p>Load word timing to preview and export this clip. <button className="secondary" disabled={locked} onClick={()=>void prepare()}>Generate word timing</button></p>}
 </div></div></>}</section>;
}
