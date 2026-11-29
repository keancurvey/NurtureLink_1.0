import { AudioLines, Clock, MicOff, VideoOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import Avatar from '../../components/ui/Avatar.jsx';
import SoftArt from '../../components/ui/SoftArt.jsx';

/** The drawn picture of a tile whose camera is on. The app draws every face; no camera is ever opened. */
const ART = { patient: 'heart', provider: 'shield' };

/**
 * One person in the call (VID-04): a drawn avatar tile with who she is and what she is doing. Camera on shows the drawn picture, camera
 * off is the audio-only look with her initials. Speaking, muted and audio only are always written as well as shown.
 * `person` is { name, role, you, here, mic, camera } from callOf; `speaking` is true while she has the floor.
 */
export default function Tile({ person, speaking = false }) {
  const { t } = useTranslation('video');
  const video = person.here && person.camera;
  const classes = ['call-tile', person.here ? '' : 'call-tile--away', video ? 'call-tile--video' : '', speaking ? 'call-tile--speaking' : ''].filter(Boolean).join(' ');
  return (
    <div className={classes} role="group" aria-label={person.you ? t('tile.you', { name: person.name }) : person.name}>
      <div className="call-tile__stage">{video ? <SoftArt name={ART[person.role]} className="call-tile__art" /> : <Avatar name={person.name} size="lg" />}</div>
      <div className="call-tile__caption">
        <p className="call-tile__name">{person.you ? t('tile.you', { name: person.name }) : person.name}</p>
        <p className="call-tile__role">{t(`tile.role.${person.role}`)}</p>
        <div className="call-tile__states">
          {!person.here ? (
            <span className="call-tile__state">
              <Clock size={16} aria-hidden="true" />
              {t('tile.away')}
            </span>
          ) : null}
          {speaking ? (
            <span className="call-tile__state call-tile__state--speaking">
              <AudioLines size={16} aria-hidden="true" />
              {t('tile.speaking')}
            </span>
          ) : null}
          {person.here && !person.mic ? (
            <span className="call-tile__state">
              <MicOff size={16} aria-hidden="true" />
              {t('tile.muted')}
            </span>
          ) : null}
          {person.here && !person.camera ? (
            <span className="call-tile__state">
              <VideoOff size={16} aria-hidden="true" />
              {t('tile.audioOnly')}
            </span>
          ) : null}
        </div>
      </div>
    </div>
  );
}
