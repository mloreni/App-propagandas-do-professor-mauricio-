import React, { useState, useRef, useEffect } from 'react';
import { VoiceType, BackgroundMusic, ProjectState } from './types';
import { generateTTS, decodeAudioData } from './services/geminiService';
import { mixAudio, playBuffer } from './utils/audioUtils';
import { BACKGROUND_MUSIC_OPTIONS } from './constants';
import { 
  Mic, 
  Image as ImageIcon, 
  Play, 
  Download, 
  Trash2, 
  CheckCircle2, 
  Loader2, 
  Music,
  StopCircle,
  Settings,
  Share2,
  User,
  Lock,
  LogOut,
  ShieldCheck,
  Copy,
  Check,
  QrCode,
  X,
  HelpCircle,
  MessageCircle,
  AlertTriangle,
  Link as LinkIcon,
  Save
} from 'lucide-react';

const PASS_ALUNO = "MAURICIO2024";
const PASS_ADMIN = "MAURICIO_PRO";
const NAME_ADMIN = "Maurício Cardoso";

const App: React.FC = () => {
  const [user, setUser] = useState<{name: string, isAdmin: boolean} | null>(null);
  const [loginForm, setLoginForm] = useState({ name: '', pass: '' });
  const [step, setStep] = useState<number>(1);
  const [showQr, setShowQr] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [customAppUrl, setCustomAppUrl] = useState<string>('');
  
  const [project, setProject] = useState<ProjectState>({
    text: '',
    voice: VoiceType.MALE,
    voiceoverAudio: null,
    mixedAudio: null,
    selectedMusic: null,
    images: []
  });

  const [isLoading, setIsLoading] = useState(false);
  const [isExporting, setIsExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [isTestingMix, setIsTestingMix] = useState(false);
  
  const audioCtxRef = useRef<AudioContext | null>(null);
  const sourceNodeRef = useRef<AudioBufferSourceNode | null>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  
  const [currentPreviewImage, setCurrentPreviewImage] = useState(0);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem('user_prof_mauricio');
    if (saved) setUser(JSON.parse(saved));

    const savedUrl = localStorage.getItem('mauricio_app_url');
    if (savedUrl) setCustomAppUrl(savedUrl);
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const nome = loginForm.name.trim();
    if (nome === NAME_ADMIN && loginForm.pass === PASS_ADMIN) {
      const u = { name: NAME_ADMIN, isAdmin: true };
      setUser(u);
      localStorage.setItem('user_prof_mauricio', JSON.stringify(u));
    } else if (loginForm.pass === PASS_ALUNO && nome.length >= 2) {
      const u = { name: nome, isAdmin: false };
      setUser(u);
      localStorage.setItem('user_prof_mauricio', JSON.stringify(u));
    } else {
      setError("Senha incorreta! Use MAURICIO2024 (Alunos) ou a senha do Prof.");
    }
  };

  const getPublicUrl = () => {
    // Se o professor configurou um link manual, usa ele. Se não, tenta o atual.
    if (customAppUrl && customAppUrl.trim().length > 10) {
      return customAppUrl;
    }
    return window.location.href.split('?')[0].split('#')[0];
  };

  const saveCustomUrl = () => {
    localStorage.setItem('mauricio_app_url', customAppUrl);
    setSuccessMsg("Link do App salvo com sucesso!");
    setShowSettings(false);
  };

  const shareViaWhatsApp = () => {
    const url = getPublicUrl();
    const texto = `Olá! Sou o Prof. Maurício. Use este link para criar sua propaganda: ${url}`;
    window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank');
  };

  const getAudioCtx = (): AudioContext => {
    if (!audioCtxRef.current) {
      audioCtxRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
    }
    return audioCtxRef.current;
  };

  const handleGenerateVoice = async () => {
    if (!project.text.trim()) {
      setError("Digite o texto do anúncio primeiro!");
      return;
    }
    setIsLoading(true);
    setError(null);
    try {
      const ctx = getAudioCtx();
      const rawAudio = await generateTTS(project.text, project.voice);
      const decoded = await decodeAudioData(rawAudio, ctx);
      setProject(prev => ({ ...prev, voiceoverAudio: decoded, mixedAudio: null, selectedMusic: null }));
      setStep(2);
    } catch (err: any) {
      setError("Erro na IA. Verifique se sua chave API está ativa no menu Configurações.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSelectMusic = async (music: BackgroundMusic) => {
    if (!project.voiceoverAudio) return;
    setIsLoading(true);
    setError(null);
    try {
      const ctx = getAudioCtx();
      if (music.id === 'none') {
        setProject(prev => ({ ...prev, selectedMusic: music, mixedAudio: null }));
      } else {
        const mixed = await mixAudio(project.voiceoverAudio, music.url, ctx);
        setProject(prev => ({ ...prev, selectedMusic: music, mixedAudio: mixed }));
      }
    } catch (err) {
      setError("Erro ao carregar música de fundo.");
    } finally {
      setIsLoading(false);
    }
  };

  const testMixagem = () => {
    const ctx = getAudioCtx();
    const buffer = project.mixedAudio || project.voiceoverAudio;
    if (!buffer) return;
    if (sourceNodeRef.current) {
      sourceNodeRef.current.stop();
      sourceNodeRef.current = null;
      setIsTestingMix(false);
      return;
    }
    sourceNodeRef.current = playBuffer(buffer, ctx);
    setIsTestingMix(true);
    sourceNodeRef.current.onended = () => setIsTestingMix(false);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files) return;
    Array.from(files).forEach(file => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        const res = ev.target?.result as string;
        setProject(prev => ({ ...prev, images: [...prev.images, res].slice(0, 20) }));
      };
      reader.readAsDataURL(file);
    });
  };

  // Fixed exportVideo function to handle Blob type conflicts and missing captureStream definitions in TS environments
  const exportVideo = async () => {
    const buffer = project.mixedAudio || project.voiceoverAudio;
    if (!buffer || project.images.length === 0 || !canvasRef.current) return;
    setIsExporting(true);
    const ctx = getAudioCtx();
    const canvas = canvasRef.current;
    const canvasCtx = canvas.getContext('2d')!;
    // Use type assertion as captureStream is not always present in HTMLCanvasElement typings
    const stream = (canvas as any).captureStream(30);
    const audioDest = ctx.createMediaStreamDestination();
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(audioDest);
    const combined = new MediaStream([...stream.getVideoTracks(), ...audioDest.stream.getAudioTracks()]);
    // Use global MediaRecorder explicitly to avoid inference issues
    const MediaRecorder = (window as any).MediaRecorder;
    const recorder = new MediaRecorder(combined, { mimeType: 'video/webm' });
    // Use any[] for chunks to prevent potential conflicts if Blob is shadowed by external libraries
    const chunks: any[] = [];
    recorder.ondataavailable = (e: any) => { if (e.data) chunks.push(e.data); };
    recorder.onstop = () => {
      // Use window.Blob to ensure the correct DOM constructor is called
      const blob = new (window as any).Blob(chunks, { type: 'video/webm' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `propaganda-${user?.name.split(' ')[0]}.webm`;
      a.click();
      setIsExporting(false);
      setSuccessMsg("Vídeo gerado e baixado!");
    };
    recorder.start();
    source.start();
    const duration = buffer.duration;
    const start = Date.now();
    const render = () => {
      const elapsed = (Date.now() - start) / 1000;
      if (elapsed >= duration) { recorder.stop(); source.stop(); return; }
      const idx = Math.floor((elapsed / duration) * project.images.length);
      const img = new Image();
      img.src = project.images[idx];
      canvasCtx.fillStyle = 'black';
      canvasCtx.fillRect(0, 0, canvas.width, canvas.height);
      if (img.complete) {
        const s = Math.min(canvas.width / img.width, canvas.height / img.height);
        canvasCtx.drawImage(img, (canvas.width - img.width*s)/2, (canvas.height - img.height*s)/2, img.width*s, img.height*s);
      }
      requestAnimationFrame(render);
    };
    render();
  };

  // Detecta se estamos no link que causa o erro 404 para avisar o prof
  const isSandboxUrl = window.location.href.includes('usercontent.goog');

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-amber-400 p-4">
        <div className="bg-white w-full max-w-md p-8 rounded-[3rem] shadow-[0_15px_0_0_#92400e] border-4 border-blue-700">
          <div className="text-center mb-8">
            <div className="w-20 h-20 bg-blue-700 rounded-full mx-auto mb-4 flex items-center justify-center shadow-xl border-4 border-white">
              <Mic className="text-white" size={36} />
            </div>
            <h1 className="text-3xl font-black text-blue-800 uppercase italic leading-none">CRIADOR DE<br/>PROPAGANDAS</h1>
            <p className="text-red-600 font-black uppercase text-xs mt-2 italic">Prof. Maurício Cardoso</p>
          </div>
          {error && <div className="p-3 mb-4 bg-red-100 text-red-700 rounded-2xl text-center font-bold text-xs border-2 border-red-200">{error}</div>}
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Nome Completo</label>
              <input type="text" className="w-full p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 font-bold focus:border-blue-600 outline-none" placeholder="Digite seu nome..." value={loginForm.name} onChange={e => setLoginForm(prev => ({...prev, name: e.target.value}))} />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-slate-400 ml-2">Senha de Acesso</label>
              <input type="password" className="w-full p-4 rounded-2xl bg-slate-50 border-2 border-slate-200 font-bold focus:border-blue-600 outline-none" placeholder="Digite a senha..." value={loginForm.pass} onChange={e => setLoginForm(prev => ({...prev, pass: e.target.value}))} />
            </div>
            <button type="submit" className="w-full py-5 bg-red-600 text-white rounded-[2rem] font-black text-xl shadow-[0_6px_0_0_#991b1b] active:translate-y-1 active:shadow-none transition-all uppercase italic">Entrar no Estúdio</button>
          </form>
          <p className="text-center mt-6 text-[10px] font-bold text-slate-400 uppercase">Acesso restrito para alunos do Prof. Maurício</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Aviso de Link Temporário para o Prof */}
      {user.isAdmin && isSandboxUrl && !customAppUrl && (
        <div className="bg-red-600 text-white p-2 text-center text-[10px] font-black uppercase animate-pulse">
          ⚠️ ATENÇÃO PROFESSOR: Configure o link público no menu de engrenagem para evitar erro 404 nos alunos!
        </div>
      )}

      {/* Topo Dinâmico */}
      <div className="bg-blue-800 text-white p-6 shadow-2xl rounded-b-[3.5rem] relative z-10">
        <div className="max-w-4xl mx-auto flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-black italic uppercase leading-none tracking-tighter">Estúdio Pro</h1>
            <p className="text-[10px] font-bold opacity-80 mt-1 uppercase bg-white/10 inline-block px-2 py-0.5 rounded-full">
              {user.isAdmin ? '👑 Mestre' : '🎬 Criativo'}: {user.name}
            </p>
          </div>
          <div className="flex gap-2">
            <button onClick={() => setShowHelp(true)} className="p-3 bg-white/10 rounded-2xl hover:bg-white/20 transition-all" title="Ajuda"><HelpCircle size={22}/></button>
            {user.isAdmin && (
              <>
                <button onClick={() => setShowQr(true)} className="p-3 bg-amber-400 text-amber-900 rounded-2xl shadow-lg hover:scale-105 transition-all" title="Ver QR Code"><QrCode size={22}/></button>
                <button onClick={shareViaWhatsApp} className="p-3 bg-green-500 text-white rounded-2xl shadow-lg hover:scale-105 transition-all" title="WhatsApp"><MessageCircle size={22}/></button>
                <button onClick={() => setShowSettings(true)} className="p-3 bg-white/10 rounded-2xl" title="Configurações"><Settings size={22}/></button>
              </>
            )}
            <button onClick={() => {localStorage.removeItem('user_prof_mauricio'); setUser(null);}} className="p-3 bg-red-500 rounded-2xl hover:bg-red-600 transition-all"><LogOut size={22}/></button>
          </div>
        </div>
      </div>

      {/* Modal de Configurações do Professor */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/80 z-50 flex items-center justify-center p-6 backdrop-blur-sm">
          <div className="bg-white p-8 rounded-[3rem] w-full max-w-lg border-8 border-blue-800">
            <div className="flex justify-between items-start mb-6">
               <h2 className="text-2xl font-black text-blue-900 uppercase italic">Painel do Mestre</h2>
               <button onClick={() => setShowSettings(false)} className="p-2 bg-slate-100 rounded-full"><X/></button>
            </div>
            
            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-black uppercase text-slate-500 flex items-center gap-2">
                  <LinkIcon size={14} className="text-blue-600"/> Link Público do App (Para os Alunos)
                </label>
                <input 
                  type="text" 
                  placeholder="Cole aqui o link do botão 'Share' do Google..." 
                  className="w-full p-4 bg-slate-50 border-2 border-slate-200 rounded-2xl font-bold text-sm outline-none focus:border-blue-600"
                  value={customAppUrl}
                  onChange={e => setCustomAppUrl(e.target.value)}
                />
                <p className="text-[10px] text-slate-400 font-medium">Isso resolve o erro 404! Pegue o link que o Google dá ao "Publicar" ou "Compartilhar".</p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-black uppercase text-slate-500 flex items-center gap-2">
                  <ShieldCheck size={14} className="text-blue-600"/> Chave de Inteligência (API Key)
                </label>
                <button 
                  onClick={async () => {
                    if (window.aistudio?.openSelectKey) {
                      await window.aistudio.openSelectKey();
                      setShowSettings(false);
                      setSuccessMsg("Chave API Atualizada!");
                    }
                  }}
                  className="w-full p-4 bg-blue-50 text-blue-700 rounded-2xl font-black uppercase text-xs border-2 border-blue-200 flex items-center justify-center gap-2"
                >
                  <Settings size={16}/> Configurar Chave Google
                </button>
              </div>

              <button 
                onClick={saveCustomUrl}
                className="w-full py-5 bg-green-600 text-white rounded-3xl font-black text-lg shadow-[0_6px_0_0_#15803d] flex items-center justify-center gap-3 uppercase italic"
              >
                <Save size={24}/> Salvar Configurações
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Guia de Ajuda */}
      {showHelp && (
        <div className="fixed inset-0 bg-black/95 z-50 flex items-center justify-center p-6 backdrop-blur-md">
          <div className="bg-white p-8 rounded-[2.5rem] w-full max-w-lg border-8 border-blue-800">
            <h2 className="text-2xl font-black text-blue-900 mb-6 uppercase italic flex items-center gap-3">
              <HelpCircle className="text-blue-600" size={32}/> Guia de Suporte
            </h2>
            <div className="space-y-4">
              <div className="p-4 bg-amber-50 rounded-2xl border-l-8 border-amber-500">
                <p className="text-amber-900 font-black uppercase text-xs mb-1">Evite o Erro 404:</p>
                <p className="text-slate-700 text-xs font-bold">Professor, não use o link da barra de endereços! Clique na engrenagem e configure o "Link Público" para seus alunos conseguirem entrar.</p>
              </div>
              <div className="p-4 bg-blue-50 rounded-2xl border-l-8 border-blue-600">
                <p className="text-blue-900 font-black uppercase text-xs mb-1">Como criar:</p>
                <p className="text-slate-700 text-xs font-bold">1. Escreva seu texto. 2. Escolha a voz. 3. Coloque a música de fundo. 4. Adicione até 20 fotos do seu produto!</p>
              </div>
              <div className="p-4 bg-green-50 rounded-2xl border-l-8 border-green-600">
                <p className="text-green-900 font-black uppercase text-xs mb-1">Dica de mestre:</p>
                <p className="text-slate-700 text-xs font-bold">O vídeo final é um arquivo .webm que você pode enviar direto no WhatsApp dos seus clientes!</p>
              </div>
            </div>
            <button onClick={() => setShowHelp(false)} className="w-full mt-8 py-5 bg-blue-800 text-white rounded-[2rem] font-black uppercase italic text-xl">Entendi, Professor!</button>
          </div>
        </div>
      )}

      {/* Janela QR Code */}
      {showQr && (
        <div className="fixed inset-0 bg-black/90 z-50 flex items-center justify-center p-6" onClick={() => setShowQr(false)}>
          <div className="bg-white p-10 rounded-[4rem] text-center border-[12px] border-amber-400 shadow-[0_0_100px_rgba(251,191,36,0.3)]" onClick={e => e.stopPropagation()}>
            <h3 className="font-black mb-6 uppercase text-2xl italic text-blue-900">ESCANEIE O APP</h3>
            <div className="p-6 bg-slate-50 rounded-[3rem] shadow-inner mb-6 border-4 border-dashed border-slate-200">
              <img src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(getPublicUrl())}`} className="mx-auto rounded-2xl shadow-lg border-2 border-white" />
            </div>
            <p className="text-xs font-black text-slate-500 uppercase tracking-widest max-w-[200px] mx-auto leading-tight">Aponte a câmera do seu celular para abrir o Estúdio!</p>
            <button onClick={() => setShowQr(false)} className="mt-8 text-red-600 font-black uppercase text-xs tracking-widest hover:underline">Fechar QR Code</button>
          </div>
        </div>
      )}

      <main className="max-w-4xl mx-auto p-4 -mt-10 relative z-20">
        <div className="bg-white rounded-[3.5rem] shadow-[0_30px_60px_-12px_rgba(0,0,0,0.15)] p-6 md:p-12 border-[6px] border-white min-h-[500px]">
          {successMsg && (
            <div className="bg-green-600 text-white p-5 rounded-3xl mb-8 font-black text-center flex items-center justify-center gap-3 animate-in zoom-in-95">
              <CheckCircle2 size={24}/> {successMsg}
            </div>
          )}
          
          {step === 1 && (
            <div className="space-y-8 animate-in slide-in-from-bottom-6 duration-500">
              <div className="text-center">
                <h2 className="text-3xl font-black text-blue-900 uppercase italic tracking-tighter">O QUE VAMOS VENDER?</h2>
                <div className="w-20 h-1.5 bg-amber-400 mx-auto mt-2 rounded-full"></div>
              </div>
              <textarea className="w-full h-56 p-8 rounded-[3rem] bg-slate-50 border-4 border-slate-100 focus:border-blue-700 outline-none text-2xl font-bold shadow-inner placeholder:text-slate-300 transition-all" placeholder="Digite seu anúncio... Ex: Somente hoje! Grande queima de estoque no setor de eletrônicos!" value={project.text} onChange={e => setProject(prev => ({...prev, text: e.target.value}))} />
              <div className="grid grid-cols-2 gap-6">
                <button onClick={() => setProject(prev => ({...prev, voice: VoiceType.MALE}))} className={`py-6 rounded-3xl border-4 font-black flex items-center justify-center gap-3 transition-all text-lg shadow-sm ${project.voice === VoiceType.MALE ? 'border-blue-700 bg-blue-50 text-blue-700' : 'border-slate-100 text-slate-400 bg-white hover:bg-slate-50'}`}><Mic size={28}/> HOMEM</button>
                <button onClick={() => setProject(prev => ({...prev, voice: VoiceType.FEMALE}))} className={`py-6 rounded-3xl border-4 font-black flex items-center justify-center gap-3 transition-all text-lg shadow-sm ${project.voice === VoiceType.FEMALE ? 'border-blue-700 bg-blue-50 text-blue-700' : 'border-slate-100 text-slate-400 bg-white hover:bg-slate-50'}`}><Mic size={28}/> MULHER</button>
              </div>
              <button onClick={handleGenerateVoice} disabled={isLoading} className="w-full py-8 bg-blue-700 text-white rounded-[2.5rem] font-black text-3xl shadow-[0_12px_0_0_#1e3a8a] active:translate-y-2 active:shadow-none transition-all uppercase italic flex items-center justify-center gap-4">
                {isLoading ? <Loader2 className="animate-spin" size={40}/> : <Mic size={40}/>}
                {isLoading ? 'CRIANDO VOZ...' : 'GERAR LOCUÇÃO'}
              </button>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-8 animate-in slide-in-from-right-6 duration-500">
              <div className="flex justify-between items-center bg-slate-50 p-6 rounded-[2.5rem] border-2 border-slate-100">
                <h2 className="text-2xl font-black text-blue-900 uppercase italic">TRILHA SONORA</h2>
                {project.selectedMusic && (
                  <button onClick={testMixagem} className={`px-8 py-3 rounded-full font-black text-white shadow-xl transition-all flex items-center gap-2 ${isTestingMix ? 'bg-red-600 scale-105' : 'bg-green-600 hover:scale-105'}`}>
                    {isTestingMix ? <StopCircle size={24}/> : <Play size={24} fill="white"/>}
                    {isTestingMix ? 'PARAR' : 'OUVIR MIX'}
                  </button>
                )}
              </div>
              <div className="grid gap-4 max-h-[400px] overflow-y-auto pr-4 custom-scrollbar">
                {BACKGROUND_MUSIC_OPTIONS.map(m => (
                  <button key={m.id} onClick={() => handleSelectMusic(m)} className={`p-6 rounded-[2rem] border-4 text-left font-black uppercase flex items-center justify-between transition-all shadow-sm ${project.selectedMusic?.id === m.id ? 'border-blue-700 bg-blue-50 text-blue-800' : 'border-slate-100 text-slate-400 bg-white hover:border-blue-200'}`}>
                    <div className="flex items-center gap-4">
                      <div className={`p-3 rounded-full ${project.selectedMusic?.id === m.id ? 'bg-blue-700 text-white' : 'bg-slate-100 text-slate-300'}`}>
                        <Music size={24}/>
                      </div>
                      <span className="text-lg">{m.name}</span>
                    </div>
                    {isLoading && project.selectedMusic?.id === m.id && <Loader2 className="animate-spin"/>}
                    {project.selectedMusic?.id === m.id && !isLoading && <CheckCircle2 className="text-blue-700"/>}
                  </button>
                ))}
              </div>
              <div className="flex gap-6 pt-4">
                <button onClick={() => setStep(1)} className="flex-1 py-6 bg-slate-100 rounded-3xl font-black text-slate-500 hover:bg-slate-200 transition-all uppercase">VOLTAR</button>
                <button onClick={() => setStep(3)} className="flex-[2] py-6 bg-blue-700 text-white rounded-3xl font-black text-2xl shadow-[0_8px_0_0_#1e3a8a] active:translate-y-1 active:shadow-none uppercase italic">PROXIMO PASSO</button>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-8 animate-in slide-in-from-right-6 duration-500">
              <div className="text-center">
                <h2 className="text-3xl font-black text-blue-900 uppercase italic">FOTOS DOS PRODUTOS</h2>
                <p className="text-slate-400 font-bold uppercase text-[10px] mt-1">Adicione até 20 fotos para seu comercial</p>
              </div>
              <div className="grid grid-cols-3 md:grid-cols-4 gap-4">
                {project.images.map((img, i) => (
                  <div key={i} className="relative aspect-square rounded-3xl overflow-hidden border-4 border-white shadow-2xl group">
                    <img src={img} className="w-full h-full object-cover" />
                    <button onClick={() => setProject(prev => ({...prev, images: prev.images.filter((_, idx) => idx !== i)}))} className="absolute top-2 right-2 p-2 bg-red-600 text-white rounded-full shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"><Trash2 size={16}/></button>
                  </div>
                ))}
                {project.images.length < 20 && (
                  <label className="aspect-square flex flex-col items-center justify-center bg-blue-50 border-4 border-dashed border-blue-200 rounded-[2.5rem] cursor-pointer hover:bg-blue-100 transition-all group">
                    <div className="p-4 bg-white rounded-full text-blue-400 group-hover:scale-110 transition-transform shadow-md">
                      <ImageIcon size={40}/>
                    </div>
                    <span className="text-[10px] font-black text-blue-600 mt-4 uppercase">ADICIONAR FOTO</span>
                    <input type="file" multiple accept="image/*" className="hidden" onChange={handleFileChange} />
                  </label>
                )}
              </div>
              <div className="flex gap-6 pt-4">
                <button onClick={() => setStep(2)} className="flex-1 py-6 bg-slate-100 rounded-3xl font-black text-slate-500 uppercase">VOLTAR</button>
                <button onClick={() => setStep(4)} disabled={project.images.length === 0} className="flex-[2] py-6 bg-blue-700 text-white rounded-3xl font-black text-2xl shadow-[0_8px_0_0_#1e3a8a] uppercase italic disabled:opacity-50">FINALIZAR VÍDEO</button>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-10 text-center animate-in zoom-in-95 duration-700">
              <h2 className="text-4xl font-black text-blue-900 uppercase italic leading-none">PRONTO PARA<br/>A VENDA!</h2>
              
              <div className="relative aspect-video max-w-lg mx-auto rounded-[3rem] overflow-hidden shadow-[0_40px_80px_-15px_rgba(0,0,0,0.3)] bg-black border-[12px] border-white group cursor-pointer" onClick={() => {
                const b = project.mixedAudio || project.voiceoverAudio;
                if (!b) return;
                if (sourceNodeRef.current) { sourceNodeRef.current.stop(); sourceNodeRef.current = null; setIsPlayingPreview(false); return; }
                sourceNodeRef.current = playBuffer(b, getAudioCtx());
                setIsPlayingPreview(true);
                sourceNodeRef.current.onended = () => setIsPlayingPreview(false);
              }}>
                {project.images.length > 0 && <img src={project.images[currentPreviewImage]} className="w-full h-full object-contain" />}
                <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                   <div className="bg-white p-8 rounded-full text-blue-800 shadow-2xl scale-125">
                     {isPlayingPreview ? <StopCircle size={48}/> : <Play size={48} fill="currentColor"/>}
                   </div>
                </div>
                {!isPlayingPreview && (
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="bg-white/20 backdrop-blur-md p-6 rounded-full text-white border-2 border-white/50">
                      <Play size={40} fill="white"/>
                    </div>
                  </div>
                )}
              </div>

              <canvas ref={canvasRef} width={1280} height={720} className="hidden" />

              <div className="space-y-4 max-w-sm mx-auto">
                <button onClick={exportVideo} disabled={isExporting} className="w-full py-8 bg-green-600 text-white rounded-[2.5rem] font-black text-3xl shadow-[0_12px_0_0_#15803d] flex items-center justify-center gap-4 hover:bg-green-700 active:translate-y-2 active:shadow-none transition-all uppercase italic">
                  {isExporting ? <Loader2 className="animate-spin" size={40}/> : <Download size={40}/>}
                  {isExporting ? 'GERANDO...' : 'BAIXAR VÍDEO'}
                </button>
                <button onClick={() => setStep(3)} className="font-black text-slate-400 uppercase text-xs tracking-widest hover:text-blue-700 transition-colors">TENTAR OUTRAS FOTOS</button>
              </div>
            </div>
          )}
        </div>
      </main>
      
      <footer className="fixed bottom-0 left-0 w-full p-5 bg-white/90 backdrop-blur-lg text-center text-[11px] font-black text-slate-400 uppercase tracking-widest border-t-2 border-slate-100 z-30">
        © 2024 Portal Maurício Cardoso • Estúdio de Propaganda Exclusivo
      </footer>
    </div>
  );
};

export default App;