import { supabase } from '../../lib/supabase';

export async function logPdfImport(filename: string, extractedChars: number): Promise<void> {
  const { error } = await supabase.rpc('log_ecmr_pdf_import', {
    p_filename: filename,
    p_extracted_chars: extractedChars,
  });
  if (error) {
    /* optional until Milestone H SQL is applied */
  }
}