/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface SliderSettings {
  blurRadius: number;       // Thickness & softness of sketch lines
  contrast: number;         // Image contrast before filtering
  brightness: number;       // Predraw image brightness
  saturation: number;       // For Colored Pencil sketching
  lineStrength: number;     // Multiplier/opacity for dodge layers
  darkThreshold: number;    // Emphasizes darker shading curves
  paperTexture: number;     // Opacity of paper texture overlay
  vignette: number;         // Darken corners for vintage artwork look
  crosshatch: number;       // Opacity of hand-drawn crosshatching lines
  inkLevels: number;        // Curve/threshold adjustment for ink rendering
}

export type SketchPresetId = 
  | 'classic_graphite'
  | 'deep_charcoal'
  | 'colored_pencil'
  | 'blueprint'
  | 'technical_ink'
  | 'vintage_sepia'
  | 'crosshatch_engrave';

export interface SketchPreset {
  id: SketchPresetId;
  name: string;
  description: string;
  settings: SliderSettings;
  colored: boolean;
  inverted: boolean;
  tint: string; // HEX color tint or 'none'
}

export interface PresetListItem {
  id: SketchPresetId;
  name: string;
  icon: string;
  description: string;
}

export interface EditHistoryItem {
  settings: SliderSettings;
  colored: boolean;
  inverted: boolean;
  tint: string;
}

export interface SampleImage {
  id: string;
  name: string;
  url: string;
  category: string;
  photographer: string;
}
