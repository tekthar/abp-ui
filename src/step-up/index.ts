/**
 * @abpjs/ui/step-up: confirming who someone is before a sensitive act, without React or the DOM, so every app asks the
 * same way (the web's `StepUpDialog`, a phone's sheet). What the server asked for and the one ask that waits for it
 * (`stepUpNeedOf`, `requestStepUp`, `setStepUpHandler`), which way first and which others (`stepUpPlan`), what the answer
 * carries, what a refusal means, the error codes, and the words in English and Arabic.
 */
import ar from '../host/step-up-texts/ar.json';
import en from '../host/step-up-texts/en.json';

export { requestStepUp, setStepUpHandler, stepUpNeedOf, type StepUpHandler, type StepUpNeed } from '../host/step-up';
export { STEP_UP_REQUIRED, STRONG_FACTOR_REQUIRED } from '../host/errors';
export {
  codeDigits,
  looksLikeCode,
  stepUpPlan,
  stepUpRefusal,
  type StepUpAbilities,
  type StepUpAnswer,
  type StepUpNeedShape,
  type StepUpPlan,
  type StepUpRefusal,
  type StepUpStage,
  type StepUpSwitch,
} from './plan';

/** The step-up's words, by language: what the web's dialog says, for any app's own way of asking. */
export const stepUpTexts: Record<'en' | 'ar', Record<string, string>> = { en, ar };
