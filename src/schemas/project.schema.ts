import { en } from '../i18n/en';
import type { TranslationBundle } from '../i18n/types';
import type { CreateProjectDTO } from '../repositories/types';
import { slugifyTitle } from '../utils/format';

export interface SchemaValidationResult<T> {
  valid: boolean;
  data?: T;
  errors: Record<string, string>;
}

export const SUPPORTED_PROJECT_PARADIGMS = [
  'Music Video',
  'Narrative Short',
  'Audio Visualizer',
  'Live Concert Visuals',
] as const;

export const SUPPORTED_ASPECT_RATIOS = [
  '2.39:1',
  '16:9',
  '9:16',
  '1:1',
  '4:3',
  '21:9',
] as const;

export const SUPPORTED_FPS_OPTIONS = [
  '23.976 FPS',
  '24.000 FPS',
  '30.000 FPS',
  '60.000 FPS',
] as const;

export type ProjectValidationMessages = Pick<
  TranslationBundle['validation'],
  'titleEmpty' | 'titleLength' | 'bpmRange' | 'audioRequired'
>;

export function validateRenameTitle(
  rawTitle: string,
  messages: Pick<ProjectValidationMessages, 'titleEmpty' | 'titleLength'> = en.validation
): SchemaValidationResult<string> {
  const trimmed = rawTitle.trim();
  if (!trimmed) {
    return { valid: false, errors: { title: messages.titleEmpty } };
  }
  if (trimmed.length < 2 || trimmed.length > 100) {
    return {
      valid: false,
      errors: { title: messages.titleLength },
    };
  }
  return { valid: true, data: trimmed, errors: {} };
}

export function validateCreateProjectInput(
  input: CreateProjectDTO,
  messages: ProjectValidationMessages = en.validation
): SchemaValidationResult<CreateProjectDTO> {
  const errors: Record<string, string> = {};
  const titleCheck = validateRenameTitle(input.title || '', messages);
  if (!titleCheck.valid) {
    errors.title = titleCheck.errors.title;
  }

  if (input.bpm <= 0 || input.bpm > 300) {
    errors.bpm = messages.bpmRange;
  }

  if (!input.audioTrack.trim()) {
    errors.audioTrack = messages.audioRequired;
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  return {
    valid: true,
    data: {
      ...input,
      title: titleCheck.data!,
      slug: slugifyTitle(input.slug || titleCheck.data!),
      description: input.description?.trim() || '',
    },
    errors: {},
  };
}
