import { useCallback, useEffect, useRef, useState } from 'react';
import { CircleDot, Mic, MicOff, PhoneOff, Video, VideoOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Banner from '../../components/ui/Banner.jsx';
import Button from '../../components/ui/Button.jsx';
import Sheet from '../../components/ui/Sheet.jsx';
import { useGearOffset } from '../../components/presenter/useGearOffset.js';
import { isSpeaking } from '../../lib/video.js';
import { useActions } from '../../store/hooks.js';
import { NetworkIndicator } from './PreJoin.jsx';
import RecordingSheet from './RecordingSheet.jsx';
import Tile from './Tile.jsx';
import { callNumbers, errorText } from './videoText.js';

/**
 * The call itself (VID-04, VID-05): the two tiles, the connection indicator with the audio-only suggestion when it is weak, the recording
 * indicator and consent, and the controls above the tab bar: microphone, camera, leave, and for the midwife asking to record and ending the
 * appointment. `now` drives who is speaking and when a weak spell is over.
 */
export default function CallRoom({ call, now, isMidwife, onLeave }) {
  const { t } = useTranslation('video');
  const actions = useActions();
  const id = call.appointment.id;
  const { me, other, recording } = call;
  const weak = me.quality === 'weak';
  const [keepVideo, setKeepVideo] = useState(false);
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(null); // 'record' | 'answer' | 'end'
  const [confirmEnd, setConfirmEnd] = useState(false);
  const barRef = useRef(null);
  useGearOffset(barRef);
  const { hours } = callNumbers();

  // The controls take the foot of the page, like a chat's message box: no gear space under them.
  useEffect(() => {
    document.documentElement.dataset.chat = 'true';
    return () => {
      delete document.documentElement.dataset.chat;
    };
  }, []);

  // The suggestion is for one weak spell: when the connection recovers, a later weak spell suggests it again.
  useEffect(() => {
    if (!weak) setKeepVideo(false);
  }, [weak]);

  async function run(kind, task) {
    setError(null);
    setBusy(kind);
    const result = await task();
    setBusy(null);
    if (result && !result.ok) setError(result.error);
    return result;
  }

  const closeEnd = useCallback(() => setConfirmEnd(false), []);
  const answer = (accept) => run('answer', () => actions.answer_recording(id, accept));
  const notNow = useCallback(() => {
    actions.answer_recording(id, false);
  }, [actions, id]);

  const waiting = !other.here;
  const asked = recording?.state === 'requested';
  return (
    <div className="call">
      <div className="call__top">
        <NetworkIndicator quality={me.quality} />
        {recording?.state === 'on' ? (
          <span className="call-recording" role="status">
            <CircleDot size={20} aria-hidden="true" />
            {t('recording.on')}
          </span>
        ) : null}
      </div>

      {weak && me.camera && !keepVideo ? (
        <Banner
          status="attention"
          title={t('weak.title')}
          action={
            <div className="call__suggest">
              <Button onClick={() => actions.set_call_media(id, { camera: false })}>{t('weak.switch')}</Button>
              <Button variant="ghost" onClick={() => setKeepVideo(true)}>
                {t('weak.keep')}
              </Button>
            </div>
          }
        >
          {t('weak.body')}
        </Banner>
      ) : null}

      {recording?.state === 'on' ? (
        <Banner
          status="info"
          title={t('recording.on')}
          action={
            <Button variant="ghost" onClick={() => actions.stop_recording(id)}>
              {t('recording.stop')}
            </Button>
          }
        >
          {t('recording.onBody')}
        </Banner>
      ) : null}
      {isMidwife && asked ? (
        <Banner
          status="info"
          title={t('recording.waiting', { name: other.name })}
          action={
            <Button variant="ghost" onClick={() => actions.stop_recording(id)}>
              {t('recording.cancel')}
            </Button>
          }
        />
      ) : null}
      {isMidwife && recording?.state === 'declined' ? (
        <Banner
          status="info"
          title={t('recording.declined', { name: other.name })}
          action={
            <Button variant="ghost" onClick={() => actions.stop_recording(id)}>
              {t('recording.ok')}
            </Button>
          }
        />
      ) : null}

      <div className="call__tiles">
        <Tile person={other} speaking={isSpeaking(other.role, other.here ? other : null, now)} />
        <Tile person={me} speaking={isSpeaking(me.role, me.here ? me : null, now)} />
      </div>

      {waiting ? (
        <div className="call__waiting" role="status">
          <p className="call__waiting-title">{t('waiting.title', { name: other.name })}</p>
          <p className="card__meta">{t(isMidwife ? 'waiting.hintMidwife' : 'waiting.hintPatient')}</p>
        </div>
      ) : null}

      {error && !confirmEnd ? (
        <p className="call-error" role="alert">
          {errorText(t, error)}
        </p>
      ) : null}

      {isMidwife ? (
        <p id="call-record-hint" className="card__meta call__hint">
          {!other.here ? t('recording.needsPatient') : recording ? t('recording.inProgress') : t('recording.hint')}
        </p>
      ) : null}

      <div ref={barRef} className="call-controls">
        <div className="call-controls__row">
          <button type="button" className="call-btn" aria-pressed={!me.mic} onClick={() => actions.set_call_media(id, { mic: !me.mic })}>
            {me.mic ? <Mic size={24} aria-hidden="true" /> : <MicOff size={24} aria-hidden="true" />}
            <span>{t(me.mic ? 'controls.mute' : 'controls.unmute')}</span>
          </button>
          <button type="button" className="call-btn" aria-pressed={!me.camera} onClick={() => actions.set_call_media(id, { camera: !me.camera })}>
            {me.camera ? <Video size={24} aria-hidden="true" /> : <VideoOff size={24} aria-hidden="true" />}
            <span>{t(me.camera ? 'controls.cameraOff' : 'controls.cameraOn')}</span>
          </button>
          {isMidwife ? (
            <button
              type="button"
              className="call-btn"
              disabled={Boolean(recording) || !other.here || busy === 'record'}
              aria-describedby="call-record-hint"
              onClick={() => run('record', () => actions.request_recording(id))}
            >
              <CircleDot size={24} aria-hidden="true" />
              <span>{t('controls.record')}</span>
            </button>
          ) : null}
          <button type="button" className="call-btn call-btn--leave" onClick={onLeave}>
            <PhoneOff size={24} aria-hidden="true" />
            <span>{t('controls.leave')}</span>
          </button>
        </div>
        {isMidwife ? (
          <>
            <Button variant="ghost" block onClick={() => setConfirmEnd(true)}>
              {t('controls.end')}
            </Button>
          </>
        ) : null}
      </div>

      {!isMidwife && asked ? <RecordingSheet name={other.name} busy={busy === 'answer'} onAllow={() => answer(true)} onNotNow={notNow} /> : null}
      <Sheet
        open={confirmEnd}
        onClose={closeEnd}
        title={t('end.title')}
        footer={
          <>
            <Button
              loading={busy === 'end'}
              onClick={async () => {
                const result = await run('end', () => actions.end_appointment(id));
                if (result?.ok) setConfirmEnd(false);
              }}
            >
              {t('end.confirm')}
            </Button>
            <Button variant="ghost" onClick={closeEnd}>
              {t('end.cancel')}
            </Button>
          </>
        }
      >
        <div className="stack">
          <p>{t('end.body', { name: other.name, hours })}</p>
          {error ? (
            <p className="call-error" role="alert">
              {errorText(t, error)}
            </p>
          ) : null}
        </div>
      </Sheet>
    </div>
  );
}
