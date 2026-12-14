export const SUBJECTS = [
  'لغتي',
  'رياضيات',
  'علوم',
  'اجتماعيات',
  'إسلاميات',
  'إنجليزي',
  'أخرى',
] as const;

export type SubjectOption = (typeof SUBJECTS)[number] | (string & {});

export const GRADES = [
  'الأول الابتدائي',
  'الثاني الابتدائي',
  'الثالث الابتدائي',
  'الرابع الابتدائي',
  'الخامس الابتدائي',
  'السادس الابتدائي',
  'الأول المتوسط',
  'الثاني المتوسط',
  'الثالث المتوسط',
  'الأول الثانوي',
  'الثاني الثانوي',
  'الثالث الثانوي',
] as const;

export type GradeOption = (typeof GRADES)[number] | (string & {});

export const STRATEGIES = [
  'تعاوني',
  'عصف ذهني',
  'لعب',
  'استقصاء',
  'حل مشكلات',
  'قصة',
  'محاكاة',
  'نشط',
] as const;

export type StrategyOption = (typeof STRATEGIES)[number] | (string & {});

export type TemplateId = 'noor' | 'ishraq' | 'waha';

export interface TemplateTheme {
  id: TemplateId;
  name: string;
  subtitle: string;
  slideBg: string;
  cardBg: string;
  cardBorder: string;
  primary: string;
  primaryText: string;
  accent: string;
  accentSoft: string;
  textMain: string;
  textMuted: string;
  // Hex values without # for pptxgenjs
  pptx: {
    slideBg: string;
    cardBg: string;
    cardBorder: string;
    primary: string;
    primaryText: string;
    accent: string;
    accentSoft: string;
    textMain: string;
    textMuted: string;
  };
}

export const TEMPLATES: Record<TemplateId, TemplateTheme> = {
  noor: {
    id: 'noor',
    name: 'نور',
    subtitle: 'كريمي فاتح · تركوازي · برتقالي',
    slideBg: '#FAF6EE',
    cardBg: '#FFFDF9',
    cardBorder: '#E7DFD1',
    primary: '#0D9488',
    primaryText: '#FFFFFF',
    accent: '#EA580C',
    accentSoft: '#FFEDD5',
    textMain: '#1E293B',
    textMuted: '#475569',
    pptx: {
      slideBg: 'FAF6EE',
      cardBg: 'FFFDF9',
      cardBorder: 'E7DFD1',
      primary: '0D9488',
      primaryText: 'FFFFFF',
      accent: 'EA580C',
      accentSoft: 'FFEDD5',
      textMain: '1E293B',
      textMuted: '475569',
    },
  },
  ishraq: {
    id: 'ishraq',
    name: 'إشراق',
    subtitle: 'أبيض · أزرق ملكي · أصفر',
    slideBg: '#FFFFFF',
    cardBg: '#F8FAFC',
    cardBorder: '#DBEAFE',
    primary: '#1D4ED8',
    primaryText: '#FFFFFF',
    accent: '#D97706',
    accentSoft: '#FEF3C7',
    textMain: '#0F172A',
    textMuted: '#475569',
    pptx: {
      slideBg: 'FFFFFF',
      cardBg: 'F8FAFC',
      cardBorder: 'DBEAFE',
      primary: '1D4ED8',
      primaryText: 'FFFFFF',
      accent: 'D97706',
      accentSoft: 'FEF3C7',
      textMain: '0F172A',
      textMuted: '475569',
    },
  },
  waha: {
    id: 'waha',
    name: 'واحة',
    subtitle: 'أخضر ناعم · رملي',
    slideBg: '#EEF7F1',
    cardBg: '#FCFDFC',
    cardBorder: '#CBE3D3',
    primary: '#166534',
    primaryText: '#FFFFFF',
    accent: '#B08443',
    accentSoft: '#F5EBD9',
    textMain: '#14281D',
    textMuted: '#3F5E4D',
    pptx: {
      slideBg: 'EEF7F1',
      cardBg: 'FCFDFC',
      cardBorder: 'CBE3D3',
      primary: '166534',
      primaryText: 'FFFFFF',
      accent: 'B08443',
      accentSoft: 'F5EBD9',
      textMain: '14281D',
      textMuted: '3F5E4D',
    },
  },
};

