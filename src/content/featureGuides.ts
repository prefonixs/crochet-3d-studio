export type FeatureGuideId =
  | 'shorthand'
  | 'builder'
  | 'voice'
  | 'tracker'
  | 'viewer3d'
  | 'backup';

export interface FeatureGuideStep {
  title: string;
  detail: string;
}

export interface FeatureGuideExample {
  label: string;
  code: string;
}

export interface FeatureGuide {
  id: FeatureGuideId;
  title: string;
  chipLabel: string;
  shortSummary: string;
  steps: FeatureGuideStep[];
  examples?: FeatureGuideExample[];
  tip?: string;
}

export const FEATURE_GUIDE_ORDER: FeatureGuideId[] = [
  'shorthand',
  'builder',
  'voice',
  'tracker',
  'viewer3d',
  'backup',
];

export const FEATURE_GUIDES: Record<FeatureGuideId, FeatureGuide> = {
  shorthand: {
    id: 'shorthand',
    title: 'Crochet Shorthand & Highlights',
    chipLabel: 'Shorthand',
    shortSummary: 'Write US/UK rows, repeats, thumbholes, and colorwork with live stitch validation.',
    steps: [
      {
        title: 'Start each round with a label',
        detail:
          'Use R1:, R2:, or ranges like R5-R7: to repeat identical rounds. Start Round 1 with a magic ring (mr) or foundation chain (ch).',
      },
      {
        title: 'Use repeats, modifiers & openings',
        detail:
          'Group repeats with parentheses and xN, add BLO/FLO for ribbing or sharp turns, and use ch N, sk M to bridge open thumbholes or eyelets.',
      },
      {
        title: 'Add colors & check stitch math',
        detail:
          'Define yarn tags with @color B #4E7A66 (or the + swatch button) and switch inline using [B]. Optional trailing counts like (24) are verified automatically.',
      },
      {
        title: 'Read the gutters & 3D highlights',
        detail:
          'The right gutter shows stitches produced per line. Clicking a line glows that round green in 3D; any mismatch or syntax error highlights red.',
      },
    ],
    examples: [
      { label: 'Magic ring + repeat', code: 'R1: mr 6 sc (6)\nR3: (sc, inc) x6 (18)' },
      { label: 'Range & ribbing', code: 'R5-R7 (BLO): 24 sc (24)' },
      { label: 'Open thumbhole', code: 'R16: 2 sc, ch 4, sk 14, 20 sc (26)' },
      { label: 'Tapestry colorwork', code: '[K] 8 sc, [W] 1 sc, [K] 5 sc' },
    ],
    tip: 'Tap any diagnostic row in the Validation Banner to jump straight to that line.',
  },
  builder: {
    id: 'builder',
    title: 'Parametric Builder & Tapestry Grid',
    chipLabel: 'Builder',
    shortSummary: 'Generate guaranteed-valid base shapes and paint custom colorwork motifs (zero AI).',
    steps: [
      {
        title: 'Pick a base shape & main stitch',
        detail:
          'Choose Fingerless Glove, Sphere, Flat Coaster, Cup / Basket, Beanie, or Cone. Toggle US or UK terms from the editor toolbar first.',
      },
      {
        title: 'Adjust size & shaping sliders',
        detail:
          'Tune circumference, cuff ribbing, thumb gusset height, wall height, or brim rounds. Every combination is math-checked live.',
      },
      {
        title: 'Choose color style or Tapestry Motif',
        detail:
          'Pick Solid, Accent Band, Stripes, or Tapestry Motif (available on Glove, Cup, and Beanie).',
      },
      {
        title: 'Paint the 13×13 pixel grid',
        detail:
          'Start from Symbiote Spider, Heart, Star, Lightning, or Clear, then tap any square to toggle it on/off. Tap Apply Pattern to load it into the editor.',
      },
    ],
    examples: [
      { label: 'Example output', code: '[A] 8 sc, [B] 1 sc, [A] 5 sc (14)' },
    ],
    tip: 'Applying a generated pattern merges its colors into your project palette and saves automatically — you can keep tweaking every line afterward.',
  },
  voice: {
    id: 'voice',
    title: 'Live Voice Dictation',
    chipLabel: 'Voice',
    shortSummary: 'Hands-free browser speech-to-shorthand dictation (no AI, zero cost).',
    steps: [
      {
        title: 'Tap the Mic button to start',
        detail:
          'Allow microphone access if prompted. The bar turns red while listening and shows a live shorthand preview.',
      },
      {
        title: 'Speak stitch phrases clearly',
        detail:
          'Use natural crochet wording with number words, repeats, modifiers, or "next row" to start a new round automatically.',
      },
      {
        title: 'Tap Mic again to stop',
        detail:
          'Finalized phrases are inserted right at your cursor while keeping your keyboard and shortcut bar active.',
      },
    ],
    examples: [
      { label: 'Start a ring', code: '"magic ring six single crochet" → mr 6 sc' },
      {
        label: 'Repeat group',
        code: '"open bracket three single crochet comma increase close bracket times six" → (3 sc, inc) x6',
      },
      {
        label: 'Thumbhole + BLO',
        code: '"chain four comma skip fourteen back loop only" → ch 4, sk 14 BLO',
      },
      { label: 'New round', code: '"next row chain twelve" → R+: ch 12' },
    ],
    tip: 'Uses your browser’s built-in SpeechRecognition API (works best in Chrome, Edge, and Safari; Chrome requires an internet connection). No AI is used.',
  },
  tracker: {
    id: 'tracker',
    title: 'Crochet Tracker Mode',
    chipLabel: 'Tracker',
    shortSummary: 'Check off repeats, count stitches, and watch your progress live in 3D.',
    steps: [
      {
        title: 'Track by stitch or by repeat chunk',
        detail:
          'Tap the large +1 Stitch button for stitch-by-stitch counting, or tap any checkbox in the Repeat Checklist — both stay automatically synced.',
      },
      {
        title: 'Read the 3D progress colors',
        detail:
          'Completed rounds stay full color, the current active stitch pops bright green, remaining stitches in the active round glow soft green, and future rounds fade.',
      },
      {
        title: 'Auto-advance & edit anytime',
        detail:
          'Finishing the last stitch of a round moves straight to the next round. Tap Line N to jump back to the Editor if you need to adjust the pattern.',
      },
      {
        title: 'Keep notes & reset safely',
        detail:
          'Hook sizes and yarn lot notes autosave locally alongside your progress. Use the Reset button to clear just the current round or the whole project.',
      },
    ],
    tip: 'All tracker progress is saved automatically to IndexedDB and included whenever you export a JSON backup.',
  },
  viewer3d: {
    id: 'viewer3d',
    title: '3D Preview Controls',
    chipLabel: '3D View',
    shortSummary: 'Orbit, pinch-zoom, and switch between Yarn and Stitch Graph views.',
    steps: [
      {
        title: 'Rotate & zoom freely',
        detail:
          'Drag with 1 finger (or left-click drag) to orbit 360°. Pinch with 2 fingers (or scroll) to zoom in and inspect individual stitches.',
      },
      {
        title: 'Switch display modes',
        detail:
          'Tap the view-mode icon to cycle between Yarn loops, Yarn + Graph overlay, and wireframe Graph edges.',
      },
      {
        title: 'Auto-rotate & Reset camera',
        detail:
          'Toggle 360° spin anytime (interacting pauses spin automatically). Tap the focus icon to re-center and re-frame the piece.',
      },
      {
        title: 'Color cues while editing',
        detail:
          'Green indicates the row under your editor cursor (or active stitch in Tracker mode). Red indicates a stitch-count or syntax error.',
      },
    ],
    tip: 'Drag the split-sheet buttons (down / split / up) on mobile to enlarge the 3D canvas or give the editor more room.',
  },
  backup: {
    id: 'backup',
    title: 'Offline Storage & Merge Backups',
    chipLabel: 'Backups',
    shortSummary: 'Local-first storage with safe Merge-by-ID JSON backups across devices.',
    steps: [
      {
        title: 'Your data stays on this device',
        detail:
          'Crochet 3D Studio requires no login and stores all projects, patterns, and tracker progress locally inside IndexedDB.',
      },
      {
        title: 'Watch the storage shield icon',
        detail:
          'A green shield means your browser granted persistent storage. An amber icon means storage is browser-managed — export backups regularly.',
      },
      {
        title: 'Export a complete snapshot',
        detail:
          'Export JSON Backup saves every project, pattern, yarn palette, tracker state, and Trash item into one portable file.',
      },
      {
        title: 'Import safely with Merge by ID',
        detail:
          'Importing adds missing items and updates existing ones only when the backup copy has a newer version or timestamp — older files never overwrite newer work.',
      },
    ],
    tip: 'On iPhone/iPad, install via Safari Share → Add to Home Screen to protect local storage from Safari’s 7-day non-PWA eviction.',
  },
};
