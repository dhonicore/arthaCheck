import { ValidationError } from '../errors';
import { MAX_PDF_BYTES } from './storage';

const PDF_SIGNATURE = Buffer.from('%PDF-', 'ascii');

export type UploadedFile = {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
};

/** Checks extension, declared MIME type, size, and the real PDF signature. */
export function validatePdfUpload(file: UploadedFile | undefined): UploadedFile {
  if (!file) {
    throw new ValidationError("Choose one PDF file in the 'file' field");
  }
  if (!/\.pdf$/i.test(file.originalname)) {
    throw new ValidationError('Only files ending in .pdf are accepted');
  }
  if (file.mimetype !== 'application/pdf') {
    throw new ValidationError('The uploaded file must be a PDF (application/pdf)');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new ValidationError('PDF is too large; the limit is 5 MB');
  }
  if (file.size === 0) {
    throw new ValidationError('The uploaded PDF is empty');
  }
  if (!file.buffer.subarray(0, PDF_SIGNATURE.length).equals(PDF_SIGNATURE)) {
    throw new ValidationError('The file is not a real PDF: missing %PDF- signature');
  }
  return file;
}
