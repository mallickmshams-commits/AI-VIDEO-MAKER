/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useRef, useEffect, ChangeEvent } from 'react';
import { 
  Plus, 
  Video, 
  Image as ImageIcon, 
  Mic, 
  Music, 
  Settings, 
  Play, 
  Pause, 
  Download, 
  Type, 
  Trash2,
  Maximize2,
  Clock,
  Layers,
  Sparkles,
  ChevronRight,
  ChevronDown,
  Wand2,
  MonitorPlay,
  Monitor
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { AIService, VideoClip, VideoProject, VideoResolution, AspectRatio } from './services/aiService';

const aiService = AIService.getInstance();

export default function App() {
  const [project, setProject] = useState<VideoProject>({
    id: '1',
    name: 'Untitled Project',
    resolution: VideoResolution.R1080P,
    aspectRatio: AspectRatio.A16_9,
    clips: []
  });

  const [activeTab, setActiveTab] = useState<'text' | 'image' | 'audio' | 'settings'>('text');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState('');

  const videoRef = useRef<HTMLVideoElement>(null);
  const [previewClip, setPreviewClip] = useState<VideoClip | null>(null);
  const [subtitles, setSubtitles] = useState<{time: number, text: string}[]>([]);

  // Handle Play/Pause
  const togglePlay = () => {
    if (videoRef.current) {
      if (isPlaying) videoRef.current.pause();
      else videoRef.current.play();
      setIsPlaying(!isPlaying);
    }
  };

  // Generation Handlers
  const handleGenerateTextToVideo = async (prompt: string) => {
    setIsGenerating(true);
    setGenerationProgress('Synthesizing frames...');
    try {
      const videoUrl = await aiService.generateVideoFromText(prompt, project.resolution, project.aspectRatio);
      const subs = await aiService.generateSubtitles(prompt);
      setSubtitles(subs);
      addClipToTimeline(videoUrl, prompt);
    } catch (error) {
      handleError(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateImageToVideo = async (file: File, prompt: string) => {
    setIsGenerating(true);
    setGenerationProgress('Mapping textures...');
    try {
      const base64 = await fileToBase64(file);
      const videoUrl = await aiService.generateVideoFromImage(base64, prompt, project.resolution, project.aspectRatio);
      const subs = await aiService.generateSubtitles(prompt);
      setSubtitles(subs);
      addClipToTimeline(videoUrl, prompt);
    } catch (error) {
      handleError(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleGenerateAudio = async (type: 'music' | 'voice', input: string) => {
    setIsGenerating(true);
    setGenerationProgress(type === 'music' ? 'Composing Lyria...' : 'Generating tts...');
    try {
      const url = type === 'music' ? await aiService.generateMusic(input) : await aiService.generateVoiceover(input);
      // For audio, we'll currenty just download it or play it as a preview
      const a = document.createElement('a'); 
      a.href = url;
      a.download = `${type}-${Date.now()}.wav`;
      a.click();
      alert(`${type.toUpperCase()} generated and added to master track.`);
    } catch (error) {
      handleError(error);
    } finally {
      setIsGenerating(false);
    }
  };

  const addClipToTimeline = (url: string, prompt: string) => {
    const newClip: VideoClip = {
      id: Math.random().toString(36).substr(2, 9),
      type: 'ai-generated',
      src: url,
      thumbnail: url,
      duration: 5,
      prompt: prompt,
      startTime: project.clips.reduce((acc, c) => acc + c.duration, 0)
    };
    setProject(prev => ({ ...prev, clips: [...prev.clips, newClip] }));
    setPreviewClip(newClip);
  };

  const handleError = (error: any) => {
    console.error(error);
    alert('Operation failed. Please ensure you have selected a valid API key in Settings.');
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve((reader.result as string).split(',')[1]);
      reader.onerror = error => reject(error);
    });
  };

  return (
    <div className="flex h-screen w-full bg-[#050505] text-slate-100 font-sans overflow-hidden relative">
      {/* Dynamic Background Blobs */}
      <div className="absolute inset-0 z-0 pointer-events-none overflow-hidden">
        <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-600/10 rounded-full blur-[120px]" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-violet-600/10 rounded-full blur-[120px]" />
      </div>

      {/* Sidebar - Tools */}
      <nav className="w-16 border-r border-white/10 flex flex-col items-center py-6 gap-8 backdrop-blur-xl bg-white/5 shrink-0 z-10">
        <div className="p-2 bg-gradient-to-br from-indigo-500 to-violet-500 rounded-lg shadow-lg shadow-indigo-500/20 mb-4 cursor-pointer hover:scale-110 transition-transform">
          <Sparkles className="w-6 h-6 text-white" />
        </div>
        
        <ToolIcon icon={Video} active={activeTab === 'text'} onClick={() => setActiveTab('text')} label="Text to Video" />
        <ToolIcon icon={ImageIcon} active={activeTab === 'image'} onClick={() => setActiveTab('image')} label="Image to Video" />
        <ToolIcon icon={Mic} active={activeTab === 'audio'} onClick={() => setActiveTab('audio')} label="Audio & VO" />
        <ToolIcon icon={Settings} active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} label="Studio Config" />

        <div className="mt-auto">
          <ToolIcon icon={Download} onClick={() => alert('Exporting shared build...')} label="Export Project" />
        </div>
      </nav>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col relative overflow-hidden z-10">
        {/* Top Header */}
        <header className="h-14 border-b border-white/10 flex items-center justify-between px-6 backdrop-blur-xl bg-white/5 shrink-0">
          <div className="flex items-center gap-3">
            <h1 className="text-sm font-semibold tracking-tight text-white">{project.name}</h1>
            <span className="text-[10px] uppercase tracking-widest text-slate-500 font-mono">VISIONARY_AI_v1.0</span>
          </div>
          <div className="flex items-center gap-4">
             <div className="flex items-center gap-2 px-3 py-1 bg-white/5 rounded-full border border-white/10">
               <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
               <span className="text-[11px] font-mono text-slate-400 uppercase tracking-tighter">Engine Ready</span>
             </div>
             <button 
                onClick={() => (window as any).aistudio?.openSelectKey()}
                className="flex items-center gap-2 px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-lg shadow-lg shadow-indigo-500/20 transition-all">
               <Wand2 className="w-3.5 h-3.5" />
               Configure Key
             </button>
          </div>
        </header>

        {/* Workspace Split */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left Panel - Tab Content */}
          <div className="w-80 border-r border-white/10 bg-white/5 backdrop-blur-xl flex flex-col overflow-y-auto shrink-0 shadow-2xl">
            <AnimatePresence mode="wait">
              <motion.div
                key={activeTab}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 10 }}
                className="p-6"
              >
                {activeTab === 'text' && <TextVideoPanel onGenerate={handleGenerateTextToVideo} isGenerating={isGenerating} />}
                {activeTab === 'image' && <ImageVideoPanel onGenerate={handleGenerateImageToVideo} isGenerating={isGenerating} />}
                {activeTab === 'audio' && <AudioPanel onGenerate={handleGenerateAudio} isGenerating={isGenerating} />}
                {activeTab === 'settings' && <SettingsPanel project={project} setProject={setProject} />}
              </motion.div>
            </AnimatePresence>
          </div>

          {/* Center - Preview */}
          <div className="flex-1 bg-black/20 flex flex-col relative p-4 md:p-8 overflow-y-auto backdrop-blur-md">
            <div 
              className={`relative mx-auto bg-black shadow-2xl rounded-2xl overflow-hidden flex items-center justify-center transition-all duration-500 border border-white/10 group`}
              style={{
                width: '100%',
                maxWidth: project.aspectRatio === AspectRatio.A16_9 ? '800px' : project.aspectRatio === AspectRatio.A9_16 ? '360px' : '600px',
                aspectRatio: project.aspectRatio === AspectRatio.A16_9 ? '16/9' : project.aspectRatio === AspectRatio.A9_16 ? '9/16' : '1/1'
              }}
            >
              {previewClip ? (
                <video 
                  key={previewClip.id}
                  ref={videoRef}
                  src={previewClip.src}
                  className="w-full h-full object-contain"
                  autoPlay={isPlaying}
                  controls={false}
                  onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                  onEnded={() => setIsPlaying(false)}
                />
              ) : (
                <div className="flex flex-col items-center gap-4 opacity-10">
                  <MonitorPlay className="w-16 h-16" />
                  <span className="font-mono text-xs tracking-[0.4em] uppercase">Visionary Render Hub</span>
                </div>
              )}

              {/* Subtitles Overlay */}
              <div className="absolute bottom-10 left-0 right-0 flex justify-center pointer-events-none z-10 font-sans">
                <AnimatePresence>
                  {subtitles.find(s => Math.abs(s.time - currentTime) < 1) && (
                    <motion.div 
                      key={subtitles.find(s => Math.abs(s.time - currentTime) < 1)?.text}
                      initial={{ opacity: 0, scale: 0.9, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.9, y: -10 }}
                      className="bg-black/60 backdrop-blur-md px-5 py-2 rounded-xl text-sm text-white font-semibold shadow-2xl border border-white/10"
                    >
                      {subtitles.find(s => Math.abs(s.time - currentTime) < 1)?.text}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>

              {/* Progress Overlay */}
              {isGenerating && (
                <div className="absolute inset-0 bg-black/60 backdrop-blur-xl flex flex-col items-center justify-center z-50">
                  <div className="w-64 h-[1px] bg-white/10 rounded-full overflow-hidden mb-6">
                    <motion.div 
                      className="h-full bg-indigo-500 shadow-[0_0_20px_#6366f1]"
                      animate={{ x: [-256, 256] }}
                      transition={{ duration: 1.5, repeat: Infinity, ease: "easeInOut" }}
                    />
                  </div>
                  <motion.span 
                    initial={{ opacity: 0 }} animate={{ opacity: 1 }}
                    className="text-[11px] font-mono uppercase tracking-[0.3em] text-indigo-400"
                  >
                    {generationProgress}
                  </motion.span>
                </div>
              )}
            </div>

            {/* Playback Controls */}
            <div className="mt-8 max-w-4xl w-full mx-auto flex flex-col gap-6">
              <div className="flex items-center justify-between border-t border-white/5 pt-6">
                <div className="flex items-center gap-6">
                  <motion.button 
                    whileHover={{ scale: 1.05 }} whileTap={{ scale: 0.95 }}
                    onClick={togglePlay} 
                    className="p-5 bg-white text-black rounded-full shadow-2xl hover:bg-slate-100 transition-colors"
                  >
                    {isPlaying ? <Pause fill="black" size={24} /> : <Play fill="black" size={24} />}
                  </motion.button>
                  <div className="flex flex-col gap-1">
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Master Studio Clock</span>
                    <span className="text-2xl font-mono tracking-tighter text-white font-semibold">
                      {formatTime(currentTime)} <span className="text-slate-600 font-light">/ {formatTime(previewClip?.duration || 0)}</span>
                    </span>
                  </div>
                </div>

                <div className="flex gap-3">
                  <button className="flex items-center gap-2 px-4 py-2 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all text-xs font-bold tracking-tight text-white backdrop-blur-md">
                    <Layers className="w-4 h-4 text-indigo-400" />
                    Overlays
                  </button>
                  <button className="p-2.5 bg-white/5 border border-white/10 rounded-xl hover:bg-white/10 transition-all text-white backdrop-blur-md">
                    <Maximize2 className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Bottom - Timeline */}
        <footer className="h-44 border-t border-white/10 bg-white/5 backdrop-blur-2xl flex flex-col shrink-0">
          <div className="h-10 border-b border-white/5 flex items-center px-6 gap-6 shrink-0 bg-white/5">
            <span className="text-[10px] font-bold text-slate-400 flex items-center gap-2 tracking-[0.2em] uppercase">
              <Layers className="w-3.5 h-3.5 text-indigo-500" /> Sequencing Studio
            </span>
            <div className="flex gap-8">
               <span className="text-[10px] uppercase font-bold tracking-widest text-indigo-400 cursor-pointer transition-colors border-b border-indigo-500">Video_V1</span>
               <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:text-white cursor-pointer transition-colors">Audio_A1</span>
               <span className="text-[10px] uppercase font-bold tracking-widest text-slate-500 hover:text-white cursor-pointer transition-colors">Track_S1</span>
            </div>
          </div>
          
          <div className="flex-1 flex overflow-x-auto p-4 gap-3 bg-white/5 no-scrollbar">
            {project.clips.length === 0 ? (
               <div className="flex-1 flex items-center justify-center border border-dashed border-white/10 rounded-2xl bg-black/20">
                  <span className="text-[11px] font-mono tracking-[0.3em] uppercase text-slate-600">Awaiting Cinematic Input</span>
               </div>
            ) : (
              project.clips.map((clip, idx) => (
                <motion.div 
                  initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  key={clip.id}
                  className={`relative flex-shrink-0 h-full w-64 bg-slate-900 border transition-all cursor-pointer group rounded-xl overflow-hidden ${previewClip?.id === clip.id ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-white/10 hover:border-white/20'}`}
                  onClick={() => setPreviewClip(clip)}
                >
                  <img src={clip.thumbnail} className="w-full h-full object-cover opacity-70 group-hover:opacity-90 transition-opacity" />
                  <div className="absolute inset-0 bg-gradient-to-tr from-black/90 via-black/10 to-transparent" />
                  <div className="absolute top-2 left-2 flex items-center gap-2 bg-indigo-600/80 backdrop-blur-sm px-1.5 py-0.5 rounded text-[8px] font-bold text-white uppercase tracking-tighter">
                     CLIP {String(idx+1).padStart(2,'0')}
                  </div>
                  <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end">
                    <span className="text-[10px] font-medium text-white truncate max-w-[160px]">{clip.prompt || 'New Sequence'}</span>
                    <span className="text-[10px] font-mono text-indigo-400 font-bold bg-black/40 px-1 rounded">{clip.duration}.0s</span>
                  </div>
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setProject(prev => ({ ...prev, clips: prev.clips.filter(c => c.id !== clip.id) }));
                      if (previewClip?.id === clip.id) setPreviewClip(null);
                    }}
                    className="absolute top-2 right-2 p-1.5 bg-black/60 hover:bg-red-500 text-white rounded-lg transition-all opacity-0 group-hover:opacity-100"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </motion.div>
              ))
            )}
            {project.clips.length > 0 && (
              <button 
                onClick={() => alert(`Mastering ${project.clips.length} sequences...`)}
                className="flex-shrink-0 w-32 h-full border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center gap-3 hover:bg-white/5 hover:border-indigo-500/30 transition-all group relative overflow-hidden"
              >
                <div className="p-3 bg-white/5 rounded-full group-hover:bg-indigo-500/20 transition-all">
                  <Download className="w-5 h-5 text-slate-500 group-hover:text-indigo-400" />
                </div>
                <span className="text-center text-[9px] uppercase tracking-[0.2em] text-slate-500 group-hover:text-indigo-300 font-bold px-2">Final Export</span>
              </button>
            )}
          </div>
        </footer>
      </main>
    </div>
  );
}

// --- Specialized Components ---

function ToolIcon({ icon: Icon, active, onClick, label }: any) {
  return (
    <button 
      onClick={onClick}
      className={`group relative flex flex-col items-center justify-center w-12 h-12 rounded-xl transition-all duration-300 ${active ? 'bg-indigo-600/10 text-indigo-400 shadow-[inset_0_0_20px_rgba(99,102,241,0.2)] border border-indigo-500/20' : 'text-slate-500 hover:text-white hover:bg-white/5'}`}
    >
      <Icon className={`w-5 h-5 ${active ? 'animate-in zoom-in duration-500' : ''}`} />
      <span className="absolute left-[calc(100%+16px)] bg-indigo-600 text-white text-[10px] py-1.5 px-3 font-bold rounded-lg opacity-0 group-hover:opacity-100 transition-all scale-90 group-hover:scale-100 pointer-events-none z-50 shadow-2xl whitespace-nowrap">
        {label}
      </span>
      {active && <div className="absolute right-[-1px] top-1/4 bottom-1/4 w-[3px] bg-indigo-500 rounded-full shadow-[0_0_10px_#6366f1]" />}
    </button>
  );
}

function TextVideoPanel({ onGenerate, isGenerating }: any) {
  const [prompt, setPrompt] = useState('');
  const [mocapFile, setMocapFile] = useState<string | null>(null);

  const handleMocapUpload = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files?.[0]) setMocapFile(e.target.files[0].name);
  };

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-bold text-white uppercase tracking-[0.3em] flex items-center gap-2">
          <Monitor className="w-4 h-4 text-indigo-400" /> AI Synth Engine
        </h2>
        <p className="text-[10px] text-slate-500 leading-relaxed font-mono uppercase tracking-tighter">Transform language into cinematic data</p>
      </div>

      <textarea 
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="A galactic nebula swirling with crystalline structures, ethereal lighting, slow panning camera, 8k hyper-detailed..."
        className="w-full h-52 bg-black/40 border border-white/10 rounded-2xl p-5 text-sm text-slate-100 focus:outline-none focus:border-indigo-500/50 transition-all resize-none placeholder:text-slate-800 font-sans leading-relaxed"
      />

      <div className="bg-white/5 p-4 rounded-2xl border border-white/10 flex flex-col gap-3">
        <span className="text-[9px] font-bold text-slate-500 uppercase tracking-widest flex items-center gap-2">
          <Layers className="w-3.5 h-3.5 text-violet-400" /> MoCap Data Attachment
        </span>
        <div className="relative h-10 flex items-center px-4 bg-black/40 rounded-xl border border-white/5 hover:border-white/10 transition-colors">
           <span className="text-[10px] text-slate-400 truncate">{mocapFile ? `Sequence: ${mocapFile}` : 'Upload FBX/BVH sequence...'}</span>
           <input type="file" onChange={handleMocapUpload} className="absolute inset-0 opacity-0 cursor-pointer" />
           <Plus className="w-4 h-4 text-indigo-400 ml-auto" />
        </div>
      </div>

      <motion.button 
        whileTap={{ scale: 0.97 }}
        disabled={isGenerating || !prompt}
        onClick={() => onGenerate(prompt + (mocapFile ? " [Following motion capture sequence]" : ""))}
        className="w-full py-4 bg-indigo-600 hover:bg-slate-100 disabled:bg-white/5 disabled:text-slate-700 text-white hover:text-black text-sm font-black uppercase tracking-[0.15em] rounded-2xl flex items-center justify-center gap-3 transition-all shadow-xl shadow-indigo-900/20"
      >
        {isGenerating ? <Clock className="w-4 h-4 animate-spin text-white" /> : <Sparkles className="w-4 h-4" />}
        {isGenerating ? 'Synthesizing...' : 'Generate Scene'}
      </motion.button>


      <div className="space-y-3">
        <span className="text-[9px] font-bold text-zinc-600 uppercase tracking-widest block px-1">Global Presets</span>
        <div className="grid grid-cols-2 gap-2">
          {['Cyber_Neo', 'Analog_Cinema', 'Fluid_Anime', 'Photo_RAW'].map(s => (
            <button key={s} onClick={() => setPrompt(p => p + (p ? ' ' : '') + s)} className="text-[9px] py-1.5 bg-zinc-950 border border-zinc-900 rounded-md text-zinc-500 hover:text-zinc-200 hover:border-zinc-700 transition-all">
              {s.replace('_', ' ')}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

function ImageVideoPanel({ onGenerate, isGenerating }: any) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [prompt, setPrompt] = useState('');

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-bold text-white uppercase tracking-[0.3em] flex items-center gap-2">
          <ImageIcon className="w-4 h-4 text-indigo-400" /> Raster Reference
        </h2>
        <p className="text-[10px] text-slate-500 leading-relaxed font-mono uppercase tracking-tighter">Seed motion from static concepts</p>
      </div>

      <div className="relative group aspect-square bg-black/40 border-2 border-dashed border-white/5 rounded-3xl flex flex-col items-center justify-center gap-4 cursor-pointer hover:bg-white/5 transition-all overflow-hidden border-spacing-4 backdrop-blur-md">
        {selectedFile ? (
          <img src={URL.createObjectURL(selectedFile)} className="w-full h-full object-cover" />
        ) : (
          <>
            <div className="p-5 bg-white/5 rounded-full group-hover:scale-110 transition-transform">
              <Plus className="w-8 h-8 text-slate-600" />
            </div>
            <div className="flex flex-col items-center gap-1">
              <span className="text-[10px] uppercase font-black tracking-[0.2em] text-slate-500">Attach Asset</span>
              <span className="text-[8px] uppercase tracking-widest text-slate-700 px-3">PNG / JPG Master</span>
            </div>
          </>
        )}
        <input 
          type="file" 
          accept="image/*"
          onChange={(e) => e.target.files && setSelectedFile(e.target.files[0])}
          className="absolute inset-0 opacity-0 cursor-pointer" 
        />
        {selectedFile && (
          <button onClick={() => setSelectedFile(null)} className="absolute top-4 right-4 p-2 bg-black/80 rounded-full text-white hover:bg-indigo-600 transition-all shadow-xl">
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      <textarea 
        value={prompt}
        onChange={(e) => setPrompt(e.target.value)}
        placeholder="Kinematic path: orbital camera swing, character hair blowing in wind..."
        className="w-full h-28 bg-black/40 border border-white/10 rounded-2xl p-5 text-sm text-slate-200 focus:outline-none focus:border-indigo-500/50 transition-all resize-none font-mono"
      />

      <button 
        disabled={isGenerating || !selectedFile}
        onClick={() => onGenerate(selectedFile, prompt)}
        className="w-full py-4 bg-indigo-600 hover:bg-slate-100 disabled:bg-white/5 disabled:text-slate-800 text-white hover:text-black text-xs font-black uppercase tracking-[0.2em] rounded-2xl flex items-center justify-center gap-3 transition-all shadow-2xl shadow-indigo-900/20"
      >
        <MonitorPlay className="w-4 h-4" />
        Execute Animation
      </button>
    </div>
  );
}

function AudioPanel({ onGenerate, isGenerating }: any) {
  const [voText, setVoText] = useState('');
  const [musicPrompt, setMusicPrompt] = useState('');
  const [lipSync, setLipSync] = useState(false);

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-bold text-white uppercase tracking-[0.3em] flex items-center gap-2">
          <Mic className="w-5 h-5 text-indigo-400" /> Acoustic Synthesis
        </h2>
        <p className="text-[10px] text-slate-500 leading-relaxed font-mono uppercase tracking-tighter">Neural TTS and cinematic scoring</p>
      </div>

      <div className="space-y-8">
        {/* Voiceover Section */}
        <div className="p-6 bg-white/5 border border-white/10 rounded-[2rem] flex flex-col gap-5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em] flex items-center gap-3"><Mic className="w-4 h-4 text-indigo-500" /> Neural Script</span>
            <div className="flex items-center gap-3">
               <span className="text-[8px] text-slate-600 font-bold uppercase tracking-widest">Lip_Sync</span>
               <button 
                onClick={() => setLipSync(!lipSync)}
                className={`w-9 h-5 rounded-full p-1 transition-colors ${lipSync ? 'bg-indigo-500 shadow-[0_0_10px_#6366f1]' : 'bg-zinc-800'}`}
               >
                 <div className={`w-3 h-3 bg-white rounded-full transition-transform ${lipSync ? 'translate-x-4' : 'translate-x-0'}`} />
               </button>
            </div>
          </div>
          <textarea 
            value={voText}
            onChange={(e) => setVoText(e.target.value)}
            placeholder="Enter script for neural interpretation..." 
            className="bg-transparent text-sm text-slate-100 placeholder:text-slate-800 outline-none h-32 resize-none w-full font-mono border-b border-white/5 pb-3 overflow-y-auto no-scrollbar" 
          />
          <div className="flex justify-between items-center bg-black/40 p-3 rounded-xl border border-white/5">
            <select className="bg-transparent text-[10px] font-black text-slate-500 uppercase p-1 outline-none">
              <option>SYNTH: Kore (M)</option>
              <option>SYNTH: Puck (F)</option>
              <option>SYNTH: Lyra (Soft)</option>
            </select>
            <button 
              disabled={isGenerating || !voText}
              onClick={() => onGenerate('voice', voText + (lipSync ? " [LIP_SYNC_ACTIVE]" : ""))}
              className="px-5 py-2 bg-indigo-600 text-[10px] font-black text-white rounded-lg hover:bg-white hover:text-black tracking-[0.2em] disabled:opacity-20 transition-all"
            >
              COMPILE
            </button>
          </div>
        </div>

        {/* Music Section */}
        <div className="p-6 bg-white/5 border border-white/10 rounded-[2rem] flex flex-col gap-5 shadow-2xl backdrop-blur-xl">
          <div className="flex items-center gap-3">
            <Music className="w-5 h-5 text-indigo-400" />
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-[0.25em]">Score Composer</span>
          </div>
          <input 
            value={musicPrompt}
            onChange={(e) => setMusicPrompt(e.target.value)}
            placeholder="Prompt: Heavy Brass, Dark Ambient..." 
            className="bg-transparent text-sm text-slate-100 placeholder:text-slate-800 outline-none w-full font-mono border-b border-white/5 pb-3" 
          />
          <button 
            disabled={isGenerating || !musicPrompt}
            onClick={() => onGenerate('music', musicPrompt)}
            className="w-full py-4 bg-indigo-500/10 text-indigo-400 border border-indigo-500/20 rounded-2xl text-[10px] font-black uppercase tracking-[0.4em] hover:bg-indigo-500 hover:text-white active:scale-[0.98] transition-all disabled:opacity-10"
          >
            Synthesize Lyria
          </button>
        </div>
      </div>
    </div>
  );
}

function SettingsPanel({ project, setProject }: any) {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-2">
        <h2 className="text-xs font-bold text-white uppercase tracking-[0.3em] flex items-center gap-2">
          <Settings className="w-4 h-4 text-slate-500" /> Core Protocols
        </h2>
        <p className="text-[10px] text-slate-500 font-mono uppercase tracking-tighter">Configure hardware and optic parity</p>
      </div>

      <div className="space-y-10">
        <div className="flex flex-col gap-5">
          <label className="text-[10px] font-black text-slate-600 uppercase tracking-[0.4em]">Vertical Grade</label>
          <div className="grid grid-cols-1 gap-3">
            {[VideoResolution.R720P, VideoResolution.R1080P, VideoResolution.R4K].map(r => (
              <button 
                key={r}
                onClick={() => setProject({ ...project, resolution: r })}
                className={`py-4 flex justify-between px-6 text-[11px] font-mono rounded-2xl border transition-all ${project.resolution === r ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400 shadow-[0_0_30px_rgba(99,102,241,0.1)]' : 'bg-black/20 border-white/5 text-slate-600'}`}
              >
                <span className="font-bold">{r.toUpperCase()}</span>
                <span className="opacity-40 uppercase tracking-tighter">{r === VideoResolution.R4K ? 'Cinematic_Tier' : 'Draft_Mode'}</span>
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-5">
          <label className="text-[10px] font-black text-slate-600 uppercase tracking-[0.4em]">Optic Ratio</label>
          <div className="grid grid-cols-3 gap-4">
            {[
              { val: AspectRatio.A16_9, label: '16:9', desc: 'Film' },
              { val: AspectRatio.A9_16, label: '9:16', desc: 'Reel' },
              { val: AspectRatio.A1_1, label: '1:1', desc: 'Sync' },
            ].map(({ val, label, desc }) => (
              <button 
                key={val}
                onClick={() => setProject({ ...project, aspectRatio: val })}
                className={`flex flex-col items-center gap-4 py-6 text-[10px] font-bold rounded-3xl border transition-all ${project.aspectRatio === val ? 'bg-indigo-600/10 border-indigo-500 text-indigo-400' : 'bg-black/20 border-white/5 text-slate-600'}`}
              >
                <div className={`w-12 h-12 flex items-center justify-center border-2 rounded-lg transition-all ${project.aspectRatio === val ? 'border-indigo-500 scale-110' : 'border-white/5'}`} style={{ aspectRatio: label.replace(':', '/') }}>
                </div>
                <div className="flex flex-col items-center gap-0.5">
                  <span className="font-mono text-xs">{label}</span>
                  <span className="text-[9px] uppercase tracking-[0.2em] opacity-40 font-black">{desc}</span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function formatTime(seconds: number) {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const ms = Math.floor((seconds % 1) * 100);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${ms.toString().padStart(2, '0')}`;
}
