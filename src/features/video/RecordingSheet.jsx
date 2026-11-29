import { CircleDot } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button.jsx';
import Sheet from '../../components/ui/Sheet.jsx';

/**
 * The patient decides whether the call is recorded (VID-05, VID-08). Recording stays off until she allows it. Closing the sheet is
 * the same as Not now. The text says calls pass through a third-party video service.
 */
export default function RecordingSheet({ name, onAllow, onNotNow, busy }) {
  const { t } = useTranslation('video');
  return (
    <Sheet
      open
      onClose={onNotNow}
      title={t('recording.sheetTitle')}
      footer={
        <>
          <Button loading={busy} onClick={onAllow}>
            <CircleDot size={24} aria-hidden="true" />
            {t('recording.allow')}
          </Button>
          <Button variant="ghost" disabled={busy} onClick={onNotNow}>
            {t('recording.notNow')}
          </Button>
        </>
      }
    >
      <div className="stack">
        <p>{t('recording.sheetBody', { name })}</p>
        <p>{t('recording.third')}</p>
        <p className="card__meta">{t('recording.control')}</p>
      </div>
    </Sheet>
  );
}
