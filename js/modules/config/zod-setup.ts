/**
 * zod checks whether it may build faster code from text. The page's Content
 * Security Policy never allows that, so the check only leaves an error in the
 * console of Firefox. Import this before every module with a schema: a schema
 * checks when it is made.
 */
import { config } from 'zod';

config({ jitless: true });
