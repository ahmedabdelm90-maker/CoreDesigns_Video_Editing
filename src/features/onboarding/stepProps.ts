import type { OnboardingData } from './model';
export interface StepProps { data: OnboardingData; setData: (f: (d: OnboardingData) => OnboardingData) => void; lang: 'ar' | 'en'; onboardingId: string }
