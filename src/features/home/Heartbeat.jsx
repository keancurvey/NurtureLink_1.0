import { useEffect, useRef, useState } from 'react';
import { Square, Volume2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Button from '../../components/ui/Button.jsx';
import { heartbeatPlayer } from '../../lib/heartbeat.js';

/**
 * The heartbeat of a finished check (PAT-H-07): a sound the phone makes from the beat times the belt counted, on her tap.
 * It is made with Web Audio; no recording is ever received. clip is the list of beat times of the check (live.check.beats).
 */
export default function Heartbeat({ clip }) {
  const { t } = useTranslation('home');
  const [state, setState] = useState('idle'); // idle | playing | unsupported
  const handle = useRef(null);

  useEffect(() => () => handle.current?.stop(), []);

  if (!clip || clip.length === 0) return <p className="card__meta">{t('heartbeat.none')}</p>;

  function play() {
    const started = heartbeatPlayer.play(clip, {
      onEnd: () => {
        handle.current = null;
        setState('idle');
      },
    });
    if (!started) return setState('unsupported');
    handle.current = started;
    setState('playing');
  }
  function stop() {
    handle.current?.stop();
    handle.current = null;
    setState('idle');
  }

  return (
    <div className="heartbeat">
      <h3 className="card__title">{t('heartbeat.title')}</h3>
      {state === 'playing' ? (
        <Button variant="secondary" block onClick={stop} aria-describedby="heartbeat-hint">
          <Square size={24} aria-hidden="true" />
          {t('heartbeat.stop')}
        </Button>
      ) : (
        <Button variant="secondary" block onClick={play} aria-describedby="heartbeat-hint">
          <Volume2 size={24} aria-hidden="true" />
          {t('heartbeat.play')}
        </Button>
      )}
      <p id="heartbeat-hint" className="card__meta" aria-live="polite">
        {state === 'playing' ? t('heartbeat.playing') : state === 'unsupported' ? t('heartbeat.unsupported') : t('heartbeat.hint')}
      </p>
    </div>
  );
}
