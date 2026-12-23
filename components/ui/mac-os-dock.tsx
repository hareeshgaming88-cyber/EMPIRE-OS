import React, { useRef, useState } from 'react';
import { 
  motion, 
  useMotionValue, 
  useSpring, 
  useTransform, 
  MotionValue, 
  AnimatePresence 
} from 'framer-motion';
import { 
  Home, 
  Pencil, 
  Mail, 
  Sun, 
  Terminal, 
  Folder, 
  Music, 
  Compass, 
  Settings, 
  Trash2,
  Cpu,
  Layers,
  Sparkles
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Icon components (as specified in snippet)
export const HomeIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
  </svg>
);

export const PencilIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
  </svg>
);

export const MailIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
  </svg>
);

export const SunIcon = ({ className = "w-5 h-5" }: { className?: string }) => (
  <svg className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" />
  </svg>
);

export interface DockItemData {
  id: string;
  title: string;
  icon?: React.ReactNode;
  imgSrc?: string;
  onClick?: () => void;
  href?: string;
  active?: boolean;
  badge?: number | string;
  isDivider?: boolean;
}

export interface MacOSDockProps {
  items?: DockItemData[];
  className?: string;
  magnification?: number;
  distance?: number;
  baseSize?: number;
  activeId?: string;
  onItemSelect?: (item: DockItemData) => void;
  position?: 'bottom' | 'top';
}

// Default verified stock images from Unsplash
const DEFAULT_AVATAR = "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=128&auto=format&fit=crop&q=80";
const DEFAULT_PHOTOS_PREVIEW = "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=128&auto=format&fit=crop&q=80";

export const DEFAULT_DOCK_ITEMS: DockItemData[] = [
  {
    id: 'finder',
    title: 'Finder',
    icon: <HomeIcon className="w-6 h-6 text-cyan-400" />,
    active: true
  },
  {
    id: 'notes',
    title: 'Notes',
    icon: <PencilIcon className="w-6 h-6 text-amber-400" />,
  },
  {
    id: 'mail',
    title: 'Mail',
    icon: <MailIcon className="w-6 h-6 text-sky-400" />,
    badge: 3
  },
  {
    id: 'photos',
    title: 'Photos',
    imgSrc: DEFAULT_PHOTOS_PREVIEW,
  },
  {
    id: 'safari',
    title: 'Safari',
    icon: <Compass className="w-6 h-6 text-blue-400" />,
  },
  {
    id: 'terminal',
    title: 'Terminal / Quantix',
    icon: <Terminal className="w-6 h-6 text-emerald-400" />,
    active: true
  },
  {
    id: 'music',
    title: 'Music',
    icon: <Music className="w-6 h-6 text-rose-400" />,
  },
  {
    id: 'divider-1',
    title: '',
    isDivider: true
  },
  {
    id: 'user',
    title: 'Profile',
    imgSrc: DEFAULT_AVATAR
  },
  {
    id: 'system',
    title: 'Settings',
    icon: <Settings className="w-6 h-6 text-slate-300" />,
  },
  {
    id: 'trash',
    title: 'Trash',
    icon: <Trash2 className="w-6 h-6 text-slate-400" />,
  }
];

interface DockItemProps {
  item: DockItemData;
  mouseX: MotionValue<number>;
  magnification: number;
  distance: number;
  baseSize: number;
  isActive: boolean;
  onClick?: () => void;
}

