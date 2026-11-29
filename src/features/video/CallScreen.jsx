import { useCallback, useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { usePresenterActions } from '../../components/presenter/presenterRegistry.jsx';
import { manilaDate } from '../../lib/dates.js';
import { formatDateLong, formatTime } from '../../lib/format.js';
import { useActions, useRuntime, useStoreState, useViewer } from '../../store/hooks.js';
import { callOf } from '../../store/selectors.js';
import { useNow } from '../home/useNow.js';
import { useWakeLock } from '../home/useWakeLock.js';
import CallRoom from './CallRoom.jsx';
import { ClosedPanel, FailedPanel, LeftPanel } from './Panels.jsx';
import PreJoin from './PreJoin.jsx';

/**
 * The call room for a teleconsultation (VID-01 to VID-09, PAT-C-05). Routes: /patient/consult/call/:appointmentId for the patient and
 * /super/consult/call/:appointmentId for the assigned midwife. Anyone else is sent back: a third account has no way into the call.
 * It moves between the pre-join screen, the call, the way out when the call fails, and the closed room.
 */
export default function CallScreen() {
  const { appointmentId } = useParams();
  const { t, i18n } = useTranslation('video');
  const state = useStoreState();
  const viewer = useViewer();
  const actions = useActions();
  const runtime = useRuntime();
  const now = useNow(1000); // who is speaking, a weak spell ending and the window closing all follow the clock
  const lang = i18n.language === 'fil' ? 'fil' : 'en';
  const isMidwife = viewer?.role === 'super';
  const home = isMidwife ? '/super/consult' : '/patient/consult';

  const [media, setMedia] = useState({ mic: true, camera: true });
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState(null);
  const [failure, setFailure] = useState(null); // 'connect' (the call could not connect) | 'dropped' (it was cut off)
  const [left, setLeft] = useState(false);

  const call = viewer ? callOf(state, viewer, appointmentId, now) : null;
  const here = call?.me.here === true;
  const offline = state.meta.connection === 'offline';
  useWakeLock(here);

  // The connection goes while she is in the call: she is out of the room and offered the way out.
  useEffect(() => {
    if (here && offline) {
      actions.leave_call(appointmentId);
      setFailure('dropped');
    }
  }, [here, offline, actions, appointmentId]);

  const join = useCallback(async () => {
    setJoining(true);
    setJoinError(null);
    const issued = await actions.video_token(appointmentId);
    if (!issued.ok) {
      setJoining(false);
      setJoinError(issued.error);
      return;
    }
    const result = await actions.join_call({ appointment_id: appointmentId, token: issued.token, mic: media.mic, camera: media.camera });
    setJoining(false);
    if (result.ok) {
      setFailure(null);
      setLeft(false);
    } else if (result.error === 'connect_failed') setFailure('connect');
    else setJoinError(result.error);
  }, [actions, appointmentId, media]);

  const leave = useCallback(() => {
    actions.leave_call(appointmentId);
    setLeft(true);
  }, [actions, appointmentId]);

  const simulate = (event) => runtime.video.simulate(appointmentId, event);
  const roomOpen = call?.room.state === 'open';
  usePresenterActions(
    roomOpen
      ? [
          { id: 'call-weak', labelKey: 'presenter:action.weakConnection', onSelect: () => simulate('weak') },
          { id: 'call-fails', labelKey: 'presenter:action.callFails', onSelect: () => simulate('fail') },
          { id: 'call-other', labelKey: call.other.here ? 'presenter:action.otherLeaves' : 'presenter:action.otherJoins', onSelect: () => simulate('other') },
        ]
      : [],
  );

  if (!viewer || !call) return <Navigate to={viewer ? home : '/'} replace />;

  const dropped = failure === 'dropped' || call.failed === 'dropped';
  const failed = failure !== null || dropped;
  const chatPath = call.chatId ? (isMidwife ? `/super/consult/chat/${call.chatId}` : `/patient/consult/chat/${call.chatId}`) : null;
  const subtitle = t('subtitle', {
    name: call.other.name,
    date: formatDateLong(manilaDate(call.appointment.scheduled_at), lang),
    time: formatTime(call.appointment.scheduled_at, lang),
  });

  let body;
  if (call.room.state !== 'open') {
    body = <ClosedPanel call={call} lang={lang} chatPath={chatPath} backPath={home} isMidwife={isMidwife} otherName={call.other.name} />;
  } else if (here) {
    body = <CallRoom call={call} now={now} isMidwife={isMidwife} onLeave={leave} />;
  } else if (failed) {
    body = <FailedPanel call={call} chatPath={chatPath} dropped={dropped} onRetry={join} retrying={joining} isMidwife={isMidwife} />;
  } else if (left) {
    body = <LeftPanel onRejoin={join} rejoining={joining} backPath={home} />;
  } else {
    body = <PreJoin call={call} media={media} onMedia={setMedia} onJoin={join} joining={joining} error={joinError} subtitle={subtitle} />;
  }

  return (
    <section className="page call-page">
      <header className="call-page__header">
        {here ? null : (
          <Link className="icon-btn" to={home} aria-label={t('back')}>
            <ArrowLeft size={24} aria-hidden="true" />
          </Link>
        )}
        <div>
          <h1 className="page__title">{t('title')}</h1>
          {here ? <p className="card__meta">{subtitle}</p> : null}
        </div>
      </header>
      {body}
    </section>
  );
}
