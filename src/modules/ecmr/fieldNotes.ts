import type { FieldNote, FieldNoteStage } from './types';

export const FIELD_NOTE_MAX_CHARS = 500;
export const FIELD_NOTE_MAX_PHOTOS = 3;

export type FieldNoteDraft = { text: string; photos: string[] };

export const EMPTY_FIELD_NOTE_DRAFT: FieldNoteDraft = { text: '', photos: [] };

export function buildFieldNote(stage: FieldNoteStage, draft: FieldNoteDraft, at: string): FieldNote | null {
  const text = draft.text.trim();
  if (text === '' && draft.photos.length === 0) return null;
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`,
    stage,
    at,
    text,
    photos: draft.photos,
  };
}
