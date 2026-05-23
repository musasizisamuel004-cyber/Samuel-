/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { SampleImage, SketchPreset } from '../types';

export const SAMPLE_IMAGES: SampleImage[] = [
  {
    id: 'portrait_classic',
    name: 'Classic Portrait',
    url: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=800&q=80',
    category: 'Portrait',
    photographer: 'Matheus Ferrero'
  },
  {
    id: 'cathedral_lines',
    name: 'Gothic Cathedral',
    url: 'https://images.unsplash.com/photo-1548625361-155de8c7375a?auto=format&fit=crop&w=800&q=80',
    category: 'Architecture',
    photographer: 'Sven-Erik Arndt'
  },
  {
    id: 'vintage_car',
    name: 'Retro Sportscar',
    url: 'https://images.unsplash.com/photo-1525609004556-c46c7d6cf0a3?auto=format&fit=crop&w=800&q=80',
    category: 'Object',
    photographer: 'Campbell'
  },
  {
    id: 'botanical_detail',
    name: 'Magnolia Blossoms',
    url: 'https://images.unsplash.com/photo-1525310072745-f49212b5ac6d?auto=format&fit=crop&w=800&q=80',
    category: 'Nature',
    photographer: 'Zhengbo'
  },
  {
    id: 'mountain_valley',
    name: 'Mountain Peak Valley',
    url: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=800&q=80',
    category: 'Landscape',
    photographer: 'Kal Vis'
  }
];

export const PRESETS: SketchPreset[] = [
  {
    id: 'classic_graphite',
    name: 'Classic Graphite',
    description: 'Traditional fine lead sketching on clean sketchpad paper.',
    colored: false,
    inverted: false,
    tint: 'none',
    settings: {
      blurRadius: 4,
      contrast: 105,
      brightness: 100,
      saturation: 0,
      lineStrength: 100,
      darkThreshold: 35,
      paperTexture: 20,
      vignette: 15,
      crosshatch: 0,
      inkLevels: 0
    }
  },
  {
    id: 'deep_charcoal',
    name: 'Deep Charcoal',
    description: 'Broad, dark charcoal strokes with soft smudged shadows.',
    colored: false,
    inverted: false,
    tint: 'none',
    settings: {
      blurRadius: 8,
      contrast: 125,
      brightness: 95,
      saturation: 0,
      lineStrength: 100,
      darkThreshold: 65,
      paperTexture: 35,
      vignette: 30,
      crosshatch: 15,
      inkLevels: 20
    }
  },
  {
    id: 'colored_pencil',
    name: 'Colored Pencil',
    description: 'Keeps soft, painterly hues under colored sketch strokes.',
    colored: true,
    inverted: false,
    tint: 'none',
    settings: {
      blurRadius: 5,
      contrast: 110,
      brightness: 102,
      saturation: 115,
      lineStrength: 85,
      darkThreshold: 30,
      paperTexture: 15,
      vignette: 10,
      crosshatch: 0,
      inkLevels: 0
    }
  },
  {
    id: 'blueprint',
    name: 'Drafting Blueprint',
    description: 'Architectural blueprints drawing white chalk onto indigo gridded paper.',
    colored: false,
    inverted: true,
    tint: '#0f2b59',
    settings: {
      blurRadius: 3,
      contrast: 140,
      brightness: 105,
      saturation: 0,
      lineStrength: 100,
      darkThreshold: 50,
      paperTexture: 25,
      vignette: 40,
      crosshatch: 0,
      inkLevels: 30
    }
  },
  {
    id: 'technical_ink',
    name: 'Technical Ink Outline',
    description: 'Sharp, ultra-high contrast lines resembling detailed engineering blueprints.',
    colored: false,
    inverted: false,
    tint: 'none',
    settings: {
      blurRadius: 1,
      contrast: 180,
      brightness: 115,
      saturation: 0,
      lineStrength: 100,
      darkThreshold: 80,
      paperTexture: 5,
      vignette: 5,
      crosshatch: 0,
      inkLevels: 75
    }
  },
  {
    id: 'vintage_sepia',
    name: 'Aged Sepia Sketch',
    description: 'Soft copper sepia graphite ink rendered on yellowed antique parchment.',
    colored: false,
    inverted: false,
    tint: '#704214',
    settings: {
      blurRadius: 5,
      contrast: 105,
      brightness: 98,
      saturation: 0,
      lineStrength: 95,
      darkThreshold: 45,
      paperTexture: 45,
      vignette: 25,
      crosshatch: 10,
      inkLevels: 10
    }
  },
  {
    id: 'crosshatch_engrave',
    name: 'Crosshatch Engraving',
    description: 'Classical printing press look with cross-diagonal sketch shader lines.',
    colored: false,
    inverted: false,
    tint: 'none',
    settings: {
      blurRadius: 6,
      contrast: 115,
      brightness: 95,
      saturation: 0,
      lineStrength: 90,
      darkThreshold: 55,
      paperTexture: 25,
      vignette: 20,
      crosshatch: 40,
      inkLevels: 15
    }
  }
];
