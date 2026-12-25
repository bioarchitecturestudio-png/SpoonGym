import React, { useState, useEffect } from "react";
import { ambientAudio, AudioSettings } from "../../utils/ambientCompanionAudio";
import {
  Volume2,
  VolumeX,
  Sliders,
  Wind,
  Trees,
  Bell,
  Sparkles,
  Bot,
  Orbit,
  Play,
  Check,
  X,
  Music,
  Maximize2,
  Radio,
} from "lucide-react";

interface AudioControlCenterProps {
  isOpen: boolean;
  onClose: () => void;
  anchorMode?: "popover" | "modal";
}

export const AudioControlCenter: React.FC<AudioControlCenterProps> = ({
  isOpen,
  onClose,
  anchorMode = "popover",
}) => {
  const [settings, setSettings] = useState<AudioSettings>(ambientAudio.getSettings());
  const [activePreview, setActivePreview] = useState<string | null>(null);

  useEffect(() => {
    const unsub = ambientAudio.subscribe((newSettings) => {
      setSettings(newSettings);
    });
    return unsub;
  }, []);

  if (!isOpen) return null;

  const handleMasterChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    ambientAudio.setMasterVolume(val);
  };

  const handleAmbientChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    ambientAudio.setAmbientVolume(val);
  };

  const handleEventChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    ambientAudio.setEventVolume(val);
  };

  const toggleMute = () => {
    ambientAudio.toggleMute();
  };

  const toggleLayer = (layerKey: keyof AudioSettings) => {
    ambientAudio.updateLayerToggle(layerKey, !settings[layerKey]);
  };

  const playPreviewSound = (name: string, fn: () => void) => {
    setActivePreview(name);
    fn();
    setTimeout(() => setActivePreview(null), 1200);
  };

  return (
    <div
      className={
        anchorMode === "modal"
          ? "fixed inset-0 z-[10000] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fadeIn"
          : "absolute top-full right-2 mt-2 z-[10000] w-96 animate-fadeIn"
      }
      onClick={(e) => {
        if (anchorMode === "modal") onClose();
      }}
    >
      <div
        id="woodcraft-audio-control-panel"
        className="bg-[#0D1322] border border-amber-500/30 rounded-2xl shadow-[0_12px_45px_rgba(0,0,0,0.7)] text-[#F8FAFC] overflow-hidden flex flex-col backdrop-blur-xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-4 py-3 bg-[#131B2E] border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-500/30 to-amber-700/40 border border-amber-400/40 flex items-center justify-center text-amber-300 shadow-sm">
              <Music className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                <span>Ambient Companion Audio</span>
                <span className="text-[10px] font-mono text-amber-400 border border-amber-400/30 px-1.5 py-0.2 rounded-full">
                  Procedural
                </span>
              </h3>
              <p className="text-[11px] text-slate-400">
                Peaceful, warm, slightly magical soundscape for focus
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            {/* Master Mute Toggle */}
            <button
              onClick={toggleMute}
              className={`p-1.5 rounded-lg border transition-all ${
                !settings.isMuted
                  ? "bg-emerald-500/20 border-emerald-500/40 text-emerald-400 hover:bg-emerald-500/30 shadow-[0_0_10px_rgba(16,185,129,0.3)]"
                  : "bg-red-500/20 border-red-500/40 text-red-400 hover:bg-red-500/30"
              }`}
              title={settings.isMuted ? "Unmute All Audio" : "Mute All Audio"}
            >
              {!settings.isMuted ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>

            <button
              onClick={onClose}
              className="p-1.5 rounded-lg bg-white/5 hover:bg-white/15 text-slate-400 hover:text-white transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Ambient Activity Visualizer Meter */}
        <div className="px-4 py-2 bg-black/40 border-b border-white/5 flex items-center justify-between text-[11px] font-mono">
          <div className="flex items-center gap-2">
            <Radio className={`w-3.5 h-3.5 ${!settings.isMuted ? "text-emerald-400 animate-pulse" : "text-slate-600"}`} />
            <span className={!settings.isMuted ? "text-slate-300" : "text-slate-500"}>
              {!settings.isMuted ? "Harmonic Soundscape: Active" : "Audio Muted (Silent)"}
            </span>
          </div>

          {/* Equalizer Bars */}
          <div className="flex items-end gap-1 h-3.5">
            {[0.4, 0.8, 0.6, 1.0, 0.5, 0.7, 0.9, 0.3].map((height, i) => (
              <div
                key={i}
                className={`w-1 rounded-full transition-all duration-300 ${
                  !settings.isMuted ? "bg-amber-400 shadow-[0_0_4px_rgba(251,191,36,0.6)]" : "bg-slate-700"
                }`}
                style={{
                  height: !settings.isMuted ? `${Math.max(20, height * 100)}%` : "20%",
                  opacity: !settings.isMuted ? 0.7 + (i % 3) * 0.15 : 0.3,
                }}
              />
            ))}
          </div>
        </div>

        {/* Sliders Area */}
        <div className="p-4 space-y-3.5 text-xs">
          {/* Master Volume */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-slate-300 font-medium">
              <span className="flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-amber-400" />
                Master Volume
              </span>
              <span className="font-mono text-amber-400">
                {settings.isMuted ? "MUTED" : `${Math.round(settings.masterVolume * 100)}%`}
              </span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.masterVolume}
              onChange={handleMasterChange}
              disabled={settings.isMuted}
              className="w-full accent-amber-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Ambient Soundscape Volume */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-slate-300 font-medium">
              <span className="flex items-center gap-1.5">
                <Wind className="w-3.5 h-3.5 text-sky-400" />
                Ambient Soundscape (Wind, Wood & Bells)
              </span>
              <span className="font-mono text-sky-400">{Math.round(settings.ambientVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.ambientVolume}
              onChange={handleAmbientChange}
              disabled={settings.isMuted}
              className="w-full accent-sky-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Divine Worker Bees & UI Event Volume */}
          <div className="space-y-1.5">
            <div className="flex justify-between items-center text-slate-300 font-medium">
              <span className="flex items-center gap-1.5">
                <Bot className="w-3.5 h-3.5 text-amber-400" />
                Divine Worker Bees & App Actions
              </span>
              <span className="font-mono text-emerald-400">{Math.round(settings.eventVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.01"
              value={settings.eventVolume}
              onChange={handleEventChange}
              disabled={settings.isMuted}
              className="w-full accent-emerald-400 h-1.5 bg-slate-800 rounded-lg cursor-pointer disabled:opacity-40"
            />
          </div>

          {/* Procedural Layer Toggles */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Procedural Ambient Layers
            </div>
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                onClick={() => toggleLayer("windEnabled")}
                className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  settings.windEnabled && !settings.isMuted
                    ? "bg-sky-950/40 border-sky-500/40 text-sky-300"
                    : "bg-slate-900 border-slate-800 text-slate-500"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Wind className="w-3.5 h-3.5" />
                  <span>Soft Wind</span>
                </div>
                {settings.windEnabled && <Check className="w-3 h-3 text-sky-400" />}
              </button>

              <button
                onClick={() => toggleLayer("woodCreaksEnabled")}
                className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  settings.woodCreaksEnabled && !settings.isMuted
                    ? "bg-amber-950/40 border-amber-500/40 text-amber-300"
                    : "bg-slate-900 border-slate-800 text-slate-500"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Trees className="w-3.5 h-3.5" />
                  <span>Wood Creaks</span>
                </div>
                {settings.woodCreaksEnabled && <Check className="w-3 h-3 text-amber-400" />}
              </button>

              <button
                onClick={() => toggleLayer("distantTonesEnabled")}
                className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  settings.distantTonesEnabled && !settings.isMuted
                    ? "bg-purple-950/40 border-purple-500/40 text-purple-300"
                    : "bg-slate-900 border-slate-800 text-slate-500"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Bell className="w-3.5 h-3.5" />
                  <span>Distant Tones</span>
                </div>
                {settings.distantTonesEnabled && <Check className="w-3 h-3 text-purple-400" />}
              </button>

              <button
                onClick={() => toggleLayer("crystalShimmerEnabled")}
                className={`px-2.5 py-1.5 rounded-lg border text-left flex items-center justify-between transition-colors ${
                  settings.crystalShimmerEnabled && !settings.isMuted
                    ? "bg-pink-950/40 border-pink-500/40 text-pink-300"
                    : "bg-slate-900 border-slate-800 text-slate-500"
                }`}
              >
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Crystal Shimmer</span>
                </div>
                {settings.crystalShimmerEnabled && <Check className="w-3 h-3 text-pink-400" />}
              </button>
            </div>
          </div>

          {/* Sound Bank Preview Triggers */}
          <div className="pt-2 border-t border-white/10 space-y-2">
            <div className="text-[11px] font-bold text-slate-400 uppercase tracking-wider flex justify-between">
              <span>Interactive Sound Matrix</span>
              <span className="text-[10px] text-amber-400/80 font-normal">Click to Preview</span>
            </div>

            <div className="grid grid-cols-2 gap-1.5">
              <button
                onClick={() =>
                  playPreviewSound("gnomeHum", () => ambientAudio.playBeeGentleBuzz())
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "gnomeHum"
                    ? "bg-amber-500 text-slate-950 font-bold border-amber-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-amber-300"
                }`}
              >
                <Play className="w-3 h-3 text-amber-400" />
                <span>Gentle Bee Buzz</span>
              </button>

              <button
                onClick={() =>
                  playPreviewSound("gnomeWhistle", () => ambientAudio.playNectarChime())
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "gnomeWhistle"
                    ? "bg-amber-500 text-slate-950 font-bold border-amber-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-amber-300"
                }`}
              >
                <Play className="w-3 h-3 text-amber-400" />
                <span>Nectar Golden Chime</span>
              </button>

              <button
                onClick={() =>
                  playPreviewSound("portal", () => ambientAudio.playPortalOpen("left_to_right"))
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "portal"
                    ? "bg-sky-500 text-slate-950 font-bold border-sky-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-sky-300"
                }`}
              >
                <Play className="w-3 h-3 text-sky-400" />
                <span>Dimensional Portal</span>
              </button>

              <button
                onClick={() =>
                  playPreviewSound("goldenChord", () => ambientAudio.playDesignGenerate())
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "goldenChord"
                    ? "bg-emerald-500 text-slate-950 font-bold border-emerald-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-emerald-300"
                }`}
              >
                <Play className="w-3 h-3 text-emerald-400" />
                <span>Spoon CAD Bloom</span>
              </button>

              <button
                onClick={() =>
                  playPreviewSound("exportCnc", () => ambientAudio.playDesignExport())
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "exportCnc"
                    ? "bg-emerald-500 text-slate-950 font-bold border-emerald-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-emerald-300"
                }`}
              >
                <Play className="w-3 h-3 text-emerald-400" />
                <span>CNC Export Flourish</span>
              </button>

              <button
                onClick={() =>
                  playPreviewSound("eschatology", () => ambientAudio.playEschatologySymphony())
                }
                className={`px-2 py-1.5 rounded-lg border text-[11px] flex items-center gap-1.5 transition-all ${
                  activePreview === "eschatology"
                    ? "bg-purple-500 text-slate-950 font-bold border-purple-300 scale-95"
                    : "bg-slate-900/80 border-slate-800 hover:bg-slate-800 text-slate-300 hover:text-purple-300"
                }`}
              >
                <Orbit className="w-3 h-3 text-purple-400" />
                <span>Singularity Resolution</span>
              </button>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="px-4 py-2.5 bg-[#131B2E] border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400 font-mono">
          <span>Settings persist automatically</span>
          <button
            onClick={onClose}
            className="px-3 py-1 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
