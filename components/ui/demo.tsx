import React, { useState } from 'react';
import { MacOSDock, DockItemData, HomeIcon, PencilIcon, MailIcon, SunIcon } from './mac-os-dock';
import { 
  Terminal, 
  Compass, 
  Music, 
  Settings, 
  Trash2, 
  Layers, 
  Sparkles, 
  Activity,
  Code2,
  FolderGit2
} from 'lucide-react';

export { Hero } from './hero-demo';

export const MacOSDockDemo: React.FC = () => {
  const [activeApp, setActiveApp] = useState<string>('finder');
  const [lastAction, setLastAction] = useState<string>('System initialized.');
  const [magnification, setMagnification] = useState<number>(72);
  const [distance, setDistance] = useState<number>(140);
  const [baseSize, setBaseSize] = useState<number>(48);

  const customItems: DockItemData[] = [
    {
      id: 'finder',
      title: 'Finder / Root',
      icon: <HomeIcon className="w-6 h-6 text-cyan-400" />,
      onClick: () => {
        setActiveApp('finder');
        setLastAction('Navigated to System Root / Finder');
      }
    },
    {
      id: 'notes',
      title: 'Notes & Directives',
      icon: <PencilIcon className="w-6 h-6 text-amber-400" />,
      onClick: () => {
        setActiveApp('notes');
        setLastAction('Opened Directives Scratchpad');
      }
    },
    {
      id: 'mail',
      title: 'Quantum Mail',
      icon: <MailIcon className="w-6 h-6 text-sky-400" />,
      badge: 4,
      onClick: () => {
        setActiveApp('mail');
        setLastAction('Viewing 4 Encrypted Dispatches');
      }
    },
    {
      id: 'photos',
      title: 'Holographic Gallery',
      imgSrc: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80",
      onClick: () => {
        setActiveApp('photos');
        setLastAction('Rendered Holographic Neural Textures');
      }
    },
    {
      id: 'browser',
      title: 'Neural Web Browser',
      icon: <Compass className="w-6 h-6 text-blue-400" />,
      onClick: () => {
        setActiveApp('browser');
        setLastAction('Quantum Web Gateway Connected');
      }
    },
    {
      id: 'quantix',
      title: 'Quantix AI Brain',
      icon: <Terminal className="w-6 h-6 text-emerald-400" />,
      active: true,
      onClick: () => {
        setActiveApp('quantix');
        setLastAction('Quantix Brain V2 CrownSupreme Engine Activated');
      }
    },
    {
      id: 'audio',
      title: 'Synthesizer Audio',
      icon: <Music className="w-6 h-6 text-rose-400" />,
      onClick: () => {
        setActiveApp('audio');
        setLastAction('Sonic Pulse Synthesizer playing 432Hz Core');
      }
    },
    {
      id: 'divider-tools',
      title: '',
      isDivider: true
    },
    {
      id: 'profile',
      title: 'Operator Hareesh',
      imgSrc: "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80",
      onClick: () => {
        setActiveApp('profile');
        setLastAction('Operator Hareesh Credentials Verified');
      }
    },
    {
      id: 'settings',
      title: 'Preferences',
      icon: <Settings className="w-6 h-6 text-slate-300" />,
      onClick: () => {
        setActiveApp('settings');
        setLastAction('System Matrix Configurations opened');
      }
    },
    {
      id: 'trash',
      title: 'Recycle Bin',
      icon: <Trash2 className="w-6 h-6 text-slate-400" />,
      onClick: () => {
        setActiveApp('trash');
        setLastAction('Purged temporary memory cache buffers');
      }
    }
  ];

  return (
    <div className="relative min-h-[460px] w-full rounded-2xl overflow-hidden bg-slate-950/80 border border-cyan-500/20 shadow-2xl p-6 flex flex-col justify-between backdrop-blur-xl">
      {/* Background Cyber Glow & Grid */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-cyan-950/30 via-slate-950/60 to-black pointer-events-none" />
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#00E5FF08_1px,transparent_1px),linear-gradient(to_bottom,#00E5FF08_1px,transparent_1px)] bg-[size:24px_24px] pointer-events-none opacity-40" />

      {/* Header Info */}
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-cyan-500/20">
        <div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse shadow-[0_0_8px_#00E5FF]" />
            <h2 className="text-lg font-bold tracking-wider text-cyan-300 font-mono">
              macOS Dock Interactive Simulation
            </h2>
          </div>
          <p className="text-xs text-slate-400 font-mono mt-0.5">
            Physics-based spring magnification • Unsplash stock photography • Lucide-react integration
          </p>
        </div>

        {/* Live Status Pill */}
        <div className="flex items-center gap-3 px-3 py-1.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 text-xs font-mono text-cyan-200">
          <Activity className="w-4 h-4 text-cyan-400 animate-spin" style={{ animationDuration: '6s' }} />
          <span>Active App: <strong className="text-white uppercase">{activeApp}</strong></span>
        </div>
      </div>

      {/* Middle Interactive Control & Telemetry */}
      <div className="relative z-10 my-6 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="p-4 rounded-xl bg-slate-900/60 border border-white/10 space-y-3">
          <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono">
            Dock Controls
          </p>
          <div className="space-y-2 text-xs text-slate-400">
            <div className="flex justify-between items-center">
              <span>Magnification:</span>
              <span className="font-mono text-cyan-300">{magnification}px</span>
            </div>
            <input 
              type="range" 
              min={52} 
              max={96} 
              value={magnification} 
              onChange={(e) => setMagnification(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
            
            <div className="flex justify-between items-center pt-2">
              <span>Proximity Distance:</span>
              <span className="font-mono text-cyan-300">{distance}px</span>
            </div>
            <input 
              type="range" 
              min={80} 
              max={220} 
              value={distance} 
              onChange={(e) => setDistance(Number(e.target.value))}
              className="w-full accent-cyan-400 cursor-pointer"
            />
          </div>
        </div>

        <div className="md:col-span-2 p-4 rounded-xl bg-slate-900/60 border border-white/10 flex flex-col justify-between">
          <div>
            <p className="text-xs font-semibold text-slate-300 uppercase tracking-wider font-mono mb-2">
              Event Telemetry & Directive Output
            </p>
            <div className="font-mono text-xs text-cyan-400/90 bg-black/40 p-3 rounded-lg border border-cyan-500/20">
              ⚡ {lastAction}
            </div>
          </div>
          <div className="flex items-center gap-4 text-[11px] text-slate-400 font-mono mt-3">
            <span>Hover icons to magnify</span>
            <span>•</span>
            <span>Click to trigger bounce launch</span>
            <span>•</span>
            <span>Badges indicate unread alerts</span>
          </div>
        </div>
      </div>

      {/* Dock preview area container */}
      <div className="relative z-10 w-full pt-8 pb-4 flex justify-center items-center">
        <MacOSDock
          items={customItems}
          magnification={magnification}
          distance={distance}
          baseSize={baseSize}
          activeId={activeApp}
          position="bottom"
          className="relative !fixed-none !bottom-0"
        />
      </div>
    </div>
  );
};

export default MacOSDockDemo;
