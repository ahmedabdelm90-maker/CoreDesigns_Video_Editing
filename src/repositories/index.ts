import { localRepository } from './localRepository';
import type { Repository } from './types';
// Swap here (via VITE_DATA_SOURCE) once a Supabase implementation exists.
export const repository: Repository = localRepository;
export type { DB, Repository } from './types';