export interface UploadedImage {
  id: string;
  name: string;
  mimeType: string;
  dataUrl: string;
  width: number;
  height: number;
}

export interface ExternalLinkItem {
  id: string;
  title: string;
  url: string;
  youtubeId?: string;
}

export interface UploadedVideo {
  id: string;
  name: string;
  title: string;
  mimeType: string;
  sizeBytes: number;
  durationSeconds: number;
  durationLabel: string;
  thumbnailDataUrl: string;
  objectUrl: string;
  blob?: Blob;
}

export interface StrategyRecommendation {
  name: StrategyOption;
  reason: string;
}

export interface PageAnalysis {
  pageNumber: number;
  pageSummaryTitle: string;
  points: string[];
}

export interface ActivityItem {
  strategy: string;
  question: string;
  answer: string;
}

export interface AssessmentQuestion {
  question: string;
  answer: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  slideTitle?: string;
  slidePoints?: string[];
  addedToSlides?: boolean;
  createdAt: number;
}

export type SlideKind =
  | 'cover'
  | 'objectives'
  | 'question'
  | 'answer'
  | 'page'
  | 'external_link'
  | 'local_video'
  | 'summary'
  | 'custom';

export interface SlideStrategyItem {
  name: string;
  reason: string;
}

export interface SlideQAItem {
  question: string;
  answer: string;
}

export interface WarmupPlan {
  preAssessmentQuestion: string;
  preAssessmentSkillMeasured: string;
  preAssessmentCorrectAnswer: string;
  preAssessmentRemediation: string;
  hookQuestion: string;
  hookAnswer: string;
  hookPresentationMethod: string;
  introduction: string;
}

export const INITIAL_WARMUP_PLAN: WarmupPlan = {
  preAssessmentQuestion: '',
  preAssessmentSkillMeasured: '',
  preAssessmentCorrectAnswer: '',
  preAssessmentRemediation: '',
  hookQuestion: '',
  hookAnswer: '',
  hookPresentationMethod: '',
  introduction: '',
};

export interface SlideData {
  id: string;
  kind: SlideKind;
  title: string;
  subtitle?: string;
  body?: string;
  bullets: string[];
  questionBadge?: string;
  strategyTag?: string;
  metaSubject?: string;
  metaGrade?: string;
  metaDuration?: string;
  strategies?: SlideStrategyItem[];
  qaItems?: SlideQAItem[];
  warmup?: WarmupPlan;
  imageId?: string;
  imageDataUrl?: string;
  imageAspect?: number;
  externalUrl?: string;
  youtubeId?: string;
  videoId?: string;
  videoUrl?: string;
  videoThumbnailUrl?: string;
  videoDuration?: string;
}

export interface LessonState {
  images: UploadedImage[];
  externalLinks: ExternalLinkItem[];
  localVideos: UploadedVideo[];
  lessonTitle: string;
  subject: SubjectOption;
  grade: GradeOption;
  duration: string;
  objectives: string[];
  selectedStrategies: StrategyOption[];
  strategyReasons: Record<string, string>;
  simplifiedExplanation: string;
  keyPoints: string[];
  pageAnalyses: PageAnalysis[];
  activities: ActivityItem[];
  hookQuestion: string;
  warmup: WarmupPlan;
  assessmentQuestions: AssessmentQuestion[];
  closingSummary: string;
  hasAnalyzed: boolean;
  templateId: TemplateId;
  slides: SlideData[];
  activeSlideIndex: number;
  chatMessages: ChatMessage[];
}

export const INITIAL_LESSON_STATE: LessonState = {
  images: [],
  externalLinks: [],
  localVideos: [],
  lessonTitle: '',
  subject: 'لغتي',
  grade: 'الرابع الابتدائي',
  duration: '45 دقيقة',
  objectives: ['', '', ''],
  selectedStrategies: [],
  strategyReasons: {},
  simplifiedExplanation: '',
  keyPoints: [],
  pageAnalyses: [],
  activities: [],
  hookQuestion: '',
  warmup: {...INITIAL_WARMUP_PLAN},
  assessmentQuestions: [],
  closingSummary: '',
  hasAnalyzed: false,
  templateId: 'noor',
  slides: [],
  activeSlideIndex: 0,
  chatMessages: [],
};
