import { Link } from 'react-router-dom';
import { MessageCircle, PhoneCall, RefreshCw, Video } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button.jsx';
import Card from '../../components/ui/Card.jsx';
import { formatTime } from '../../lib/format.js';
import CallNotes from './CallNotes.jsx';
import { callNumbers } from './videoText.js';

/** The call could not connect, or was cut off (VID-06): try again, write in the chat, or phone the barangay account. */
export function FailedPanel({ call, chatPath, dropped, onRetry, retrying, isMidwife }) {
  const { t } = useTranslation('video');
  return (
    <Card className="stack call-panel" role="alert">
      <h2 className="card__title">{t(dropped ? 'failed.droppedTitle' : 'failed.title')}</h2>
      <p>{t(isMidwife ? 'failed.bodyMidwife' : 'failed.bodyPatient')}</p>
      <Button block loading={retrying} onClick={onRetry}>
        <RefreshCw size={24} aria-hidden="true" />
        {t('failed.retry')}
      </Button>
      {chatPath ? (
        <Link className="btn btn--ghost btn--block" to={chatPath}>
          <MessageCircle size={24} aria-hidden="true" />
          {t(isMidwife ? 'failed.chatMidwife' : 'failed.chatPatient')}
        </Link>
      ) : null}
      {call.phone ? (
        <a className="btn btn--ghost btn--block" href={`tel:${call.phone.contact_no.replace(/\s+/g, '')}`}>
          <PhoneCall size={24} aria-hidden="true" />
          {t('failed.phone', { name: call.phone.name })}
        </a>
      ) : null}
    </Card>
  );
}

/** She left on her own: rejoin while the room is open, or go back. */
export function LeftPanel({ onRejoin, rejoining, backPath }) {
  const { t } = useTranslation('video');
  return (
    <Card className="stack call-panel">
      <h2 className="card__title">{t('left.title')}</h2>
      <p>{t('left.body')}</p>
      <Button block loading={rejoining} onClick={onRejoin}>
        <Video size={24} aria-hidden="true" />
        {t('left.rejoin')}
      </Button>
      <Link className="btn btn--ghost btn--block" to={backPath}>
        {t('left.back')}
      </Link>
    </Card>
  );
}

/**
 * The room is not open: not yet, closed after the window (VID-07), or the appointment ended. After the appointment the midwife writes
 * her notes to the record here, and the patient is pointed to the follow-up chat that has opened.
 */
export function ClosedPanel({ call, lang, chatPath, backPath, isMidwife, otherName }) {
  const { t } = useTranslation('video');
  const { before, after, hours } = callNumbers();
  const { state } = call.room;
  if (state === 'ended' && isMidwife) return <CallNotes call={call} chatPath={chatPath} backPath={backPath} patientName={otherName} />;
  return (
    <Card className="stack call-panel">
      <h2 className="card__title">{t(`${state}.title`)}</h2>
      <p>
        {state === 'early' ? t('early.body', { time: formatTime(call.room.opens, lang), minutes: before }) : null}
        {state === 'over' ? t('over.body', { minutes: after }) : null}
        {state === 'ended' ? t('ended.bodyPatient', { hours }) : null}
      </p>
      {chatPath && state !== 'early' ? (
        <Link className="btn btn--primary btn--block" to={chatPath}>
          <MessageCircle size={24} aria-hidden="true" />
          {t('closed.chat')}
        </Link>
      ) : null}
      <Link className="btn btn--ghost btn--block" to={backPath}>
        {t('closed.back')}
      </Link>
    </Card>
  );
}
