import { THRESHOLDS } from '../../config/thresholds.js';

/** The text of an error code a call action answers; a code without a text of its own reads as the general one. */
export const errorText = (t, code) => (code && t(`error.${code}`, { defaultValue: '' })) || t('error.general');

/** The numbers the call texts quote, from the configuration. */
export const callNumbers = () => ({ before: THRESHOLDS.videoJoin.beforeMinutes, after: THRESHOLDS.videoJoin.afterMinutes, hours: THRESHOLDS.followUpChatHours });
