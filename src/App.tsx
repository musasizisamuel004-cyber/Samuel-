/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Pencil, 
  Upload, 
  Download, 
  Undo2, 
  Redo2, 
  RotateCw, 
  FlipHorizontal, 
  FlipVertical, 
  Sparkles, 
  RotateCcw, 
  SlidersHorizontal, 
  ImageIcon, 
  Info, 
  Check, 
  Eye, 
  Palette, 
  Layers, 
  ChevronRight, 
  Image as LucideImage,
  Loader2,
  Trash2,
  Camera,
  Paintbrush
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { SliderSettings, SketchPreset, SketchPresetId, EditHistoryItem, SampleImage } from './types';
import { PRESETS, SAMPLE_IMAGES } from './utils/sampleData';
import { loadImageElement, renderSketch, renderOriginalAligned } from './utils/imageParser';

const DEFAULT_SETTINGS: SliderSettings = {
  blurRadius: 4,
  contrast: 105,
  brightness: 100,
  saturation: 0,
  lineStrength: 100,
  darkThreshold: 35,
  paperTexture: 20,
  vignette: 15,
  crosshatch: 0,
  inkLevels: 0,
};

export default function App() {
  // Image & Loading states
  const [activeImage, setActiveImage] = useState<HTMLImageElement | null>(null);
  const [activeImageName, setActiveImageName] = useState<string>('');
  const [originalSrc, setOriginalSrc] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [isDraggingOver, setIsDraggingOver] = useState<boolean>(false);

  // Sketch adjustments
  const [settings, setSettings] = useState<SliderSettings>({ ...DEFAULT_SETTINGS });
  const [colored, setColored] = useState<boolean>(false);
  const [inverted, setInverted] = useState<boolean>(false);
  const [tint, setTint] = useState<string>('none');
  const [activePresetId, setActivePresetId] = useState<SketchPresetId | 'custom'>('classic_graphite');

  // Geometric transformations
  const [rotation, setRotation] = useState<number>(0); // 0, 90, 180, 270
  const [flipH, setFlipH] = useState<boolean>(false);
  const [flipV, setFlipV] = useState<boolean>(false);

  // Review & layout states
  const [viewMode, setViewMode] = useState<'split' | 'side-by-side' | 'canvas-only'>('split');
  const [compareOffset, setCompareOffset] = useState<number>(45);
  const [isDraggingCompare, setIsDraggingCompare] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<'presets' | 'adjust' | 'lighting' | 'canvas'>('presets');

  // History Undo / Redo
  const [history, setHistory] = useState<EditHistoryItem[]>([{
    settings: { ...DEFAULT_SETTINGS },
    colored: false,
    inverted: false,
    tint: 'none'
  }]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);

  // Canvas DOM references
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const originalCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Trigger processing on adjustments change
  useEffect(() => {
    if (!activeImage) return;

    setIsProcessing(true);
    // Silent throttle wrapper to ensure sliders stay ultra-responsive
    const timer = setTimeout(() => {
      try {
        if (previewCanvasRef.current) {
          renderSketch(
            activeImage,
            settings,
            colored,
            inverted,
            tint,
            previewCanvasRef.current,
            1200, // Limit preview footprint size to 1200 max px for speed
            rotation,
            flipH,
            flipV
          );
        }
        if (originalCanvasRef.current) {
          renderOriginalAligned(
            activeImage,
            originalCanvasRef.current,
            1200,
            rotation,
            flipH,
            flipV
          );
        }
      } catch (e) {
        console.error('Error rendering sketch filters:', e);
      } finally {
        setIsProcessing(false);
      }
    }, 50);

    return () => clearTimeout(timer);
  }, [activeImage, settings, colored, inverted, tint, rotation, flipH, flipV]);

  // Recount offset container boundings on resize
  const handleCompareMove = useCallback((clientX: number) => {
    if (!containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const x = clientX - rect.left;
    const percentage = Math.max(0, Math.min(100, (x / rect.width) * 100));
    setCompareOffset(percentage);
  }, []);

  const handleMouseMove = (e: React.MouseEvent) => {
    if (isDraggingCompare) {
      handleCompareMove(e.clientX);
    }
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (e.touches[0]) {
      handleCompareMove(e.touches[0].clientX);
    }
  };

  // Push record onto local history array (called on mouseUp/drag-end)
  const pushStateToHistory = (
    s: SliderSettings,
    col: boolean,
    inv: boolean,
    t: string
  ) => {
    const freshHistory = history.slice(0, historyIndex + 1);
    const item: EditHistoryItem = {
      settings: { ...s },
      colored: col,
      inverted: inv,
      tint: t
    };
    freshHistory.push(item);
    if (freshHistory.length > 25) {
      freshHistory.shift();
    }
    setHistory(freshHistory);
    setHistoryIndex(freshHistory.length - 1);
  };

  const undo = () => {
    if (historyIndex > 0) {
      const prevIdx = historyIndex - 1;
      const targetState = history[prevIdx];
      setHistoryIndex(prevIdx);
      setSettings({ ...targetState.settings });
      setColored(targetState.colored);
      setInverted(targetState.inverted);
      setTint(targetState.tint);
    }
  };

  const redo = () => {
    if (historyIndex < history.length - 1) {
      const nextIdx = historyIndex + 1;
      const targetState = history[nextIdx];
      setHistoryIndex(nextIdx);
      setSettings({ ...targetState.settings });
      setColored(targetState.colored);
      setInverted(targetState.inverted);
      setTint(targetState.tint);
    }
  };

  // Custom loader for image file inputs
  const parseImageFile = (file: File) => {
    if (!file || !file.type.startsWith('image/')) return;
    setIsLoading(true);
    setActivePresetId('classic_graphite');

    const reader = new FileReader();
    reader.onload = async (e) => {
      const dataUrl = e.target?.result as string;
      try {
        const img = await loadImageElement(dataUrl);
        setActiveImage(img);
        setOriginalSrc(dataUrl);
        setActiveImageName(file.name.split('.')[0]);
        
        // Reset custom values to default graphite on upload
        const initialPreset = PRESETS.find(p => p.id === 'classic_graphite')!;
        setSettings({ ...initialPreset.settings });
        setColored(initialPreset.colored);
        setInverted(initialPreset.inverted);
        setTint(initialPreset.tint);
        setRotation(0);
        setFlipH(false);
        setFlipV(false);
        setHistory([{
          settings: { ...initialPreset.settings },
          colored: initialPreset.colored,
          inverted: initialPreset.inverted,
          tint: initialPreset.tint
        }]);
        setHistoryIndex(0);
      } catch (err) {
        alert('Could not load or parse uploaded photo.');
      } finally {
        setIsLoading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      parseImageFile(e.target.files[0]);
    }
  };

  // Preset activation
  const applyPreset = (preset: SketchPreset) => {
    setSettings({ ...preset.settings });
    setColored(preset.colored);
    setInverted(preset.inverted);
    setTint(preset.tint);
    setActivePresetId(preset.id);
    pushStateToHistory(preset.settings, preset.colored, preset.inverted, preset.tint);
  };

  // Direct single slider adjustment handler
  const updateSetting = (key: keyof SliderSettings, value: number) => {
    const updatedSettings = {
      ...settings,
      [key]: value
    };
    setSettings(updatedSettings);
    setActivePresetId('custom');
  };

  // Handle preset adjustment releases
  const handleSliderRelease = () => {
    pushStateToHistory(settings, colored, inverted, tint);
  };

  // Load Unsplash Samples instantly
  const loadSample = async (sample: SampleImage) => {
    setIsLoading(true);
    setActivePresetId('classic_graphite');
    try {
      const img = await loadImageElement(sample.url);
      setActiveImage(img);
      setOriginalSrc(sample.url);
      setActiveImageName(sample.id);

      const initialPreset = PRESETS.find(p => p.id === 'classic_graphite')!;
      setSettings({ ...initialPreset.settings });
      setColored(initialPreset.colored);
      setInverted(initialPreset.inverted);
      setTint(initialPreset.tint);
      setRotation(0);
      setFlipH(false);
      setFlipV(false);
      setHistory([{
        settings: { ...initialPreset.settings },
        colored: initialPreset.colored,
        inverted: initialPreset.inverted,
        tint: initialPreset.tint
      }]);
      setHistoryIndex(0);
    } catch (err) {
      alert('Failed to stream sample photo. Please try uploading your own instead.');
    } finally {
      setIsLoading(false);
    }
  };

  // HTML Export / High Resolution full download pipeline (No quality loss!)
  const triggerHighResolutionDownload = () => {
    if (!activeImage) return;

    try {
      const downloadCanvas = document.createElement('canvas');
      // Pass null as maxDimension to render at pristine, native original resolution!
      renderSketch(
        activeImage,
        settings,
        colored,
        inverted,
        tint,
        downloadCanvas,
        null, // Native resolution output
        rotation,
        flipH,
        flipV
      );

      const link = document.createElement('a');
      link.download = `${activeImageName || 'sketch'}_pencil_drawing.png`;
      link.href = downloadCanvas.toDataURL('image/png');
      link.click();
    } catch (err) {
      console.error('Download preparation failed:', err);
      alert('Export failed due to browser security restrictions or memory bounds.');
    }
  };

  // DragnDrop triggers
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(true);
  };

  const handleDragLeave = () => {
    setIsDraggingOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      parseImageFile(e.dataTransfer.files[0]);
    }
  };

  // Reset to initial settings
  const handleReset = () => {
    const initialPreset = PRESETS.find(p => p.id === 'classic_graphite')!;
    setSettings({ ...initialPreset.settings });
    setColored(initialPreset.colored);
    setInverted(initialPreset.inverted);
    setTint(initialPreset.tint);
    setActivePresetId('classic_graphite');
    setRotation(0);
    setFlipH(false);
    setFlipV(false);
    pushStateToHistory(initialPreset.settings, initialPreset.colored, initialPreset.inverted, initialPreset.tint);
  };

  // Popular Color tints for user palettes
  const CUSTOM_TINTS = [
    { name: 'Pure Graphite', hex: 'none' },
    { name: 'Drafting Indigo', hex: '#0a2342' },
    { name: 'Aged Sepia', hex: '#63452c' },
    { name: 'Forest Charcoal', hex: '#243428' },
    { name: 'Red Sanguine', hex: '#6c2727' }
  ];

  return (
    <div className="min-h-screen bg-[#0f1115] text-white flex flex-col antialiased relative overflow-hidden font-sans">
      
      {/* Mesh Gradient Background Elements */}
      <div className="absolute top-[-100px] left-[-100px] w-[500px] h-[500px] bg-indigo-600/15 rounded-full blur-[120px] pointer-events-none z-0"></div>
      <div className="absolute bottom-[-100px] right-[-100px] w-[600px] h-[600px] bg-purple-600/15 rounded-full blur-[140px] pointer-events-none z-0"></div>
      <div className="absolute top-[200px] right-[100px] w-[300px] h-[300px] bg-slate-400/5 rounded-full blur-[100px] pointer-events-none z-0"></div>

      {/* 1. Header Navigation Glass Bar */}
      <header className="sticky top-0 z-50 bg-white/5 border-b border-white/10 backdrop-blur-xl px-5 py-4 shadow-xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl text-white shadow-xl shadow-indigo-500/10">
            <Pencil className="w-5 h-5 animate-pulse text-white" />
          </div>
          <div>
            <span className="text-[9px] uppercase tracking-[0.2em] font-bold text-indigo-400 font-mono">Artboards Graphix</span>
            <h1 className="text-xl font-bold font-display tracking-tight text-white leading-tight">
              Graphite Pencil Studio
            </h1>
          </div>
        </div>

        {/* Global Toolbar Operations */}
        {activeImage && (
          <div className="flex items-center flex-wrap gap-2 sm:gap-3 z-10">
            {/* History control nodes */}
            <div className="flex items-center bg-white/5 border border-white/10 rounded-lg p-0.5">
              <button
                onClick={undo}
                disabled={historyIndex === 0}
                className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 disabled:hover:text-slate-300 rounded hover:bg-white/10 transition-all font-semibold"
                title="Undo operation"
              >
                <Undo2 className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={redo}
                disabled={historyIndex >= history.length - 1}
                className="p-1.5 text-slate-300 hover:text-white disabled:opacity-30 disabled:hover:text-slate-300 rounded hover:bg-white/10 transition-all font-semibold"
                title="Redo operation"
              >
                <Redo2 className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Geometry transformation helpers */}
            <div className="flex items-center bg-white/5 border border-white/10 rounded-lg p-0.5" title="Image transformations">
              <button
                onClick={() => {
                  setRotation((prev) => (prev + 90) % 360);
                  pushStateToHistory(settings, colored, inverted, tint);
                }}
                className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 transition-all"
                title="Rotate 90 degrees"
              >
                <RotateCw className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setFlipH((prev) => !prev);
                  pushStateToHistory(settings, colored, inverted, tint);
                }}
                className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 transition-all"
                title="Mirror Horizontally"
              >
                <FlipHorizontal className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => {
                  setFlipV((prev) => !prev);
                  pushStateToHistory(settings, colored, inverted, tint);
                }}
                className="p-1.5 text-slate-300 hover:text-white rounded hover:bg-white/10 transition-all"
                title="Mirror Vertically"
              >
                <FlipVertical className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Reset */}
            <button
              onClick={handleReset}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-medium text-xs rounded-lg transition-all flex items-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              Clear Shaders
            </button>

            {/* File Change */}
            <button
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-semibold text-xs rounded-lg transition-all flex items-center gap-1.5"
            >
              <Upload className="w-3.5 h-3.5 text-indigo-400" />
              New Photo
            </button>

            {/* High Resolution Render Download */}
            <button
              onClick={triggerHighResolutionDownload}
              className="px-4 py-1.5 bg-gradient-to-br from-indigo-500 to-purple-600 hover:from-indigo-650 hover:to-purple-750 text-white font-semibold text-xs rounded-lg transition-all shadow-lg hover:shadow-indigo-500/20 active:scale-95 flex items-center gap-1.5 border border-indigo-400/20"
            >
              <Download className="w-3.5 h-3.5" />
              Export HD Sketch
            </button>
          </div>
        )}
      </header>

      {/* Main workspace */}
      <main className="flex-1 w-full max-w-7xl mx-auto p-4 lg:p-6 flex flex-col lg:flex-row gap-6 relative z-10">
        
        {/* Core dynamic content controller */}
        <AnimatePresence mode="wait">
          {!activeImage ? (
            /* Upload Portal view (With beautiful frosted design context) */
            <motion.div 
              key="portal"
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -15 }}
              className="w-full flex flex-col gap-8 py-4 sm:py-8"
            >
              {/* Drag drop glass banner card */}
              <div 
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`w-full max-w-3xl mx-auto p-8 sm:p-14 border border-white/10 rounded-3xl flex flex-col items-center justify-center text-center transition-all bg-white/5 backdrop-blur-xl relative overflow-hidden shadow-2xl ${
                  isDraggingOver 
                    ? 'border-indigo-500/80 bg-indigo-500/10 scale-[1.01]' 
                    : 'hover:border-white/20'
                }`}
                id="drop-zone"
              >
                <div className="absolute top-0 right-0 w-36 h-36 bg-purple-500/5 blur-[50px] pointer-events-none"></div>
                
                <div className="p-4 bg-white/5 border border-white/10 text-indigo-400 rounded-full mb-4 shadow-inner">
                  <Upload className="w-10 h-10" />
                </div>
                <h3 className="text-xl font-bold font-display text-white mb-2">
                  Upload Photo & Apply Pencil Filter
                </h3>
                <p className="text-sm text-slate-300 max-w-md mb-6 leading-relaxed">
                  Drag and drop any photography portrait, scenic view, object, or document illustration here, or search our creative samples below.
                </p>

                <input 
                  type="file" 
                  ref={fileInputRef}
                  onChange={handleFileChange}
                  accept="image/*"
                  className="hidden" 
                />
                
                <button 
                  onClick={() => fileInputRef.current?.click()}
                  className="px-6 py-2.5 bg-gradient-to-br from-indigo-500 to-purple-600 hover:from-indigo-600 hover:to-purple-700 text-white text-sm font-semibold rounded-xl shadow-lg hover:shadow-indigo-500/10 cursor-pointer transition-all active:scale-98 border border-indigo-400/10"
                >
                  Browse Device Photo
                </button>

                {isLoading && (
                  <div className="absolute inset-0 bg-[#0f1115]/95 flex flex-col items-center justify-center">
                    <Loader2 className="w-8 h-8 text-indigo-400 animate-spin mb-3" />
                    <span className="text-sm font-medium text-slate-300 font-mono">Calibrating canvas coordinates...</span>
                  </div>
                )}
              </div>

              {/* Sample Preloaded Photos section */}
              <div className="w-full max-w-3xl mx-auto">
                <div className="flex items-center gap-2 mb-4 justify-center">
                  <Sparkles className="w-4 h-4 text-purple-400" />
                  <h4 className="text-xs font-semibold text-slate-400 tracking-[0.15em] uppercase font-mono">
                    Artistic Sandbox Sample Images
                  </h4>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                  {SAMPLE_IMAGES.map((sample) => (
                    <div 
                      key={sample.id}
                      onClick={() => loadSample(sample)}
                      className="group cursor-pointer bg-white/5 border border-white/5 hover:border-indigo-500/50 rounded-2xl overflow-hidden shadow-lg hover:shadow-2xl backdrop-blur-md transition-all scale-100 hover:scale-[1.03] flex flex-col"
                    >
                      <div className="aspect-[4/3] w-full overflow-hidden relative">
                        <img 
                          src={sample.url} 
                          alt={sample.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-all duration-300"
                          referrerPolicy="no-referrer"
                        />
                        <span className="absolute bottom-1 right-1 bg-black/75 px-1.5 py-0.5 text-[8.5px] text-slate-300 font-mono rounded">
                          {sample.category}
                        </span>
                      </div>
                      <div className="p-2.5 flex-1 flex flex-col justify-between bg-[#15171d]">
                        <h5 className="text-[11.5px] font-semibold text-white truncate group-hover:text-indigo-400 transition-colors">
                          {sample.name}
                        </h5>
                        <p className="text-[9.5px] text-slate-400 font-sans truncate mt-0.5">
                          by {sample.photographer}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ) : (
            /* Active Sandbox Editor View */
            <motion.div 
              key="editor"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="w-full flex flex-col lg:flex-row gap-6 relative"
            >
              
              {/* Left Column: Side-by-Side Review Workspace */}
              <div className="flex-1 flex flex-col gap-4">
                
                {/* View Layout Controls bar */}
                <div className="flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl px-4 py-2.5 shadow-xl backdrop-blur-xl">
                  <div className="flex items-center gap-1 bg-white/5 p-0.5 rounded-lg text-xs font-semibold border border-white/5">
                    <button
                      onClick={() => setViewMode('split')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        viewMode === 'split' 
                          ? 'bg-gradient-to-br from-indigo-505 to-indigo-600 bg-indigo-600 text-white shadow-sm' 
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Comparison Slider
                    </button>
                    <button
                      onClick={() => setViewMode('side-by-side')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        viewMode === 'side-by-side' 
                          ? 'bg-gradient-to-br from-indigo-505 to-indigo-600 bg-indigo-600 text-white shadow-sm' 
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Side by Side
                    </button>
                    <button
                      onClick={() => setViewMode('canvas-only')}
                      className={`px-3 py-1 rounded-md transition-all ${
                        viewMode === 'canvas-only' 
                          ? 'bg-gradient-to-br from-indigo-505 to-indigo-600 bg-indigo-600 text-white shadow-sm' 
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      Easel Only
                    </button>
                  </div>

                  {/* Indicator info panel */}
                  <div className="hidden sm:flex items-center gap-2 text-[10.5px] text-slate-400">
                    <span className="font-mono bg-white/5 border border-white/5 px-2 py-0.5 rounded font-medium">
                      GPU Render Output
                    </span>
                    {activePresetId !== 'custom' && (
                      <span className="font-mono font-bold text-indigo-400 flex items-center gap-1 capitalize">
                        <Sparkles className="w-3 h-3" />
                        {activePresetId.replace('_', ' ')}
                      </span>
                    )}
                  </div>
                </div>

                {/* Viewport Core viewport canvas container */}
                <div className="flex-1 flex items-center justify-center relative min-h-[400px] lg:min-h-[500px]">
                  
                  {/* Processing / Rendering loader banner indicator */}
                  {isProcessing && (
                    <div className="absolute top-4 right-4 z-40 bg-slate-900/90 backdrop-blur-md border border-white/10 px-3 py-1.5 rounded-xl shadow-lg flex items-center gap-1.5 text-xs font-semibold text-slate-200 font-mono">
                      <Loader2 className="w-3.5 h-3.5 text-indigo-400 animate-spin" />
                      Refining details...
                    </div>
                  )}

                  {/* 1) ViewMode:: 'split' Interactive Drag slider viewport */}
                  {viewMode === 'split' && (
                    <div 
                      ref={containerRef}
                      className="relative overflow-hidden rounded-3xl border border-white/5 bg-black/40 shadow-2xl flex items-center justify-center w-full max-w-[800px] max-h-[600px] select-none touch-none aspect-[4/3] group"
                      onMouseMove={handleMouseMove}
                      onTouchMove={handleTouchMove}
                      onMouseDown={() => setIsDraggingCompare(true)}
                      onMouseUp={() => setIsDraggingCompare(false)}
                      onMouseLeave={() => setIsDraggingCompare(false)}
                    >
                      {/* Bottom layer: Rotated, original calibrated template */}
                      <canvas 
                        ref={originalCanvasRef}
                        className="max-w-full max-h-full object-contain pointer-events-none rounded outline-none"
                      />

                      {/* Top layer: Canvas processed pencil sketch clipped beautifully */}
                      <div 
                        className="absolute inset-0 flex items-center justify-center pointer-events-none"
                        style={{
                          clipPath: `inset(0 ${100 - compareOffset}% 0 0)`
                        }}
                      >
                        <canvas 
                          ref={previewCanvasRef}
                          className="max-w-full max-h-full object-contain h-full w-full rounded outline-none"
                        />
                      </div>

                      {/* Draggable vertical overlay slider handlebar */}
                      <div 
                        className="absolute top-0 bottom-0 z-30 cursor-ew-resize flex flex-col justify-center items-center"
                        style={{ left: `${compareOffset}%`, transform: 'translateX(-50%)' }}
                        onMouseDown={(e) => {
                          e.preventDefault();
                          setIsDraggingCompare(true);
                        }}
                      >
                        <div className="h-full w-[2px] bg-indigo-500/50 hover:bg-indigo-500 shadow-md flex items-center justify-center relative">
                          <button className="z-30 absolute p-2 bg-gradient-to-br from-indigo-500 to-purple-600 border border-white/20 text-white rounded-full shadow-2xl hover:scale-110 active:scale-95 transition-transform flex items-center justify-center pointer-events-none">
                            <SlidersHorizontal className="w-3.5 h-3.5 text-white" />
                          </button>
                        </div>
                      </div>

                      {/* Side labels overlay */}
                      <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm px-2.5 py-1 text-[9px] tracking-wider uppercase font-mono font-bold text-slate-350 rounded border border-white/5 shadow-md">
                        Original Raw Image
                      </div>
                      <div className="absolute top-4 right-4 bg-indigo-650/80 backdrop-blur-sm px-2.5 py-1 text-[9px] tracking-wider uppercase font-mono font-bold text-white rounded border border-indigo-400/20 shadow-md">
                        Pencil Canvas output
                      </div>
                    </div>
                  )}

                  {/* 2) ViewMode:: 'side-by-side' Viewport panel */}
                  {viewMode === 'side-by-side' && (
                    <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-4 max-w-[950px]">
                      <div className="bg-[#15171d]/60 border border-white/5 p-4 rounded-3xl flex flex-col items-center gap-2">
                        <canvas 
                          className="max-h-[350px] w-auto max-w-full object-contain rounded-lg shadow-2xl"
                          ref={originalCanvasRef}
                        />
                        <span className="text-[9px] text-slate-400 uppercase tracking-[0.2em] font-mono font-semibold mt-2">
                          Original Reference Photo
                        </span>
                      </div>
                      
                      <div className="bg-[#15171d]/60 border border-white/5 p-4 rounded-3xl flex flex-col items-center gap-2">
                        <canvas 
                          className="max-h-[350px] w-auto max-w-full object-contain rounded-lg shadow-2xl"
                          ref={previewCanvasRef}
                        />
                        <span className="text-[9px] text-indigo-451 text-indigo-400 uppercase tracking-[0.2em] font-mono font-semibold mt-2">
                          Draft Graphite Render Output
                        </span>
                      </div>
                    </div>
                  )}

                  {/* 3) ViewMode:: 'sketch-only' Full easel artwork view */}
                  {viewMode === 'canvas-only' && (
                    <div className="relative p-6 bg-white shadow-2xl hover:shadow-inner max-w-[700px] flex items-center justify-center aspect-[4/3] w-full rounded-2xl border border-slate-200">
                      <canvas 
                        ref={previewCanvasRef}
                        className="max-w-full max-h-full object-contain rounded"
                      />
                      <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-md px-3 py-1.5 rounded-full shadow-lg flex items-center gap-2 text-slate-900 border border-slate-200">
                        <span className="text-[10px] font-bold uppercase tracking-wide font-mono">Fine Graphite Style</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: Custom Control Sandbox Adjustments Panel */}
              <div className="w-full lg:w-[400px] flex flex-col gap-4">
                
                {/* Panel Navigation tab header */}
                <div className="bg-white/5 border border-white/10 rounded-2xl overflow-hidden shadow-2xl backdrop-blur-xl flex flex-col">
                  
                  {/* Glassmorphism custom tabs wrapper */}
                  <div className="grid grid-cols-4 border-b border-white/10 bg-white/5 p-1 text-xs font-semibold">
                    <button
                      onClick={() => setActiveTab('presets')}
                      className={`py-2 rounded-lg text-center transition-all ${
                        activeTab === 'presets' 
                          ? 'bg-gradient-to-br from-indigo-500/20 to-purple-600/20 text-white shadow-sm border border-indigo-500/30 font-bold' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Presets
                    </button>
                    <button
                      onClick={() => setActiveTab('adjust')}
                      className={`py-2 rounded-lg text-center transition-all ${
                        activeTab === 'adjust' 
                          ? 'bg-gradient-to-br from-indigo-500/20 to-purple-600/20 text-white shadow-sm border border-indigo-500/30 font-bold' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Lines
                    </button>
                    <button
                      onClick={() => setActiveTab('lighting')}
                      className={`py-2 rounded-lg text-center transition-all ${
                        activeTab === 'lighting' 
                          ? 'bg-gradient-to-br from-indigo-500/20 to-purple-600/20 text-white shadow-sm border border-indigo-500/30 font-bold' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Exposure
                    </button>
                    <button
                      onClick={() => setActiveTab('canvas')}
                      className={`py-2 rounded-lg text-center transition-all ${
                        activeTab === 'canvas' 
                          ? 'bg-gradient-to-br from-indigo-500/20 to-purple-600/20 text-white shadow-sm border border-indigo-500/30 font-bold' 
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      Fibers
                    </button>
                  </div>

                  {/* Custom control bodies */}
                  <div className="p-5 max-h-[580px] overflow-y-auto custom-scrollbar">
                    
                    {/* Tab 1: Artisan Predefined Filter Presets */}
                    {activeTab === 'presets' && (
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center gap-1.5 text-slate-400 mb-2">
                          <Palette className="w-3.5 h-3.5 text-indigo-400" />
                          <h4 className="text-[10px] uppercase font-bold tracking-[0.1em] font-mono">
                            Artistic Design Mediums
                          </h4>
                        </div>

                        {PRESETS.map((preset) => {
                          const isActive = activePresetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              onClick={() => applyPreset(preset)}
                              className={`w-full group text-left px-4 py-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                                isActive 
                                  ? 'border-indigo-500/40 bg-white/5 shadow-lg' 
                                  : 'border-white/5 hover:border-white/10 bg-white/0 hover:bg-white/5'
                              }`}
                            >
                              <div className="flex-1">
                                <h5 className={`text-xs font-semibold ${
                                  isActive ? 'text-indigo-400' : 'text-slate-20s text-slate-100'
                                }`}>
                                  {preset.name}
                                </h5>
                                <p className="text-[11px] text-slate-400 leading-relaxed mt-0.5">
                                  {preset.description}
                                </p>
                              </div>
                              <div className={`p-1.5 rounded-full border transition-all ${
                                isActive 
                                  ? 'bg-indigo-600 border-indigo-400 text-white' 
                                  : 'bg-transparent border-white/10 text-transparent group-hover:border-white/20'
                              }`}>
                                <Check className="w-3.5 h-3.5 text-white" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}

                    {/* Tab 2: Charcoal / Pencil Line adjustments */}
                    {activeTab === 'adjust' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex items-center gap-1.5 text-slate-400 mb-2">
                          <SlidersHorizontal className="w-3.5 h-3.5 text-indigo-400" />
                          <h4 className="text-[10px] uppercase font-bold tracking-[0.1em] font-mono">
                            Pencil Shading & Contours
                          </h4>
                        </div>

                        {/* Blur Radius slider */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-300 flex items-center gap-1.5">
                              Line Softness (Pencil Lead)
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.blurRadius}px
                            </span>
                          </div>
                          <div className="flex items-center gap-2">
                            <input 
                              type="range"
                              min="1"
                              max="20"
                              step="1"
                              value={settings.blurRadius}
                              onChange={(e) => updateSetting('blurRadius', parseInt(e.target.value))}
                              onMouseUp={handleSliderRelease}
                              onTouchEnd={handleSliderRelease}
                              className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                            />
                          </div>
                          <p className="text-[10px] text-slate-400">
                            Low values produce sharp high-detail architectural drafting lines. High values simulate smudged charcoal.
                          </p>
                        </div>

                        {/* Line Strength slider */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Contour Line Density
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.lineStrength}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="10"
                            max="100"
                            step="5"
                            value={settings.lineStrength}
                            onChange={(e) => updateSetting('lineStrength', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Adjusts outer contour thresholds and lines brightness contrast weights.
                          </p>
                        </div>

                        {/* Dark Shading Layer Multiply threshold */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Charcoal Shadow Multiply
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.darkThreshold}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={settings.darkThreshold}
                            onChange={(e) => updateSetting('darkThreshold', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Controls the percentage of grey photorealistic shadows multiplied back over outlines.
                          </p>
                        </div>

                        {/* Technical Ink Level threshold */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Inking Sharpness Clamps
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.inkLevels}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={settings.inkLevels}
                            onChange={(e) => updateSetting('inkLevels', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Thresholding logic converts soft gradients into deep black felt-tip ink blocks.
                          </p>
                        </div>
                      </div>
                    )}

                    {/* Tab 3: Image lighting and Color sketch setups */}
                    {activeTab === 'lighting' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex items-center gap-1.5 text-slate-400 mb-2">
                          <Paintbrush className="w-3.5 h-3.5 text-indigo-400" />
                          <h4 className="text-[10px] uppercase font-bold tracking-[0.1em] font-mono">
                            Exposure & Shading Inputs
                          </h4>
                        </div>

                        {/* Source Brightness */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Input Brightness
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.brightness}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="50"
                            max="150"
                            step="2"
                            value={settings.brightness}
                            onChange={(e) => updateSetting('brightness', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                        </div>

                        {/* Source Contrast */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Input Contrast
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.contrast}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="50"
                            max="180"
                            step="3"
                            value={settings.contrast}
                            onChange={(e) => updateSetting('contrast', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                        </div>

                        {/* Colored Pencil Switcher */}
                        <div className="bg-[#1c1e24] p-3.5 rounded-2xl border border-white/10 mt-2 flex flex-col gap-3">
                          <div className="flex items-center justify-between">
                            <div>
                              <h5 className="text-xs font-semibold text-slate-105">
                                Colored Pencil Medium
                              </h5>
                              <p className="text-[10px] text-slate-400 mt-0.5 font-sans">
                                Preserves photographic hues under hand-sketch vectors.
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                const freshVal = !colored;
                                setColored(freshVal);
                                setActivePresetId('custom');
                                pushStateToHistory(settings, freshVal, inverted, tint);
                              }}
                              className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                colored ? 'bg-indigo-650 bg-indigo-600' : 'bg-slate-700'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-xl transition duration-200 ease-in-out ${
                                  colored ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>

                          {colored && (
                            <motion.div 
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: 'auto' }}
                              className="flex flex-col gap-2 pt-2 border-t border-white/10"
                            >
                              <div className="flex justify-between items-center text-[10px] text-slate-300 font-mono">
                                <label className="font-semibold">
                                  Color Saturation Level
                                </label>
                                <span className="text-indigo-400 font-bold">
                                  {settings.saturation}%
                                </span>
                              </div>
                              <input 
                                type="range"
                                min="0"
                                max="200"
                                step="5"
                                value={settings.saturation}
                                onChange={(e) => updateSetting('saturation', parseInt(e.target.value))}
                                onMouseUp={handleSliderRelease}
                                className="w-full accent-indigo-500 cursor-pointer h-1 bg-white/10 rounded-md appearance-none"
                              />
                            </motion.div>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Tab 4: Paper fibers, custom tints and grid overlays */}
                    {activeTab === 'canvas' && (
                      <div className="flex flex-col gap-5">
                        <div className="flex items-center gap-1.5 text-slate-400 mb-2">
                          <Layers className="w-3.5 h-3.5 text-indigo-400" />
                          <h4 className="text-[10px] uppercase font-bold tracking-[0.1em] font-mono">
                            Artboard & Blueprint Textures
                          </h4>
                        </div>

                        {/* Paper texture overlay */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Sketchpad Paper Grain
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.paperTexture}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={settings.paperTexture}
                            onChange={(e) => updateSetting('paperTexture', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Procedural overlay replicates beautiful hot-press visual linen fibers.
                          </p>
                        </div>

                        {/* Engraved Diagonal lines overlay */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Crosshatch Shading
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.crosshatch}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={settings.crosshatch}
                            onChange={(e) => updateSetting('crosshatch', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                          <p className="text-[10px] text-slate-400">
                            Replicates traditional woodcut physical press lines shading diagonally.
                          </p>
                        </div>

                        {/* Vignette slider */}
                        <div className="flex flex-col gap-2">
                          <div className="flex justify-between items-center text-[11px] text-slate-300 uppercase tracking-widest font-mono">
                            <label className="font-semibold text-slate-305">
                              Corner Vignette Shadow
                            </label>
                            <span className="text-white bg-white/10 px-1.5 py-0.5 rounded border border-white/5">
                              {settings.vignette}%
                            </span>
                          </div>
                          <input 
                            type="range"
                            min="0"
                            max="100"
                            step="5"
                            value={settings.vignette}
                            onChange={(e) => updateSetting('vignette', parseInt(e.target.value))}
                            onMouseUp={handleSliderRelease}
                            onTouchEnd={handleSliderRelease}
                            className="w-full accent-indigo-500 cursor-pointer h-1.5 bg-white/10 rounded-lg appearance-none"
                          />
                        </div>

                        {/* Custom Color inks and Blueprint mode inverted options */}
                        <div className="border-t border-white/10 pt-4 flex flex-col gap-4">
                          <div>
                            <h5 className="text-xs font-semibold text-slate-200">
                              Artistic Medium Tone Dye / Tint
                            </h5>
                            <p className="text-[10px] text-slate-400 mt-0.5 mb-2.5">
                              Tint the charcoal ink or parchment backing with deep rustic tones.
                            </p>
                            
                            <div className="flex flex-wrap gap-2">
                              {CUSTOM_TINTS.map((tItem) => {
                                const isCurrent = tint === tItem.hex;
                                return (
                                  <button
                                    key={tItem.name}
                                    onClick={() => {
                                      const selectedTint = tItem.hex;
                                      setTint(selectedTint);
                                      // If blue is selected, helper toggle inversion for architect lookup!
                                      const shouldAutoInvert = selectedTint === '#0a2342';
                                      if (shouldAutoInvert) {
                                        setInverted(true);
                                      } else if (tint === '#0a2342') {
                                        setInverted(false);
                                      }
                                      setActivePresetId('custom');
                                      pushStateToHistory(settings, colored, shouldAutoInvert, selectedTint);
                                    }}
                                    className={`px-2.5 py-1.5 text-[10px] font-bold rounded-lg border transition-all flex items-center gap-1.5 uppercase tracking-wide font-mono ${
                                      isCurrent 
                                        ? 'border-indigo-500 bg-indigo-500/20 text-white shadow-lg' 
                                        : 'border-white/5 bg-white/5 text-slate-400 hover:text-slate-200 hover:border-white/10'
                                    }`}
                                  >
                                    {tItem.hex !== 'none' && (
                                      <span 
                                        className="w-2.5 h-2.5 rounded-full border border-white/10 inline-block shrink-0" 
                                        style={{ backgroundColor: tItem.hex }}
                                      />
                                    )}
                                    {tItem.name.replace('Pure ', '').replace('Forest Charcoal', 'Forest').replace('Drafting Indigo', 'Indigo').replace('Aged ', '').replace('Red Sanguine', 'Sanguine')}
                                  </button>
                                );
                              })}
                            </div>
                          </div>

                          {/* Linear Inversion control (Blueprint Chalk, Chalk Blackboard) */}
                          <div className="flex items-center justify-between bg-[#1c1e24] p-3 rounded-2xl border border-white/10">
                            <div>
                              <h5 className="text-xs font-semibold text-slate-105">
                                Inverted Chalk Sketch
                              </h5>
                              <p className="text-[10px] text-slate-400 mt-0.5">
                                Turns drawings white on blackboard paper sheets.
                              </p>
                            </div>
                            <button
                              onClick={() => {
                                const freshInverted = !inverted;
                                setInverted(freshInverted);
                                setActivePresetId('custom');
                                pushStateToHistory(settings, colored, freshInverted, tint);
                              }}
                              className={`relative inline-flex h-5 w-10 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-none ${
                                inverted ? 'bg-indigo-650 bg-indigo-600' : 'bg-slate-700'
                              }`}
                            >
                              <span
                                className={`pointer-events-none inline-block h-4 w-4 transform rounded-full bg-white shadow-lg transition duration-200 ease-in-out ${
                                  inverted ? 'translate-x-5' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Helpful spec info glass box */}
                {activeImage && (
                  <div className="bg-white/5 border border-white/10 rounded-2xl p-4 shadow-xl backdrop-blur-xl flex items-start gap-2.5">
                    <Info className="w-4 h-4 text-indigo-400 shrink-0 mt-0.5" />
                    <div>
                      <h5 className="text-[10px] uppercase font-bold text-indigo-400 tracking-[0.1em] font-mono">
                        Hardware Accelerated Specs
                      </h5>
                      <p className="text-[11px] text-slate-300 leading-normal mt-0.5">
                        High resolution non-destructive vector rendering is fully complete. Click <b className="text-indigo-400 cursor-pointer hover:underline font-bold" onClick={() => fileInputRef.current?.click()}>New Photo</b> to load another reference canvas file.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Elegant glass status bar footer */}
      <footer className="h-12 bg-white/5 border-t border-white/10 flex items-center justify-between px-6 text-[10px] text-slate-400 font-mono uppercase tracking-widest z-20 mt-auto">
        <div className="flex items-center space-x-6">
          <span>Project: Pencil_Sketer_Active</span>
          <span className="hidden sm:inline">Format: PNG Lossless</span>
          <span className="hidden md:inline">Processing: Client-Side canvas</span>
        </div>
        <div className="flex items-center space-x-3 text-right">
          <div className="w-2 h-2 rounded-full bg-green-400 shadow-[0_0_8px_rgb(74,222,128)]"></div>
          <span className="text-indigo-400 font-bold">Studio Active</span>
        </div>
      </footer>
    </div>
  );
}
