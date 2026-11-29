import { useTranslation } from 'react-i18next';
import Banner from '../../components/ui/Banner.jsx';
import Card from '../../components/ui/Card.jsx';
import { useStoreState, useViewer } from '../../store/hooks.js';
import { videoUsageOf } from '../../store/selectors.js';

/** The month's video minutes against the free allowance, for a super account (VID-09), with a warning from 80 percent on. */
export default function UsageMeter() {
  const { t, i18n } = useTranslation('video');
  const state = useStoreState();
  const viewer = useViewer();
  const usage = videoUsageOf(state, viewer);
  if (!usage) return null;
  const number = new Intl.NumberFormat(i18n.language === 'fil' ? 'fil-PH' : 'en-PH');
  return (
    <Card className="stack">
      <h2 className="card__title">{t('usage.title')}</h2>
      {usage.warn ? <Banner status="attention" title={t('usage.warnTitle')}>{t('usage.warnBody', { percent: usage.percent })}</Banner> : null}
      <p className="usage__figures">{t('usage.of', { used: number.format(usage.used), limit: number.format(usage.limit) })}</p>
      <div className="usage__bar" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={usage.percent} aria-label={t('usage.title')}>
        <span className={`usage__fill${usage.warn ? ' usage__fill--warn' : ''}`} style={{ width: `${usage.percent}%` }} />
      </div>
      <p className="card__meta">{t('usage.percent', { percent: usage.percent })} {t('usage.note')}</p>
    </Card>
  );
}