const DockItemNode: React.FC<DockItemProps> = ({
  item,
  mouseX,
  magnification,
  distance,
  baseSize,
  isActive,
  onClick
}) => {
  const ref = useRef<HTMLDivElement>(null);
  const [isHovered, setIsHovered] = useState(false);
  const [isBouncing, setIsBouncing] = useState(false);

  const distanceToMouse = useTransform(mouseX, (val) => {
    const bounds = ref.current?.getBoundingClientRect() ?? { x: 0, width: 0 };
    return val - bounds.x - bounds.width / 2;
  });

  const widthSync = useTransform(
    distanceToMouse,
    [-distance, 0, distance],
    [baseSize, magnification, baseSize]
  );

  const width = useSpring(widthSync, {
    mass: 0.1,
    stiffness: 350,
    damping: 20
  });

  const handleClick = () => {
    // Trigger classic macOS launch bounce
    setIsBouncing(true);
    setTimeout(() => setIsBouncing(false), 900);
    if (onClick) onClick();
    if (item.onClick) item.onClick();
  };

  if (item.isDivider) {
    return (
      <div className="flex items-center justify-center px-1 self-center h-8">
        <div className="w-[1.5px] h-6 bg-white/20 rounded-full" />
      </div>
    );
  }

  return (
    <div 
      className="relative flex flex-col items-center justify-center group"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Floating Tooltip */}
      <AnimatePresence>
        {isHovered && item.title && (
          <motion.div
            initial={{ opacity: 0, y: 10, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 6, scale: 0.92 }}
            transition={{ duration: 0.15 }}
            className="absolute -top-11 z-50 px-2.5 py-1 text-xs font-medium tracking-wide rounded-md whitespace-nowrap select-none pointer-events-none text-slate-100 bg-slate-900/90 backdrop-blur-md border border-white/10 shadow-lg shadow-black/40"
          >
            {item.title}
            <div className="absolute left-1/2 -bottom-1 -translate-x-1/2 w-2 h-2 rotate-45 bg-slate-900/90 border-r border-b border-white/10" />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Dock Item Button with spring magnification */}
      <motion.button
        ref={ref as any}
        style={{ width, height: width }}
        animate={isBouncing ? { y: [0, -18, 0, -10, 0] } : { y: 0 }}
        transition={{ duration: 0.8, ease: "easeInOut" }}
        whileTap={{ scale: 0.9 }}
        onClick={handleClick}
        className={cn(
          "relative flex items-center justify-center rounded-2xl p-1.5 transition-shadow outline-none focus:outline-none",
          "bg-white/10 hover:bg-white/20 active:bg-white/25",
          "dark:bg-slate-800/60 dark:hover:bg-slate-700/70 dark:active:bg-slate-700/90",
          "border border-white/20 dark:border-white/10 shadow-md backdrop-blur-md",
          "hover:shadow-[0_8px_20px_rgba(0,0,0,0.3)] hover:border-cyan-400/40"
        )}
      >
        {item.imgSrc ? (
          <img 
            src={item.imgSrc} 
            alt={item.title} 
            className="w-full h-full object-cover rounded-xl select-none pointer-events-none shadow-sm"
          />
        ) : (
          <div className="flex items-center justify-center w-full h-full">
            {item.icon || <Sparkles className="w-5 h-5 text-cyan-300" />}
          </div>
        )}

        {/* Badge counter */}
        {item.badge !== undefined && (
          <span className="absolute -top-1 -right-1 flex items-center justify-center min-w-4 h-4 px-1 text-[10px] font-bold text-white bg-rose-500 rounded-full shadow-md border border-white/30 animate-pulse">
            {item.badge}
          </span>
        )}
      </motion.button>

      {/* macOS Running Indicator Dot */}
      <div className="h-1.5 flex items-center justify-center mt-1">
        {isActive && (
          <motion.div 
            layoutId={`active-dot-${item.id}`}
            className="w-1.5 h-1.5 rounded-full bg-cyan-400/90 shadow-[0_0_6px_#00E5FF]"
          />
        )}
      </div>
    </div>
  );
};

export const MacOSDock: React.FC<MacOSDockProps> = ({
  items = DEFAULT_DOCK_ITEMS,
  className,
  magnification = 68,
  distance = 140,
  baseSize = 46,
  activeId,
  onItemSelect,
  position = 'bottom'
}) => {
  const mouseX = useMotionValue(Infinity);
  const [selectedId, setSelectedId] = useState<string | undefined>(activeId || 'finder');

  const handleItemClick = (item: DockItemData) => {
    setSelectedId(item.id);
    if (onItemSelect) onItemSelect(item);
  };

  return (
    <div 
      className={cn(
        "z-40 flex items-center justify-center w-full pointer-events-none",
        position === 'bottom' ? 'fixed bottom-4 left-0 right-0' : 'fixed top-4 left-0 right-0',
        className
      )}
    >
      <motion.div
        onMouseMove={(e) => mouseX.set(e.pageX)}
        onMouseLeave={() => mouseX.set(Infinity)}
        initial={{ y: 24, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ type: "spring", stiffness: 300, damping: 25 }}
        className={cn(
          "pointer-events-auto flex items-end gap-2 px-3 py-2 rounded-2xl",
          "bg-slate-900/50 backdrop-blur-2xl border border-white/15",
          "shadow-[0_15px_35px_rgba(0,0,0,0.5),0_0_20px_rgba(0,229,255,0.1)]",
          "transition-all duration-200"
        )}
      >
        {items.map((item, idx) => (
          <DockItemNode
            key={item.id || idx}
            item={item}
            mouseX={mouseX}
            magnification={magnification}
            distance={distance}
            baseSize={baseSize}
            isActive={item.active ?? (selectedId === item.id)}
            onClick={() => handleItemClick(item)}
          />
        ))}
      </motion.div>
    </div>
  );
};

export default MacOSDock;
