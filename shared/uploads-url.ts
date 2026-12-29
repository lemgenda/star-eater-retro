/** The address of a shared folder in Google Drive; no other address is shown to a tester. */
import * as z from 'zod';

const FOLDER = /^https:\/\/drive\.google\.com\/drive\/(u\/\d+\/)?folders\/[A-Za-z0-9_-]{10,100}(\?[A-Za-z0-9_=&-]{0,150})?$/;

export const uploadsUrlSchema = z.string().trim().regex(FOLDER);
